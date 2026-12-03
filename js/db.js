// IndexedDB — one database, one store per kind of blob: 'clips' (recordings) and 'images' (word photos).
// Values are { blob, at }. Add a store name here and bump VERSION to create it on existing installs.
const NAME = 'akshar-khel';
const VERSION = 2;
const STORES = ['clips', 'images'];

let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    // A newer copy of the app (another tab) needs to upgrade: let go, and reload into the new code.
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); location.reload(); }; res(r.result); };
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

/** Key-value access to one store. */
export function kv(store) {
  const tx = async (mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r?.result);
      t.onerror = () => rej(t.error);
    });
  };
  return {
    keys: () => tx('readonly', (s) => s.getAllKeys()),
    get: (id) => tx('readonly', (s) => s.get(id)),
    put: (id, blob) => tx('readwrite', (s) => s.put({ blob, at: Date.now() }, id)),
    del: (id) => tx('readwrite', (s) => s.delete(id)),
    async all() {
      const keys = await tx('readonly', (s) => s.getAllKeys());
      const vals = await tx('readonly', (s) => s.getAll());
      return keys.map((k, i) => [k, vals[i]]);
    },
  };
}
