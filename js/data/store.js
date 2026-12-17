// Everything the user creates is saved in their own browser (IndexedDB).
// To add accounts / cloud sync later, replace this file and keep the same functions.
import { currentDatabase } from './account.js';
import { byDay } from '../folders.js';
import { withBothNames } from './destinations.js';

let dbPromise;
/** Call after signing in or out, so the next read opens that person's own globe. */
export function switchUser() {
  dbPromise?.then(database => database.close(), () => {});
  dbPromise = null;
}

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(currentDatabase(), 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('places', { keyPath: 'id' });
      req.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('placeId', 'placeId');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(storeName, mode, action) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, mode);
    const req = action(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const getPlaces = () => run('places', 'readonly', s => s.getAll()).then(list => list.map(withBothNames));
export const savePlace = place => run('places', 'readwrite', s => s.put(place));
export const getPhotos = placeId => run('photos', 'readonly', s => s.index('placeId').getAll(placeId))
  .then(list => list.sort(byDay));
export const getAllPhotos = () => run('photos', 'readonly', s => s.getAll());
export const savePhoto = photo => run('photos', 'readwrite', s => s.put(photo));
export const deletePhoto = id => run('photos', 'readwrite', s => s.delete(id));
export async function deletePlace(id) {
  for (const photo of await getPhotos(id)) await deletePhoto(photo.id);
  await run('places', 'readwrite', s => s.delete(id));
}

// ---- backup file -------------------------------------------------------
const toDataURL = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export async function exportBackup() {
  const parts = [`{"version":1,"places":${JSON.stringify(await getPlaces())},"photos":[`];
  const photos = await getAllPhotos();
  for (const [i, p] of photos.entries()) {
    parts.push((i ? ',' : '') + JSON.stringify({ ...p, blob: await toDataURL(p.blob), thumb: await toDataURL(p.thumb) }));
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}

export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.version !== 1 || !Array.isArray(data.places) || !Array.isArray(data.photos)) throw new Error('bad backup');
  const text = v => (typeof v === 'string' ? v : '');
  const day = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  const notes = v => (Array.isArray(v) ? v.filter(n => text(n?.text)).map(n => ({ id: text(n.id) || crypto.randomUUID(), date: day(n.date), text: n.text })) : undefined);
  const folders = v => (Array.isArray(v) ? v : []).filter(f => text(f?.id)).map((f, i) => ({
    id: f.id, name: text(f.name), from: day(f.from), to: day(f.to), colour: Number.isInteger(f.colour) && f.colour >= 0 ? f.colour : i }));
  const colours = v => (Array.isArray(v) && v.length === 3 && v.every(c => /^#[0-9a-f]{6}$/i.test(c)) ? v : undefined);
  const fromDataURL = url => {
    if (!text(url).startsWith('data:image/')) throw new Error('bad image');
    return fetch(url).then(r => r.blob());
  };
  // Read and check everything first, so a broken file changes nothing
  const places = data.places.map(p => {
    if (!text(p.id) || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) throw new Error('bad place');
    return { id: p.id, name: text(p.name), zh: text(p.zh), cc: text(p.cc), region: text(p.region), regionZh: text(p.regionZh), lat: p.lat, lon: p.lon,
      landmark: text(p.landmark), note: text(p.note), notes: notes(p.notes), folders: folders(p.folders), sample: !!p.sample, createdAt: Number(p.createdAt) || Date.now() };
  });
  const photos = [];
  for (const p of data.photos) {
    photos.push({ id: text(p.id), placeId: text(p.placeId), name: text(p.name), caption: text(p.caption),
      createdAt: Number(p.createdAt) || Date.now(),
      folderId: text(p.folderId), visitFrom: day(p.visitFrom), visitTo: day(p.visitTo),
      kind: text(p.kind), palette: colours(p.palette),
      blob: await fromDataURL(p.blob), thumb: await fromDataURL(p.thumb) });
  }
  for (const p of places) await savePlace(p);
  for (const p of photos) await savePhoto(p);
}
