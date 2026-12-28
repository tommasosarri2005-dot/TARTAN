/**
 * "Prima di uscire": le poche cose che contano per la seduta di oggi o di domani, ricavate
 * da quello che l'app sa di te. Ogni voce nasce da un dato: se il dato manca, la voce non c'è.
 */
import { areaById, guessArea } from '../data/body.js';
import { addDays, daysBetween, weekdayOf } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { SHOE_WORN_KM } from './status.js';
import { isLong, isQuality } from './sizing.js';

/** Più di così non si leggono prima di uscire. */
const MAX_ITEMS = 4;
const FUEL_FROM_MINUTES = 75;
const GEL_CARBS = 25;

const item = (priority, title, text) => ({ priority, title, text });
const lastBefore = (runs, date) => runs.filter((run) => run.date < date).at(-1);

function heartMeds({ profile }) {
  if (!profile?.hrMeds) return null;
  return item(90, 'Il cuore non fa testo', 'Con i tuoi farmaci regolati sul fiato e sulla fatica.');
}

function recentPain({ runs, date }) {
  const last = runs.filter((r) => r.date < date && daysBetween(r.date, date) <= 10).at(-1);
  if (!last?.pain?.level) return null;
  const area = areaById(last.pain.area || guessArea(last.pain.where));
  const where = area.id === 'other' ? 'il punto che ti dava fastidio' : area.short;
  return item(
    95,
    `Occhio: ${where}`,
    'Nei primi dieci minuti ascoltalo. Se compare e cresce, torna a casa camminando.',
  );
}

function breakBefore({ runs, date }) {
  const last = lastBefore(runs, date);
  if (!last) return null;
  const days = daysBetween(last.date, date);
  if (days < 10) return null;
  return item(
    85,
    `Sono ${days} giorni che non corri`,
    'Parti molto piano: il fiato torna presto, tendini e polpacci ci mettono di più.',
  );
}

/** Che cosa hai fatto ieri, tra corse, palestra e partite. */
function yesterday({ profile, runs, date, today }) {
  const day = addDays(date, -1);
  const hard = runs.find((r) => r.date === day && (r.rpe >= 7 || r.km >= 14));
  if (hard) {
    return item(
      75,
      'Ieri è stata dura',
      'Riscaldati con calma e, se le gambe non girano dopo dieci minuti, resta facile.',
    );
  }
  // Di domani conosciamo solo le abitudini.
  const when = day === today ? 'Oggi' : 'Ieri';
  const weekday = weekdayOf(day);
  if (profile?.legDays?.includes(weekday)) {
    return item(55, `${when}: giorno di gambe`, 'Metti in conto gambe più dure del solito.');
  }
  if (profile?.matchDays?.includes(weekday)) {
    return item(
      55,
      `${when}: giorno di partita`,
      'Scatti e cambi di direzione restano nelle gambe: parti tranquillo.',
    );
  }
  return null;
}

function fuel({ workout, sweatRate }) {
  if (workout.minutes < FUEL_FROM_MINUTES) return null;
  const hours = (workout.minutes - 40) / 60;
  const gels = Math.max(1, Math.round((hours * 40) / GEL_CARBS));
  const drink = sweatRate
    ? `Acqua: circa ${String(Math.round(sweatRate * 7) / 10).replace('.', ',')} litri l’ora, da quanto sudi.`
    : 'Acqua secondo la sete, da prendere a piccoli sorsi.';
  return item(
    80,
    'Porta da mangiare',
    `Sono ${workout.minutes} minuti: circa ${gels} gel (o l’equivalente), il primo dopo 40 minuti. ${drink}`,
  );
}

/** La stagione dice che cosa aspettarsi fuori. */
function season({ date }) {
  const month = Number(date.slice(5, 7));
  if (month >= 6 && month <= 8) {
    return item(
      45,
      'Caldo',
      'Corri la mattina presto o la sera, porta acqua e accetta ritmi più lenti.',
    );
  }
  if (month === 12 || month <= 2) {
    return item(
      40,
      'Freddo e poca luce',
      'Strati leggeri, guanti, qualcosa di riflettente. Occhio a ghiaccio e foglie bagnate.',
    );
  }
  return null;
}

function wornShoes({ runs, shoes, date }) {
  const last = lastBefore(runs, date);
  const shoe = shoes.find((s) => s.id === last?.shoeId);
  if (!shoe) return null;
  const total =
    (shoe.startKm || 0) +
    runs.filter((run) => run.shoeId === shoe.id).reduce((sum, run) => sum + run.km, 0);
  if (total < SHOE_WORN_KM) return null;
  return item(
    30,
    `${shoe.name}: ${formatKm(total, 0)} km`,
    'Guarda suola e ammortizzazione. Se hai un paio più nuovo, usa quello per i lunghi.',
  );
}

/** Il primo lavoro di un certo tipo merita due righe in più. */
const FIRST_TIME = {
  fartlek: 'Gioca con i ritmi: i tratti veloci sono allegri, non al massimo.',
  threshold: 'Il ritmo giusto è “duro ma regolare”: riesci a dire due o tre parole, non una frase.',
  intervals:
    'Parti dalla ripetizione più lenta: se l’ultima è veloce quanto la prima è andata bene.',
  hills: 'Conta la fatica, non il ritmo. Si scende camminando, con calma.',
  race_pace: 'È il ritmo che vuoi in gara: imparalo a sensazione, non solo sull’orologio.',
  long: 'Il ritmo è lentissimo apposta. L’obiettivo è stare in movimento, non fare il tempo.',
  long_prog: 'La parte forte arriva solo alla fine: prima risparmiati.',
};

function firstTime({ session, history }) {
  const tip = FIRST_TIME[session.type];
  const done = history.some((s) => s.type === session.type && s.status === 'done');
  return tip && !done ? item(60, 'La prima volta', tip) : null;
}

/** L'errore dell'ultima uscita simile, per non ripeterlo. */
function lastStart({ session, runs, date }) {
  if (!isLong(session.type) && !isQuality(session.type) && session.type !== 'easy') return null;
  const last = lastBefore(runs, date);
  const splits = (last?.splits || []).filter((s) => s.km > 0.95);
  if (splits.length < 4) return null;
  const rest = splits.slice(1);
  const average = rest.reduce((sum, s) => sum + s.sec, 0) / rest.reduce((sum, s) => sum + s.km, 0);
  if (splits[0].sec / splits[0].km >= average * 0.93) return null;
  return item(
    65,
    'L’ultima volta sei partito forte',
    'Oggi fai il primo chilometro come il più lento di tutti.',
  );
}

function raceWeek({ raceDate, date }) {
  if (!raceDate) return null;
  const days = daysBetween(date, raceDate);
  if (days <= 0 || days > 6) return null;
  return item(
    88,
    'Settimana della gara',
    'Niente di nuovo: scarpe, cibo e vestiti già provati. La forma c’è, non va dimostrata oggi.',
  );
}

function warmLonger({ profile, session }) {
  if (!(profile?.age >= 45) || !isQuality(session.type)) return null;
  return item(
    35,
    'Riscaldamento lungo',
    'Prenditi cinque minuti in più prima dei tratti veloci: muscoli e tendini lo chiedono.',
  );
}

const BUILDERS = [
  heartMeds,
  recentPain,
  breakBefore,
  yesterday,
  fuel,
  season,
  wornShoes,
  firstTime,
  lastStart,
  raceWeek,
  warmLonger,
];

/** Vale solo per le sedute di oggi e di domani: più avanti le cose cambiano. */
export const needsBriefing = (session, today) =>
  (session.status || 'todo') === 'todo' &&
  session.date >= today &&
  daysBetween(today, session.date) <= 1;

/**
 * @param {object} input `session`, `workout` (la scheda calcolata), `profile`, `runs` (in ordine
 *   di data), `shoes`, `history` (tutte le sedute del piano), `raceDate`, `sweatRate`, `today`
 * @returns {Array<{title: string, text: string}>}
 */
export function briefing(input) {
  const data = { runs: [], shoes: [], history: [], ...input, date: input.session.date };
  return BUILDERS.map((build) => build(data))
    .filter(Boolean)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, MAX_ITEMS)
    .map(({ title, text }) => ({ title, text }));
}
