/**
 * Dolore e malattia tradotti in limiti sulle sedute dei prossimi giorni.
 *
 * Un limite ha un `mode`, dal più leggero al più pesante: `nospeed` (niente velocità, lungo
 * più corto), `easy` (solo facile, con un tetto di minuti), `runwalk`, `norun`.
 */
import { addDays, daysBetween } from '../utils/dates.js';
import { COMEBACK_RUNWALK, isSpeed, toEasy } from './adjust.js';
import { illnessRestriction } from './illness.js';
import { lastCheck } from './pain.js';
import { fitLong, floorHalf, isLong } from './sizing.js';
import { buildWorkout } from './workouts.js';

const RANK = { nospeed: 1, easy: 2, runwalk: 3, norun: 4 };
/** Oltre questo orizzonte non si può sapere come starai: il piano resta quello di sempre. */
const PAIN_HORIZON = 10;
const SICK_HORIZON = 7;
/** Un dolore di cui non si sa più niente da tre settimane non blocca più il piano. */
export const STALE_DAYS = 21;

const BY_STEP = [
  { mode: 'norun' },
  { mode: 'norun' },
  { mode: 'runwalk' },
  { mode: 'easy', maxMin: 20 },
  { mode: 'easy', maxMin: 40 },
  { mode: 'nospeed', longFactor: 0.7 },
];

export const isStale = (episode, today) => daysBetween(lastCheck(episode).date, today) > STALE_DAYS;

const PAIN_NOTES = {
  norun:
    'Corsa sospesa per il dolore che hai segnato. Aggiorna come va: quando migliora preparo il rientro.',
  runwalk: 'Rientro dal dolore: corsa e cammino. Se lo senti crescere, fermati.',
  easy: 'Rientro dal dolore: solo corsa facile e breve, in piano.',
  nospeed: 'Ancora un po’ di prudenza per il dolore: niente velocità e lungo più corto.',
};

function painRestriction(episode, date, today) {
  if (episode.closed && date >= episode.closed) return null;
  if (date < episode.opened || isStale(episode, today)) return null;
  const rule = episode.step == null ? null : BY_STEP[episode.step];
  if (!rule || daysBetween(today, date) > PAIN_HORIZON) return null;
  return { ...rule, note: PAIN_NOTES[rule.mode] };
}

function sickRestriction(episode, date, today) {
  if (!episode.recovered && daysBetween(today, date) > SICK_HORIZON) return null;
  return illnessRestriction(episode, date);
}

/** Il più severo tra più limiti; a parità di tipo vale il tetto più basso. */
export function strongest(list) {
  return list.filter(Boolean).reduce((best, item) => {
    if (!best || RANK[item.mode] > RANK[best.mode]) return item;
    if (item.mode === best.mode && (item.maxMin || 999) < (best.maxMin || 999)) return item;
    return best;
  }, null);
}

export const restrictionOn = (date, { episodes = [], today }) =>
  strongest(
    episodes.map((episode) =>
      episode.kind === 'illness'
        ? sickRestriction(episode, date, today)
        : painRestriction(episode, date, today),
    ),
  );

function easyUnder(session, maxMin, ctx) {
  if (isSpeed(session.type) || isLong(session.type)) return toEasy(session, maxMin, ctx);
  const min = Math.min(session.params.min || maxMin, maxMin);
  return { type: 'easy', params: { min } };
}

function withoutSpeed(session, restriction, ctx) {
  if (isSpeed(session.type)) return toEasy(session, 30, ctx);
  if (isLong(session.type)) {
    const km = Math.max(3, floorHalf(session.params.km * (restriction.longFactor || 0.7)));
    return fitLong(session, km);
  }
  if (session.type === 'strides') return { type: 'easy', params: { min: session.params.min } };
  return session;
}

/** Il rientro corsa e cammino, mai più lungo della seduta che sostituisce (almeno 3 giri). */
function comebackWithin(session, ctx) {
  const { reps, run, walk } = COMEBACK_RUNWALK.params;
  const cycle = (run + walk) / 60;
  const around = buildWorkout(COMEBACK_RUNWALK, ctx).minutes - reps * cycle;
  const room = buildWorkout(session, ctx).minutes - around;
  const fits = Math.min(reps, Math.max(3, Math.floor(room / cycle)));
  return { type: 'runwalk', params: { reps: fits, run, walk } };
}

/**
 * La seduta com'è permessa oggi.
 * @returns {{next: object, note: string, paused?: boolean}}
 */
export function applyRestriction(session, restriction, ctx) {
  const { mode, note } = restriction;
  if (session.type === 'race') {
    return {
      next: session,
      note: 'Con quello che stai passando, parla con il medico prima di decidere se correre la gara.',
    };
  }
  const test = session.type.startsWith('test_');
  if (mode === 'norun' || (test && mode !== 'nospeed') || session.type === 'test_cooper') {
    return { next: session, note: test ? 'Il test aspetta che tu stia bene.' : note, paused: true };
  }
  if (test) return { next: session, note: null };
  if (mode === 'runwalk') return { next: comebackWithin(session, ctx), note };
  if (mode === 'easy') return { next: easyUnder(session, restriction.maxMin, ctx), note };
  return { next: withoutSpeed(session, restriction, ctx), note };
}

/** Il test di inizio percorso resta fermo finché dolore o malattia lo richiedono. */
export function pauseTests(tests, state) {
  for (const test of tests) {
    if (test.status !== 'todo' && test.status !== 'paused') continue;
    const restriction = restrictionOn(test.date, state);
    const blocked = restriction && (restriction.mode !== 'nospeed' || test.type === 'test_cooper');
    test.status = blocked ? 'paused' : 'todo';
    test.note = blocked ? 'Il test aspetta che tu stia bene.' : null;
  }
}

/** I giorni in cui conviene chiedere "come va?": dolore o malattia ancora aperti. */
export const openEpisodes = (episodes, today) =>
  episodes.filter((episode) => {
    if (episode.closed && episode.closed <= today) return false;
    if (episode.kind === 'pain') return !isStale(episode, today);
    return !episode.recovered || addDays(episode.recovered, 14) >= today;
  });
