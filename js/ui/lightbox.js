// Full-size photo viewer with captions.
import { datePicker } from './calendar.js';
import { $, urlGroup } from './dom.js';
import { t, placeName, dayRange } from '../i18n.js';
import * as store from '../data/store.js';

export function createLightbox({ onChange }) {
  const dialog = $('#lightbox'), image = $('#lb-image'), caption = $('#lb-caption'), date = $('#lb-date'), urls = urlGroup();
  let place, photos = [], index = 0;

  function render() {
    const photo = photos[index];
    urls.clear();
    image.src = urls.make(photo.blob);
    image.alt = photo.caption || photo.name;
    caption.value = photo.caption || '';
    const folder = place.folders?.find(f => f.id === photo.folderId);
    const { from, to } = photo.visitFrom ? { from: photo.visitFrom, to: photo.visitTo } : folder || {};
    date.replaceChildren(datePicker({ label: t('date'), value: photo.visitFrom || '', onPick: day => {
      photo.visitFrom = photo.visitTo = day;
      store.savePhoto(photo);
      render();
      date.querySelector('button').focus();
    } }));
    $('#lb-title').textContent = `${placeName(place)} · ${index + 1} / ${photos.length}`;
    $('#lb-name').textContent = [photo.name, from && dayRange(from, to)].filter(Boolean).join(' · ');
    $('#lb-prev').disabled = index === 0;
    $('#lb-next').disabled = index === photos.length - 1;
  }
  const move = step => {
    const next = index + step;
    if (next >= 0 && next < photos.length) { index = next; render(); }
  };

  $('#lb-prev').onclick = () => move(-1);
  $('#lb-next').onclick = () => move(1);
  $('#lb-close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.target === caption) return;
    if (e.key === 'ArrowLeft') move(-1);
    if (e.key === 'ArrowRight') move(1);
  });
  dialog.addEventListener('close', () => { urls.clear(); onChange(place); });
  caption.oninput = () => {
    photos[index].caption = caption.value;
    store.savePhoto(photos[index]);
  };
  $('#lb-remove').onclick = async () => {
    if (!confirm(t('confirmPhoto'))) return;
    await store.deletePhoto(photos[index].id);
    photos.splice(index, 1);
    if (!photos.length) return dialog.close();
    index = Math.min(index, photos.length - 1);
    render();
  };

  return {
    open(p, list, i) { place = p; photos = [...list]; index = i; render(); dialog.showModal(); },
  };
}
