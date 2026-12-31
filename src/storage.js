import { HOVER_PREVIEW_CACHE_GROUP_PREFIX } from './config.js';

// One shared connection per database. The promise is cached, so parallel calls do not open more of them:
// a forgotten open connection would block a later upgrade in another tab.
const openDatabases = new Map();

/**
 * Utility function to convert an IndexedDB request into a Promise, allowing for easier async/await usage.
 * @param {*} request - The IndexedDB request to convert.
 * @returns {Promise<any>} - A promise that resolves with the result of the request or rejects with an error.
 *
 * Example usage:
 * - `const count =await idbRequestToPromise(store.count());`
 * - `const deleted = await idbRequestToPromise(store.delete(id));`
 * - `const result = await idbRequestToPromise(request);`
 */
function idbRequestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Drops the oldest quarter of the hover-preview cache. Returns false when there is nothing to drop. */
function evictOldestPreviewCache() {
  const entries = Object.keys(localStorage)
    .filter((key) => key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX))
    .map((key) => {
      let timestamp = 0;
      try {
        timestamp = Number(JSON.parse(localStorage.getItem(key))?.timestamp) || 0;
      } catch {}
      return { key, timestamp };
    })
    .sort((a, b) => a.timestamp - b.timestamp);
  entries.slice(0, Math.ceil(entries.length / 4)).forEach(({ key }) => localStorage.removeItem(key));
  return entries.length > 0;
}

/**
 * localStorage.setItem that never throws. When the storage is full it makes room by dropping
 * the oldest hover previews; returns false when the value still doesn't fit.
 */
export function trySetItem(key, value) {
  do {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {}
  } while (evictOldestPreviewCache());
  return false;
}

export async function getSettings(settingsName = 'CSFD-Compare-settings', defaultSettings = {}) {
  if (!localStorage.getItem(settingsName)) {
    trySetItem(settingsName, JSON.stringify(defaultSettings));
    return defaultSettings;
  } else {
    return JSON.parse(localStorage.getItem(settingsName));
  }
}

/** Opens the database (at `version`, or the current one) and creates the store while it is being upgraded. */
function openDatabase(dbName, storeName, version) {
  const request = indexedDB.open(dbName, version);
  request.onupgradeneeded = () => {
    if (!request.result.objectStoreNames.contains(storeName)) {
      request.result.createObjectStore(storeName, { keyPath: 'id' });
    }
  };
  return idbRequestToPromise(request);
}

export function initIndexedDB(dbName, storeName) {
  if (openDatabases.has(dbName)) return openDatabases.get(dbName);

  const opening = (async () => {
    let db = await openDatabase(dbName, storeName);
    if (!db.objectStoreNames.contains(storeName)) {
      const nextVersion = db.version + 1;
      db.close(); // An open connection would block the upgrade.
      db = await openDatabase(dbName, storeName, nextVersion);
    }
    const forget = () => {
      if (openDatabases.get(dbName) === opening) openDatabases.delete(dbName);
    };
    db.onversionchange = () => {
      db.close();
      forget();
    };
    db.onclose = forget;
    return db;
  })();
  openDatabases.set(dbName, opening);
  opening.catch(() => openDatabases.delete(dbName));
  return opening;
}

export async function saveToIndexedDB(dbName, storeName, data) {
  const db = await initIndexedDB(dbName, storeName);

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);

    // Manage the state of the entire transaction instead of individual operations
    transaction.oncomplete = () => resolve(true);
    // "abort" also follows every error, and comes alone when the disk is full.
    transaction.onabort = () => {
      console.error('Error in saveToIndexedDB:', transaction.error);
      reject(transaction.error);
    };

    if (Array.isArray(data)) {
      data.forEach((item) => store.put(item));
    } else {
      store.put(data);
    }
  });
}

export async function getAllFromIndexedDB(dbName, storeName) {
  const db = await initIndexedDB(dbName, storeName);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getItemFromIndexedDB(dbName, storeName, id) {
  const db = await initIndexedDB(dbName, storeName);
  return await idbRequestToPromise(db.transaction(storeName, 'readonly').objectStore(storeName).get(id));
}

/** Records in the order of `ids`, undefined for the missing ones. */
export async function getItemsFromIndexedDB(dbName, storeName, ids) {
  const db = await initIndexedDB(dbName, storeName);
  const store = db.transaction(storeName, 'readonly').objectStore(storeName);
  return Promise.all(ids.map((id) => idbRequestToPromise(store.get(id))));
}

export async function deleteItemFromIndexedDB(dbName, storeName, id) {
  const db = await initIndexedDB(dbName, storeName);
  const transaction = db.transaction(storeName, 'readwrite');
  const store = transaction.objectStore(storeName);

  return await idbRequestToPromise(store.delete(id));
}

export async function deleteAllDataFromIndexedDB(dbName, storeName) {
  const db = await initIndexedDB(dbName, storeName);
  const transaction = db.transaction(storeName, 'readwrite');
  const store = transaction.objectStore(storeName);

  return await idbRequestToPromise(store.clear());
}
