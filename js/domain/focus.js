/**
 * "Questa settimana conta": due o tre cose da tenere a mente, secondo il momento del piano.
 */
import { addDays, daysBetween } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { isLong, isQuality } from './sizing.js';
import { WORKOUTS } from './workouts.js';

const PHASE_TIPS = {
  base: ['Quasi tutto facile: stai costruendo abitudine, tendini e fiato.'],
  build: ['Il lungo cresce: dormi e mangia bene, soprattutto il giorno prima e quello dopo.'],
  specific: ['Impara il ritmo gara a sensazione, non solo guardando l’orologio.'],
  taper: ['Meno chilometri è voluto: le gambe strane di questi giorni sono normali.'],
  recovery: ['La gara si recupera in due settimane: niente ritmi, niente ambizioni.'],
};

const live = (s) => s.status !== 'skipped' && s.status !== 'paused';

function keySession(week) {
  const sessions = week.sessions.filter(live);
  const quality = sessions.find((s) => isQuality(s.type));
  const long = sessions.find((s) => isLong(s.type));
  if (long && quality) {
    return `Le due sedute che contano: ${WORKOUTS[long.type].name.toLowerCase()} di ${formatKm(long.km)} km e ${WORKOUTS[quality.type].name.toLowerCase()}.`;
  }
  if (long) return `La seduta che conta è il lungo di ${formatKm(long.km)} km.`;
  if (quality) return `La seduta che conta: ${WORKOUTS[quality.type].name.toLowerCase()}.`;
  return null;
}

function raceTips(daysLeft) {
  return [
    daysLeft <= 1
      ? 'Prepara tutto stasera, colazione solita, parti piano.'
      : 'Niente di nuovo: scarpe, cibo e vestiti già provati in allenamento.',
    'Dormi regolare tutta la settimana: l’ultima notte pesa poco.',
  ];
}

/** Che cosa fare del lungo mentre la preparazione avanza. */
function longTip(week, raceDate) {
  const long = week.sessions.find((s) => live(s) && isLong(s.type));
  if (!long || long.km < 12 || week.phase === 'taper') return null;
  const toRace = raceDate ? daysBetween(week.start, raceDate) : null;
  return toRace != null && toRace < 56
    ? 'Nel lungo prova colazione, gel e vestiti della gara.'
    : 'Nel lungo abituati a mangiare e bere mentre corri.';
}

/**
 * @param {{week: object, raceDate?: string, today: string}} input `week`: la settimana in corso
 * @returns {string[]} al massimo tre frasi; nessuna per la corsa e cammino già finita
 */
export function weekFocus({ week, raceDate, today }) {
  if (!week) return [];
  if (week.phase === 'runwalk') {
    return ['Il tratto di corsa va fatto piano: se hai il fiatone, rallenta ancora.'];
  }
  const daysLeft = raceDate ? daysBetween(today, raceDate) : null;
  if (daysLeft != null && daysLeft >= 0 && raceDate <= addDays(week.start, 6)) {
    return raceTips(daysLeft);
  }
  const out = [];
  if (week.deload) {
    out.push('Settimana leggera: non aggiungere niente, è ora che il corpo assorbe il lavoro.');
  } else {
    out.push(keySession(week), longTip(week, raceDate));
  }
  out.push(...(PHASE_TIPS[week.phase] || []));
  return out.filter(Boolean).slice(0, 3);
}
