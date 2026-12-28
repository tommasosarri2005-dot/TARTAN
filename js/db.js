/**
 * I percorsi al secondo sono troppo grandi per il localStorage: stanno in IndexedDB.
 * Se il browser non lo permette restano in memoria finché l'app è aperta.
 */
const NAME = 'tartan';
const STORE = 'tracks';
const memory = new Map();
let opening = null;

function open() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

async function run(mode, action) {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => resolve(undefined);
      transaction.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

export async function saveTrack(id, track) {
  memory.set(id, track);
  await run('readwrite', (store) => store.put(track, id));
}

export async function getTrack(id) {
  return memory.get(id) ?? (await run('readonly', (store) => store.get(id))) ?? null;
}

export async function deleteTrack(id) {
  memory.delete(id);
  await run('readwrite', (store) => store.delete(id));
}

export async function clearTracks() {
  memory.clear();
  await run('readwrite', (store) => store.clear());
}
