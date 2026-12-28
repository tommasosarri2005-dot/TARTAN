/**
 * Il piano si corregge su quello che succede davvero: corse saltate, pause, dolori.
 *
 * Ogni seduta conserva com'era stata pensata (`planned`). Le correzioni si ricalcolano
 * sempre da lì, quindi richiamare questa funzione più volte non le somma.
 */
import { addDays, daysBetween } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { contextFor, isSpeed, shorten } from './adjust.js';
import { lastCheck } from './pain.js';
import { applyRestriction, restrictionOn, strongest } from './restrictions.js';
import {
  easyWithin,
  fitLong,
  fitQuality,
  floorHalf,
  isLong,
  isQuality,
  nextLong,
} from './sizing.js';
import { buildWorkout } from './workouts.js';

/** Sedute che il ricalcolo non tocca, se non per dolore o malattia. */
const FIXED_TYPES = ['test_easy', 'race', 'runwalk', 'tune_race'];

/** Collega le corse registrate alle sedute del piano. */
export function matchRuns(sessions, runs) {
  const used = new Set();
  const byId = new Map(runs.map((run) => [run.id, run]));
  const matches = new Map();
  const assign = (session, run) => {
    matches.set(session.id, run);
    used.add(run.id);
  };
  for (const run of runs) {
    const session = run.sessionId && sessions.find((s) => s.id === run.sessionId);
    if (session && !matches.has(session.id)) assign(session, run);
  }
  const free = () => runs.filter((run) => !used.has(run.id) && run.sessionId !== 'none');
  // Se nello stesso giorno ce n'è una saltata e una da fare, la corsa vale per quella da fare.
  const live = [...sessions].sort(
    (a, b) => Number(a.status === 'skipped') - Number(b.status === 'skipped'),
  );
  for (const session of live) {
    if (matches.has(session.id)) continue;
    const run = free().find((r) => r.date === session.date);
    if (run) assign(session, run);
  }
  // Fatta il giorno prima o quello dopo: vale se la distanza assomiglia. Non per quelle che
  // hai scelto di saltare.
  for (const session of sessions) {
    if (matches.has(session.id) || (session.status === 'skipped' && !session.blocked)) continue;
    const run = free().find(
      (r) =>
        Math.abs(daysBetween(session.date, r.date)) === 1 &&
        r.km >= session.km * 0.7 &&
        r.km <= session.km * 1.3,
    );
    if (run) assign(session, run);
  }
  return { matches, byId };
}

const longestIn = (runs, from, to) =>
  runs.reduce((max, run) => (run.date >= from && run.date <= to ? Math.max(max, run.km) : max), 0);

function lastRunDate(runs, today) {
  return runs
    .map((run) => run.date)
    .filter((date) => date <= today)
    .sort()
    .at(-1);
}

/** Il dolore dichiarato più recente delle ultime due settimane, se non è già passato. */
export function activePain(runs, today) {
  const recent = runs
    .filter((run) => run.pain && run.date <= today && daysBetween(run.date, today) <= 14)
    .sort((a, b) => a.date.localeCompare(b.date));
  const last = recent.at(-1);
  if (!last || !last.pain.level) return null;
  const { level, gait, rest, where } = last.pain;
  if (level >= 6 || rest) return { grade: 'stop', date: last.date, where };
  if (level >= 4 || gait) return { grade: 'careful', date: last.date, where };
  return { grade: 'watch', date: last.date, where };
}

/** Fermi da tre settimane o più con la gara entro un mese: correrla "normale" è un rischio. */
const RACE_NEAR_DAYS = 28;
export const RACE_RISK_NOTE =
  'Nell’app non vedo corse da più di tre settimane e la gara è vicina: non è il caso di forzarla. Corrila senza guardare il tempo, alternando cammino, oppure rimandala. Se invece hai corso, aggiungi le corse.';

function raceAtRisk({ plan, today, pause }) {
  const days = daysBetween(today, plan.raceDate);
  return pause?.grade === 'long' && days >= 0 && days <= RACE_NEAR_DAYS;
}

/** Aggiunge alle novità solo quello che non è stato detto nelle ultime tre settimane. */
function announce(plan, reasons, today) {
  const known = new Set(
    plan.log.filter((entry) => daysBetween(entry.date, today) <= 21).map((entry) => entry.text),
  );
  const news = [...reasons].filter((text) => !known.has(text));
  for (const text of news) plan.log.push({ date: today, text });
  plan.log = plan.log.slice(-30);
  return news;
}

function breakState({ plan, runs, today }) {
  const last = lastRunDate(runs, today) || plan.createdAt;
  const days = daysBetween(last, today);
  if (days >= 21) return { grade: 'long', days, factor: 0.6, until: addDays(today, 14) };
  if (days >= 10) return { grade: 'short', days, factor: 0.75, until: addDays(today, 7) };
  return null;
}

/** Segna fatta o saltata; `true` se la seduta è ancora da fare. */
function settle(session, run, today) {
  session.runId = run?.id;
  const past = session.date < today;
  if (run || session.tested) {
    // L'hai fatta lo stesso: l'avviso di sosta o di giorno occupato non serve più.
    if (session.blocked || session.status === 'paused') session.note = null;
    delete session.blocked;
    session.status = 'done';
  } else if (session.status !== 'skipped' && !(session.status === 'paused' && past)) {
    session.status = past ? 'missed' : 'todo';
  }
  return !run && !session.tested && !past;
}

/** Il lungo non supera di oltre il 10% quello che c'è già nelle gambe. */
function limitLong(next, chain) {
  const limit = Math.max(3, nextLong(chain));
  if (next.params.km <= limit + 0.05) return { next, note: null };
  return {
    next: fitLong(next, limit),
    note: `Lungo ridotto a ${formatKm(limit)} km: nell’ultimo mese il tuo più lungo è stato ${formatKm(chain)} km e non lo allungo di oltre il 10%.`,
  };
}

/** Il dolore segnato in una corsa, finché non c'è un aggiornamento più recente. */
const RUN_PAIN = {
  stop: {
    mode: 'norun',
    note: 'Corsa sospesa: hai segnato un dolore forte o presente anche a riposo. Fatti vedere da un medico o un fisioterapista prima di riprendere.',
  },
  careful: {
    mode: 'nospeed',
    longFactor: 0.7,
    note: 'Alleggerito per il dolore che hai segnato. Se cambia il tuo modo di correre o non migliora, fermati e fatti controllare.',
  },
};

/** Il limite più severo per quella data, tra dolore, malattia e l'ultima corsa. */
function limitFor(date, { episodes, pain, today }) {
  const fromRun = pain && daysBetween(pain.date, date) <= 7 ? RUN_PAIN[pain.grade] : null;
  return strongest([restrictionOn(date, { episodes, today }), fromRun]);
}

function forPause(next, pause, ctx) {
  let lighter = next;
  if (isLong(next.type)) {
    lighter = fitLong(next, Math.max(3, floorHalf(next.params.km * pause.factor)));
  } else if (isSpeed(next.type)) {
    lighter = easyWithin(30, 99, ctx);
  } else if (next.params.min) {
    const min = Math.max(20, Math.round((next.params.min * pause.factor) / 5) * 5);
    lighter = { type: next.type, params: { ...next.params, min } };
  }
  return {
    next: lighter,
    note: `Ripresa graduale: non vedo corse da più di ${pause.grade === 'long' ? 'tre settimane' : 'dieci giorni'}, quindi riparto più leggero.`,
  };
}

/** Cosa cambia in una seduta ancora da fare, e perché. */
function correct(session, state) {
  const { chain, pause, missedRecently, ctx, today } = state;
  let next = { type: session.planned.type, params: { ...session.planned.params } };
  let note = session.light ? session.lightNote || 'Versione ridotta, scelta da te.' : null;
  const fixed = FIXED_TYPES.includes(next.type);
  if (!fixed && isLong(next.type)) {
    const limited = limitLong(next, chain);
    next = limited.next;
    note = limited.note || note;
  }
  const restriction = limitFor(session.date, state);
  if (restriction) {
    const planned = { ...next, km: buildWorkout(next, ctx).km };
    const limited = applyRestriction(planned, restriction, ctx);
    return {
      next: { type: limited.next.type, params: limited.next.params },
      note: limited.note || note,
      paused: limited.paused,
    };
  }
  if (fixed) return { next, note };
  if (pause && session.date <= pause.until) return forPause(next, pause, ctx);
  if (daysBetween(today, session.date) <= 7 && missedRecently >= 2 && isQuality(next.type)) {
    return {
      next: fitQuality(next, Math.max(3.5, buildWorkout(next, ctx).km * 0.75), ctx),
      note: 'Lavoro accorciato: la settimana scorsa sono saltate due sedute. Quelle perse non si recuperano.',
    };
  }
  return { next, note };
}

/** Nessuna seduta deve superare il lungo possibile, né quello della sua settimana. */
function capped(next, limit, ctx) {
  if (isLong(next.type) || next.type === 'test_cooper' || FIXED_TYPES.includes(next.type)) {
    return next;
  }
  if (buildWorkout(next, ctx).km <= limit * 1.05) return next;
  if (isQuality(next.type)) return fitQuality(next, limit, ctx);
  return easyWithin(next.params.min, limit, ctx, next.type === 'strides' ? next.params.n : 0);
}

function apply(session, { next, note, paused }, ctx) {
  const built = buildWorkout(next, contextFor(session, ctx));
  Object.assign(session, next, { note, km: built.km, min: built.minutes });
  if (paused && session.status === 'todo') session.status = 'paused';
}

/**
 * Ricalcola le sedute di una settimana: prima il lungo, poi le altre, che non devono superarlo.
 * @returns il nuovo lungo più lungo "nelle gambe" e le note delle sedute vicine
 */
function adaptWeek(week, matches, state) {
  const notes = [];
  let { chain } = state;
  let weekLong = 0;
  const longFirst = [...week.sessions].sort(
    (a, b) => Number(isLong(b.planned.type)) - Number(isLong(a.planned.type)),
  );
  for (const session of longFirst) {
    const run = matches.get(session.id);
    if (!settle(session, run, state.today)) {
      if (isLong(session.type)) weekLong = Math.max(run?.km || 0, session.km);
      continue;
    }
    const change = correct(session, { ...state, chain });
    // Un lungo saltato o sospeso non è nelle gambe: non fa da base a quelli dopo.
    if (isLong(change.next.type) && !change.paused && session.status !== 'skipped') {
      weekLong = change.next.params.km;
      chain = Math.max(chain, weekLong);
    }
    const limit = Math.max(3.5, weekLong ? Math.min(weekLong, chain) : chain);
    change.next = capped(change.next, limit, state.ctx);
    apply(session, change, state.ctx);
    if (change.note && daysBetween(state.today, session.date) <= 7) notes.push(change.note);
  }
  return { chain, notes };
}

/**
 * @param {object} plan piano generato (viene modificato)
 * @param {object} data `runs`, `today`, `ctx` (ritmi), `episodes` (dolori e malattie)
 * @returns {string[]} le novità da raccontare
 */
export function adaptPlan(plan, { runs, today, ctx, episodes = [] }) {
  if (plan.kind !== 'half') return markPast(plan, { runs, today, episodes });
  const sessions = plan.weeks.flatMap((week) => week.sessions);
  const data = { sessions, runs, today, ctx, episodes };
  // Una corsa del giorno prima vale se la distanza assomiglia: dopo aver adattato le distanze
  // si ricontrolla, così il risultato non cambia alla riapertura dell'app.
  let { matches } = matchRuns(sessions, runs);
  let reasons = adaptWith(plan, matches, data);
  for (let pass = 0; pass < 3; pass++) {
    const again = matchRuns(sessions, runs).matches;
    if (sameMatches(matches, again)) break;
    matches = again;
    reasons = adaptWith(plan, matches, data);
  }

  return announce(plan, reasons, today);
}

const sameMatches = (a, b) =>
  a.size === b.size && [...a].every(([id, run]) => b.get(id)?.id === run.id);

/** Un giro di correzioni con le corse già collegate; restituisce le novità da raccontare. */
function adaptWith(plan, matches, { sessions, runs, today, ctx, episodes }) {
  const missedRecently = sessions.filter(
    (s) =>
      s.date < today &&
      daysBetween(s.date, today) <= 7 &&
      !matches.has(s.id) &&
      !s.tested &&
      !s.blocked,
  ).length;

  const logged = longestIn(runs, addDays(today, -30), today);
  const fresh = daysBetween(plan.createdAt, today) <= 30;
  const state = {
    today,
    ctx,
    missedRecently,
    episodes,
    pain: unansweredPain(runs, today, episodes),
    pause: breakState({ plan, runs, today }),
    // La "catena" del lungo: ogni passo parte da quello che c'è già nelle gambe.
    chain: Math.max(logged, fresh ? plan.baselineKm : 0) || plan.baselineKm * 0.7,
  };

  plan.raceRisk = raceAtRisk({ plan, today, pause: state.pause });
  const reasons = new Set();
  for (const week of plan.weeks) {
    const { chain, notes } = adaptWeek(week, matches, state);
    state.chain = chain;
    notes.forEach((note) => reasons.add(note));
  }
  return reasons;
}

/** Il dolore di una corsa conta finché non è stato aggiornato con un controllo. */
function unansweredPain(runs, today, episodes) {
  const pain = activePain(runs, today);
  const answered = episodes.some((e) => e.kind === 'pain' && lastCheck(e).date >= pain?.date);
  return pain && !answered ? pain : null;
}

/** Per l'avvio corsa e cammino bastano fatte, saltate e le soste per dolore o malattia. */
function markPast(plan, { runs, today, episodes }) {
  const sessions = plan.weeks.flatMap((week) => week.sessions);
  const { matches } = matchRuns(sessions, runs);
  const pain = unansweredPain(runs, today, episodes);
  for (const session of sessions) {
    if (!settle(session, matches.get(session.id), today)) continue;
    const limit = limitFor(session.date, { episodes, pain, today });
    const stop = limit && limit.mode !== 'nospeed';
    if (stop && session.status === 'todo') session.status = 'paused';
    session.note = stop ? limit.note : null;
  }
  return [];
}

/* ---------- La scelta di oggi ---------- */

const CHOSEN_NOTE = 'Versione ridotta, scelta da te.';

/**
 * Sostituisce la seduta di oggi con una versione scelta da te, ricordando com'era.
 * @param {{type: string, params: object}} next la versione nuova
 * @param {object} extra `note` e `adjust` (ritmi spostati, corsa a sensazione, consigli)
 */
export function changeToday(session, next, ctx, { note = CHOSEN_NOTE, adjust = null } = {}) {
  const full = session.light ? session.full : session.planned;
  const planned = { type: next.type, params: next.params };
  const built = buildWorkout(planned, contextFor({ adjust }, ctx));
  Object.assign(session, planned, {
    km: built.km,
    min: built.minutes,
    note,
    lightNote: note,
    adjust,
    // La scelta di oggi non va cancellata dal ricalcolo.
    planned,
    full,
    light: true,
  });
}

export const lightenToday = (session, ctx) =>
  changeToday(session, shorten(session, 0.67, ctx), ctx);

/** Ci ho ripensato: torna la seduta intera. */
export function restoreFull(session, ctx) {
  if (!session.light || !session.full) return;
  const { type, params } = session.full;
  const built = buildWorkout({ type, params }, ctx);
  Object.assign(session, {
    type,
    params,
    planned: session.full,
    km: built.km,
    min: built.minutes,
    note: null,
  });
  delete session.full;
  delete session.light;
  delete session.lightNote;
  delete session.adjust;
}
