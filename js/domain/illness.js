/**
 * Malattia: quando fermarsi e come rientrare.
 *
 * La regola è quella del "controllo del collo": sintomi solo sopra (naso, gola) permettono una
 * corsa facile; febbre, tosse di petto, stomaco o dolori in tutto il corpo no. Dopo la febbre
 * si aspetta un giorno intero senza sintomi e senza medicine, poi si risale piano.
 */
import { addDays, daysBetween } from '../utils/dates.js';

export const ILLNESSES = [
  {
    id: 'cold',
    name: 'Raffreddore',
    detail: 'Solo naso chiuso o che cola, starnuti, poco mal di gola.',
    stop: false,
  },
  {
    id: 'flu',
    name: 'Febbre o influenza',
    detail: 'Febbre, brividi, dolori in tutto il corpo, grande stanchezza.',
    stop: true,
    minReturn: 3,
  },
  {
    id: 'chest',
    name: 'Tosse di petto o bronchi',
    detail: 'Tosse insistente, catarro, respiro faticoso.',
    stop: true,
    minReturn: 7,
  },
  {
    id: 'gut',
    name: 'Stomaco e intestino',
    detail: 'Vomito, diarrea, crampi alla pancia.',
    stop: true,
    minReturn: 3,
  },
  {
    id: 'covid',
    name: 'Covid',
    detail: 'Tampone positivo, con o senza febbre.',
    stop: true,
    minReturn: 7,
  },
  {
    id: 'other',
    name: 'Altro che mi butta giù',
    detail: 'Un malessere, un intervento piccolo, una cura che ti stanca.',
    stop: true,
    minReturn: 3,
  },
];

export const illnessById = (id) => ILLNESSES.find((i) => i.id === id) || ILLNESSES.at(-1);

/** I sintomi per cui non si aspetta: si chiama subito. */
export const HEART_WARNING =
  'Dolore o peso al petto, cuore che batte in modo strano, fiato insolito o svenimento, anche a distanza di settimane da un’infezione: fermati e chiama il 112 o il medico.';

/** Un raffreddore che dura più di così non si corre via: meglio farsi sentire. */
export const COLD_MAX_DAYS = 10;
const MAX_RETURN = 14;

export const makeIllness = (type, today, id) => ({
  id,
  kind: 'illness',
  type: illnessById(type).id,
  opened: today,
  recovered: null,
  closed: null,
});

/** Quanti giorni di rientro graduale servono: circa quanti ne sei stato fermo. */
export function returnDays(episode) {
  const info = illnessById(episode.type);
  if (!info.stop || !episode.recovered) return 0;
  const sick = daysBetween(episode.opened, episode.recovered);
  return Math.min(MAX_RETURN, Math.max(info.minReturn, sick));
}

/** L'ultimo giorno del rientro (compreso); `null` se non sei ancora guarito. */
export const returnEnd = (episode) =>
  episode.recovered ? addDays(episode.recovered, returnDays(episode)) : null;

/** Sto bene da un giorno intero: parte il rientro (un raffreddore si chiude e basta). */
export function recover(episode, today) {
  episode.recovered = today;
  if (!illnessById(episode.type).stop) episode.closed = today;
}

/** A rientro finito l'episodio si chiude da solo. */
export function closeIfOver(episode, today) {
  if (episode.closed || !episode.recovered) return;
  if (today > returnEnd(episode)) episode.closed = returnEnd(episode);
}

const DOCTOR_BEFORE_HARD = {
  chest: 'Prima di tornare ai lavori veloci senti il medico.',
  covid: 'Prima di tornare ai lavori veloci senti il medico.',
};

/** Che cosa è permesso in una certa data. `null`: nessun limite. */
export function illnessRestriction(episode, date) {
  if (episode.closed && date >= episode.closed) return null;
  const info = illnessById(episode.type);
  if (date < episode.opened) return null;
  if (!info.stop) {
    if (daysBetween(episode.opened, date) > COLD_MAX_DAYS) return null;
    return {
      mode: 'easy',
      maxMin: 40,
      note: 'Raffreddore: solo corsa facile e più corta. Se scende nel petto o viene la febbre, fermati.',
    };
  }
  if (!episode.recovered) {
    return {
      mode: 'norun',
      note: `${info.name}: non si corre. Quando stai bene da un giorno intero, senza medicine, dimmelo e preparo il rientro.`,
    };
  }
  const end = returnEnd(episode);
  if (date > end) return null;
  const firstHalf = daysBetween(episode.recovered, date) <= returnDays(episode) / 2;
  const doctor = DOCTOR_BEFORE_HARD[info.id] ? ` ${DOCTOR_BEFORE_HARD[info.id]}` : '';
  return firstHalf
    ? {
        mode: 'easy',
        maxMin: 25,
        note: `Rientro dopo ${info.name.toLowerCase()}: corsa breve e molto facile.${doctor}`,
      }
    : {
        mode: 'nospeed',
        longFactor: 0.7,
        note: `Rientro dopo ${info.name.toLowerCase()}: niente velocità, lungo più corto.${doctor}`,
      };
}
