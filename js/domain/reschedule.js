/**
 * Spostare le sedute: a mano, perché in certi giorni non puoi, o per far posto a una gara di prova.
 *
 * Ogni correzione si può togliere: prima si rimettono le cose com'erano, poi si riapplicano
 * i periodi e le gare che ci sono. Così richiamare le funzioni più volte non accumula nulla.
 */
import { addDays, daysBetween, weekStart } from '../utils/dates.js';
import { isHardDay, isSpeed, toEasy } from './adjust.js';
import { makeSession } from './plan.js';
import { fitLong, floorHalf, isLong } from './sizing.js';
import { buildWorkout } from './workouts.js';

export const isBlocked = (date, blocks = []) =>
  blocks.some((block) => date >= block.from && date <= block.to);

const allOf = (plan) => plan.weeks.flatMap((week) => week.sessions);
const isLive = (session) => session.status !== 'skipped' && session.status !== 'done';
const typeOf = (session) => session.planned?.type || session.type;

/**
 * Il giorno di una gara, anche quando oggi è stata alleggerita o sospesa: la data è quella
 * e la seduta non si sposta.
 */
export const isRaceDay = (session) =>
  [session.type, session.planned?.type, session.full?.type].some(
    (type) => type === 'race' || type === 'tune_race',
  );

/** Toglie la seduta dalla sua settimana e la mette in quella della nuova data. */
function relocate(plan, session, date) {
  const target = plan.weeks.find((week) => week.start === weekStart(date));
  if (!target) return false;
  for (const week of plan.weeks) {
    week.sessions = week.sessions.filter((other) => other !== session);
  }
  session.date = date;
  target.sessions.push(session);
  target.sessions.sort((a, b) => a.date.localeCompare(b.date));
  return true;
}

/** A ridosso della gara si sposta solo quello che non la può rovinare. */
function nearRaceOk(session, date, raceDate) {
  // Il recupero non passa prima della gara, e la preparazione non finisce dopo.
  if (date < raceDate !== session.date < raceDate) return false;
  if (session.date >= raceDate) return true;
  const left = daysBetween(date, raceDate);
  // Un lungo non entra nell'ultima settimana, un lavoro impegnativo negli ultimi due giorni.
  if (isLong(typeOf(session))) return left >= 7 || daysBetween(session.date, raceDate) < 7;
  return !isHardDay(typeOf(session)) || left >= 3;
}

/** Che cosa non va in quel giorno: `null` se non si può usare, altrimenti l'avviso (o ''). */
function judgeDay(plan, session, date, { today, blocks, ran }) {
  if (date < today || date === session.date || isBlocked(date, blocks)) return null;
  // Se quel giorno hai già corso, non ci si mette un'altra seduta.
  if (ran?.has(date)) return null;
  if (!plan.weeks.some((week) => week.start === weekStart(date))) return null;
  if (plan.raceDate && !nearRaceOk(session, date, plan.raceDate)) return null;
  const hard = isHardDay(typeOf(session));
  // Una saltata non occupa il giorno, a meno che quel giorno tu abbia poi corso.
  const others = allOf(plan).filter(
    (s) => s !== session && (s.status !== 'skipped' || ran?.has(s.date)),
  );
  const here = others.find((s) => s.date === date);
  if (here && (isHardDay(typeOf(here)) || isRaceDay(here) || !isLive(here))) return null;
  const neighbour = others.find(
    (s) => Math.abs(daysBetween(s.date, date)) === 1 && isHardDay(typeOf(s)),
  );
  if (hard && neighbour) return 'attaccata a un’altra giornata impegnativa';
  return here ? 'si scambia con la corsa leggera di quel giorno' : '';
}

/**
 * I giorni in cui si può spostare una seduta, dai migliori.
 * @returns {Array<{date: string, warning: string}>}
 */
export function moveOptions(plan, session, context) {
  const from = session.date < context.today ? context.today : session.date;
  const days = Array.from({ length: 12 }, (_, i) => addDays(from, i - 4));
  return days
    .map((date) => ({ date, warning: judgeDay(plan, session, date, context) }))
    .filter((option) => option.warning !== null);
}

/** Sposta una seduta; se in quel giorno c'è una corsa leggera, le due si scambiano. */
export function moveInPlan(plan, id, date) {
  const session = allOf(plan).find((s) => s.id === id);
  if (!session || session.date === date) return false;
  const from = session.date;
  const other = allOf(plan).find((s) => s !== session && s.date === date && isLive(s));
  if (!relocate(plan, session, date)) return false;
  // Lo sposti tu: la nuova data è quella buona, non va più riportata indietro.
  delete session.movedFrom;
  if (other) {
    relocate(plan, other, from);
    delete other.movedFrom;
  }
  return true;
}

/* ---------- Periodi in cui non puoi correre ---------- */

/** Rimette al loro posto le sedute spostate o saltate per un periodo. */
export function liftBlocks(plan, today) {
  for (const session of allOf(plan)) {
    // Quelle ormai passate restano saltate per il periodo: non sono allenamenti "persi".
    if (session.blocked && session.date >= today) {
      delete session.blocked;
      if (session.status === 'skipped') session.status = 'todo';
    }
    if (session.movedFrom && session.status !== 'done' && session.movedFrom >= today) {
      relocate(plan, session, session.movedFrom);
      delete session.movedFrom;
    }
  }
}

/** La seduta impegnativa si sposta se c'è un giorno libero vicino. */
function moveAway(plan, session, context) {
  const from = session.date;
  const free = moveOptions(plan, session, context)
    .filter((o) => !o.warning && Math.abs(daysBetween(from, o.date)) <= 4)
    .sort((a, b) => Math.abs(daysBetween(from, a.date)) - Math.abs(daysBetween(from, b.date)))[0];
  if (!free || !relocate(plan, session, free.date)) return false;
  session.movedFrom = from;
  return true;
}

/**
 * Le sedute che cadono nei periodi segnati: le impegnative si spostano se si può, le altre
 * si saltano senza recuperarle.
 */
export function applyBlocks(plan, blocks, today, ran) {
  liftBlocks(plan, today);
  const inside = allOf(plan)
    .filter((s) => s.date >= today && isLive(s) && isBlocked(s.date, blocks) && s.type !== 'race')
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const session of inside) {
    // Una gara ha la sua data: se quel giorno non puoi, si salta.
    const movable = isHardDay(typeOf(session)) && typeOf(session) !== 'tune_race';
    if (movable && moveAway(plan, session, { today, blocks, ran })) continue;
    session.status = 'skipped';
    session.blocked = true;
  }
}

/* ---------- Gara di prova ---------- */

export const tuneSessionId = (race) => `tune-${race.id}`;

/** Toglie la versione ridotta scelta per un giorno: vale per la seduta che c'era. */
function dropChoice(session) {
  if (!session.light) return;
  delete session.full;
  delete session.light;
  delete session.lightNote;
  delete session.adjust;
  session.note = null;
}

/** Cambia la seduta per una gara di prova, tenendo da parte com'era. */
function replan(session, next, raceId) {
  session.beforeTune ??= { planned: session.planned, type: session.type, params: session.params };
  session.tuneId = raceId;
  Object.assign(session, next, { planned: next });
}

/**
 * Rimette le sedute com'erano prima delle gare di prova. Le sedute create apposta per una
 * gara che c'è ancora restano dove sono.
 */
export function liftTunes(plan, today, races = []) {
  const kept = new Set(races.map(tuneSessionId));
  for (const week of plan.weeks) {
    week.sessions = week.sessions.filter(
      (s) => !s.tuneOnly || s.date < today || Boolean(s.runId) || kept.has(s.id),
    );
  }
  for (const session of allOf(plan)) {
    if (!session.beforeTune || session.date < today || session.status === 'done') continue;
    // Se oggi hai scelto una versione ridotta e la gara c'è ancora, la scelta resta.
    if (session.light && kept.has(tuneSessionId({ id: session.tuneId }))) continue;
    dropChoice(session);
    Object.assign(session, session.beforeTune);
    delete session.beforeTune;
    delete session.tuneId;
  }
}

/** Intorno alla gara di prova: niente lavori veloci nei giorni vicini e lungo più corto. */
function protect(session, race, ctx) {
  const days = daysBetween(race.date, session.date);
  if (days < -3 || days > 2 || days === 0 || session.tuneOnly) return;
  // Le gare restano gare, e una versione che hai scelto tu non si tocca.
  if (isRaceDay(session) || session.light) return;
  const planned = session.planned;
  if (isLong(planned.type)) {
    const km = Math.max(3, floorHalf(planned.params.km * 0.65));
    replan(session, fitLong(planned, km), race.id);
  } else if (isSpeed(planned.type)) {
    const { km } = buildWorkout(planned, ctx);
    replan(session, toEasy({ ...planned, km }, 30, ctx), race.id);
  }
}

function placeTune(plan, race, ctx) {
  const week = plan.weeks.find((w) => w.start === weekStart(race.date));
  if (!week || week.sessions.some((s) => s.id === tuneSessionId(race))) return;
  const next = { type: 'tune_race', params: { km: race.km } };
  const here = week.sessions.find((s) => s.date === race.date);
  if (here) {
    // Quella già corsa resta com'è stata fatta.
    if (here.status === 'done') return;
    // Già preparato per questa gara, ed eventualmente alleggerito da te: resta com'è.
    if (here.tuneId === race.id && here.light) return;
    dropChoice(here);
    replan(here, next, race.id);
  } else {
    const made = makeSession(race.date, next, ctx);
    week.sessions.push({ ...made, id: tuneSessionId(race), tuneOnly: true });
    week.sessions.sort((a, b) => a.date.localeCompare(b.date));
  }
}

/** Due gare di prova ravvicinate non lasciano il tempo di recuperare. */
export const TUNE_GAP_DAYS = 13;
export const tuneClash = (races, date) =>
  races.some(
    (race) => race.date !== date && Math.abs(daysBetween(race.date, date)) < TUNE_GAP_DAYS,
  );

/** Una gara di prova ha senso se è lontana almeno dieci giorni dalla mezza. */
export const tuneFits = (plan, date) =>
  plan.weeks.some((w) => w.start === weekStart(date)) &&
  (!plan.raceDate || daysBetween(date, plan.raceDate) >= 10);

export function applyTunes(plan, races, today, ctx) {
  liftTunes(plan, today, races);
  for (const race of races) {
    if (race.date < today || !tuneFits(plan, race.date)) continue;
    placeTune(plan, race, ctx);
    for (const session of allOf(plan)) {
      if (session.date >= today && session.status !== 'done') protect(session, race, ctx);
    }
  }
}
