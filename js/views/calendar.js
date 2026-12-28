/** Il mese: cosa è in programma e cosa è stato corso. */
import { strengthWeek } from '../app.js';
import { ICONS } from '../data/icons.js';
import { isBlocked } from '../domain/reschedule.js';
import { totals } from '../domain/stats.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { renderSliding, showPage } from '../ui/router.js';
import {
  addDays,
  daysBetween,
  fromIso,
  toIso,
  today,
  weekdayOf,
  weekStart,
} from '../utils/dates.js';
import { escapeHtml, formatKm, formatLongDay, monthName } from '../utils/format.js';
import { kindOf, pageHeader, runRow, sessionRow } from './common.js';
import { openLogRun } from './log-run.js';
import { openRun } from './run.js';
import { openSession } from './session.js';
import { openStrength, strengthRow } from './strength.js';

let month = null;
let selected = null;

const monthStart = (iso) => `${iso.slice(0, 7)}-01`;

function shiftMonth(iso, delta) {
  const date = fromIso(iso);
  date.setMonth(date.getMonth() + delta, 1);
  return toIso(date);
}

function byDate(items) {
  const map = new Map();
  for (const item of items) {
    map.set(item.date, [...(map.get(item.date) || []), item]);
  }
  return map;
}

function cell(date, sessions, runs, now) {
  const run = runs.length > 0;
  const session = sessions.find((s) => s.status !== 'done');
  const race = sessions.some((s) => s.type === 'race') || state.plan?.raceDate === date;
  const classes = ['day'];
  if (date.slice(0, 7) !== month.slice(0, 7)) classes.push('is-outside');
  if (date === now) classes.push('is-today');
  if (date === selected) classes.push('is-selected');
  if (run) {
    classes.push('has-run');
  } else if (session) {
    classes.push('has-plan', `kind-${kindOf(session.type)}`);
    if (['missed', 'skipped', 'paused'].includes(session.status)) classes.push('is-off');
  }
  if (race) classes.push('is-race');
  if (isBlocked(date, state.blocks)) classes.push('is-blocked');
  const km = run
    ? formatKm(
        runs.reduce((sum, r) => sum + r.km, 0),
        0,
      )
    : '';
  const label = `${formatLongDay(date)}${run ? `, corsi ${km} chilometri` : session ? ', seduta in programma' : ''}`;
  return `<button class="${classes.join(' ')}" data-day="${date}" aria-label="${label}">
    <span>${Number(date.slice(8))}</span>
    <i>${race ? ICONS.flag : run ? km : ''}</i>
  </button>`;
}

export const calendarView = {
  reset() {
    month = null;
    selected = null;
  },

  render() {
    const now = today();
    month ||= monthStart(now);
    selected ||= now;
    const sessions = byDate([
      ...state.testSessions,
      ...(state.plan?.weeks.flatMap((w) => w.sessions) || []),
    ]);
    const runs = byDate(state.runs);

    const first = addDays(month, -weekdayOf(month));
    const end = addDays(shiftMonth(month, 1), -1);
    const count = Math.ceil((daysBetween(first, end) + 1) / 7) * 7;
    const days = Array.from({ length: count }, (_, i) => {
      const date = addDays(first, i);
      return cell(date, sessions.get(date) || [], runs.get(date) || [], now);
    }).join('');

    const done = totals(state.runs, month, end);
    const daySessions = sessions.get(selected) || [];
    const dayRuns = runs.get(selected) || [];
    const strength = strengthWeek(weekStart(selected)).filter((day) => day.date === selected);
    const details = [
      ...daySessions.map((s) => sessionRow(s, { dateLabel: '' })),
      ...strength.map((day) => strengthRow(day, { dateLabel: '' })),
      ...dayRuns.map(runRow),
    ].join('');
    const busy = state.blocks
      .filter((b) => isBlocked(selected, [b]))
      .map(
        (b) =>
          `<div class="card muted">Giorno occupato: ${escapeHtml(b.reason || 'non puoi correre')}</div>`,
      )
      .join('');
    const year = month.slice(0, 4);
    const name = monthName(fromIso(month).getMonth());

    showPage(`<div class="view calendar">
      ${pageHeader('Calendario', `${done.count} ${done.count === 1 ? 'corsa' : 'corse'} · ${formatKm(done.km)} km nel mese`)}
      <div class="card month">
        <div class="month-head">
          <button class="icon-button" data-month="-1" aria-label="Mese precedente">${ICONS.back}</button>
          <b>${name} ${year}</b>
          <button class="icon-button" data-month="1" aria-label="Mese successivo">${ICONS.chevron}</button>
        </div>
        <div class="weekdays">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d) => `<span>${d}</span>`).join('')}</div>
        <div class="days">${days}</div>
        <div class="legend"><span><i class="is-done"></i>corsa</span><span><i class="is-plan"></i>in programma</span><span>${ICONS.flag}gara</span></div>
      </div>
      <div class="section-title">${formatLongDay(selected)}</div>
      <div class="session-list">${busy}${details || '<div class="card muted">Niente in programma e nessuna corsa.</div>'}</div>
      ${selected <= now ? `<button class="button add-run" data-add>${ICONS.plus} Aggiungi una corsa</button>` : ''}
    </div>`);

    const view = $('#app .view');
    onClick(
      '[data-month]',
      ({ dataset }) => {
        const delta = Number(dataset.month);
        month = shiftMonth(month, delta);
        selected = month.slice(0, 7) === now.slice(0, 7) ? now : month;
        renderSliding(delta > 0 ? 'right' : 'left');
      },
      view,
    );
    onClick(
      '[data-day]',
      ({ dataset }) => {
        selected = dataset.day;
        month = monthStart(selected);
        calendarView.render();
      },
      view,
    );
    onClick('[data-session]', ({ dataset }) => openSession(dataset.session), view);
    onClick('[data-run]', ({ dataset }) => openRun(dataset.run), view);
    onClick('[data-strength]', ({ dataset }) => openStrength(dataset.strength), view);
    onClick('[data-add]', () => openLogRun({ date: selected }), view);
  },
};
