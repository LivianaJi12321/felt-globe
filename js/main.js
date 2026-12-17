// Wires the 3D world, the storage and the interface together.
import { createGlobe } from './world/globe.js';
import { createPanel } from './ui/panel.js';
import { createLightbox } from './ui/lightbox.js';
import { pickPlace, reviewGroups } from './ui/dialogs.js';
import { $, el, toast } from './ui/dom.js';
import { t, getLang, toggleLang, placeName, regionName, countryName } from './i18n.js';
import { nearest, spotByName, fold } from './data/destinations.js';
import { processPhoto } from './photos.js';
import { distanceKm } from './geo.js';
import { floorPhotos, randomColours } from './floors.js';
import { byDay, addFolder, folderColour } from './folders.js';
import { SITE } from './config.js';
import * as store from './data/store.js';
import { currentUser, logOut } from './data/account.js';
import { play, isMuted, setMuted } from './sound.js?v=felt9';
import { createAccountDialog } from './ui/account.js';

let places = [];
let globe;

// Deleting a photo should also shrink the tower, so the globe is refreshed after the viewer closes.
const lightbox = createLightbox({
  onChange: place => {
    if (panel.place?.id === place.id) panel.show(place);
    refresh();
  },
});
const panel = createPanel({
  onClose: closeAlbum,
  onFiles: (files, place, folderId) => addFiles(files, place, folderId),
  onOpenPhoto: (place, photos, i) => lightbox.open(place, photos, i),
  onSave: async (place, photos) => {
    try {
      place.sample = false; // the user made it their own
      await store.savePlace(place);
      for (const photo of photos) await store.savePhoto(photo);
    } catch (err) {
      console.error(err);
      toast(t('saveFailed'), 6000);
    }
    if (panel.place?.id === place.id) panel.show(place);
    await refresh();
  },
  onRemovePlace: async place => {
    if (!confirm(t('confirmPlace', placeName(place)))) return;
    await store.deletePlace(place.id);
    closeAlbum();
    await refresh();
  },
});

/** Dim the world except for these places. null = back to normal. */
function spotlight(ids, options) {
  document.body.classList.toggle('spotlight', !!globe && !!ids?.length);
  globe?.spotlight(ids, options);
}

/** keepLit: opened from a search, so only this landmark stays bright until the album is closed. */
function openAlbum(id, { keepLit = false } = {}) {
  const place = places.find(p => p.id === id);
  if (!place) return;
  hidePopups();
  if (keepLit) spotlight([id], { turn: false });
  panel.show(place);
  globe?.focusPlace(id, panel.inset());
}

function closeAlbum() {
  panel.hide();
  spotlight(null);
  globe?.clearFocus();
}

/** Reload places + photos from storage and rebuild the 3D world. One chosen photo = one floor of the tower (10 at most). */
async function refresh() {
  places = (await store.getPlaces()).sort((a, b) => a.createdAt - b.createdAt);
  const floors = new Map();
  const photos = (await store.getAllPhotos()).sort(byDay);
  for (const p of photos) {
    if (!floors.has(p.placeId)) floors.set(p.placeId, []);
    floors.get(p.placeId).push(p);
  }
  for (const place of places) {
    const colours = new Map((place.folders || []).map(f => [f.id, folderColour(f)])); // loose photos get a plain plate
    floors.set(place.id, floorPhotos(floors.get(place.id) || [], place.folders)
      .map(p => ({ kind: p.kind || 'house', palette: randomColours(p.id), plate: colours.get(p.folderId) })));
  }
  globe?.setPlaces(places, floors);
  $('#load-sample').hidden = places.length > 0;
}

/**
 * Reuse an existing tower if this is (nearly) the same spot, otherwise build a new one.
 * 60 km: nearby places stack into one tower instead of spreading out. Raise/lower to taste.
 */
const findPlace = destination => places
  .map(p => ({ p, km: distanceKm(p, destination) }))
  // A city the user picked by name gets its own landmark, even if another one is near (Suzhou and Kunshan)
  .filter(({ p, km }) => km < (p.name === destination.name ? 80 : destination.picked ? 5 : 60))
  .sort((a, b) => a.km - b.km)[0]?.p;

async function ensurePlace(destination, { sample = false } = {}) {
  const existing = findPlace(destination);
  if (existing) return existing;
  const { name, zh = '', cc = '', region = '', regionZh = '', lat, lon, landmark } = destination;
  const place = { id: crypto.randomUUID(), name, zh, cc, region, regionZh, lat, lon, landmark, note: '', sample, createdAt: Date.now() };
  await store.savePlace(place);
  places.push(place);
  return place;
}

let busy = false;
/** fixedPlace (and folderId) are set when uploading from inside an album; otherwise we read each photo's GPS. */
async function addFiles(files, fixedPlace, folderId) {
  const images = files.filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!images.length || busy) return;
  busy = true;
  try {
    const ready = [];
    let failed = 0;
    for (const [i, file] of images.entries()) {
      toast(t('reading', i + 1, images.length), 20000);
      try { ready.push(await processPhoto(file)); } catch (err) { console.warn(file.name, err); failed++; }
    }
    if (failed) toast(t('unreadable', failed), 7000);
    if (!ready.length) return;

    let groups;
    if (fixedPlace) {
      groups = [{ place: fixedPlace, fixed: true, photos: ready }];
    } else {
      const byPlace = new Map();
      for (const photo of ready) {
        const place = photo.gps ? nearest(photo.gps.lat, photo.gps.lon) : null;
        const key = place ? `${place.name}|${place.cc}` : '';
        if (!byPlace.has(key)) byPlace.set(key, { place, photos: [] });
        byPlace.get(key).photos.push(photo);
      }
      groups = [...byPlace.values()];
    }
    if (!failed) $('#toast').hidden = true; // "Reading photo …" is finished
    const foldersOf = place => (place && (place.id ? place : findPlace(place))?.folders) || [];
    groups = await reviewGroups(groups.map(group => ({ ...group, folder: folderId || null, name: '', from: '', to: '' })), foldersOf);
    if (!groups) return;

    let saved = 0, skipped = 0, last = null;
    for (const group of groups) {
      if (!group.place) { skipped += group.photos.length; continue; }
      const { id } = group.place.id ? group.place : await ensurePlace(group.place);
      const place = (await store.getPlaces()).find(p => p.id === id); // the latest notes and folders
      // A new folder carries the date for all its photos; otherwise the photos keep it themselves
      const isNew = group.folder === 'new';
      const own = isNew ? { folderId: addFolder(place, group).id, visitFrom: '', visitTo: '' }
        : { folderId: group.folder, visitFrom: group.from, visitTo: group.to };
      if (isNew || place.sample) { place.sample = false; await store.savePlace(place); }
      // kind (from analyze.js) stays on the photo record and decides the shape of its floor
      for (const { gps, ...photo } of group.photos) {
        await store.savePhoto({ ...photo, ...own, id: crypto.randomUUID(), placeId: place.id, caption: '', createdAt: Date.now() });
        saved++;
      }
      last = place;
    }
    navigator.storage?.persist?.(); // ask the browser not to clear the album
    await refresh();
    if (last) { play('build', { bricks: Math.min(8, 3 + saved) }); openAlbum(last.id); }
    toast([saved && t('saved', saved), skipped && t('skipped', skipped), failed && t('unreadable', failed)].filter(Boolean).join(' '));
  } catch (err) {
    console.error(err);
    toast(t('saveFailed'), 6000);
    await refresh();
  } finally {
    busy = false;
  }
}

async function addByName() {
  const destination = await pickPlace();
  if (!destination) return;
  await addPlace(destination);
}

async function addPlace(destination) {
  const before = places.length;
  const place = await ensurePlace(destination);
  await refresh();
  play(places.length > before ? 'build' : 'open'); // already on the globe: nothing new is built
  openAlbum(place.id);
}

async function loadSample() {
  for (const name of ['Paris', 'London', 'Barcelona', 'Malé', 'Singapore', 'Shanghai', 'Tokyo', 'New York', 'Sydney']) {
    await ensurePlace(spotByName(name), { sample: true });
  }
  await refresh();
  play('build', { bricks: 8 });
}

// ---- small popups ------------------------------------------------------
function hidePopups() {
  $('#places-menu').hidden = $('#backup-menu').hidden = $('#account-menu').hidden = $('#add-here').hidden = true;
  spotlight(null);
}

function onPickSurface(point, event) {
  const button = $('#add-here');
  const wasOpen = !button.hidden;
  hidePopups();
  if (!point || wasOpen) return;
  const destination = nearest(point.lat, point.lon);
  // Open sea far from everything: don't offer anything
  if (distanceKm(point, destination) > 250) return;
  button.textContent = `＋ ${t('addHere', placeName(destination))}`;
  button.style.left = `${Math.max(8, Math.min(event.clientX, innerWidth - 240))}px`;
  button.style.top = `${Math.min(event.clientY + 10, innerHeight - 60)}px`;
  button.hidden = false;
  button.onclick = async () => {
    hidePopups();
    await addPlace(destination);
  };
}

let hoveredId = null, lastHoverSound = 0;
function onHover(id, event) {
  const tip = $('#tooltip');
  const place = id && places.find(p => p.id === id);
  tip.hidden = !place;
  // Once for each landmark the pointer arrives at, and not a whole burst when it sweeps across many
  const now = performance.now();
  if (place && id !== hoveredId && now - lastHoverSound > 90 && navigator.userActivation?.hasBeenActive !== false) {
    lastHoverSound = now;
    play('hover');
  }
  hoveredId = place ? id : null;
  if (!place) return;
  tip.textContent = placeName(place);
  tip.style.left = `${event.clientX}px`;
  tip.style.top = `${event.clientY + 62}px`; // below the pointer, so it does not cover the landmark
}

function toggleMenu(menu) {
  const open = menu.hidden;
  hidePopups();
  menu.hidden = !open;
}

/** "My places" only searches places already on the globe (by city or country, in either language). It never adds one, and lists nothing until you type. */
function renderPlaces() {
  const query = fold($('#places-search').value);
  const matches = !query ? [] : places.filter(p => [p.name, p.zh || '', countryName(p.cc)].some(text => fold(text).includes(query)));
  $('#places-list').replaceChildren(...matches.map(p =>
    el('button', { type: 'button', textContent: matches.some(o => o !== p && placeName(o) === placeName(p)) && regionName(p) ? `${placeName(p)}, ${regionName(p)}` : placeName(p), onclick: () => { play('open'); openAlbum(p.id, { keepLit: true }); } })));
  if (!matches.length && (query || !places.length)) $('#places-list').append(el('p', { textContent: t(places.length ? 'noPlaceMatch' : 'noPlaces') }));
  return matches;
}
$('#btn-places').onclick = () => {
  $('#places-search').value = '';
  $('#places-search').hidden = !places.length;
  renderPlaces();
  toggleMenu($('#places-menu'));
  if (!$('#places-menu').hidden) $('#places-search').focus();
};
$('#places-search').oninput = () => {
  const matches = renderPlaces();
  if (matches.length && panel.place) closeAlbum(); // leave room to see the globe
  spotlight(matches.map(p => p.id));
};
$('#places-search').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) $('#places-list button')?.click();
};
$('#btn-add-place').onclick = () => { hidePopups(); addByName(); };
$('#btn-backup').onclick = () => {
  $('#clear-sample').hidden = !places.some(p => p.sample);
  toggleMenu($('#backup-menu'));
};
$('#export').onclick = async () => {
  hidePopups();
  const link = el('a', { href: URL.createObjectURL(await store.exportBackup()), download: `brick-atlas-${new Date().toISOString().slice(0, 10)}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};
$('#import').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  hidePopups();
  try {
    await store.importBackup(file);
    closeAlbum();
    await refresh();
    toast(t('imported'));
  } catch (err) {
    console.warn(err);
    toast(t('importFailed'));
  }
};
$('#clear-sample').onclick = async () => {
  hidePopups();
  for (const place of places.filter(p => p.sample)) await store.deletePlace(place.id);
  closeAlbum();
  await refresh();
};
// ---- account (demo) ----------------------------------------------------
async function switchGlobe(message) {
  closeAlbum();
  hidePopups();
  store.switchUser();
  await refresh();
  globe?.flyHome();
  toast(message);
}
const accountDialog = createAccountDialog({ onSignedIn: () => switchGlobe(t('welcome', currentUser().name)) });
$('#btn-account').onclick = () => {
  const user = currentUser();
  if (!user) { hidePopups(); accountDialog.open('signUp'); return; }
  $('#account-who').textContent = t('signedInAs', user.name);
  toggleMenu($('#account-menu'));
};
// ---- how to explore ----------------------------------------------------
function openGuide() {
  hidePopups();
  $('#guide').showModal();
  try { localStorage.setItem('guide-seen', '1'); } catch { /* storage blocked */ }
}
/** Shown by itself only on the first visit; the ? button opens it again at any time. */
function welcomeGuide() {
  let seen = false;
  try { seen = !!localStorage.getItem('guide-seen'); } catch { /* storage blocked */ }
  if (!seen) openGuide();
}
$('#btn-guide').onclick = openGuide;

function showSoundState() {
  const button = $('#btn-sound');
  button.classList.toggle('off', isMuted());
  button.title = t(isMuted() ? 'soundOn' : 'soundOff');
  button.setAttribute('aria-label', button.title);
}
$('#btn-sound').onclick = () => { setMuted(!isMuted()); showSoundState(); play('build', { bricks: 1 }); };
$('#account').addEventListener('close', welcomeGuide);

$('#log-out').onclick = async () => {
  if (busy) return; // photos are still being saved to this account
  logOut();
  await switchGlobe(t('loggedOut'));
  accountDialog.open('logIn');
};
$('#brand').onclick = () => { closeAlbum(); hidePopups(); globe?.flyHome(); };
$('#load-sample').onclick = () => { $('#guide').close(); loadSample(); };
$('#add-input').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
document.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => b.closest('dialog').close()));
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  hidePopups();
  closeAlbum();
});

// Drag photos anywhere onto the page
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (!document.querySelector('dialog[open]')) addFiles([...e.dataTransfer.files], panel.place, panel.openFolder);
});

function applyLanguage() {
  document.documentElement.lang = getLang() === 'zh' ? 'zh-CN' : 'en';
  document.title = `${SITE.small[0]}${SITE.small.slice(1).toLowerCase()} ${SITE.name}`;
  document.querySelectorAll('[data-i18n]').forEach(n => (n.textContent = t(n.dataset.i18n)));
  document.querySelectorAll('[data-i18n-ph]').forEach(n => (n.placeholder = t(n.dataset.i18nPh)));
  document.querySelectorAll('[data-i18n-label]').forEach(n => { n.title = t(n.dataset.i18nLabel); n.setAttribute('aria-label', n.title); });
  const [a, b] = t('tagline');
  $('#tagline').replaceChildren(a, el('br'), b);
  $('#brand-small').textContent = $('#panel-brand').textContent = SITE.small;
  $('#brand-name').textContent = SITE.name;
  showSoundState();
}
$('#btn-lang').onclick = () => {
  toggleLang();
  hidePopups();
  applyLanguage();
  if (panel.place) panel.show(panel.place);
};

// ---- start -------------------------------------------------------------
applyLanguage();
try {
  globe = createGlobe($('#world'), {
    onSelectPlace: id => { play('open'); openAlbum(id); },
    onPickSurface, onHover,
    onSpin: strength => play('tick', { strength }),
  });
} catch (err) {
  console.error(err);
  toast('3D graphics (WebGL) are not available in this browser. Your albums still work from “My places”.', 10000);
}
refresh().catch(err => { console.error(err); toast(t('saveFailed'), 8000); });
if (currentUser()) welcomeGuide();
else accountDialog.open('signUp');
