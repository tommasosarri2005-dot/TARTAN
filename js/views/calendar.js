/** Il calendario: uno, due o tre mesi, oppure l'anno intero, con un colore per tipo. */
import { strengthWeek } from '../app.js';
import { ICONS } from '../data/icons.js';
import {
  dayMap,
  dayToOpen,
  defaultYear,
  doneTests,
  lastDayOf,
  lastMonth,
  monthStart,
  shiftMonth,
} from '../domain/calendar.js';
import { isBlocked } from '../domain/reschedule.js';
import { totals } from '../domain/stats.js';
import { WORKOUTS } from '../domain/workouts.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { scrollToTop, showPage } from '../ui/router.js';
import { openSheet } from '../ui/sheet.js';
import { addDays, fromIso, today, weekStart } from '../utils/dates.js';
import { escapeHtml, formatDuration, formatKm, formatLongDay, monthName } from '../utils/format.js';
import { legendHtml, legendSheetHtml, monthsHtml, yearHtml } from './calendar-grid.js';
import { pageHeader, runRow, sessionRow } from './common.js';
import { openLogRun } from './log-run.js';
import { openRun } from './run.js';
import { openSession } from './session.js';
import { openStrength, strengthRow } from './strength.js';

const SPANS = [
  [1, '1 mese'],
  [2, '2 mesi'],
  [3, '3 mesi'],
  [12, '1 anno'],
];
const YEAR = 12;

let span = 1;
let first = null; // il primo mese mostrato
let year = null;
let selected = null;
let animation = '';

const allSessions = () => [
  ...state.testSessions,
  ...(state.plan?.weeks.flatMap((week) => week.sessions) || []),
];

/** I giorni di forza fra due date: `true` se la seduta è fatta. */
function gymDays(from, to) {
  const days = new Map();
  for (let monday = weekStart(from); monday <= to; monday = addDays(monday, 7)) {
    for (const day of strengthWeek(monday)) days.set(day.date, Boolean(state.strength[day.date]));
  }
  for (const date of Object.keys(state.strength)) days.set(date, true);
  return days;
}

const shortMonth = (month) => monthName(fromIso(month).getMonth()).slice(0, 3);

/** Il titolo fra le due frecce. */
function periodTitle() {
  if (span === YEAR) return String(year);
  const last = shiftMonth(first, span - 1);
  if (span === 1) return `${monthName(fromIso(first).getMonth())} ${first.slice(0, 4)}`;
  const fromYear = first.slice(0, 4) === last.slice(0, 4) ? '' : ` ${first.slice(0, 4)}`;
  return `${shortMonth(first)}${fromYear} – ${shortMonth(last)} ${last.slice(0, 4)}`;
}

/** Sotto il titolo: corse fatte e ancora in programma nel periodo mostrato. */
function subtitle(from, to, now) {
  const done = totals(state.runs, from, to);
  const ahead = allSessions().filter(
    (s) => s.status === 'todo' && s.date >= now && s.date >= from && s.date <= to,
  ).length;
  const runs = `${done.count} ${done.count === 1 ? 'corsa' : 'corse'} · ${formatKm(done.km)} km`;
  return ahead ? `${runs} · ${ahead} in programma` : runs;
}

/** Un test già fatto, se nel giorno non c'è la sua seduta a raccontarlo. */
const testRow = (test) => `<div class="session-row is-done">
  <span class="session-mark">${ICONS.check}</span>
  <span class="session-text"><b>${WORKOUTS[test.type].name}</b><span>${formatKm(test.meters / 1000)} km in ${test.sec ? formatDuration(test.sec) : '12 minuti'}</span></span>
  <span class="session-side"><span>Fatto</span></span>
</div>`;

function detailsHtml(now) {
  const sessions = allSessions().filter((s) => s.date === selected);
  const strength = strengthWeek(weekStart(selected)).filter((day) => day.date === selected);
  const tests = doneTests(state.tests).filter(
    (test) => test.date === selected && !sessions.some((s) => s.type === test.type),
  );
  const rows = [
    ...tests.map(testRow),
    ...sessions.map((s) => sessionRow(s, { dateLabel: '' })),
    ...strength.map((day) => strengthRow(day, { dateLabel: '' })),
    ...state.runs.filter((run) => run.date === selected).map(runRow),
  ].join('');
  const busy = state.blocks
    .filter((block) => isBlocked(selected, [block]))
    .map(
      (block) =>
        `<div class="card muted">Giorno occupato: ${escapeHtml(block.reason || 'non puoi correre')}</div>`,
    )
    .join('');
  return `<div class="section-title">${formatLongDay(selected)}</div>
    <div class="session-list">${busy}${rows || '<div class="card muted">Niente in programma e nessuna corsa.</div>'}</div>
    ${selected <= now ? `<button class="button add-run" data-add>${ICONS.plus} Aggiungi una corsa</button>` : ''}`;
}

function animate(name) {
  animation = name;
  calendarView.render();
}

function move(step, days, now) {
  if (span === YEAR) {
    year += step;
  } else {
    first = shiftMonth(first, step * span);
    if (span === 1) selected = dayToOpen(first, days, now);
  }
  animate(step > 0 ? 'slide-from-right' : 'slide-from-left');
}

function changeSpan(next, days, now) {
  if (next === span) return;
  const zoom = next > span ? 'zoom-out' : 'zoom-in';
  // Dall'anno si torna al mese del giorno scelto; all'anno si va con quello del programma.
  if (next === YEAR) {
    year = first === monthStart(now) ? defaultYear(days, now) : Number(first.slice(0, 4));
  }
  if (span === YEAR) {
    first = year === Number(selected.slice(0, 4)) ? monthStart(selected) : `${year}-01-01`;
  }
  span = next;
  if (span === 1 && monthStart(selected) !== first) selected = dayToOpen(first, days, now);
  animate(zoom);
}

/** Da più mesi, o dall'anno, si apre il mese toccato. */
function openMonth(month, date, days, now) {
  span = 1;
  first = month;
  selected = date || dayToOpen(month, days, now);
  scrollToTop();
  animate('zoom-in');
}

function bind(days, now) {
  const view = $('#app .view');
  onClick('[data-span]', ({ dataset }) => changeSpan(Number(dataset.span), days, now), view);
  onClick('[data-step]', ({ dataset }) => move(Number(dataset.step), days, now), view);
  onClick(
    '[data-day]',
    ({ dataset }) => {
      const month = monthStart(dataset.day);
      if (span > 1) {
        openMonth(month, dataset.day, days, now);
      } else {
        selected = dataset.day;
        calendarView.render();
      }
    },
    view,
  );
  onClick('[data-open-month]', (el) => openMonth(el.dataset.openMonth, null, days, now), view);
  onClick('[data-legend]', () => openSheet(legendSheetHtml()), view);
  onClick('[data-session]', ({ dataset }) => openSession(dataset.session), view);
  onClick('[data-run]', ({ dataset }) => openRun(dataset.run), view);
  onClick('[data-strength]', ({ dataset }) => openStrength(dataset.strength), view);
  onClick('[data-add]', () => openLogRun({ date: selected }), view);
}

const navHtml = (canGoForward) => `<div class="period-nav">
  <button class="icon-button" data-step="-1" aria-label="Periodo precedente">${ICONS.back}</button>
  <b>${periodTitle()}</b>
  <button class="icon-button" data-step="1" aria-label="Periodo successivo" ${canGoForward ? '' : 'disabled'}>${ICONS.chevron}</button>
</div>`;

const switchHtml = () =>
  `<div class="segmented">${SPANS.map(
    ([value, label]) =>
      `<button class="${value === span ? 'is-active' : ''}" data-span="${value}">${label}</button>`,
  ).join('')}</div>`;

export const calendarView = {
  reset() {
    first = null;
    selected = null;
    year = null;
  },

  render() {
    const now = today();
    first ||= monthStart(now);
    selected ||= now;
    const days = dayMap({
      sessions: allSessions(),
      runs: state.runs,
      tests: doneTests(state.tests),
      raceDate: state.plan?.raceDate,
    });
    year ||= defaultYear(days, now);

    const from = span === YEAR ? `${year}-01-01` : first;
    const to = span === YEAR ? `${year}-12-31` : lastDayOf(shiftMonth(first, span - 1));
    const end = lastMonth(days, now);
    const canGoForward =
      span === YEAR ? year < Number(end.slice(0, 4)) : shiftMonth(first, span - 1) < end;
    const options = {
      days,
      today: now,
      selected: span === 1 ? selected : null,
      blocks: state.blocks,
      gym: span === YEAR ? new Map() : gymDays(from, to),
    };
    const body = span === YEAR ? yearHtml(year, options) : monthsHtml(first, span, options);

    showPage(`<div class="view calendar">
      ${pageHeader('Calendario', subtitle(from, to, now))}
      ${switchHtml()}
      ${navHtml(canGoForward)}
      <div class="cal-body ${animation}">${body}</div>
      ${legendHtml()}
      ${span === 1 ? detailsHtml(now) : ''}
    </div>`);
    animation = '';
    bind(days, now);
  },
};
