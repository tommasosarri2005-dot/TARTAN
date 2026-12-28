/**
 * Le cose che si vedono solo confrontando una corsa con le altre: primati, partenza troppo
 * forte, cuore più alto del solito, dolori che tornano, giornate dure di fila.
 */
import { guessArea } from '../data/body.js';
import { addDays, daysBetween, weekStart } from '../utils/dates.js';
import { formatDuration, formatKm, formatPace } from '../utils/format.js';

export const point = (priority, tone, what, why, todo) => ({ priority, tone, what, why, todo });

const paceOf = (run) => run.sec / run.km;
const before = (run, runs) => runs.filter((r) => r.id !== run.id && r.date <= run.date);

const RECORDS = [
  ['1000', 'sul chilometro'],
  ['5000', 'sui 5 km'],
  ['10000', 'sui 10 km'],
  ['21098', 'sulla mezza'],
];

/** Il primato più importante battuto in questa corsa, se ce n'è uno. */
function recordPoint({ run, runs }) {
  const old = before(run, runs);
  const beaten = RECORDS.filter(([key]) => {
    const mine = run.best?.[key];
    const others = old.map((r) => r.best?.[key]).filter(Boolean);
    return mine && others.length >= 2 && mine < Math.min(...others);
  }).at(-1);
  if (beaten) {
    const [key, label] = beaten;
    return point(
      33,
      'good',
      `Nuovo primato ${label}: ${formatDuration(run.best[key])}`,
      'È il segno che l’allenamento sta entrando.',
      'Goditelo, e domani comunque piano.',
    );
  }
  const longest = Math.max(0, ...old.map((r) => r.km));
  if (old.length < 3 || run.km < 8 || run.km <= longest) return null;
  return point(
    31,
    'good',
    `La tua corsa più lunga finora: ${formatKm(run.km)} km`,
    'Ogni nuovo lungo sposta in là il punto in cui le gambe si fanno sentire.',
    'Nei prossimi due giorni mangia e dormi bene: è lì che il corpo si adatta.',
  );
}

/** Il primo chilometro molto più veloce del resto: l'errore che rovina lunghi e gare. */
function startPoint({ run, easy }) {
  const splits = (run.splits || []).filter((s) => s.km > 0.95);
  if (!easy || splits.length < 4) return null;
  const first = splits[0].sec / splits[0].km;
  const rest = splits.slice(1);
  const average = rest.reduce((sum, s) => sum + s.sec, 0) / rest.reduce((sum, s) => sum + s.km, 0);
  if (first >= average * 0.93) return null;
  return point(
    48,
    'warn',
    `Partito forte: primo chilometro a ${formatPace(first)}, poi ${formatPace(average)}`,
    'I primi minuti servono a scaldarsi: se li tiri, paghi dopo.',
    'La prossima volta fai il primo chilometro come il più lento di tutti.',
  );
}

const hilly = (run) => run.ascent != null && run.ascent / run.km >= 15;

/** Le condizioni che spiegano un ritmo insolito. */
function conditionsPoint({ run }) {
  const conditions = run.conditions || [];
  if (conditions.includes('hot')) {
    return point(
      28,
      'info',
      'Corsa col caldo',
      'Col caldo il cuore sale e il ritmo cala: non è forma persa.',
      'Guarda la fatica, non il passo. Bevi nelle ore dopo.',
    );
  }
  if (conditions.includes('trail') || hilly(run)) {
    return point(
      22,
      'info',
      run.ascent ? `Percorso con salite: ${run.ascent} m di dislivello` : 'Percorso mosso',
      'In salita il ritmo non è confrontabile con quello in piano.',
      'Se le discese sono state tante, le cosce si faranno sentire domani o dopodomani.',
    );
  }
  if (conditions.includes('treadmill')) {
    return point(
      18,
      'info',
      'Corsa sul tapis roulant',
      'Distanza e ritmo dell’orologio al polso al coperto possono sbagliare anche di parecchio.',
      'Se il tapis segna un numero diverso, fidati di quello e correggi la corsa.',
    );
  }
  return null;
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** Stesso ritmo di sempre: il cuore è più alto (stanchezza?) o più basso (forma). */
function heartPoint({ run, runs, easy }) {
  if (!easy || !run.hr || run.conditions?.includes('hot') || hilly(run)) return null;
  const from = addDays(run.date, -42);
  const similar = before(run, runs).filter(
    (r) => r.hr && r.date >= from && !hilly(r) && Math.abs(paceOf(r) - paceOf(run)) <= 20,
  );
  if (similar.length < 3) return null;
  const usual = Math.round(median(similar.map((r) => r.hr)));
  if (run.hr <= usual - 6) {
    return point(
      29,
      'good',
      `Cuore più basso del solito: ${run.hr} contro ${usual} allo stesso ritmo`,
      'A parità di passo stai facendo meno fatica: è uno dei segni che ti stai allenando bene.',
      'Non cambiare niente, i ritmi li aggiorna il prossimo test.',
    );
  }
  if (run.hr < usual + 8) return null;
  return point(
    57,
    'warn',
    `Cuore più alto del solito: ${run.hr} contro ${usual} allo stesso ritmo`,
    'Succede con poco sonno, caldo, stress, poca acqua o quando sta arrivando un malanno.',
    'Guarda come stai domani: se resta alto anche a riposo, prendi un giorno.',
  );
}

const areaOf = (pain) => pain.area || guessArea(pain.where);

/** Lo stesso punto che torna a far male. */
function recurringPoint({ run, runs }) {
  if (!run.pain?.level) return null;
  const area = areaOf(run.pain);
  if (area === 'other') return null;
  const from = addDays(run.date, -28);
  const again = before(run, runs).filter(
    (r) => r.date >= from && r.pain?.level && areaOf(r.pain) === area,
  );
  if (!again.length) return null;
  return point(
    85,
    'warn',
    `Stesso dolore ${again.length + 1} volte in quattro settimane`,
    'Un dolore che torna nello stesso punto non sta guarendo: aspettare di solito lo allunga.',
    'Prenota un fisioterapista o un medico dello sport e portagli questo diario.',
  );
}

function backToBackPoint({ run, runs }) {
  if (!(run.rpe >= 7)) return null;
  const hard = before(run, runs).some((r) => daysBetween(r.date, run.date) === 1 && r.rpe >= 7);
  if (!hard) return null;
  return point(
    52,
    'warn',
    'Due giorni duri di fila',
    'Il corpo migliora nel recupero: due sforzi vicini si sommano invece di allenare.',
    'Domani riposo o solo una camminata.',
  );
}

function cadencePoint({ run, easy }) {
  if (!easy || !run.cadence || run.cadence >= 150 || paceOf(run) > 600) return null;
  return point(
    9,
    'info',
    `Passi lenti: ${run.cadence} al minuto`,
    'Con pochi passi lunghi ogni appoggio pesa di più. Non è una regola uguale per tutti.',
    'Prova passi un po’ più corti e frequenti per qualche minuto, senza forzare.',
  );
}

/** Un passo che a piedi non si fa: quasi sempre GPS impazzito o attività sbagliata. */
export const looksWrong = (run) => run.km >= 1 && paceOf(run) < 170;

export function oddDataPoint({ run }) {
  if (!looksWrong(run)) return null;
  return point(
    88,
    'warn',
    `Dati da controllare: media di ${formatPace(paceOf(run))}`,
    'Di solito è il GPS che ha saltato, un giro in bici o l’auto con l’orologio acceso.',
    'Se è sbagliata cancellala o correggila, altrimenti falsa statistiche e consigli.',
  );
}

const daysSince = (run, runs) => {
  const previous = before(run, runs).filter((r) => r.date < run.date);
  return previous.length
    ? daysBetween(
        previous
          .map((r) => r.date)
          .sort()
          .at(-1),
        run.date,
      )
    : null;
};

function comebackPoint({ run, runs }) {
  const days = daysSince(run, runs);
  if (days == null || days < 10) return null;
  return point(
    46,
    'info',
    `Bentornato: ${days} giorni dall’ultima corsa`,
    'Il fiato torna in fretta, tendini e ossa più lentamente.',
    'Per una o due settimane tieni uscite facili e non inseguire i ritmi di prima.',
  );
}

/** Quanti giorni di fila, compreso questo, c'è almeno una corsa. */
function streakOf(run, runs) {
  const dates = new Set(before(run, runs).map((r) => r.date));
  let streak = 1;
  while (dates.has(addDays(run.date, -streak))) streak += 1;
  return streak;
}

function streakPoint({ run, runs }) {
  const streak = streakOf(run, runs);
  if (streak < 4) return null;
  return point(
    49,
    'warn',
    `${streak} giorni di corsa di fila`,
    'Senza un giorno di stacco le piccole fatiche si sommano, soprattutto a piedi e tibie.',
    'Domani riposo o solo una camminata.',
  );
}

/** Ritmo che va e viene in una corsa che doveva essere tranquilla. */
function unevenPoint({ run, easy }) {
  const paces = (run.splits || []).filter((s) => s.km > 0.95).map((s) => s.sec / s.km);
  if (!easy || paces.length < 5 || hilly(run) || run.conditions?.includes('trail')) return null;
  const mean = paces.reduce((a, b) => a + b, 0) / paces.length;
  const spread = Math.sqrt(paces.reduce((sum, p) => sum + (p - mean) ** 2, 0) / paces.length);
  if (spread <= 30) return null;
  return point(
    19,
    'info',
    'Ritmo a elastico',
    'I chilometri sono molto diversi tra loro: gli strappi stancano più di un passo regolare.',
    'Se non erano soste o semafori, prova a tenere lo stesso respiro dall’inizio alla fine.',
  );
}

/** Battito medio vicino al massimo: o il sensore sbaglia, o lo sforzo era enorme. */
function peakHeartPoint({ run, profile, easy }) {
  if (!easy || !run.hr || !profile?.age || profile.hrMeds) return null;
  const max = profile.hrMax || Math.round(208 - 0.7 * profile.age);
  if (run.hr < max * 0.93) return null;
  return point(
    66,
    'warn',
    `Battito medio di ${run.hr}: quasi al massimo per una corsa facile`,
    'Spesso è il sensore al polso che legge male, a volte caldo, malanno o troppo sforzo.',
    'Controlla il cinturino. Se ricapita correndo piano, o ti sentivi strano, parlane con un medico.',
  );
}

/** Quattro settimane di fila con almeno due uscite. */
function consistencyPoint({ run, runs }) {
  const monday = weekStart(run.date);
  const inWeek = (start) =>
    runs.filter((r) => r.date >= start && r.date <= addDays(start, 6) && r.date <= run.date).length;
  const weeks = [0, 1, 2, 3].map((i) => inWeek(addDays(monday, -7 * i)));
  // Si dice una volta sola: alla seconda uscita della quarta settimana.
  if (weeks[0] !== 2 || weeks.slice(1).some((n) => n < 2) || inWeek(addDays(monday, -28)) >= 2) {
    return null;
  }
  return point(
    27,
    'good',
    'Un mese pieno di costanza',
    'Quattro settimane di fila con almeno due uscite: è questo che cambia il fiato.',
    'Continua così. La settimana leggera fa parte del gioco.',
  );
}

/**
 * @param {{run: object, runs: object[], easy: boolean, profile: object}} input
 *   `easy`: doveva essere una corsa tranquilla (lenta, lunga o fuori programma)
 */
export const insightPoints = (input) =>
  [
    recordPoint,
    startPoint,
    conditionsPoint,
    heartPoint,
    peakHeartPoint,
    recurringPoint,
    backToBackPoint,
    streakPoint,
    comebackPoint,
    unevenPoint,
    consistencyPoint,
    cadencePoint,
  ]
    .map((build) => build(input))
    .filter(Boolean);
