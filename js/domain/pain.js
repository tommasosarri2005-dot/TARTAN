/**
 * Il dolore: quanto è serio, cosa fare oggi e come si torna a correre.
 *
 * Non è una diagnosi. Le regole sono prudenti e dichiarate:
 * - alcuni segnali chiedono un medico, qualunque sia il voto;
 * - da 6 su 10 in su, o se cambia il modo di correre, non si corre;
 * - fino a 3 su 10, se entro il mattino dopo sparisce, di solito si può continuare;
 * - il ritorno è a gradini: si sale solo se il gradino prima non ha dato dolore.
 */
import { areaById } from '../data/body.js';
import { daysBetween } from '../utils/dates.js';

/** Segnali che si spuntano quando si segnala un dolore. */
export const PAIN_SIGNS = [
  { key: 'gait', text: 'Mi fa zoppicare o cambiare il modo di correre' },
  { key: 'rest', text: 'Lo sento anche da fermo o di notte' },
  { key: 'spot', text: 'È un punto preciso, sull’osso, che fa male a premerlo' },
  { key: 'swelling', text: 'C’è gonfiore o un livido' },
  { key: 'sudden', text: 'È arrivato di colpo, con una fitta' },
  { key: 'pop', text: 'Ho sentito uno schiocco o uno strappo' },
  { key: 'weight', text: 'Non riesco ad appoggiare il peso' },
  { key: 'numb', text: 'Formicolio, intorpidimento o perdita di forza' },
  { key: 'hotcalf', text: 'Il polpaccio è gonfio, caldo o arrossato senza un motivo' },
];

export const GRADES = {
  urgent: { tone: 'bad', title: 'Fatti vedere oggi' },
  doctor: { tone: 'bad', title: 'Niente corsa, e fallo controllare' },
  stop: { tone: 'bad', title: 'Oggi niente corsa' },
  reduce: { tone: 'warn', title: 'Si riduce' },
  watch: { tone: 'info', title: 'Si continua, ma sotto controllo' },
  clear: { tone: 'good', title: 'Nessun dolore' },
};

/** I segnali che da soli mandano dal medico il giorno stesso. */
function urgentReasons({ pop, weight, hotcalf }) {
  const out = [];
  if (hotcalf) {
    out.push(
      'Un polpaccio gonfio, caldo o rosso senza motivo va visto subito: può essere un problema di circolazione.',
    );
  }
  if (weight) {
    out.push('Se non riesci ad appoggiare il peso serve un controllo, anche al pronto soccorso.');
  }
  if (pop) out.push('Uno schiocco con dolore può voler dire una lesione: va guardata subito.');
  return out;
}

/** I segnali che chiedono un medico o un fisioterapista nei prossimi giorni. */
function doctorReasons(report, area) {
  const out = [];
  if (report.spot && area.bone) {
    out.push('Un punto preciso sull’osso, in questa zona, può essere un sovraccarico dell’osso.');
  }
  if (report.rest) out.push('Un dolore che resta da fermo o di notte non è normale fatica.');
  if (report.swelling) out.push('Gonfiore o livido dicono che qualcosa si è irritato davvero.');
  if (report.numb) out.push('Formicolio o perdita di forza vanno controllati.');
  if (report.sudden && report.level >= 5) out.push('È arrivato di colpo ed è forte.');
  if (area.id === 'groin' && report.level >= 4) {
    out.push('Il dolore profondo all’inguine nei corridori va escluso presto.');
  }
  return out;
}

function gradeOf(report, urgent, doctor) {
  if (urgent.length) return 'urgent';
  if (doctor.length) return 'doctor';
  if (report.level >= 6 || report.gait) return 'stop';
  if (report.level >= 4 || report.trend === 'worse') return 'reduce';
  return report.level > 0 || report.spot ? 'watch' : 'clear';
}

const GRADE_ADVICE = {
  urgent: [
    'Non correre e non provare “se passa”.',
    'Se il dolore è al petto o manca il fiato, chiama il 112.',
  ],
  doctor: [
    'Sospendi la corsa finché un medico o un fisioterapista non l’ha visto.',
    'Non coprirlo con antinfiammatori per correrci sopra: maschera il segnale.',
  ],
  stop: [
    'Riposo dalla corsa. Riprova solo quando cammini senza sentirlo.',
    'Se dura più di qualche giorno, fatti vedere.',
  ],
  reduce: [
    'Niente velocità né salite, uscite più corte e lente.',
    'Fermati se cresce mentre corri o se cambi il modo di appoggiare.',
    'Il mattino dopo deve essere tornato come prima.',
  ],
  watch: [
    'Puoi correre: deve restare fino a 3 su 10 e sparire entro il mattino dopo.',
    'Se cresce di corsa in corsa, è il momento di ridurre.',
  ],
  clear: ['Bene. Se torna, segnalalo subito: il secondo episodio è quello da non trascurare.'],
};

/**
 * @param {object} report `area`, `level` 0–10, i segnali di PAIN_SIGNS e `trend`
 * @returns {{grade: string, tone: string, title: string, reasons: string[], advice: string[]}}
 */
export function assessPain(report) {
  const area = areaById(report.area);
  const urgent = urgentReasons(report);
  const doctor = doctorReasons(report, area);
  const grade = gradeOf(report, urgent, doctor);
  const reasons = grade === 'urgent' ? urgent : doctor;
  const advice = [...GRADE_ADVICE[grade]];
  if (grade !== 'clear') {
    advice.push(`Da evitare: ${area.avoid}`, `Al posto della corsa: ${area.cross}`);
  }
  return { grade, ...GRADES[grade], reasons, advice };
}

/* ---------- Il ritorno a gradini ---------- */

export const LADDER = [
  {
    title: 'Stop dalla corsa',
    text: 'Cammina solo se non fa male. Bici o nuoto se non lo provocano.',
  },
  {
    title: 'Prova di cammino',
    text: '30 minuti di camminata svelta senza dolore, anche il mattino dopo.',
  },
  { title: 'Corsa e cammino', text: '6 volte 2 minuti di corsa lenta e 2 di cammino.' },
  { title: 'Corsa breve', text: 'Fino a 20 minuti facili, in piano.' },
  { title: 'Corsa facile', text: 'Fino a 40 minuti facili. Niente velocità.' },
  { title: 'Quasi tutto', text: 'Torna il lungo, più corto. Ancora niente lavori veloci.' },
];

const START_STEP = { urgent: 0, doctor: 0, stop: 0, reduce: 3 };

/** Il gradino da cui parte un dolore; `null` se si può continuare a correre. */
export const startStep = (grade) => START_STEP[grade] ?? null;

const entry = (report, grade, date) => ({ date, level: report.level, grade });

/** Un nuovo episodio di dolore, da una segnalazione. */
export function makeEpisode(report, today, id) {
  const { grade } = assessPain(report);
  return {
    id,
    kind: 'pain',
    area: report.area,
    opened: today,
    closed: null,
    step: startStep(grade),
    stepDate: today,
    log: [entry(report, grade, today)],
  };
}

export const lastCheck = (episode) => episode.log.at(-1);

/** Il medico serve se è stato detto da un segnale, o se dopo dieci giorni fa ancora male. */
export function needsProfessional(episode, today) {
  const seen = episode.log.some((c) => c.grade === 'urgent' || c.grade === 'doctor');
  const slow = daysBetween(episode.opened, today) >= 10 && lastCheck(episode).level >= 2;
  return seen || slow;
}

const WORSE = new Set(['urgent', 'doctor', 'stop']);

/** Il gradino dopo un controllo: su, fermo o giù. Aggiorna l'episodio. */
function moveStep(episode, report, grade, today) {
  const before = episode.step;
  if (WORSE.has(grade)) return 0;
  if (grade === 'reduce') {
    return before == null ? START_STEP.reduce : Math.max(0, before - 1);
  }
  if (before == null) return null;
  // Si sale al massimo di un gradino al giorno, e solo quando quasi non si sente.
  const rested = daysBetween(episode.stepDate, today) >= 1;
  return report.level <= 2 && !report.spot && rested ? before + 1 : before;
}

/**
 * Registra come va oggi.
 * @returns {{closed: boolean, up: boolean, down: boolean, assessment: object}}
 */
export function addCheck(episode, report, today) {
  const assessment = assessPain({ ...report, area: episode.area });
  const before = episode.step;
  let step = moveStep(episode, report, assessment.grade, today);
  const gone = report.level === 0 && !report.gait && !report.rest && !report.spot;
  // Senza gradini (fastidio lieve) basta che sparisca; altrimenti si chiude in cima alla scala.
  const closed = gone && (before == null || step >= LADDER.length);
  if (step != null) step = Math.min(step, LADDER.length);
  if (step !== before) episode.stepDate = today;
  episode.step = step;
  episode.log = [...episode.log, entry(report, assessment.grade, today)].slice(-60);
  if (closed) episode.closed = today;
  return {
    closed,
    up: before != null && step != null && step > before,
    down: step != null && (before == null || step < before),
    assessment,
  };
}
