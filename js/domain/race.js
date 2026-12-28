/**
 * Il piano del giorno di gara: a che ritmo andare, quando passare, quando mangiare.
 * Sono stime per orientarsi: comandano le sensazioni e il meteo.
 */
import { HALF_KM } from '../config.js';

export const WEATHER = [
  { key: 'cool', label: 'Fresco', range: 'sotto 13°', slow: 0 },
  { key: 'mild', label: 'Mite', range: '13–18°', slow: 0.015 },
  { key: 'warm', label: 'Caldo', range: '19–24°', slow: 0.035 },
  { key: 'hot', label: 'Molto caldo', range: '25° e oltre', slow: 0.06 },
];

/** Secondi al km in più nei primi 3 km e in meno nel finale, rispetto al ritmo centrale. */
const HOLD_BACK = 8;
const FINISH_PUSH = 3;
const START_KM = 3;
const PUSH_FROM_KM = 18;

/** Oltre questo scarto dalla stima, l'obiettivo scritto non è più un ritmo sensato da seguire. */
const GOAL_MARGIN_SEC = 60;

/**
 * Il tempo a cui puntare. Di norma è quello del ritmo mezza provato in allenamento:
 * un obiettivo molto più veloce delle prove fa partire forte e crollare.
 *
 * @param {object} data `goal`, `prediction`, `zone` (ritmo mezza del piano, [veloce, lento]),
 *   `useGoal` per seguire comunque l'obiettivo scritto
 * @returns {{seconds: number, fromGoal: boolean, tooFast: number, goalSeconds: number|null,
 *   realistic: number|null}|null} `tooFast`: minuti di scarto tra obiettivo e prove
 */
export function targetTime({ goal, prediction, zone = null, useGoal = false }) {
  const goalSeconds = goal?.aim === 'time' ? goal.targetSeconds || null : null;
  let realistic = null;
  if (zone) realistic = Math.round(((zone[0] + zone[1]) / 2) * HALF_KM);
  else if (prediction) realistic = Math.round((prediction.low + prediction.high) / 2);

  const gap = goalSeconds && prediction ? prediction.low - goalSeconds : 0;
  const tooFast = gap > GOAL_MARGIN_SEC ? Math.round(gap / 60) : 0;
  const followGoal = goalSeconds && (!tooFast || useGoal);
  const seconds = followGoal ? goalSeconds : realistic;
  if (!seconds) return null;
  return { seconds, fromGoal: Boolean(followGoal), tooFast, goalSeconds, realistic };
}

/** Ritmi per tratto: la somma fa esattamente il tempo scelto. */
export function pacing(seconds, weatherKey = 'cool') {
  const weather = WEATHER.find((w) => w.key === weatherKey) || WEATHER[0];
  const total = seconds * (1 + weather.slow);
  const tail = HALF_KM - PUSH_FROM_KM;
  const middle = (total - HOLD_BACK * START_KM + FINISH_PUSH * tail) / HALF_KM;
  const segments = [
    {
      from: 0,
      to: START_KM,
      label: 'Km 1–3',
      how: 'Trattieniti, anche se ti sembra troppo facile.',
      pace: middle + HOLD_BACK,
    },
    {
      from: START_KM,
      to: 15,
      label: 'Km 4–15',
      how: 'Ritmo regolare. Guarda il passo del chilometro intero.',
      pace: middle,
    },
    {
      from: 15,
      to: PUSH_FROM_KM,
      label: 'Km 16–18',
      how: 'Controlla come stai: se le gambe ci sono, resta lì.',
      pace: middle,
    },
    {
      from: PUSH_FROM_KM,
      to: HALF_KM,
      label: 'Km 19–arrivo',
      how: 'Adesso puoi spendere quello che hai.',
      pace: middle - FINISH_PUSH,
    },
  ];
  return { total: Math.round(total), segments };
}

/** Secondi dal via al chilometro `km`. */
export function timeAt(segments, km) {
  return segments.reduce((sum, s) => sum + Math.max(0, Math.min(km, s.to) - s.from) * s.pace, 0);
}

function kmAt(segments, seconds) {
  let left = seconds;
  for (const s of segments) {
    const span = (s.to - s.from) * s.pace;
    if (left <= span) return s.from + left / s.pace;
    left -= span;
  }
  return HALF_KM;
}

export function passages(segments) {
  return [5, 10, 15, 20, HALF_KM].map((km) => ({ km, seconds: Math.round(timeAt(segments, km)) }));
}

const FIRST_GEL_MIN = 35;
const GEL_EVERY_MIN = 30;
const GEL_UNTIL_END_MIN = 15;
const NO_GEL_UNDER_MIN = 75;

/** A che minuto e a che chilometro prendere i gel. Sotto i 75 minuti non servono. */
export function gels(segments, total) {
  if (total < NO_GEL_UNDER_MIN * 60) return [];
  const out = [];
  for (let min = FIRST_GEL_MIN; min * 60 <= total - GEL_UNTIL_END_MIN * 60; min += GEL_EVERY_MIN) {
    out.push({ min, km: Math.round(kmAt(segments, min * 60) * 2) / 2 });
  }
  return out;
}

/** Carboidrati della colazione di gara (circa 2 g per chilo, 3 ore prima). */
export const breakfastCarbs = (weight) => (weight ? Math.round((weight * 2) / 10) * 10 : null);

/**
 * Quanto sudi in un'ora, da due pesate prima e dopo una corsa.
 * @returns {number|null} litri l'ora, `null` se i numeri non stanno in piedi
 */
export function sweatRate({ before, after, drunk = 0, minutes }) {
  const valid =
    before >= 35 &&
    before <= 200 &&
    Math.abs(before - after) <= 6 &&
    minutes >= 30 &&
    minutes <= 240;
  if (!valid || !(drunk >= 0 && drunk <= 4)) return null;
  const rate = (before - after + drunk) / (minutes / 60);
  return rate > 0 && rate <= 4 ? Math.round(rate * 10) / 10 : null;
}

const item = (id, text) => ({ id, text });

export const CHECKLIST = [
  {
    when: 'Nelle settimane prima',
    items: [
      item('entry', 'Iscrizione fatta'),
      item('doctor', 'Certificato medico valido il giorno della gara'),
      item('card', 'Tessera o Runcard, se la gara le chiede'),
      item('shoes', 'Scarpe di gara già usate in almeno un lungo'),
      item('gel', 'Gel e bevanda provati in allenamento'),
    ],
  },
  {
    when: 'La sera prima',
    items: [
      item('bib', 'Pettorale e chip ritirati, spille pronte'),
      item('clothes', 'Maglia, pantaloncini e calze già usati, stesi sulla sedia'),
      item('watch', 'Orologio carico'),
      item('route', 'So dove si parte, a che ora e come ci arrivo'),
    ],
  },
  {
    when: 'La mattina',
    items: [
      item('food', 'Colazione 3 ore prima, quella già provata'),
      item('water', 'Bevo a piccoli sorsi fino a un’ora prima'),
      item('skin', 'Crema o cerotti dove di solito sfrega'),
      item('warm', 'Qualcosa da buttare via per stare caldo in griglia'),
    ],
  },
  {
    when: 'Al via e dopo',
    items: [
      item('jog', '5–10 minuti di corsetta e 2–3 allunghi'),
      item('gps', 'GPS agganciato prima di entrare in griglia'),
      item('after', 'Dopo l’arrivo: cammino, mi copro, bevo e mangio'),
    ],
  },
];
