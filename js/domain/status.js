/**
 * Come ti vede il coach in questo periodo: carico, fatica, costanza, sonno, dolori, scarpe.
 *
 * Usa solo quello che è stato registrato. Se i dati sono pochi lo dice, invece di dare un
 * semaforo verde che non ha basi.
 */
import { areaById } from '../data/body.js';
import { addDays, daysBetween } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { LADDER, needsProfessional } from './pain.js';
import { illnessById } from './illness.js';
import { openEpisodes } from './restrictions.js';
import { SIGNALS } from './signals.js';

/** Oltre questi chilometri una scarpa da corsa va guardata con attenzione. */
export const SHOE_WORN_KM = 700;

const item = (tone, title, text) => ({ tone, title, text });
const between = (runs, from, to) => runs.filter((r) => r.date >= from && r.date <= to);
const km = (runs) => runs.reduce((sum, run) => sum + run.km, 0);
const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

function episodeItems({ episodes = [], today }) {
  return openEpisodes(episodes, today).map((episode) => {
    if (episode.kind === 'illness') {
      const name = illnessById(episode.type).name;
      return item(
        episode.recovered ? 'warn' : 'bad',
        name,
        episode.recovered
          ? 'Stai rientrando: piano più leggero.'
          : 'Finché non stai bene non si corre.',
      );
    }
    const step = episode.step == null ? 'da tenere d’occhio' : LADDER[episode.step]?.title;
    const doctor = needsProfessional(episode, today) ? ' Fallo vedere.' : '';
    return item(
      episode.step != null && episode.step < 3 ? 'bad' : 'warn',
      `Dolore: ${areaById(episode.area).short}`,
      `${step || 'Allenamento normale'}.${doctor}`,
    );
  });
}

/** L'ultima settimana contro le tre prima. */
function loadItem({ runs, today }) {
  const last = km(between(runs, addDays(today, -6), today));
  const earlier = [1, 2, 3].map((i) =>
    km(between(runs, addDays(today, -7 * i - 6), addDays(today, -7 * i))),
  );
  if (earlier.filter((value) => value > 0).length < 2) return null;
  const usual = average(earlier.filter((value) => value > 0));
  if (last > usual * 1.35 && last - usual >= 5) {
    return item(
      'warn',
      'Chilometri in salita veloce',
      `${formatKm(last)} km negli ultimi 7 giorni, di solito ${formatKm(usual)}. Frena questa settimana.`,
    );
  }
  return item('good', 'Carico sotto controllo', `${formatKm(last)} km negli ultimi 7 giorni.`);
}

function easyItem({ runs, today, zones }) {
  const easy = zones?.facile;
  if (!easy) return null;
  const recent = between(runs, addDays(today, -27), today).filter(
    (r) => !r.test && r.sec / r.km > easy[0] - 75,
  );
  if (recent.length < 4) return null;
  const fast = recent.filter((r) => r.sec / r.km < easy[0] - 10).length;
  return fast * 2 >= recent.length
    ? item(
        'warn',
        'Le corse facili sono tirate',
        `${fast} su ${recent.length} più veloci del dovuto. Rallentare è il modo più rapido per migliorare.`,
      )
    : item('good', 'Ritmi facili rispettati', 'È la base che regge tutto il resto.');
}

function effortItem({ runs, today }) {
  const recent = between(runs, addDays(today, -13), today).filter((r) => r.rpe != null);
  if (recent.length < 3) return null;
  const last = average(recent.slice(-3).map((r) => r.rpe));
  if (last < 7) return null;
  return item(
    'warn',
    'Fatica alta',
    'Le ultime uscite ti sono costate molto. Se continua, prendi due o tre giorni leggeri.',
  );
}

function sleepItem({ checkins = {}, today }) {
  const from = addDays(today, -6);
  const bad = Object.entries(checkins).filter(
    ([date, answers]) => date >= from && date <= today && answers.sleep !== 'ok',
  ).length;
  if (bad < 3) return null;
  return item(
    'warn',
    'Si dorme poco',
    `${bad} notti storte in una settimana. Sotto le 7 ore il recupero rallenta e gli infortuni aumentano.`,
  );
}

function habitItem({ plan, today }) {
  if (!plan) return null;
  const from = addDays(today, -14);
  const due = plan.weeks
    .flatMap((w) => w.sessions)
    .filter((s) => s.date >= from && s.date < today && !s.blocked && s.status !== 'paused');
  if (due.length < 4) return null;
  const done = due.filter((s) => s.status === 'done').length;
  const share = done / due.length;
  if (share >= 0.75) {
    return item('good', 'Sei costante', `${done} sedute su ${due.length} in due settimane.`);
  }
  return item(
    share < 0.5 ? 'warn' : 'info',
    'Sedute saltate',
    `${done} su ${due.length} in due settimane. Se i giorni non vanno bene, cambiali nel profilo.`,
  );
}

function shoeItem({ shoes = [], runs }) {
  const worn = shoes.find((shoe) => {
    const total = (shoe.startKm || 0) + km(runs.filter((r) => r.shoeId === shoe.id));
    return total >= SHOE_WORN_KM;
  });
  if (!worn) return null;
  return item(
    'info',
    `Scarpe consumate: ${worn.name}`,
    'Oltre i 700 km controlla suola e ammortizzazione. Le nuove si provano prima su corse brevi.',
  );
}

function raceItem({ plan, runs, today }) {
  if (!plan?.raceDate || plan.kind !== 'half') return null;
  const days = daysBetween(today, plan.raceDate);
  if (days < 0 || days > 35) return null;
  const longest = Math.max(0, ...between(runs, addDays(today, -35), today).map((r) => r.km));
  if (longest >= 16) {
    return item('good', 'Distanza in cascina', `Lungo di ${formatKm(longest)} km fatto.`);
  }
  if (!longest) return null;
  return item(
    'info',
    'La distanza è ancora corta',
    `Il lungo più lungo è di ${formatKm(longest)} km: in gara parti prudente e prevedi di mangiare.`,
  );
}

const ORDER = { bad: 0, warn: 1, info: 2, good: 3 };

const HEADLINES = {
  bad: 'Prima rimettiti a posto',
  warn: 'Qualcosa da sistemare',
  info: 'Tutto regolare, con una nota',
  good: 'Sei sulla strada giusta',
};

/**
 * @returns {{tone: string, title: string, items: object[]}|null} `null` se non c'è ancora nulla da dire
 */
export function coachStatus(data) {
  const items = [
    ...episodeItems(data),
    ...[loadItem, easyItem, effortItem, sleepItem, habitItem, raceItem, shoeItem, ...SIGNALS]
      .map((build) => build(data))
      .filter(Boolean),
  ].sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
  if (!items.length) return null;
  const tone = items[0].tone;
  return { tone, title: HEADLINES[tone], items };
}
