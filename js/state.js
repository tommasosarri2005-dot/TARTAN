/** I dati dell'app: un solo oggetto salvato nel telefono. I percorsi GPS stanno a parte (db.js). */
import { STORAGE_KEY } from './config.js';

export function createEmptyState() {
  return {
    v: 1,
    profile: null,
    health: { answers: {}, cleared: false },
    tests: { easy: null, cooper: null, race: null, history: [] },
    testSessions: [],
    plan: null,
    runs: [],
    shoes: [],
    /** Giorni in cui la seduta di forza è stata fatta. */
    strength: {},
    /** Cose spuntate nel piano gara, per data di gara. */
    raceChecks: {},
    /** Litri persi in un'ora di corsa, se misurati. */
    sweatRate: null,
    /** "Come stai oggi?": le risposte, giorno per giorno. */
    checkins: {},
    /** Dolori e malattie, aperti e passati. */
    episodes: [],
    /** Periodi in cui non puoi correre. */
    blocks: [],
    /** Gare di prova prima della mezza. */
    tuneRaces: [],
    set: { demo: false, since: Date.now(), certificate: false, lastBackup: 0, seenWarning: 0 },
  };
}

export function withDefaults(saved) {
  const empty = createEmptyState();
  const result = saved && typeof saved === 'object' ? { ...empty, ...saved } : empty;
  result.health = { ...empty.health, ...result.health };
  result.tests = { ...empty.tests, ...result.tests };
  result.set = { ...empty.set, ...result.set };
  for (const key of ['runs', 'shoes', 'testSessions', 'episodes', 'blocks', 'tuneRaces']) {
    if (!Array.isArray(result[key])) result[key] = [];
  }
  result.strength = { ...result.strength };
  result.raceChecks = { ...result.raceChecks };
  result.checkins = { ...result.checkins };
  return result;
}

function load() {
  try {
    return withDefaults(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return createEmptyState();
  }
}

export const state = load();

let saveErrorListener = () => {};
export const onSaveError = (listener) => {
  saveErrorListener = listener;
};

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    saveErrorListener(error);
  }
}

export function replaceState(next) {
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, withDefaults(next));
  save();
}
