// Our own calendar, because the browser's built-in one can't be styled.
// Days are 'YYYY-MM-DD' everywhere; '' means no date. Future days can't be chosen.
import { el } from './dom.js';
import { t, dayRange, calendarWords } from '../i18n.js';
import { today } from '../folders.js';

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4m7-4v4"/></svg>';
const FIRST_YEAR = 1900, YEARS = 12;
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/**
 * A button that shows the date and opens the calendar.
 * label: what the date is for. between(): optional { from, to } to mark. onPick(day) runs after each choice.
 */
export function datePicker({ label, value = '', between = () => null, onPick }) {
  const text = el('span'), button = el('button', { type: 'button', className: 'date-field' }, text);
  button.insertAdjacentHTML('beforeend', ICON);
  const pop = el('div', { className: 'calendar', popover: 'auto' });
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', label);
  const node = el('span', { className: 'date-picker' }, button, pop);
  let view = 'days', year, month; // what the calendar is showing

  function set(day) {
    value = day;
    text.textContent = day ? dayRange(day) : t('chooseDay');
    button.classList.toggle('empty', !day);
    button.setAttribute('aria-label', `${label}: ${text.textContent}`);
  }
  function pick(day) {
    set(day);
    pop.hidePopover();
    button.focus();
    onPick(day);
  }

  function draw() {
    const now = today(), [nowYear, nowMonth] = now.split('-').map(Number);
    const words = calendarWords(year, month);
    const firstYear = Math.floor(year / YEARS) * YEARS;
    const step = { days: 1, months: 12, years: 12 * YEARS }[view];
    const go = by => { const at = new Date(Date.UTC(year, month + by, 1)); year = at.getUTCFullYear(); month = at.getUTCMonth(); draw(); };
    // The arrows stop where there is nothing left to choose
    const start = { days: year * 12 + month, months: year * 12, years: firstYear * 12 }[view];
    const arrow = (name, sign, off) => {
      const b = el('button', { type: 'button', className: 'cal-arrow', textContent: sign, disabled: off, onclick: () => { go(name === 'calBack' ? -step : step); refocus(name); } });
      b.dataset.name = name;
      b.setAttribute('aria-label', t(name));
      return b;
    };
    const title = el('button', { type: 'button', className: 'cal-title', disabled: view === 'years',
      textContent: { days: words.title, months: String(year), years: `${firstYear} – ${firstYear + YEARS - 1}` }[view],
      onclick: () => { view = view === 'days' ? 'months' : 'years'; draw(); refocus(); } });
    const choice = (content, { on, off, click }) => {
      const b = el('button', { type: 'button', textContent: content, disabled: off, onclick: click });
      if (on) b.setAttribute('aria-current', 'true');
      return b;
    };

    let body;
    if (view === 'years') {
      body = el('div', { className: 'cal-wide' }, ...Array.from({ length: YEARS }, (_, i) => firstYear + i).map(y =>
        choice(y, { on: y === Number(value.slice(0, 4)), off: y > nowYear || y < FIRST_YEAR, click: () => { year = y; view = 'months'; draw(); refocus(); } })));
    } else if (view === 'months') {
      body = el('div', { className: 'cal-wide' }, ...words.months.map((name, m) =>
        choice(name, { on: value.startsWith(iso(year, m, 1).slice(0, 7)), off: year * 12 + m > nowYear * 12 + nowMonth - 1, click: () => { month = m; view = 'days'; draw(); refocus(); } })));
    } else {
      const blanks = new Date(Date.UTC(year, month, 1)).getUTCDay(), count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const range = between();
      body = el('div', { className: 'cal-days' }, ...words.weekdays.map(d => el('small', { textContent: d })),
        ...Array.from({ length: blanks }, () => el('i')),
        ...Array.from({ length: count }, (_, i) => {
          const day = iso(year, month, i + 1);
          const b = choice(i + 1, { on: day === value, off: day > now, click: () => pick(day) });
          b.dataset.day = day;
          b.setAttribute('aria-label', dayRange(day));
          if (day === now) b.classList.add('now');
          if (range?.from && range.to && day >= range.from && day <= range.to) b.classList.add('between');
          return b;
        }));
    }
    pop.replaceChildren(
      el('div', { className: 'cal-top' }, arrow('calBack', '‹', start <= FIRST_YEAR * 12), title, arrow('calNext', '›', start + step > nowYear * 12 + nowMonth - 1)),
      body,
      el('div', { className: 'cal-foot' },
        el('button', { type: 'button', className: 'link', textContent: t('calClear'), disabled: !value, onclick: () => pick('') }),
        el('button', { type: 'button', className: 'link', textContent: t('calToday'), onclick: () => pick(now) })));
  }
  /** Redrawing removes the focused button, so put the focus on its successor. */
  function refocus(name) {
    const same = name && pop.querySelector(`[data-name=${name}]:not(:disabled)`);
    (same || pop.querySelector('[aria-current]') || pop.querySelector('.cal-days button:not(:disabled), .cal-wide button:not(:disabled)'))?.focus();
  }

  function place() {
    const at = button.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, gap = 6;
    const below = at.bottom + gap + h <= innerHeight - 8;
    pop.style.left = `${Math.max(8, Math.min(at.left, innerWidth - w - 8))}px`;
    pop.style.top = `${Math.max(8, below ? at.bottom + gap : at.top - gap - h)}px`;
  }
  /** Close when the date field has moved away from under the calendar. */
  let openedAt = 0;
  const closeOnMove = () => { if (Math.abs(button.getBoundingClientRect().top - openedAt) > 4) pop.hidePopover(); };

  button.popoverTargetElement = pop;
  pop.addEventListener('beforetoggle', e => {
    if (e.newState !== 'open') return;
    [year, month] = (value || between()?.from || today()).split('-').map(Number);
    month -= 1;
    view = 'days';
    draw();
  });
  pop.addEventListener('toggle', e => {
    const open = e.newState === 'open';
    for (const [name, capture] of [['resize', false], ['scroll', true]]) window[open ? 'addEventListener' : 'removeEventListener'](name, closeOnMove, capture);
    if (open) { place(); refocus(); openedAt = button.getBoundingClientRect().top; }
  });
  pop.addEventListener('keydown', e => {
    e.stopPropagation(); // Escape and the arrows belong to the calendar, not to the album or photo behind it
    if (e.key === 'Escape') { e.preventDefault(); pop.hidePopover(); button.focus(); return; }
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], from = e.target.dataset?.day;
    if (!by || !from) return;
    e.preventDefault();
    const [y, m, d] = from.split('-').map(Number), day = iso(y, m - 1, d + by);
    if (day > today() || day < iso(FIRST_YEAR, 0, 1)) return;
    [year, month] = day.split('-').map(Number);
    month -= 1;
    draw();
    pop.querySelector(`[data-day="${day}"]`).focus();
  });

  set(value);
  return Object.assign(node, { set });
}
