import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { JournalVault } from './vault.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
if (!globalThis.btoa) globalThis.btoa = value => Buffer.from(value, 'binary').toString('base64');
if (!globalThis.atob) globalThis.atob = value => Buffer.from(value, 'base64').toString('binary');

class MemoryDB {
  constructor() { this.data = new Map(['journalVault','journalEntries'].map(k => [k, new Map()])); }
  async get(store, key) { return this.data.get(store).get(key); }
  async put(store, record) { this.data.get(store).set(record.id, structuredClone(record)); return record.id; }
  async all(store) { return [...this.data.get(store).values()].map(value => structuredClone(value)); }
  async remove(store, key) { this.data.get(store).delete(key); }
}

test('journal vault encrypts before storage and unlocks with the correct PIN', async () => {
  const memory = new MemoryDB();
  const vault = new JournalVault(memory);
  const { recoveryCode } = await vault.create('493817');
  assert.match(recoveryCode, /^[A-F0-9]{4}(-[A-F0-9]{4}){7}$/);
  await vault.save({ id: 'entry-a', title: 'Private title', body: 'PRIVATE_BODY_MARKER', createdAt: new Date().toISOString() });
  const envelope = await memory.get('journalEntries', 'entry-a');
  assert.equal(JSON.stringify(envelope).includes('PRIVATE_BODY_MARKER'), false);
  vault.lock();
  await assert.rejects(() => vault.unlock('111111'));
  await vault.unlock('493817');
  const entries = await vault.list();
  assert.equal(entries[0].body, 'PRIVATE_BODY_MARKER');
});

test('recovery code changes the PIN while preserving encrypted entries', async () => {
  const memory = new MemoryDB();
  const vault = new JournalVault(memory);
  const { recoveryCode } = await vault.create('493817');
  await vault.save({ id: 'entry-b', title: 'A memory', body: 'Preserve this text', createdAt: new Date().toISOString() });
  vault.lock();
  await vault.unlockWithRecovery(recoveryCode, '820614');
  vault.lock();
  await assert.rejects(() => vault.unlock('493817'));
  await vault.unlock('820614');
  const entries = await vault.list();
  assert.equal(entries[0].body, 'Preserve this text');
});


test('changing the journal PIN preserves entries and rejects the previous PIN', async () => {
  const memory = new MemoryDB();
  const vault = new JournalVault(memory);
  await vault.create('493817');
  await vault.save({ id: 'entry-c', title: 'A plan', body: 'Keep this encrypted text', createdAt: new Date().toISOString() });
  await vault.rewrapWithNewPin('493817', '820614');
  vault.lock();
  await assert.rejects(() => vault.unlock('493817'));
  await vault.unlock('820614');
  const entries = await vault.list();
  assert.equal(entries[0].body, 'Keep this encrypted text');
});

test('saving an edited journal entry uses a fresh AES-GCM nonce', async () => {
  const memory = new MemoryDB();
  const vault = new JournalVault(memory);
  await vault.create('493817');
  await vault.save({ id: 'entry-d', title: 'First', body: 'One', createdAt: new Date().toISOString() });
  const first = await memory.get('journalEntries', 'entry-d');
  await vault.save({ id: 'entry-d', title: 'Second', body: 'Two', createdAt: new Date().toISOString() });
  const second = await memory.get('journalEntries', 'entry-d');
  assert.notEqual(first.iv, second.iv);
  assert.equal(JSON.stringify(second).includes('Second'), false);
});
