/** Pezzi ripetuti in più schermate. */
import { paceContext, sessionContext } from '../app.js';
import { ICONS } from '../data/icons.js';
import { analyzeRun } from '../domain/coach.js';
import { weekRecap } from '../domain/recap.js';
import { isLong, isQuality } from '../domain/sizing.js';
import { buildWorkout, WORKOUTS } from '../domain/workouts.js';
import { state } from '../state.js';
import { addDays, weekStart } from '../utils/dates.js';
import {
  escapeHtml,
  formatDay,
  formatDuration,
  formatKm,
  formatMinutes,
  formatPace,
} from '../utils/format.js';

/** Famiglia di colore di una seduta: facile, lungo, veloce, gara. */
export function kindOf(type) {
  if (type === 'race') return 'race';
  if (isLong(type)) return 'long';
  if (isQuality(type) || type === 'test_cooper') return 'fast';
  return 'easy';
}

export const STATUS = {
  done: 'Fatta',
  missed: 'Saltata',
  skipped: 'Saltata',
  paused: 'Sospesa',
  todo: '',
};

export const iconFor = (type) => ICONS[WORKOUTS[type].icon];

export function sessionRow(session, { dateLabel = formatDay(session.date) } = {}) {
  const workout = buildWorkout(session, sessionContext(session));
  const status = session.status || 'todo';
  return `<button class="session-row kind-${kindOf(session.type)} is-${status}" data-session="${session.id}">
    <span class="session-mark">${status === 'done' ? ICONS.check : iconFor(session.type)}</span>
    <span class="session-text">
      <b>${workout.name}</b>
      <span>${escapeHtml(workout.subtitle)}</span>
    </span>
    <span class="session-side">
      <b>${dateLabel}</b>
      <span>${STATUS[status] || `${formatKm(session.km)} km`}</span>
    </span>
  </button>`;
}

export function reviewOf(run) {
  const session =
    state.plan?.weeks.flatMap((w) => w.sessions).find((s) => s.runId === run.id) ||
    state.testSessions.find((s) => s.id === run.sessionId) ||
    null;
  return analyzeRun({
    run,
    runs: state.runs,
    session,
    plan: state.plan,
    ctx: sessionContext(session),
    profile: state.profile,
  });
}

export const toneIcon = (tone) =>
  ({ good: ICONS.check, warn: ICONS.alert, bad: ICONS.stop, info: ICONS.info })[tone];

export function runRow(run) {
  const review = reviewOf(run);
  return `<button class="run-row" data-run="${run.id}">
    <span class="run-tone tone-${review.tone}" title="${review.verdict}">${toneIcon(review.tone)}</span>
    <span class="run-text">
      <b>${formatKm(run.km, 2)} km <small>${review.title}</small></b>
      <span>${formatDay(run.date)} · ${formatDuration(run.sec)} · ${formatPace(run.sec / run.km)} /km</span>
    </span>
    <span class="chevron">${ICONS.chevron}</span>
  </button>`;
}

export const pageHeader = (title, subtitle, action = '') =>
  `<header class="page-header"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</header>`;

export const minutesLabel = (minutes) => formatMinutes(minutes);

export const emptyState = (title, text) => `<div class="empty-state"><b>${title}</b>${text}</div>`;

/** Il riquadro del coach: verdetto e, per ogni punto, cosa, perché e cosa fare. */
export function coachBox(review) {
  const points = review.points
    .map(
      (p) => `<li class="tone-${p.tone}">
        <span class="point-icon">${toneIcon(p.tone)}</span>
        <div><b>${escapeHtml(p.what)}</b><p>${escapeHtml(p.why)}</p><p class="todo">${escapeHtml(p.todo)}</p></div>
      </li>`,
    )
    .join('');
  return `<section class="coach tone-${review.tone}">
    <h4>${review.verdict}</h4>
    <ul>${points}</ul>
  </section>`;
}

/** Il bilancio della settimana appena chiusa, se c'era un piano con cui confrontarla. */
export function recapSection(now) {
  const recap = weekRecap({
    plan: state.plan,
    runs: state.runs,
    monday: addDays(weekStart(now), -7),
    zones: paceContext().zones,
  });
  if (!recap) return '';
  return `<div class="section-title">La settimana scorsa</div>${coachBox(recap)}`;
}
