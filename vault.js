/* Local journal vault using Web Crypto. PINs are low-entropy; see security notes in the UI. */
import { id, isValidPin } from './domain.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PIN_ITERATIONS = 600_000;
const RECOVERY_ITERATIONS = 250_000;

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function fromBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}
async function deriveWrappingKey(secret, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function wrapKey(rawDek, wrappingKey) {
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrappingKey, rawDek);
  return { iv: toBase64(iv), cipher: toBase64(new Uint8Array(cipher)) };
}
async function unwrapKey(envelope, wrappingKey, extractable = false) {
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, wrappingKey, fromBase64(envelope.cipher));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, extractable, ['encrypt', 'decrypt']);
}

export class JournalVault {
  constructor(database) { this.db = database; this.key = null; this.unlockedAt = 0; }
  get unlocked() { return Boolean(this.key); }

  async exists() { return Boolean(await this.db.get('journalVault', 'main')); }

  async create(pin) {
    if (!isValidPin(pin)) throw new Error('Choose exactly six digits for your PIN.');
    if (await this.exists()) throw new Error('A journal vault already exists on this device.');
    const rawDek = randomBytes(32);
    const dek = await crypto.subtle.importKey('raw', rawDek, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    const pinSalt = randomBytes(16);
    const recoverySalt = randomBytes(16);
    const recoveryCode = Array.from(randomBytes(16), b => b.toString(16).padStart(2, '0')).join('').toUpperCase().match(/.{1,4}/g).join('-');
    const pinKey = await deriveWrappingKey(pin, pinSalt, PIN_ITERATIONS);
    const recoveryKey = await deriveWrappingKey(recoveryCode.replaceAll('-', ''), recoverySalt, RECOVERY_ITERATIONS);
    const pinEnvelope = await wrapKey(rawDek, pinKey);
    const recoveryEnvelope = await wrapKey(rawDek, recoveryKey);
    const metadata = {
      id: 'main', vaultId: id('vault'), version: 1,
      pinSalt: toBase64(pinSalt), pinIterations: PIN_ITERATIONS, pinEnvelope,
      recoverySalt: toBase64(recoverySalt), recoveryIterations: RECOVERY_ITERATIONS, recoveryEnvelope,
      createdAt: new Date().toISOString()
    };
    await this.db.put('journalVault', metadata);
    this.key = dek; this.unlockedAt = Date.now();
    return { recoveryCode, vaultId: metadata.vaultId };
  }

  async unlock(pin) {
    if (!isValidPin(pin)) throw new Error('Enter your six-digit PIN.');
    const meta = await this.db.get('journalVault', 'main');
    if (!meta) throw new Error('No journal vault has been created on this device.');
    const key = await deriveWrappingKey(pin, fromBase64(meta.pinSalt), meta.pinIterations);
    try {
      this.key = await unwrapKey(meta.pinEnvelope, key);
      this.unlockedAt = Date.now();
      return true;
    } catch {
      this.key = null;
      throw new Error('That PIN did not unlock the journal.');
    }
  }

  async unlockWithRecovery(code, newPin) {
    const compact = String(code || '').replaceAll('-', '').replaceAll(' ', '').toUpperCase();
    if (!/^[A-F0-9]{32}$/.test(compact)) throw new Error('Enter the 32-character recovery code.');
    if (!isValidPin(newPin)) throw new Error('Choose a new six-digit PIN.');
    const meta = await this.db.get('journalVault', 'main');
    if (!meta) throw new Error('No journal vault was found.');
    const recoveryKey = await deriveWrappingKey(compact, fromBase64(meta.recoverySalt), meta.recoveryIterations);
    try {
      const unwrappedDek = await unwrapKey(meta.recoveryEnvelope, recoveryKey, true);
      const rawDek = await crypto.subtle.exportKey('raw', unwrappedDek);
      const pinSalt = randomBytes(16);
      const pinKey = await deriveWrappingKey(newPin, pinSalt, PIN_ITERATIONS);
      meta.pinSalt = toBase64(pinSalt);
      meta.pinEnvelope = await wrapKey(new Uint8Array(rawDek), pinKey);
      meta.updatedAt = new Date().toISOString();
      await this.db.put('journalVault', meta);
      this.key = await crypto.subtle.importKey('raw', rawDek, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); this.unlockedAt = Date.now();
      return true;
    } catch {
      this.key = null;
      throw new Error('The recovery code was not accepted.');
    }
  }

  async rewrapWithNewPin(currentPin, newPin) {
    if (!isValidPin(newPin)) throw new Error('Choose a new six-digit PIN.');
    const meta = await this.db.get('journalVault', 'main');
    const currentWrappingKey = await deriveWrappingKey(currentPin, fromBase64(meta.pinSalt), meta.pinIterations);
    const dek = await unwrapKey(meta.pinEnvelope, currentWrappingKey, true).catch(() => null);
    if (!dek) throw new Error('Current PIN is incorrect.');
    const rawDek = await crypto.subtle.exportKey('raw', dek);
    const salt = randomBytes(16);
    const nextKey = await deriveWrappingKey(newPin, salt, PIN_ITERATIONS);
    meta.pinSalt = toBase64(salt);
    meta.pinEnvelope = await wrapKey(new Uint8Array(rawDek), nextKey);
    meta.updatedAt = new Date().toISOString();
    await this.db.put('journalVault', meta);
    this.key = await crypto.subtle.importKey('raw', rawDek, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    this.unlockedAt = Date.now();
  }

  async save(entry) {
    if (!this.key) throw new Error('Unlock the journal before saving.');
    const iv = randomBytes(12);
    const plaintext = encoder.encode(JSON.stringify(entry));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, plaintext);
    const envelope = { id: entry.id || id('journal'), iv: toBase64(iv), cipher: toBase64(new Uint8Array(cipher)), version: 1 };
    await this.db.put('journalEntries', envelope);
    this.unlockedAt = Date.now();
    return envelope.id;
  }

  async list() {
    if (!this.key) throw new Error('Unlock the journal first.');
    const envelopes = await this.db.all('journalEntries');
    const entries = [];
    for (const envelope of envelopes) {
      try {
        const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, this.key, fromBase64(envelope.cipher));
        entries.push(JSON.parse(decoder.decode(plaintext)));
      } catch {
        // Fail closed: corrupted or mismatched ciphertext is not shown as empty plaintext.
        entries.push({ id: envelope.id, corrupted: true, createdAt: null, title: 'Entry could not be decrypted', body: 'This encrypted entry may be damaged or belong to another vault.' });
      }
    }
    return entries.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async remove(entryId) {
    if (!this.key) throw new Error('Unlock the journal first.');
    await this.db.remove('journalEntries', entryId);
  }

  lock() { this.key = null; this.unlockedAt = 0; }
}
