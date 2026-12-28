/**
 * Le azioni dell'app: l'unico posto che modifica i dati. Le schermate leggono e chiamano queste.
 */
import { deleteTrack, saveTrack } from './db.js';
import { adaptPlan, lightenToday, restoreFull } from './domain/adapt.js';
import { contextFor } from './domain/adjust.js';
import { closeIfOver } from './domain/illness.js';
import { applyBlocks, applyTunes, liftBlocks } from './domain/reschedule.js';
import { pauseTests, restrictionOn } from './domain/restrictions.js';
import { fitnessIndex, halfPrediction, trainingPaces } from './domain/fitness.js';
import { generatePlan, generateRunWalk, keepHistory, scheduleTests } from './domain/plan.js';
import { isSameRun, mergeRuns } from './domain/runs.js';
import { evaluateHealth } from './domain/screening.js';
import { strengthDays } from './domain/strength.js';
import { save, state } from './state.js';
import { addDays, daysBetween, today, weekStart } from './utils/dates.js';

export const health = () => evaluateHealth(state.health);

/** La prova massimale più recente, tra test dei 12 minuti e gara. */
function lastMaxEffort() {
  const { cooper, race } = state.tests;
  const efforts = [];
  if (cooper) efforts.push({ date: cooper.date, index: fitnessIndex(cooper.meters, 720) });
  if (race) efforts.push({ date: race.date, index: fitnessIndex(race.meters, race.sec) });
  return efforts.sort((a, b) => a.date.localeCompare(b.date)).at(-1) || null;
}

export function fitness() {
  const effort = lastMaxEffort();
  const easy = state.tests.easy;
  const easyPace = easy ? easy.sec / (easy.meters / 1000) : null;
  const goal = state.profile?.goal;
  const paces = trainingPaces({
    index: effort?.index ?? null,
    easyPace,
    easyRpe: easy?.rpe ?? null,
    targetSeconds: goal?.aim === 'time' ? goal.targetSeconds : null,
  });
  return { index: effort?.index ?? null, date: effort?.date, easyPace, ...paces };
}

export const paceContext = () => {
  const { zones, easyPace } = fitness();
  return { zones, easyPace };
};

/** Il profilo aggiornato con quello che si è corso davvero. */
export function currentProfile() {
  const profile = state.profile;
  if (!profile) return null;
  const now = today();
  const past = state.runs.filter((run) => run.date <= now);
  const recent = past.filter((run) => daysBetween(run.date, now) <= 28);
  if (recent.length < 4) return profile;
  const month = past.filter((run) => daysBetween(run.date, now) <= 30);
  // Da quanti giorni l'app conosce le tue corse: chi la usa da poco non ha quattro settimane.
  const known = Math.max(...past.map((run) => daysBetween(run.date, now))) + 1;
  const weeks = Math.min(28, Math.max(7, known)) / 7;
  const short = known < 21;
  const longest = Math.max(...month.map((run) => run.km), short ? profile.longestKm || 0 : 0);
  const weekly = recent.reduce((sum, run) => sum + run.km, 0) / weeks;
  return {
    ...profile,
    longestKm: Math.round(longest * 10) / 10,
    weeklyKm: Math.round(short ? Math.max(weekly, profile.weeklyKm || 0) : weekly),
    weeklyRuns: Math.round(recent.length / weeks),
    canRun30: true,
  };
}

export function prediction() {
  const { index } = fitness();
  return halfPrediction(index, currentProfile() || {});
}

/**
 * Ricollega le corse alle sedute e corregge il piano: rimette tutto al suo posto, poi le gare
 * di prova, i giorni occupati e infine dolore, malattia e carico.
 */
/** I giorni in cui risulta già una corsa. */
export const runDates = () => new Set(state.runs.map((run) => run.date));

export function refresh() {
  const now = today();
  const { plan, runs, episodes } = state;
  for (const episode of episodes) {
    if (episode.kind === 'illness') closeIfOver(episode, now);
  }
  if (plan) {
    const ctx = paceContext();
    // Gare e giorni occupati si applicano sempre partendo dalle date originali.
    liftBlocks(plan, now);
    if (plan.kind === 'half') applyTunes(plan, state.tuneRaces, now, ctx);
    applyBlocks(plan, state.blocks, now, runDates());
    adaptPlan(plan, { runs, today: now, ctx, episodes });
  }
  pauseTests(state.testSessions, { episodes, today: now });
  save();
}

const generate = (from) =>
  generatePlan({
    profile: currentProfile(),
    fitness: fitness(),
    health: health(),
    today: today(),
    from,
  });

/** Costruisce (o ricostruisce) il piano. Le settimane già fatte restano nello storico. */
export function buildPlan({ from } = {}) {
  const previous = state.plan?.kind === 'half' ? state.plan : null;
  const now = today();
  // Appena dopo una gara, la nuova preparazione aspetta la fine del recupero.
  const since = previous && daysBetween(previous.raceDate, now);
  const rest = since > 0 && since < 14 ? addDays(previous.raceDate, 15) : null;
  let result = generate(from || rest || undefined);
  if (result.error && rest && !from) result = generate();
  if (result.error) return result.error;
  state.plan = previous ? keepHistory(previous, result) : result;
  state.testSessions = [];
  state.set.seenWarning = 0;
  refresh();
  return null;
}

/** Mette in calendario i test che mancano ancora. */
export function planTests() {
  state.testSessions = scheduleTests({
    profile: state.profile,
    health: health(),
    today: today(),
  }).filter((session) => !state.tests[session.type.replace('test_', '')]);
  save();
}

/** L'avvio corsa e cammino è finito: si passa ai test e al piano per la mezza. */
export function finishRunWalk() {
  if (state.plan?.kind === 'runwalk') state.plan = null;
  state.profile.canRun30 = true;
  planTests();
}

/** Dopo le domande iniziali: avvio corsa-cammino, piano subito, oppure prima i test. */
export function startJourney({ recentRace = null } = {}) {
  state.tests = { easy: null, cooper: null, race: recentRace, history: [] };
  state.plan = null;
  state.testSessions = [];
  if (state.profile.canRun30 === false) {
    state.plan = generateRunWalk({ profile: state.profile, health: health(), today: today() });
  } else if (recentRace) {
    remember(recentRace.date);
    buildPlan();
  } else {
    planTests();
  }
  refresh();
}

function remember(date) {
  const { index } = fitness();
  if (!index) return;
  const history = state.tests.history.filter((entry) => entry.date !== date);
  state.tests.history = [...history, { date, index: Math.round(index * 10) / 10 }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export const testDone = (kind) => {
  const session = state.testSessions.find((s) => s.type === `test_${kind}`);
  return !session || session.status === 'done';
};

/**
 * Salva il risultato di un test (`easy`, `cooper`) o di una gara (`race`).
 * Quando i test previsti ci sono tutti, nasce il piano.
 * @returns {string|null} 'plan' se è stato creato il piano, 'paces' se si sono aggiornati i ritmi
 */
export function recordResult(kind, result) {
  const before = fitness().index;
  state.tests[kind] = result;
  remember(result.date);
  const session = state.testSessions.find((s) => s.type === `test_${kind}`);
  if (session) session.status = 'done';
  const planned = plannedTest(kind, result.date);
  if (planned) planned.tested = true;
  const pending = state.testSessions.some((s) => s.status !== 'done');
  let outcome = null;
  // Un piano nato senza lavori intensi si rifà quando arriva il via libera e il test.
  const replace =
    !state.plan ||
    state.plan.kind === 'runwalk' ||
    (state.plan.restricted && !health().blockHard && kind !== 'easy');
  if (!pending && state.profile && replace) {
    const lastDay = result.date > today() ? result.date : today();
    const error = buildPlan({ from: result.date >= today() ? addDays(lastDay, 1) : today() });
    outcome = error ? null : 'plan';
  } else if (state.plan) {
    if (!pending) state.testSessions = [];
    if (kind !== 'easy' || !state.testSessions.length) {
      state.plan.log.push({ date: today(), text: pacesNews(before, fitness().index) });
      outcome = 'paces';
    }
  }
  refresh();
  return outcome;
}

/** Il test in programma (di prova o di una settimana leggera) a cui il risultato risponde. */
export function plannedTest(kind, date) {
  const near = (s) => s.type === `test_${kind}` && Math.abs(daysBetween(s.date, date)) <= 6;
  return (
    state.testSessions.find((s) => s.type === `test_${kind}`) ||
    state.plan?.weeks.flatMap((week) => week.sessions).find((s) => near(s) && !s.tested) ||
    null
  );
}

function pacesNews(before, after) {
  const base = 'Ho aggiornato i ritmi di tutte le schede con il nuovo risultato';
  if (!before || !after) return `${base}.`;
  const delta = Math.round((after - before) * 10) / 10;
  if (Math.abs(delta) < 0.5) return `${base}: sei sui livelli dell’ultima prova.`;
  const [from, to] = [before, after].map((v) => String(Math.round(v * 10) / 10).replace('.', ','));
  return `${base}: l’indice di forma passa da ${from} a ${to}.`;
}

/** Segna una corsa come prova (`easy`, `cooper`, `race`) e la collega alla seduta prevista. */
export function tagTest(run, kind) {
  run.test = kind;
  if (kind === 'race') return;
  run.sessionId = plannedTest(kind, run.date)?.id || 'none';
}

let runCounter = 0;
const newRunId = () => `r${Date.now().toString(36)}${(runCounter++).toString(36)}`;

/**
 * Aggiunge le corse. Se una c'è già, tiene i dati più ricchi (il file dell'orologio batte il
 * CSV, che batte la mano) senza perdere fatica, dolore, scarpe e note.
 * @param {Array<{run: object, track?: object}>} items
 * @returns {Promise<{added: object[], updated: object[], duplicates: number}>}
 */
export async function addRuns(items) {
  const added = [];
  const updated = [];
  let duplicates = 0;
  for (const { run, track } of items) {
    const known = state.runs.find((other) => isSameRun(other, run));
    if (known) {
      const { merged, richer } = mergeRuns(known, run);
      Object.assign(known, merged);
      if (richer && track) {
        known.hasTrack = true;
        await saveTrack(known.id, track);
      }
      if (richer) updated.push(known);
      else duplicates += 1;
      continue;
    }
    const stored = { ...run, id: newRunId(), hasTrack: Boolean(track) };
    if (track) await saveTrack(stored.id, track);
    state.runs.push(stored);
    added.push(stored);
  }
  state.runs.sort((a, b) => a.date.localeCompare(b.date) || (a.start || 0) - (b.start || 0));
  refresh();
  return { added, updated, duplicates };
}

export function updateRun(id, changes) {
  const run = state.runs.find((r) => r.id === id);
  if (!run) return;
  Object.assign(run, changes);
  refresh();
}

export async function removeRun(id) {
  state.runs = state.runs.filter((run) => run.id !== id);
  await deleteTrack(id);
  refresh();
}

export const allSessions = () => [
  ...state.testSessions,
  ...(state.plan?.weeks.flatMap((week) => week.sessions) || []),
];

export const findSession = (id) => allSessions().find((session) => session.id === id) || null;

/** La seduta di oggi ancora da fare, se c'è. */
export const todaySession = () =>
  allSessions().find((session) => session.date === today() && session.status === 'todo') || null;

export function skipSession(id, skipped = true) {
  const session = findSession(id);
  if (!session) return;
  session.status = skipped ? 'skipped' : 'todo';
  refresh();
}

/** I ritmi per una seduta, con le eventuali correzioni di oggi (caldo, vento). */
export const sessionContext = (session) => contextFor(session, paceContext());

export function lightenSession(id) {
  const session = findSession(id);
  if (!session) return;
  lightenToday(session, paceContext());
  refresh();
}

export function restoreSession(id) {
  const session = findSession(id);
  if (!session) return;
  restoreFull(session, paceContext());
  refresh();
}

/** I giorni di forza della settimana che inizia il lunedì dato. */
export function strengthWeek(monday) {
  const { plan, profile } = state;
  const week = plan?.weeks.find((w) => w.start === monday);
  if (!week) return [];
  const days = strengthDays(week, { plan, profile, injured: health().injured });
  // Nei giorni in cui dolore o malattia fermano la corsa, si ferma anche la forza.
  return days.filter((day) => !stopsRunning(day.date));
}

/** Il limite che in quella data ferma la corsa (o la riduce a corsa e cammino), se c'è. */
export function stopsRunning(date) {
  const limit = restrictionOn(date, { episodes: state.episodes, today: today() });
  return limit && (limit.mode === 'norun' || limit.mode === 'runwalk') ? limit : null;
}

export const findStrengthDay = (date) =>
  strengthWeek(weekStart(date)).find((day) => day.date === date) || null;

/** Segna (o toglie) la seduta di forza di un giorno. */
export function toggleStrength(date) {
  if (state.strength[date]) delete state.strength[date];
  else state.strength[date] = true;
  save();
}

export function shoeKm(shoe) {
  return (
    (shoe.startKm || 0) +
    state.runs.filter((run) => run.shoeId === shoe.id).reduce((sum, run) => sum + run.km, 0)
  );
}

export function addShoe(name, startKm = 0) {
  const shoe = { id: `s${Date.now().toString(36)}`, name, startKm };
  state.shoes.push(shoe);
  save();
  return shoe;
}

export function removeShoe(id) {
  state.shoes = state.shoes.filter((shoe) => shoe.id !== id);
  save();
}
