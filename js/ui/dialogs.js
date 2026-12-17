// "Where did you go?" search and the "check the locations" review after an upload.
import { $, el, urlGroup } from './dom.js';
import { t, placeName, regionName, folderName } from '../i18n.js';
import { search, searchOnline, fold } from '../data/destinations.js';
import { distanceKm } from '../geo.js';
import { dateFields } from './dates.js';
import { sortFolders } from '../folders.js';

/**
 * Resolves with the chosen destination, or null if the user closed the window.
 * Offline results show instantly; online results (small towns, Chinese names) are appended a moment later.
 */
export function pickPlace() {
  const dialog = $('#search'), input = $('#search-input'), list = $('#search-results');
  return new Promise(resolve => {
    let chosen = null, timer = 0, ticket = 0;
    const choose = place => { chosen = { ...place, picked: true }; dialog.close(); };
    // Just the city name. When results share a name, the state or province tells them apart (Paris, Texas).
    // Results that would look identical are listed once; the best match comes first.
    const show = all => {
      const key = p => `${fold(placeName(p))}|${p.cc}|${p.region || ''}`;
      const found = all.filter((p, i) => all.findIndex(o => key(o) === key(p)) === i);
      const names = found.map(p => fold(placeName(p)));
      list.replaceChildren(...found.map((p, i) => row(p, names.indexOf(names[i]) !== names.lastIndexOf(names[i]))));
    };
    const row = (p, shared) => el('li', {},
      el('button', { type: 'button', onclick: () => choose(p) },
        el('strong', { textContent: placeName(p) }), shared && regionName(p) && el('small', { textContent: regionName(p) })));
    const none = () => el('li', { className: 'empty-row', textContent: t('noResults') });

    const render = () => {
      const q = input.value.trim(), mine = ++ticket;
      const local = q ? search(q) : []; // no suggestions until the user types
      clearTimeout(timer);
      show(local);
      if (q.length < 2) {
        if (q && !local.length) list.append(none());
        return;
      }
      // Wait for a pause in typing, then ask the online service
      timer = setTimeout(async () => {
        let more = [];
        try { more = await searchOnline(q); } catch (err) { console.warn(err); }
        if (mine !== ticket) return; // the user kept typing
        const same = (l, m) => l.cc === m.cc && distanceKm(l, m) < 30;
        // The offline list doesn't know states, so borrow them from the matching online result
        const known = local.map(l => {
          const match = more.find(m => same(l, m));
          return match && !l.region ? { ...l, region: match.region, regionZh: match.regionZh } : l;
        });
        show([...known, ...more.filter(m => !local.some(l => same(l, m)))]);
        if (!list.children.length) list.append(none());
      }, 300);
    };

    input.value = '';
    input.oninput = render;
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); list.querySelector('button')?.click(); }
    };
    dialog.addEventListener('close', () => resolve(chosen), { once: true });
    render();
    dialog.showModal();
    input.focus();
  });
}

/**
 * groups: [{ place | null, fixed, photos: [], folder, name, from: 'YYYY-MM-DD' | '', to }]. fixed = the place can't be changed here.
 * folder = a folder id, 'new' (called name), '' for no folder, or null to let this window suggest one.
 * foldersOf(place) returns the folders that place already has.
 * Resolves with the (possibly edited) groups,
 * or null if cancelled.
 */
export function reviewGroups(groups, foldersOf) {
  const dialog = $('#review'), list = $('#review-list'), urls = urlGroup();
  return new Promise(resolve => {
    let confirmed = false;
    function folderFields(group) {
      const folders = sortFolders(foldersOf(group.place));
      const known = ['new', '', ...folders.map(f => f.id)].includes(group.folder);
      if (!known) group.folder = group.photos.length > 1 ? 'new' : ''; // several photos are probably a trip
      const option = (value, textContent) => el('option', { value, textContent, selected: value === group.folder });
      const select = el('select', { onchange: () => { group.folder = select.value; render(); } },
        ...folders.map(f => option(f.id, folderName(f))), option('new', `＋ ${t('newFolder')}`), option('', t('noFolder')));
      const name = el('input', { type: 'text', maxLength: 60, value: group.name, placeholder: t('folderHint'), oninput: () => { group.name = name.value; } });
      name.setAttribute('aria-label', t('folderName'));
      return [
        el('label', { className: 'into' }, el('span', { textContent: t('folder') }), select),
        group.folder === 'new' && name,
        dateFields(group, group.photos.length),
      ];
    }
    const render = () => {
      urls.clear();
      list.replaceChildren(...groups.map(group => el('li', {},
        el('div', { className: 'thumbs' },
          ...group.photos.slice(0, 4).map(p => el('img', { src: urls.make(p.thumb), alt: p.name }))),
        el('div', { className: 'where' },
          el('strong', { textContent: group.place ? placeName(group.place) : t('unknown') }),
          el('small', { textContent: t('photos', group.photos.length) }),
          ...folderFields(group)),
        !group.fixed && el('button', { type: 'button', className: group.place ? 'btn' : 'btn primary', textContent: t(group.place ? 'change' : 'choose'),
          onclick: async () => { const p = await pickPlace(); if (p) { group.place = p; if (group.folder !== 'new') group.folder = null; render(); } } }),
      )));
    };
    $('#review-save').onclick = () => { confirmed = true; dialog.close(); };
    dialog.addEventListener('close', () => { urls.clear(); resolve(confirmed ? groups : null); }, { once: true });
    render();
    dialog.showModal();
  });
}
