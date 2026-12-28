/**
 * Il piano si corregge su quello che succede davvero: corse saltate, pause, dolori.
 *
 * Ogni seduta conserva com'era stata pensata (`planned`). Le correzioni si ricalcolano
 * sempre da lì, quindi richiamare questa funzione più volte non le somma.
 */
import { addDays, daysBetween } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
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

/** Sedute che il ricalcolo non tocca. */
const FIXED_TYPES = ['test_easy', 'race', 'runwalk'];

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
  for (const session of sessions) {
    if (matches.has(session.id)) continue;
    const run = free().find((r) => r.date === session.date);
    if (run) assign(session, run);
  }
  // Fatta il giorno prima o quello dopo: vale se la distanza assomiglia.
  for (const session of sessions) {
    if (matches.has(session.id)) continue;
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

/** Corsa facile al posto di un lavoro. */
const asEasy = (minutes, ctx) => easyWithin(minutes, 99, ctx);

/** Lavori veloci e test al massimo: le prime cose da togliere quando qualcosa non va. */
const isSpeed = (type) => isQuality(type) || type === 'test_cooper';

/** Segna fatta o saltata; `true` se la seduta è ancora da fare. */
function settle(session, run, today) {
  session.runId = run?.id;
  if (run || session.tested) session.status = 'done';
  else if (session.status !== 'skipped') session.status = session.date < today ? 'missed' : 'todo';
  return !run && !session.tested && session.date >= today;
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

function forPain(next, pain, ctx) {
  if (pain.grade === 'stop') {
    return {
      next,
      paused: true,
      note: 'Corsa sospesa: hai segnato un dolore forte o presente anche a riposo. Fatti vedere da un medico o un fisioterapista prima di riprendere.',
    };
  }
  let lighter = next;
  if (isSpeed(next.type)) lighter = asEasy(30, ctx);
  else if (isLong(next.type)) lighter = fitLong(next, Math.max(3, floorHalf(next.params.km * 0.7)));
  return {
    next: lighter,
    note: 'Alleggerito per il dolore che hai segnato. Se cambia il tuo modo di correre o non migliora, fermati e fatti controllare.',
  };
}

function forPause(next, pause, ctx) {
  let lighter = next;
  if (isLong(next.type)) {
    lighter = fitLong(next, Math.max(3, floorHalf(next.params.km * pause.factor)));
  } else if (isSpeed(next.type)) {
    lighter = asEasy(30, ctx);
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
function correct(session, { chain, pain, pause, missedRecently, ctx, today }) {
  let next = { type: session.planned.type, params: { ...session.planned.params } };
  let note = session.light ? 'Versione ridotta, scelta da te.' : null;
  if (FIXED_TYPES.includes(next.type)) return { next, note };
  if (isLong(next.type)) {
    const limited = limitLong(next, chain);
    next = limited.next;
    note = limited.note || note;
  }
  if (pain && pain.grade !== 'watch' && daysBetween(pain.date, session.date) <= 7) {
    return forPain(next, pain, ctx);
  }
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
  const built = buildWorkout(next, ctx);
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
    if (isLong(change.next.type) && !change.paused) {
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
 * @param {object} data `runs`, `today`, `ctx` (ritmi)
 * @returns {string[]} le novità da raccontare
 */
export function adaptPlan(plan, { runs, today, ctx }) {
  if (plan.kind !== 'half') return markPast(plan, runs, today);
  const sessions = plan.weeks.flatMap((week) => week.sessions);
  const { matches } = matchRuns(sessions, runs);
  const missedRecently = sessions.filter(
    (s) => s.date < today && daysBetween(s.date, today) <= 7 && !matches.has(s.id) && !s.tested,
  ).length;

  const logged = longestIn(runs, addDays(today, -30), today);
  const fresh = daysBetween(plan.createdAt, today) <= 30;
  const state = {
    today,
    ctx,
    missedRecently,
    pain: activePain(runs, today),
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

  return announce(plan, reasons, today);
}

/** Per l'avvio corsa e cammino basta segnare fatte e saltate. */
function markPast(plan, runs, today) {
  const sessions = plan.weeks.flatMap((week) => week.sessions);
  const { matches } = matchRuns(sessions, runs);
  for (const session of sessions) {
    const run = matches.get(session.id);
    session.runId = run?.id;
    if (run) {
      session.status = 'done';
    } else if (session.status !== 'skipped') {
      session.status = session.date < today ? 'missed' : 'todo';
    }
  }
  return [];
}

/* ---------- Com'è la giornata ---------- */

export const READINESS_QUESTIONS = [
  { key: 'sleep', text: 'Ho dormito poco o male' },
  { key: 'tired', text: 'Sono più stanco del solito' },
  { key: 'sore', text: 'Ho le gambe ancora dure' },
  { key: 'cold', text: 'Ho un raffreddore leggero (solo naso e gola)' },
  { key: 'fever', text: 'Ho febbre, tosse di petto o sto male' },
  { key: 'pain', text: 'Ho un dolore che sento già camminando' },
];

/** Decide se fare la seduta com'è, alleggerirla o riposare. */
export function readiness(answers) {
  if (answers.fever) {
    return {
      action: 'rest',
      title: 'Oggi riposo',
      text: 'Con febbre o sintomi di petto non si corre. Riprendi quando stai bene da almeno un giorno intero, ripartendo facile.',
    };
  }
  if (answers.pain) {
    return {
      action: 'rest',
      title: 'Oggi non correre',
      text: 'Un dolore che senti già camminando non si allena. Se resta più di qualche giorno, o è su un punto preciso dell’osso, fatti vedere.',
    };
  }
  const load = ['sleep', 'tired', 'sore', 'cold'].filter((key) => answers[key]).length;
  if (load >= 2) {
    return {
      action: 'easier',
      title: 'Meglio alleggerire',
      text: 'Oggi fai la versione ridotta: conta di più arrivare bene a domani che spuntare la casella.',
    };
  }
  if (load === 1) {
    return {
      action: 'ok',
      title: 'Si può fare',
      text: 'Parti tranquillo e dopo 10 minuti decidi: se va peggio, passa alla versione ridotta.',
    };
  }
  return {
    action: 'ok',
    title: 'Via libera',
    text: 'Nessun segnale contrario: fai la scheda come è scritta.',
  };
}

/** La versione leggera di una seduta di oggi. */
export function easierVersion(session, ctx) {
  if (isSpeed(session.type)) return easyWithin(30, Math.max(3.5, session.km), ctx);
  if (isLong(session.type)) {
    return fitLong(session, Math.max(3, floorHalf(session.params.km * 0.67)));
  }
  if (session.params.min) {
    return easyWithin(Math.max(20, Math.round((session.params.min * 0.66) / 5) * 5), 99, ctx);
  }
  return { type: session.type, params: session.params };
}

export function lightenToday(session, ctx) {
  const next = easierVersion(session, ctx);
  const built = buildWorkout(next, ctx);
  const full = session.light ? session.full : session.planned;
  Object.assign(session, next, {
    km: built.km,
    min: built.minutes,
    note: 'Versione ridotta, scelta da te.',
    // La scelta di oggi non va cancellata dal ricalcolo.
    planned: next,
    full,
    light: true,
  });
}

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
}
