/**
 * La forza per chi corre: che cosa fare, in quali giorni e come cambia lungo la preparazione.
 *
 * Quello che la ricerca sostiene: carichi pesanti (e un po' di salti) migliorano l'economia di
 * corsa. Quello che non sostiene con certezza: che da soli prevengano gli infortuni.
 */
import { addDays, daysBetween, weekdayOf } from '../utils/dates.js';
import { isLong, isQuality } from './sizing.js';

/** Nei giorni appena prima della gara le gambe si lasciano stare. */
const QUIET_DAYS_BEFORE_RACE = 4;
/** Prima di caricare sul serio servono alcune settimane sui movimenti. */
const LEARNING_DAYS = 21;

const ex = (name, sets, note = '') => ({ name, sets, note });

const STAGES = {
  foundation: {
    name: 'Fondamenta',
    goal: 'Imparare i movimenti e abituare tendini e muscoli. Si chiude ogni serie con 3 ripetizioni di margine.',
    gym: {
      minutes: 35,
      exercises: [
        ex('Squat o pressa', '3 × 8'),
        ex('Stacco rumeno', '3 × 8', 'Schiena lunga, il bilanciere sfiora le gambe.'),
        ex('Affondo bulgaro', '2 × 8 per gamba'),
        ex('Polpacci, ginocchio teso', '3 × 12', 'Sali in 1 secondo, scendi in 3.'),
        ex('Polpacci, ginocchio piegato', '2 × 15'),
        ex('Plank laterale', '2 × 30″ per lato'),
      ],
    },
    home: {
      minutes: 25,
      exercises: [
        ex(
          'Squat a una gamba su una sedia',
          '3 × 8 per gamba',
          'Scendi fino a sfiorarla, senza sederti.',
        ),
        ex('Ponte per i glutei a una gamba', '3 × 10 per gamba'),
        ex('Affondo all’indietro', '2 × 10 per gamba'),
        ex('Polpacci su un gradino, una gamba', '3 × 12', 'Sali in 1 secondo, scendi in 3.'),
        ex('Polpacci a ginocchio piegato', '2 × 15'),
        ex('Plank laterale', '2 × 30″ per lato'),
      ],
    },
  },
  heavy: {
    name: 'Carichi veri',
    goal: 'La fase che rende di più: pesi alti e poche ripetizioni, al massimo con 1 o 2 di margine. Tecnica prima del peso.',
    gym: {
      minutes: 45,
      exercises: [
        ex('Squat o pressa', '4 × 5', 'Pesante: aumenta di poco quando le 4 serie vengono pulite.'),
        ex('Stacco rumeno', '3 × 6'),
        ex('Affondo bulgaro', '3 × 6 per gamba'),
        ex('Polpacci in piedi', '4 × 8', 'Carico alto.'),
        ex('Polpacci da seduto', '3 × 12'),
        ex('Saltelli sul posto a gambe tese', '3 × 20', 'Rimbalzi bassi e rapidi.'),
        ex('Salto su un gradino basso', '3 × 5', 'Atterra morbido, scendi camminando.'),
        ex('Plank laterale', '2 × 40″ per lato'),
      ],
    },
    home: {
      minutes: 35,
      exercises: [
        ex('Affondo bulgaro con zaino', '4 × 8 per gamba', 'Zaino pieno di bottiglie o libri.'),
        ex('Ponte a una gamba con peso', '3 × 10 per gamba'),
        ex('Squat a una gamba su una sedia', '3 × 8 per gamba'),
        ex('Polpacci su un gradino con zaino', '4 × 10 per gamba'),
        ex('Saltelli sul posto a gambe tese', '3 × 20', 'Rimbalzi bassi e rapidi.'),
        ex('Balzi da una gamba all’altra', '3 × 10'),
        ex('Plank laterale', '2 × 40″ per lato'),
      ],
    },
  },
  maintain: {
    name: 'Mantenimento',
    goal: 'La corsa ora conta di più: poche serie, carico alto, niente stanchezza che resta.',
    gym: {
      minutes: 30,
      exercises: [
        ex('Squat o pressa', '2 × 5', 'Stesso carico della fase precedente.'),
        ex('Stacco rumeno', '2 × 6'),
        ex('Affondo bulgaro', '2 × 6 per gamba'),
        ex('Polpacci in piedi', '3 × 8'),
        ex('Saltelli sul posto a gambe tese', '3 × 20'),
        ex('Plank laterale', '2 × 30″ per lato'),
      ],
    },
    home: {
      minutes: 25,
      exercises: [
        ex('Affondo bulgaro con zaino', '2 × 8 per gamba'),
        ex('Ponte a una gamba con peso', '2 × 10 per gamba'),
        ex('Polpacci su un gradino con zaino', '3 × 10 per gamba'),
        ex('Saltelli sul posto a gambe tese', '3 × 20'),
        ex('Plank laterale', '2 × 30″ per lato'),
      ],
    },
  },
  light: {
    name: 'Richiamo leggero',
    goal: 'Ricordare il movimento senza stancare: metà serie, carico solito, niente salti.',
    gym: {
      minutes: 15,
      exercises: [
        ex('Squat o pressa', '2 × 4', 'Senza avvicinarti al limite.'),
        ex('Stacco rumeno', '1 × 6'),
        ex('Polpacci in piedi', '2 × 10'),
        ex('Plank laterale', '1 × 30″ per lato'),
      ],
    },
    home: {
      minutes: 15,
      exercises: [
        ex('Affondo all’indietro', '2 × 6 per gamba'),
        ex('Ponte per i glutei a una gamba', '1 × 10 per gamba'),
        ex('Polpacci su un gradino', '2 × 10 per gamba'),
        ex('Plank laterale', '1 × 30″ per lato'),
      ],
    },
  },
};

/** Per chi il giorno di gambe lo fa già: si aggiunge solo quello che spesso manca. */
const ADDON = {
  minutes: 15,
  exercises: [
    ex('Polpacci in piedi', '3 × 8', 'Carico alto.'),
    ex('Polpacci da seduto', '2 × 15'),
    ex('Saltelli sul posto a gambe tese', '3 × 20'),
    ex('Plank laterale', '2 × 30″ per lato'),
  ],
};

export const STRENGTH_RULES = [
  'Prima 5 minuti di riscaldamento e due serie leggere del primo esercizio.',
  'Recupera 2–3 minuti nelle serie pesanti: non è un circuito.',
  'Mai il giorno prima del lungo o di un lavoro veloce.',
  'Indolenzimento sì, dolore no: se un esercizio fa male, toglilo.',
];

const STAGE_OF_PHASE = {
  runwalk: 'foundation',
  base: 'foundation',
  build: 'heavy',
  specific: 'maintain',
  taper: 'light',
  recovery: 'foundation',
};

export function stageFor(week, planCreatedAt) {
  const stage = STAGE_OF_PHASE[week.phase];
  const tooSoon = stage === 'heavy' && daysBetween(planCreatedAt, week.start) < LEARNING_DAYS;
  return tooSoon ? 'foundation' : stage;
}

const isDemanding = (session) =>
  session.type === 'race' ||
  session.type === 'test_cooper' ||
  isLong(session.type) ||
  isQuality(session.type);

/** Voto di un giorno: meglio dopo un lavoro veloce (giorno duro con duro) o in un giorno libero. */
function score(date, sessions) {
  const today = sessions.filter((s) => s.date === date);
  if (today.some((s) => isLong(s.type) || s.type === 'race')) return 0;
  const tomorrow = addDays(date, 1);
  if (sessions.some((s) => s.date === tomorrow && isDemanding(s))) return 0;
  if (today.some((s) => isQuality(s.type))) return 3;
  return today.length ? 1 : 2;
}

function pickDays(dates, sessions, count) {
  const ranked = dates
    .map((date) => ({ date, value: score(date, sessions) }))
    .filter((day) => day.value > 0)
    .sort((a, b) => b.value - a.value || a.date.localeCompare(b.date));
  const picked = [];
  for (const { date } of ranked) {
    if (picked.length >= count) break;
    if (picked.every((other) => Math.abs(daysBetween(other, date)) >= 2)) picked.push(date);
  }
  return picked.sort((a, b) => a.localeCompare(b));
}

/**
 * I giorni di forza di una settimana del piano.
 * @param {object} week settimana del piano
 * @param {{profile: object, injured: boolean, plan: object}} input
 * @returns {Array<{date: string, stage: string, addon: boolean, deload: boolean}>}
 */
export function strengthDays(week, { profile, injured, plan }) {
  if (injured || week.recovery === 1) return [];
  const sessions = plan.weeks.flatMap((w) => w.sessions);
  const race = plan.raceDate;
  const nearRace = (date) => {
    const left = race ? daysBetween(date, race) : null;
    return left != null && left >= 0 && left <= QUIET_DAYS_BEFORE_RACE;
  };
  const allowed = Array.from({ length: 7 }, (_, i) => addDays(week.start, i)).filter(
    (date) => date >= plan.startDate && !nearRace(date) && !(week.phase === 'taper' && date > race),
  );
  const stage = stageFor(week, plan.createdAt);
  const count = stage === 'light' || week.recovery ? 1 : 2;
  const legDays = profile.legDays || [];
  const addon = legDays.length > 0;
  const dates = addon
    ? allowed.filter((date) => legDays.includes(weekdayOf(date))).slice(0, count)
    : pickDays(allowed, sessions, count);
  return dates.map((date) => ({ date, stage, addon, deload: Boolean(week.deload) }));
}

const JUMPS = /salt|balz/i;

/**
 * La seduta di un giorno di forza.
 * @param {{stage: string, addon: boolean, deload: boolean}} day
 * @param {{place?: 'gym'|'home', gentle?: boolean, noJumps?: boolean}} options
 *   `gentle`: in attesa del via libera del medico; `noJumps`: c'è un dolore aperto
 */
export function strengthSession(day, { place = 'gym', gentle = false, noJumps = false } = {}) {
  const stage = STAGES[day.stage];
  const notes = [];
  if (day.addon) {
    notes.push('Il resto lo fa la tua scheda gambe: questi esercizi si aggiungono alla fine.');
    if (day.stage === 'light') {
      notes.push('Questa settimana dimezza anche la scheda gambe, senza arrivare al limite.');
    }
  }
  if (day.deload) notes.push('Settimana leggera: una serie in meno per ogni esercizio.');
  if (gentle) {
    notes.push(
      'Finché il medico non ti ha dato l’ok: a corpo libero, con calma, senza trattenere il respiro.',
    );
  }
  if (noJumps) {
    notes.push('Con un dolore aperto ho tolto i salti. Se un esercizio lo risveglia, saltalo.');
  }
  const content = day.addon && !gentle ? ADDON : stage[gentle || place === 'home' ? 'home' : 'gym'];
  const gentleStage = gentle ? STAGES.foundation.home : null;
  const { minutes, exercises } = gentleStage || content;
  return {
    name: day.addon ? 'Forza: aggiunta per chi corre' : `Forza: ${stage.name.toLowerCase()}`,
    goal: day.addon
      ? 'Polpacci, rimbalzo e fianchi: quello che la corsa chiede e che spesso in palestra manca.'
      : stage.goal,
    minutes,
    exercises: noJumps ? exercises.filter((e) => !JUMPS.test(e.name)) : exercises,
    notes,
  };
}

/** Per la pagina Schede: le fasi nell'ordine in cui arrivano. */
export const STRENGTH_STAGES = Object.entries(STAGES).map(([key, stage]) => ({ key, ...stage }));
