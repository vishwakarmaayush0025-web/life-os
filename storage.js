/* IndexedDB repository. All user data stays in this browser profile. */
export const DB_NAME = 'life-os-v2';
export const DB_VERSION = 1;
export const STORES = [
  'appMeta', 'tasks', 'goals', 'habits', 'habitLogs', 'projects', 'milestones',
  'focusSessions', 'learningItems', 'learningLogs', 'flashcards', 'flashcardReviews',
  'checkins', 'expenses', 'calendarEvents', 'journalVault', 'journalEntries'
];

const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('Database request failed.'));
});

export class LifeDatabase {
  constructor() { this.promise = null; }

  open() {
    if (this.promise) return this.promise;
    this.promise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: name === 'appMeta' ? 'key' : 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error('Unable to open local database.'));
      request.onblocked = () => reject(new Error('Database upgrade is blocked by another open LIFE OS tab. Close other tabs and retry.'));
    });
    return this.promise;
  }

  async get(store, key) {
    const db = await this.open();
    const tx = db.transaction(store, 'readonly');
    return requestResult(tx.objectStore(store).get(key));
  }

  async all(store) {
    const db = await this.open();
    const tx = db.transaction(store, 'readonly');
    return requestResult(tx.objectStore(store).getAll());
  }

  async put(store, value) {
    const db = await this.open();
    const tx = db.transaction(store, 'readwrite');
    const result = await requestResult(tx.objectStore(store).put(value));
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
    return result;
  }

  async remove(store, key) {
    const db = await this.open();
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  }

  async clear(store) {
    const db = await this.open();
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  }

  async meta(key, value) {
    if (arguments.length === 1) return this.get('appMeta', key);
    return this.put('appMeta', { key, value, updatedAt: new Date().toISOString() });
  }

  async snapshot() {
    const data = {};
    for (const store of STORES) data[store] = await this.all(store);
    return {
      format: 'LIFE_OS_BACKUP',
      version: 1,
      createdAt: new Date().toISOString(),
      appVersion: '1.0.0',
      data
    };
  }

  async mergeBackup(backup) {
    if (!backup || backup.format !== 'LIFE_OS_BACKUP' || backup.version !== 1 || !backup.data) throw new Error('This backup file is not supported.');
    const allowed = STORES.filter(s => s !== 'appMeta');
    const counts = {};
    const localVault = await this.get('journalVault', 'main');
    const incomingVault = (backup.data.journalVault || []).find(x => x.id === 'main');
    let journalImported = false;
    if (!localVault && incomingVault) {
      await this.put('journalVault', incomingVault);
      journalImported = true;
    } else if (localVault && incomingVault && localVault.vaultId === incomingVault.vaultId) {
      journalImported = true;
    }
    for (const store of allowed) {
      if (store === 'journalVault') continue;
      let rows = Array.isArray(backup.data[store]) ? backup.data[store] : [];
      if ((store === 'journalEntries') && !journalImported) rows = [];
      let imported = 0;
      for (const row of rows) {
        if (!row || typeof row !== 'object' || !row.id) continue;
        const existing = await this.get(store, row.id);
        if (!existing) { await this.put(store, row); imported += 1; }
      }
      counts[store] = imported;
    }
    // Preferences and safe app metadata merge only when absent. Active timer and transient UI state are never restored.
    for (const row of (backup.data.appMeta || [])) {
      if (!row?.key || ['activeFocus', 'journalLockout'].includes(row.key)) continue;
      if (await this.get('appMeta', row.key) === undefined) await this.put('appMeta', row);
    }
    return { counts, journalImported };
  }

  async eraseAll() {
    const db = await this.open();
    const tx = db.transaction(STORES, 'readwrite');
    for (const store of STORES) tx.objectStore(store).clear();
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  }
}

export const db = new LifeDatabase();

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* browser may deny persistence */ }
  return false;
}
