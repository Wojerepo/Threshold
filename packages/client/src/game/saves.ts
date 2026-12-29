/** Local saves in IndexedDB, with an in-memory fallback when storage is blocked. */
import type { SaveGame } from '@threshold/shared';
const DB = 'threshold', STORE = 'saves', BACKUP = 'backups';
const mem = new Map<string, SaveGame>();
let dbp: Promise<IDBDatabase | null> | null = null;
const open = () => (dbp ??= new Promise(res => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); r.result.createObjectStore(BACKUP); };
    r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
  } catch { res(null); }
}));
const wrap = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function allSaves(): Promise<SaveGame[]> { const db = await open(); const l = db ? await wrap(db.transaction(STORE).objectStore(STORE).getAll()) as SaveGame[] : [...mem.values()]; return l.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
export async function getSave(id: string): Promise<SaveGame | undefined> { const db = await open(); return db ? wrap(db.transaction(STORE).objectStore(STORE).get(id)) : mem.get(id); }
/** Keeps the pre-migration original the first time a save from an older schema is overwritten. */
export async function putSave(s: SaveGame): Promise<void> {
  const db = await open(); if (!db) { mem.set(s.id, s); return; }
  const old = await getSave(s.id);
  const tx = db.transaction([STORE, BACKUP], 'readwrite');
  if (old && old.schemaVersion !== s.schemaVersion) tx.objectStore(BACKUP).put(old, `${s.id}@v${old.schemaVersion}`);
  tx.objectStore(STORE).put(s);
  await new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
}
export async function removeSave(id: string): Promise<void> { const db = await open(); if (!db) { mem.delete(id); return; } await wrap(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id)); }
