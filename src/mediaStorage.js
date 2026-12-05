const DB_NAME = 'sea-lions-flashcards';
const DB_VERSION = 1;
const STORE_NAME = 'app-data';
const VAULT_KEY = 'sealion_media_vault_v1';
const BACKUP_KEY = 'sealion_backup_snapshot_v1';

function clearLegacyStorage() {
  try {
    localStorage.removeItem(VAULT_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    // IndexedDB remains the primary store even if legacy localStorage cannot be cleared.
  }
}

function readLegacyValue(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open photo storage'));
    request.onblocked = () => reject(new Error('Photo storage upgrade is blocked'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Photo storage request failed'));
  });
}

function transactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Photo storage transaction failed'));
    transaction.onabort = () => reject(transaction.error || new Error('Photo storage transaction was aborted'));
  });
}

async function readFromDatabase(key) {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    return await requestResult(transaction.objectStore(STORE_NAME).get(key));
  } finally {
    database.close();
  }
}

async function writeVaultAndSnapshot(vault) {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const currentRequest = store.get('mediaVault');

    await new Promise((resolve, reject) => {
      currentRequest.onsuccess = () => {
        const previousVault = currentRequest.result;
        if (
          previousVault !== undefined
          && JSON.stringify(previousVault) !== JSON.stringify(vault)
        ) {
          // Keep the last saved version as a one-step recovery snapshot.
          store.put({ savedAt: new Date().toISOString(), vault: previousVault }, 'backupSnapshot');
        }
        store.put(vault, 'mediaVault');
      };
      currentRequest.onerror = () => reject(currentRequest.error);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error('Photo storage transaction failed'));
      transaction.onabort = () => reject(transaction.error || new Error('Photo storage transaction was aborted'));
    });
  } finally {
    database.close();
  }
}

async function migrateLegacyData() {
  const legacyVault = readLegacyValue(VAULT_KEY, {});
  const legacySnapshot = readLegacyValue(BACKUP_KEY, null);
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const vaultRequest = store.get('mediaVault');
    const snapshotRequest = store.get('backupSnapshot');

    const migratedData = await new Promise((resolve, reject) => {
      let pendingRequests = 2;
      let storedVault;
      let storedSnapshot;

      const finishRequest = () => {
        pendingRequests -= 1;
        if (pendingRequests !== 0) return;

        // Queue writes from the request callbacks while the transaction is still active.
        if (storedVault === undefined && legacyVault && Object.keys(legacyVault).length) {
          store.put(legacyVault, 'mediaVault');
        }
        if (storedSnapshot === undefined && legacySnapshot?.vault) {
          store.put(legacySnapshot, 'backupSnapshot');
        }
      };

      vaultRequest.onsuccess = () => {
        storedVault = vaultRequest.result;
        finishRequest();
      };
      snapshotRequest.onsuccess = () => {
        storedSnapshot = snapshotRequest.result;
        finishRequest();
      };
      vaultRequest.onerror = () => reject(vaultRequest.error);
      snapshotRequest.onerror = () => reject(snapshotRequest.error);
      transaction.oncomplete = () => resolve({
        vault: storedVault === undefined ? legacyVault : storedVault
      });
      transaction.onerror = () => reject(transaction.error || new Error('Photo storage migration failed'));
      transaction.onabort = () => reject(transaction.error || new Error('Photo storage migration was aborted'));
    });

    clearLegacyStorage();
    return migratedData.vault;
  } finally {
    database.close();
  }
}

export async function loadMediaVault() {
  try {
    return await migrateLegacyData();
  } catch {
    return readLegacyValue(VAULT_KEY, {});
  }
}

export async function saveMediaVaultAndBackup(vault) {
  try {
    await writeVaultAndSnapshot(vault);
    clearLegacyStorage();
    return { ok: true, storage: 'indexeddb' };
  } catch (error) {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
      try { localStorage.removeItem(BACKUP_KEY); } catch { /* ignore unavailable legacy storage */ }
      return { ok: true, storage: 'localStorage', backupAvailable: false };
    } catch {
      return { ok: false, storage: 'unavailable', error };
    }
  }
}

export async function loadBackupSnapshot() {
  try {
    const snapshot = await readFromDatabase('backupSnapshot');
    if (snapshot) return snapshot;
  } catch {
    // Fall back to the legacy snapshot if IndexedDB is unavailable.
  }
  return readLegacyValue(BACKUP_KEY, null);
}
