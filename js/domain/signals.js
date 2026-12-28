/**
 * Segnali più fini per il giudizio del coach: soste, gambe, lunghi, cuore, test scaduto.
 * Ognuno guarda i dati registrati e, se non bastano, sta zitto.
 */
import { addDays, daysBetween } from '../utils/dates.js';
import { isLong } from './sizing.js';

/** Dopo quanti giorni senza corse vale la pena dirlo (prima è un normale riposo). */
const IDLE_DAYS = 8;
/** Una prova al massimo più vecchia di così non racconta più la forma di oggi. */
export const TEST_AGE_DAYS = 42;

const item = (tone, title, text) => ({ tone, title, text });
const between = (runs, from, to) => runs.filter((r) => r.date >= from && r.date <= to);
const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

export function idleItem({ plan, runs, episodes = [], today }) {
  if (!plan || !runs.length) return null;
  const last = runs.reduce((max, run) => (run.date > max ? run.date : max), '');
  const days = daysBetween(last, today);
  // Se c'è un dolore o un malanno aperto, il motivo è già scritto sopra.
  if (days < IDLE_DAYS || episodes.some((e) => !e.closed && !e.recovered)) return null;
  return item(
    'info',
    `Nessuna corsa da ${days} giorni`,
    'Riprendi dalla prossima seduta, facile. Se hai corso senza registrarlo, aggiungi le uscite.',
  );
}

export function legsItem({ checkins = {}, today }) {
  const from = addDays(today, -6);
  const heavy = Object.entries(checkins).filter(
    ([date, a]) => date >= from && date <= today && a.legs && a.legs !== 'fresh',
  ).length;
  if (heavy < 3) return null;
  return item(
    'warn',
    'Gambe pesanti da giorni',
    `${heavy} volte in una settimana. Metti un giorno di riposo vero e tieni lenti i facili.`,
  );
}

export function longRunItem({ plan, today }) {
  if (!plan) return null;
  const from = addDays(today, -21);
  const lost = plan.weeks
    .flatMap((w) => w.sessions)
    .filter(
      (s) =>
        isLong(s.planned?.type || s.type) &&
        s.date >= from &&
        s.date < today &&
        !s.blocked &&
        (s.status === 'missed' || s.status === 'skipped'),
    ).length;
  if (lost < 2) return null;
  return item(
    'warn',
    'I lunghi stanno saltando',
    'È la seduta che prepara la mezza. Se la domenica non va, cambia il giorno del lungo nel profilo.',
  );
}

/** Le corse facili di un periodo che hanno la frequenza cardiaca. */
const easyWithHeart = (runs, from, to, limit) =>
  between(runs, from, to).filter((r) => r.hr && !r.test && r.km >= 3 && r.sec / r.km >= limit);

/** Stesso ritmo facile: il cuore oggi lavora di più o di meno rispetto al mese prima? */
export function heartItem({ runs, today, zones, hrMeds }) {
  if (!zones?.facile || hrMeds) return null;
  const limit = zones.facile[0] - 15;
  const now = easyWithHeart(runs, addDays(today, -13), today, limit);
  const before = easyWithHeart(runs, addDays(today, -55), addDays(today, -14), limit);
  if (now.length < 3 || before.length < 3) return null;
  const pace = (list) => average(list.map((r) => r.sec / r.km));
  // Ritmi troppo diversi: il confronto non direbbe niente.
  if (Math.abs(pace(now) - pace(before)) > 20) return null;
  const change = Math.round(average(now.map((r) => r.hr)) - average(before.map((r) => r.hr)));
  if (change >= 7) {
    return item(
      'warn',
      'Cuore più alto del solito',
      `${change} battiti in più a parità di ritmo. Può essere caldo, sonno, stress o un malanno in arrivo: vai piano e osserva.`,
    );
  }
  if (change <= -5) {
    return item(
      'good',
      'Stai migliorando',
      `${-change} battiti in meno allo stesso ritmo di prima: è fiato guadagnato.`,
    );
  }
  return null;
}

export function testItem({ plan, tests, today }) {
  if (plan?.kind !== 'half' || !plan.raceDate || daysBetween(today, plan.raceDate) <= 21) {
    return null;
  }
  const dates = [tests?.cooper?.date, tests?.race?.date].filter(Boolean).sort();
  const last = dates.at(-1);
  if (!last || daysBetween(last, today) <= TEST_AGE_DAYS) return null;
  return item(
    'info',
    'È ora di ripetere il test',
    'L’ultima prova al massimo ha più di sei settimane: in una settimana leggera rifai i 12 minuti e aggiorno i ritmi.',
  );
}

export const SIGNALS = [idleItem, legsItem, longRunItem, heartItem, testItem];
