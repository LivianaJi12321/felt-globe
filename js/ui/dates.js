// "When was this?" fields: one day for a single photo, from–to for several photos.
import { el } from './dom.js';
import { t } from '../i18n.js';
import { datePicker } from './calendar.js';

/** Keeps range.from and range.to up to date while the user chooses, always in the right order. */
export function dateFields(range, count) {
  const single = count === 1;
  const between = () => range;
  const from = datePicker({ label: t(single ? 'date' : 'from'), value: range.from, between, onPick: day => {
    range.from = day;
    if (single || !day || !range.to || range.to < day) range.to = day; // one day, until the user picks an end
    to.set(range.to);
  } });
  const to = datePicker({ label: t('to'), value: range.to, between, onPick: day => {
    range.to = day || range.from;
    if (day && (!range.from || range.from > day)) range.from = day;
    from.set(range.from);
    to.set(range.to);
  } });
  const field = (label, picker) => el('div', {}, el('span', { textContent: label }), picker);
  return el('div', { className: 'when' }, field(t(single ? 'date' : 'from'), from), !single && field(t('to'), to));
}
