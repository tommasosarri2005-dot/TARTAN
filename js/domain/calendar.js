/** Che cosa c'è in ogni giorno del calendario: che tipo di allenamento, fatto o in programma. */
import { addDays, weekStart } from '../utils/dates.js';

/** Le famiglie di colore. La lettera compare nel giorno: il colore da solo non basta a tutti. */
export const FAMILIES = [
  {
    id: 'easy',
    letter: 'F',
    name: 'Facile',
    types: ['easy', 'strides', 'runwalk', 'shakeout'],
    text: 'Corsa lenta, in cui riesci a parlare. È la maggior parte del piano.',
  },
  {
    id: 'long',
    letter: 'L',
    name: 'Lungo',
    types: ['long', 'long_prog', 'long_race'],
    text: 'L’uscita più lunga della settimana: insegna a durare per 21 km.',
  },
  {
    id: 'fast',
    letter: 'V',
    name: 'Veloce',
    types: ['fartlek', 'hills', 'intervals'],
    text: 'Tratti brevi e forti con recupero: fartlek, salite, ripetute.',
  },
  {
    id: 'tempo',
    letter: 'R',
    name: 'Ritmo',
    types: ['threshold', 'race_pace'],
    text: 'Tratti di diversi minuti a ritmo impegnativo ma controllato.',
  },
  {
    id: 'test',
    letter: 'T',
    name: 'Test',
    types: ['test_easy', 'test_cooper'],
    text: 'Le due prove da cui il coach capisce il tuo livello.',
  },
  {
    id: 'race',
    letter: 'G',
    name: 'Gara',
    types: ['race', 'tune_race'],
    text: 'La mezza maratona, o una gara di prova.',
  },
];

/** Una corsa fatta senza una seduta a cui agganciarla. */
export const FREE = {
  id: 'free',
  letter: 'C',
  name: 'Libera',
  types: [],
  text: 'Una corsa fatta fuori dal programma.',
};

export const familyOf = (type) => FAMILIES.find((family) => family.types.includes(type)) || FREE;

const OFF = ['missed', 'skipped', 'paused'];

export const monthStart = (iso) => `${iso.slice(0, 7)}-01`;

export function shiftMonth(iso, delta) {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)) - 1 + delta;
  const shifted = year * 12 + month;
  return `${Math.floor(shifted / 12)}-${String((shifted % 12) + 1).padStart(2, '0')}-01`;
}

/** I primi giorni dei mesi mostrati, a partire da `first`. */
export const monthsFrom = (first, count) =>
  Array.from({ length: count }, (_, index) => shiftMonth(first, index));

export const lastDayOf = (month) => addDays(shiftMonth(month, 1), -1);

/** I giorni con una corsa: il colore è quello della seduta a cui la corsa è agganciata. */
function runDaysOf(runs, sessions) {
  const bySession = new Map(sessions.filter((s) => s.runId).map((s) => [s.runId, s]));
  const days = new Map();
  for (const run of [...runs].sort((a, b) => b.km - a.km)) {
    const session = bySession.get(run.id);
    const day = days.get(run.date) || { family: FREE, done: true, off: false, km: 0 };
    if (day.family === FREE && session) day.family = familyOf(session.type);
    day.km += run.km;
    days.set(run.date, day);
  }
  return days;
}

/** I due test iniziali restano sul calendario anche quando la loro seduta non c'è più. */
export function doneTests(tests) {
  return ['easy', 'cooper']
    .filter((kind) => tests[kind]?.date)
    .map((kind) => ({ type: `test_${kind}`, ...tests[kind] }));
}

function addTests(days, tests) {
  for (const test of tests) {
    const shown = days.get(test.date);
    if (shown?.done && shown.family !== FREE) continue;
    const km = shown?.km || 0;
    days.set(test.date, { family: familyOf(test.type), done: true, off: false, km });
  }
}

/**
 * Un giorno per ogni data con qualcosa da mostrare. Se quel giorno hai corso conta la corsa;
 * altrimenti la seduta in programma (una ancora valida vince su una saltata o sospesa).
 * @returns {Map<string, {family: object, done: boolean, off: boolean, km: number}>}
 */
export function dayMap({ sessions, runs, tests = [], raceDate = null }) {
  const days = runDaysOf(runs, sessions);
  addTests(days, tests);
  const known = new Set(runs.map((run) => run.id));
  for (const session of sessions) {
    const shown = days.get(session.date);
    // Fatta un altro giorno: il colore è già sul giorno della corsa.
    if (shown?.done || (session.runId && known.has(session.runId))) continue;
    const day = {
      family: familyOf(session.type),
      done: session.status === 'done',
      off: OFF.includes(session.status),
      km: 0,
    };
    if (!shown || (shown.off && !day.off)) days.set(session.date, day);
  }
  if (raceDate && !days.has(raceDate)) {
    days.set(raceDate, { family: familyOf('race'), done: false, off: false, km: 0 });
  }
  return days;
}

/** Le settimane consecutive più lunghe con almeno un giorno di corsa. */
function longestStreak(dates) {
  const weeks = [...new Set(dates.map(weekStart))].sort();
  let best = 0;
  let current = 0;
  weeks.forEach((week, index) => {
    current = index && addDays(weeks[index - 1], 7) === week ? current + 1 : 1;
    best = Math.max(best, current);
  });
  return best;
}

export function yearStats(days, year) {
  const dates = [...days]
    .filter(([date, day]) => day.done && date.startsWith(`${year}-`))
    .map(([date]) => date);
  const perMonth = Array(12).fill(0);
  for (const date of dates) perMonth[Number(date.slice(5, 7)) - 1] += 1;
  const most = Math.max(...perMonth);
  return {
    active: dates.length,
    streak: longestStreak(dates),
    best: most ? perMonth.indexOf(most) : null,
    perMonth,
  };
}

/** L'ultimo mese in cui c'è qualcosa: oltre non ha senso andare. */
export function lastMonth(days, today) {
  const last = [...days.keys()].reduce((max, date) => (date > max ? date : max), today);
  return monthStart(last);
}

/** L'anno da aprire: quello di oggi, o il prossimo se il programma sta quasi tutto lì. */
export function defaultYear(days, today) {
  const year = Number(today.slice(0, 4));
  const ahead = (value) =>
    [...days].filter(([date, day]) => date >= today && !day.off && date.startsWith(`${value}-`))
      .length;
  return ahead(year + 1) > ahead(year) ? year + 1 : year;
}

/** Il giorno da aprire sotto un mese: oggi, o il primo in programma, o l'ultimo corso. */
export function dayToOpen(month, days, today) {
  if (monthStart(today) === month) return today;
  const inside = [...days.keys()].filter((date) => monthStart(date) === month).sort();
  if (!inside.length) return month;
  return month > today ? inside[0] : inside.at(-1);
}
