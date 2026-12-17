// "About this place": a small notebook. One page is open; the dates above it are tabs to the other pages,
// so it takes the same room however many notes there are.
// place.notes = [{ id, date: 'YYYY-MM-DD' | '', text }]. Older places have one place.note without a date.
import { $, el } from './dom.js';
import { t, dayRange } from '../i18n.js';
import { today } from '../folders.js';
import { datePicker } from './calendar.js';

/** onSave(place) stores the place. suggestDate() is the date a new note starts with. */
export function createNotes({ onSave, suggestDate }) {
  const root = $('#notes');
  let place = null, open = null; // open = the note on the page

  const written = note => note.text.trim() !== '';
  const sorted = () => [...place.notes].sort((a, b) => b.date.localeCompare(a.date)); // newest first, undated last
  const save = () => {
    place.note = ''; // moved into place.notes
    place.sample = false;
    onSave({ ...place, notes: place.notes.filter(written) });
  };

  function show(next) {
    const last = place?.id === next.id ? open?.id : null;
    place = next;
    const old = place.note ? [{ id: crypto.randomUUID(), date: '', text: place.note }] : [];
    place.notes = (place.notes ?? old).filter(written);
    if (place.notes.length) turnTo(place.notes.find(n => n.id === last) || sorted()[0]);
    else addNote();
  }

  /** Open this note. Blank pages left behind disappear. */
  function turnTo(note) {
    open = note;
    place.notes = place.notes.filter(n => n === open || written(n));
    render();
  }

  function addNote() {
    const note = { id: crypto.randomUUID(), date: suggestDate() || today(), text: '' };
    place.notes.push(note);
    turnTo(note);
  }

  function tab(note) {
    const button = el('button', { type: 'button', textContent: note.date ? dayRange(note.date) : t('noDate'), onclick: () => {
      turnTo(note);
      root.querySelector('[aria-current]')?.focus({ preventScroll: true });
    } });
    if (note === open) button.setAttribute('aria-current', 'true');
    return button;
  }

  function render() {
    const notes = sorted();
    const tabs = el('div', { className: 'note-tabs', hidden: notes.length < 2 }, ...notes.map(tab));
    const text = el('textarea', { rows: 3, value: open.text, placeholder: t('noteHint'), oninput: () => {
      open.text = text.value;
      save();
    } });
    text.setAttribute('aria-label', t('note'));
    const date = datePicker({ label: t('date'), value: open.date, onPick: day => {
      open.date = day;
      if (written(open)) save();
      render();
      root.querySelector('.date-field').focus();
    } });
    const del = el('button', { type: 'button', className: 'link', textContent: t('deleteNote'), onclick: remove });
    const at = root.querySelector('.note-tabs')?.scrollLeft || 0;
    root.replaceChildren(tabs, el('article', { className: 'note' }, el('div', { className: 'line' }, date, del), text));

    // Keep the row of dates where it was, and move it only if the open one is out of sight
    tabs.scrollLeft = at;
    const now = tabs.querySelector('[aria-current]'), end = now.offsetLeft + now.offsetWidth;
    if (now.offsetLeft - 36 < tabs.scrollLeft) tabs.scrollLeft = now.offsetLeft - 36; // the next tab peeks out
    else if (end + 36 > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = end + 36 - tabs.clientWidth;
  }

  function remove() {
    if (written(open) && !confirm(t('confirmNote'))) return;
    const notes = sorted(), i = notes.indexOf(open), next = notes[i + 1] || notes[i - 1];
    place.notes = place.notes.filter(n => n !== open);
    save();
    if (next) turnTo(next);
    else addNote();
  }

  $('#add-note').onclick = () => {
    if (!place) return;
    if (written(open)) addNote(); // otherwise a blank page is already open
    root.querySelector('textarea').focus();
  };

  return { show };
}
