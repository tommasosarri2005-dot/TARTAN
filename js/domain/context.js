/**
 * "Dove sei nel piano": a che settimana è la seduta, che cosa è venuto prima e che cosa arriva.
 */
import { daysBetween, weekStart } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { PHASES } from './plan.js';
import { isLong, isQuality } from './sizing.js';
import { buildWorkout, WORKOUTS } from './workouts.js';

const live = (s) => s.status !== 'skipped' && s.status !== 'paused';

function weekLine(plan, week) {
  const where = week.number
    ? `Settimana ${week.number}${plan.totalWeeks ? ` di ${plan.totalWeeks}` : ''}`
    : null;
  const parts = [where, `fase “${PHASES[week.phase].name.toLowerCase()}”`].filter(Boolean);
  const line = `${parts.join(', ')}.`;
  const text = line.charAt(0).toUpperCase() + line.slice(1);
  return week.deload
    ? `${text} È una settimana leggera: più corta apposta, per assorbire il lavoro fatto.`
    : `${text} ${PHASES[week.phase].text}`;
}

/** La seduta dello stesso genere prima e dopo questa. */
function around(sessions, session, same) {
  const others = sessions.filter((s) => s.id !== session.id && live(s) && same(s.type));
  return {
    before: others.filter((s) => s.date < session.date).at(-1),
    after: others.find((s) => s.date > session.date),
    left: others.filter((s) => s.date > session.date).length,
  };
}

function longLine(sessions, session, raceDate) {
  const { before, after, left } = around(sessions, session, isLong);
  const parts = [
    before ? `prima ${formatKm(before.km)} km` : null,
    `questo ${formatKm(session.km)} km`,
    after ? `il prossimo ${formatKm(after.km)} km` : null,
  ].filter(Boolean);
  const tail =
    raceDate && left > 0
      ? ` Dopo questo ne restano ${left} prima della gara.`
      : raceDate && daysBetween(session.date, raceDate) <= 21
        ? ' È l’ultimo lungo: il grosso è fatto.'
        : '';
  return `I lunghi: ${parts.join(', ')}.${tail}`;
}

function describe(session, ctx) {
  return `${WORKOUTS[session.type].name.toLowerCase()} (${buildWorkout(session, ctx).subtitle})`;
}

function qualityLine(sessions, session, ctx) {
  const { before, after } = around(sessions, session, isQuality);
  const out = [];
  if (before) out.push(`L’ultimo lavoro veloce: ${describe(before, ctx)}.`);
  if (after) out.push(`Il prossimo: ${describe(after, ctx)}.`);
  return out.join(' ');
}

/**
 * @returns {string[]} frasi da mostrare nella scheda; vuoto per test, gara e sedute fuori piano
 */
export function planContext(plan, session, ctx) {
  if (!plan?.weeks || plan.kind !== 'half' || session.type === 'race') return [];
  const week = plan.weeks.find((w) => w.start === weekStart(session.date));
  if (!week || !week.sessions.some((s) => s.id === session.id)) return [];
  const sessions = plan.weeks.flatMap((w) => w.sessions);
  const out = [weekLine(plan, week)];
  if (isLong(session.type)) out.push(longLine(sessions, session, plan.raceDate));
  else if (isQuality(session.type)) out.push(qualityLine(sessions, session, ctx));
  return out.filter(Boolean);
}
