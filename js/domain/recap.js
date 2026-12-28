/**
 * Il bilancio di una settimana del piano: che cosa è andato e che cosa cambiare in quella dopo.
 *
 * Come il commento alle singole corse, usa solo quello che è stato registrato e non inventa.
 */
import { addDays } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { weekKm } from './plan.js';
import { isLong } from './sizing.js';

const EASY_TYPES = ['easy', 'strides', 'long', 'shakeout'];

const point = (priority, tone, what, why, todo) => ({ priority, tone, what, why, todo });
const sum = (runs) => runs.reduce((total, run) => total + run.km, 0);

function completionPoint({ completed, total }) {
  if (!total) return null;
  const what = `${completed} sedute su ${total}`;
  if (completed >= total) {
    return point(
      50,
      'good',
      `Tutte le sedute fatte: ${completed} su ${total}`,
      'La costanza, settimana dopo settimana, conta più di qualsiasi singolo allenamento.',
      'Continua con il programma, senza aggiungere niente.',
    );
  }
  if (completed * 3 >= total * 2) {
    return point(
      45,
      'info',
      what,
      'Una seduta in meno ogni tanto non cambia il risultato.',
      'Non recuperarla: riparti dal programma di questa settimana.',
    );
  }
  return point(
    70,
    'warn',
    `Solo ${what}`,
    'Con poche uscite il corpo non si adatta, e riprendere di colpo da dove eri è rischioso.',
    'Non sommare le sedute perse. Se i giorni scelti non ti vanno bene, cambiali nel profilo.',
  );
}

function longPoint({ sessions }) {
  const long = sessions.find((s) => isLong(s.type));
  if (!long || long.status === 'done') return null;
  return point(
    65,
    'warn',
    'Il lungo è saltato',
    'È la seduta che ti porta in fondo alla mezza: se ne salta più d’uno, va rivisto il passo.',
    'Non farlo doppio la prossima volta: il piano lo fa crescere da quello che hai davvero nelle gambe.',
  );
}

/** Le corse che dovevano essere facili (in programma o no) e sono state tirate. */
function pacePoint({ runs, sessions, zones }) {
  const easy = zones?.facile;
  if (!easy) return null;
  const hardSessions = new Set(
    sessions.filter((s) => !EASY_TYPES.includes(s.type)).map((s) => s.runId),
  );
  const soft = runs.filter((run) => !run.test && !hardSessions.has(run.id));
  const fast = soft.filter((run) => run.sec / run.km < easy[0] - 10);
  if (!fast.length || fast.length * 2 < soft.length) return null;
  return point(
    60,
    'warn',
    fast.length === 1
      ? 'La corsa facile è stata troppo forte'
      : `${fast.length} corse facili troppo forti`,
    'Stancano come un lavoro e rendono come una passeggiata veloce: è l’errore più comune.',
    'Questa settimana parti più piano di quanto ti viene, o metti l’avviso di ritmo sull’orologio.',
  );
}

function volumePoint({ km, target }) {
  if (!target || km <= target * 1.2 || km - target <= 3) return null;
  return point(
    75,
    'warn',
    `${formatKm(km)} km contro ${formatKm(target, 0)} previsti`,
    'I chilometri aggiunti di slancio sono il modo più facile per arrivare a un sovraccarico.',
    'Questa settimana resta sul programma.',
  );
}

function painPoint({ runs }) {
  const worst = Math.max(0, ...runs.map((run) => run.pain?.level || 0));
  if (worst < 4) return null;
  return point(
    90,
    'bad',
    `Hai segnato un dolore ${worst}/10`,
    'Un dolore che torna non è fatica normale.',
    'Se c’è ancora, niente lavori veloci e fatti controllare da un medico o un fisioterapista.',
  );
}

/** Le corse facili in programma costate troppo. */
function effortPoint({ runs, sessions }) {
  const easyRuns = new Set(sessions.filter((s) => EASY_TYPES.includes(s.type)).map((s) => s.runId));
  const tired = runs.filter((run) => easyRuns.has(run.id) && run.rpe >= 6);
  if (tired.length < 2) return null;
  return point(
    68,
    'warn',
    'Le corse facili ti sono costate',
    'Quando il facile pesa, di solito il recupero non sta tenendo il passo.',
    'Rallenta, guarda il sonno e, se continua, prendi un giorno in più di riposo.',
  );
}

/** Il lavoro che conta, fatto: va detto. */
function doneKeyPoint({ sessions }) {
  const long = sessions.find((s) => isLong(s.type) && s.status === 'done');
  if (!long) return null;
  return point(
    40,
    'good',
    `Lungo fatto: ${formatKm(long.km)} km previsti`,
    'È il mattone più importante della settimana.',
    'Tieni leggeri i due giorni dopo un lungo.',
  );
}

function noRestPoint({ runs }) {
  const days = new Set(runs.map((run) => run.date)).size;
  if (days < 6) return null;
  return point(
    72,
    'warn',
    `${days} giorni di corsa su 7`,
    'Il corpo si rinforza nei giorni di riposo, non mentre corri.',
    'Lascia almeno uno o due giorni senza corsa.',
  );
}

function easyOkPoint({ runs, sessions, zones }) {
  const easy = zones?.facile;
  const easyRuns = new Set(sessions.filter((s) => EASY_TYPES.includes(s.type)).map((s) => s.runId));
  const mine = runs.filter((run) => easyRuns.has(run.id));
  if (!easy || mine.length < 2 || mine.some((run) => run.sec / run.km < easy[0] - 10)) return null;
  return point(
    30,
    'good',
    'I giorni facili sono stati facili',
    'È la cosa che più spesso si sbaglia, e tu l’hai fatta bene.',
    'Continua così.',
  );
}

const NOTHING = point(
  80,
  'info',
  'Nessuna corsa registrata',
  'Senza corse non posso sapere come è andata.',
  'Se hai corso, aggiungile. Se non hai corso, riparti dal programma senza recuperare.',
);

const toneOf = (points) =>
  ['bad', 'warn', 'good'].find((tone) => points.some((p) => p.tone === tone)) || 'info';

/**
 * @param {{plan: object, runs: object[], monday: string, zones: object}} input
 * @returns {{tone: string, verdict: string, km: number, target: number, points: object[]}|null}
 *   `null` se per quella settimana non c'era un piano da confrontare
 */
export function weekRecap({ plan, runs, monday, zones }) {
  const week = plan?.kind === 'half' && plan.weeks.find((w) => w.start === monday);
  if (!week) return null;
  // La settimana della gara e il recupero hanno i loro consigli: qui parlerebbero a sproposito.
  if (week.sessions.some((s) => s.type === 'race') || week.phase === 'recovery') return null;
  const sessions = week.sessions.filter((s) => s.status !== 'paused' && s.status !== 'skipped');
  if (!sessions.length) return null;
  const sunday = addDays(monday, 6);
  const inWeek = runs.filter((run) => run.date >= monday && run.date <= sunday);
  const data = {
    runs: inWeek,
    sessions,
    zones,
    km: Math.round(sum(inWeek) * 10) / 10,
    target: weekKm(week),
    total: sessions.length,
    completed: sessions.filter((s) => s.status === 'done').length,
  };
  const found = inWeek.length
    ? [
        painPoint,
        volumePoint,
        noRestPoint,
        effortPoint,
        completionPoint,
        longPoint,
        pacePoint,
        doneKeyPoint,
        easyOkPoint,
      ].map((build) => build(data))
    : [NOTHING];
  const points = found
    .filter(Boolean)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4);
  return {
    tone: toneOf(points),
    verdict: `${formatKm(data.km)} km su ${formatKm(data.target, 0)} previsti`,
    km: data.km,
    target: data.target,
    points,
  };
}
