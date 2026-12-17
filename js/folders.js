// Folders inside a place's album, for example one per trip.
// place.folders = [{ id, name, from, to, colour }]   name and dates may be ''; dates are 'YYYY-MM-DD'
// photo.folderId = id of its folder, or '' for a loose photo
// photo.visitFrom / visitTo = the photo's own date, if the user gave it one. Dates in the photo files are not used.

/** Used for the folder in the album and for the plate under its floors on the landmark. */
const COLOURS = ['#d9503f', '#4a86b8', '#f2c85b', '#5f9a55', '#8b6bb0', '#e8943a', '#4fa9c6', '#d9647c'];
export const folderColour = folder => COLOURS[folder.colour % COLOURS.length];

export function today() {
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Adds an empty folder to the place (the caller saves the place) and returns it. */
export function addFolder(place, { name = '', from = '', to = from } = {}) {
  place.folders ??= [];
  const colour = Math.max(-1, ...place.folders.map(f => f.colour)) + 1;
  const folder = { id: crypto.randomUUID(), name: name.trim(), from, to, colour };
  place.folders.push(folder);
  return folder;
}

/** Oldest trip first; folders without a date go last, in the order they were made. */
export const sortFolders = (folders = []) =>
  [...folders].sort((a, b) => (a.from || '9999').localeCompare(b.from || '9999'));

export const byDay = (a, b) =>
  (a.visitFrom || '9999').localeCompare(b.visitFrom || '9999') || (a.createdAt || 0) - (b.createdAt || 0);

/** [{ folder, photos }] for every folder, also empty ones. Loose photos come last with folder = null. */
export function groupByFolder(photos, folders) {
  const groups = sortFolders(folders).map(folder => ({ folder, photos: [] }));
  const byId = new Map(groups.map(g => [g.folder.id, g]));
  const loose = { folder: null, photos: [] };
  for (const photo of [...photos].sort(byDay)) (byId.get(photo.folderId) || loose).photos.push(photo);
  return loose.photos.length ? [...groups, loose] : groups;
}
