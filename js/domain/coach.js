/**
 * Il commento dopo ogni corsa: cosa è successo, perché conta, cosa fare.
 *
 * Regole chiare sui numeri registrati. Non fa diagnosi, e quando un dato manca lo dice
 * invece di indovinare.
 */
import { guessArea } from '../data/body.js';
import { addDays, weekStart } from '../utils/dates.js';
import { formatKm, formatPace, formatPaceRange } from '../utils/format.js';
import { shiftZones } from './adjust.js';
import { heartZones } from './fitness.js';
import { insightPoints, looksWrong, oddDataPoint, point } from './insights.js';
import { assessPain } from './pain.js';
import { isLong, isQuality } from './sizing.js';
import { WORKOUTS } from './workouts.js';

const paceOf = (run) => run.sec / run.km;
/** Più di così diventa un elenco che nessuno legge. */
const MAX_POINTS = 5;
const EASY_TYPES = ['easy', 'strides', 'long', 'shakeout', 'test_easy'];

const PAIN_ADVICE = {
  urgent: {
    priority: 100,
    tone: 'bad',
    why: 'Sono segnali che non si aspetta di vedere come vanno.',
    todo: 'Non correre e fatti vedere oggi stesso. Il piano è sospeso.',
  },
  doctor: {
    priority: 100,
    tone: 'bad',
    why: 'Con questi segnali correrci sopra può trasformarlo in uno stop di mesi.',
    todo: 'Niente corsa finché un medico o un fisioterapista non l’ha visto. Il piano è sospeso.',
  },
  stop: {
    priority: 100,
    tone: 'bad',
    why: 'Un dolore così forte, o che cambia il modo di correre, non è la normale fatica.',
    todo: 'Fermati qualche giorno. Aggiorna come va dalla prima pagina: preparo io il rientro.',
  },
  reduce: {
    priority: 90,
    tone: 'warn',
    why: 'Da qui in su si comincia a compensare e si rischia un secondo problema.',
    todo: 'Niente lavori veloci e uscite più corte: l’ho già tolto dal piano. Se non migliora, fatti controllare.',
  },
  watch: {
    priority: 40,
    tone: 'info',
    why: 'Un fastidio lieve che sparisce entro il mattino dopo di solito è tollerabile. Sulle ossa invece non si tratta.',
    todo: 'Controlla domattina: se è più forte di oggi, segnalalo di nuovo con il voto aggiornato.',
  },
};

function painPoints({ run }) {
  const pain = run.pain;
  if (!pain?.level) return [];
  const where = pain.where ? ` (${pain.where.toLowerCase()})` : '';
  const area = pain.area || guessArea(pain.where);
  const { grade, reasons } = assessPain({ ...pain, area });
  const advice = PAIN_ADVICE[grade];
  const name = advice.tone === 'info' ? 'Fastidio' : 'Dolore';
  return [
    point(
      advice.priority,
      advice.tone,
      `${name} ${pain.level}/10${where}`,
      reasons[0] || advice.why,
      advice.todo,
    ),
  ];
}

/** Il salto di distanza rispetto al mese precedente. */
function jumpPoint({ run, runs, plan }) {
  const from = addDays(run.date, -30);
  const before = runs.filter((r) => r.id !== run.id && r.date >= from && r.date <= run.date);
  const baseline = plan && plan.createdAt >= from ? plan.baselineKm : 0;
  const longest = Math.max(baseline, ...before.map((r) => r.km), 0);
  if (!longest || run.km <= longest * 1.1 + 0.2 || run.km < 5) return [];
  const extra = Math.round((run.km / longest - 1) * 100);
  return [
    point(
      80,
      'warn',
      `${formatKm(run.km)} km: il ${extra}% oltre la tua corsa più lunga del mese`,
      'Il salto di distanza in una sola uscita è uno dei segnali più legati agli infortuni da sovraccarico.',
      'Nei prossimi due giorni riposo o solo facile, e torna al lungo previsto dal piano.',
    ),
  ];
}

/** Salite, sterrato e tapis spiegano un ritmo lento: non va segnalato. */
const explained = (run) =>
  run.conditions?.some((c) => c === 'trail' || c === 'treadmill') ||
  (run.ascent != null && run.ascent / run.km >= 15);

function easyPoints({ run, session, ctx, profile }) {
  const out = [];
  const zone = ctx.zones?.facile;
  const pace = paceOf(run);
  // Una corsa fuori programma non aveva un ritmo da rispettare: conta quanto è costata.
  const planned = Boolean(session);
  if (zone) {
    if (pace < zone[0] - 10) {
      out.push(
        planned
          ? point(
              70,
              'warn',
              `Troppo forte per una corsa facile: ${formatPace(pace)} contro ${formatPaceRange(zone)}`,
              'Le corse facili tirate stancano senza allenare di più, e il lavoro che conta viene peggio.',
              'La prossima volta parti 20″ al km più piano di come ti viene, o metti l’avviso di ritmo sull’orologio.',
            )
          : point(
              58,
              'info',
              `Fuori programma e a ritmo sostenuto: ${formatPace(pace)} (il tuo facile è ${formatPaceRange(zone)})`,
              'È fatica in più, che il piano non aveva contato.',
              'Fai il prossimo lavoro impegnativo solo se ti senti recuperato.',
            ),
      );
    } else if (pace > zone[1] + 30 && session?.type !== 'shakeout' && !explained(run)) {
      out.push(
        point(
          20,
          'info',
          `Più lenta del solito: ${formatPace(pace)}`,
          'In una corsa facile va benissimo: caldo, salite e stanchezza rallentano.',
          'Se succede tre volte di fila senza motivo, guarda sonno e recupero.',
        ),
      );
    } else {
      out.push(
        point(
          30,
          'good',
          `Ritmo giusto: ${formatPace(pace)}`,
          'È il ritmo che costruisce resistenza senza consumarti.',
          'Continua così.',
        ),
      );
    }
  }
  const heart = heartZones(profile);
  if (planned && heart && run.hr && run.hr > heart.zones.facile[1] + 3) {
    out.push(
      point(
        65,
        'warn',
        `Cuore alto per una corsa facile: ${run.hr} battiti di media`,
        `Il tetto indicativo è ${heart.zones.facile[1]}${heart.estimated ? ' (stimato dall’età: può sbagliare di 10 battiti o più)' : ''}. Caldo, stress e poco sonno lo alzano.`,
        'Rallenta finché riesci a parlare a frasi intere, anche camminando in salita.',
      ),
    );
  }
  if (run.rpe >= 6) {
    out.push(
      point(
        62,
        'warn',
        planned
          ? `L’hai sentita dura (${run.rpe}/10) anche se doveva essere facile`
          : `L’hai sentita dura (${run.rpe}/10)`,
        'Di solito vuol dire ritmo alto, caldo, poco sonno o recupero non finito.',
        'Domani riposo o molto piano. Se capita due o tre volte, segnalalo prima della prossima seduta.',
      ),
    );
  }
  return out;
}

function longPoints({ run }) {
  const halves = run.halves;
  if (!halves?.first || !halves?.second) return [];
  const slowdown = halves.second / halves.first - 1;
  if (slowdown > 0.05) {
    return [
      point(
        60,
        'warn',
        `Seconda metà più lenta del ${Math.round(slowdown * 100)}%`,
        'Di solito è partenza troppo forte, oppure scorte di energia finite o troppo caldo.',
        'La prossima parti più piano; oltre i 75 minuti mangia 30–60 g di carboidrati l’ora.',
      ),
    ];
  }
  const out = [];
  if (slowdown < -0.02) {
    out.push(
      point(
        35,
        'good',
        'Chiusa in crescendo',
        'Saper finire più forte di come si parte è la dote che serve in gara.',
        'Tienila così: partenza calma, finale in spinta.',
      ),
    );
  }
  const steady = Math.abs(slowdown) <= 0.03;
  if (steady && halves.hr1 && halves.hr2 && halves.hr2 > halves.hr1 * 1.06) {
    out.push(
      point(
        45,
        'info',
        `Cuore salito da ${halves.hr1} a ${halves.hr2} a ritmo costante`,
        'Si chiama deriva cardiaca: cresce col caldo, con poca acqua o finché la resistenza è in costruzione.',
        'Bevi, parti un po’ più piano e riguarda il dato tra un mese.',
      ),
    );
  }
  return out;
}

/** I giri che corrispondono alle ripetizioni della scheda. */
function workLaps(run, session, zone) {
  const laps = (run.laps || []).filter((lap) => lap.m > 100 && lap.sec > 20);
  if (laps.length < 2) return [];
  const p = session.params;
  const meters = p.m || (p.km ? p.km * 1000 : null);
  const seconds = p.on || p.s || (p.min ? p.min * 60 : null);
  const close = (value, target) => Math.abs(value - target) <= target * 0.15;
  return laps.filter((lap) => {
    const fast = (lap.sec / lap.m) * 1000 <= zone[1] + 30;
    if (!fast) return false;
    if (meters) return close(lap.m, meters);
    return close(lap.sec, seconds);
  });
}

const QUALITY_ZONE = {
  fartlek: 'soglia',
  hills: null,
  threshold: 'soglia',
  intervals: 'ripetute',
  race_pace: 'mezza',
};

function qualityPoints({ run, session, ctx }) {
  const zone = ctx.zones?.[QUALITY_ZONE[session.type]];
  const out = [];
  if (run.rpe != null && run.rpe <= 4) {
    out.push(
      point(
        25,
        'info',
        `Un lavoro sentito leggero (${run.rpe}/10)`,
        'Se succede spesso i tuoi ritmi sono rimasti indietro.',
        'Non forzare da solo: rifai il test dei 12 minuti e i ritmi si aggiornano.',
      ),
    );
  }
  if (!zone) return out;
  const laps = workLaps(run, session, zone);
  if (!laps.length) {
    out.push(
      point(
        15,
        'info',
        'Non vedo le singole ripetizioni',
        'La media di tutta l’uscita comprende riscaldamento e recuperi: non dice se il lavoro è venuto.',
        'Premi il tasto giro all’inizio e alla fine di ogni ripetizione e importa il file .FIT.',
      ),
    );
    return out;
  }
  const paces = laps.map((lap) => (lap.sec / lap.m) * 1000);
  const average = paces.reduce((a, b) => a + b, 0) / paces.length;
  const fade = paces.length > 2 ? paces.at(-1) - paces[0] : 0;
  const summary = `${laps.length} ripetizioni a ${formatPace(average)} (obiettivo ${formatPaceRange(zone)})`;
  if (fade > 12) {
    out.push(
      point(
        68,
        'warn',
        `L’ultima ripetizione ${Math.round(fade)}″ al km più lenta della prima`,
        'Sei partito sopra le tue possibilità di oggi: il lavoro rende quando è uniforme.',
        'La prossima volta fai la prima come se fosse la più lenta.',
      ),
    );
  }
  if (average < zone[0] - 8) {
    out.push(
      point(
        64,
        'warn',
        summary,
        'Più forte del previsto non allena meglio: cambia il tipo di sforzo e allunga il recupero.',
        'Resta nella forchetta; se ti sembra facile, sarà il prossimo test ad alzare i ritmi.',
      ),
    );
  } else if (average > zone[1] + 10) {
    out.push(
      point(
        42,
        'info',
        summary,
        'Una giornata sotto ritmo capita: caldo, vento, stanchezza.',
        'Se si ripete nel prossimo lavoro, rifai il test per ritarare i ritmi.',
      ),
    );
  } else {
    out.push(point(38, 'good', summary, 'Lo stimolo è quello voluto.', 'Domani riposo o facile.'));
  }
  return out;
}

function volumePoint({ run, runs }) {
  const monday = weekStart(run.date);
  const sum = (from, to) =>
    runs.filter((r) => r.date >= from && r.date < to).reduce((total, r) => total + r.km, 0);
  const current = sum(monday, addDays(run.date, 1));
  const weeks = [1, 2, 3].map((i) => sum(addDays(monday, -7 * i), addDays(monday, -7 * (i - 1))));
  if (weeks.filter((km) => km > 0).length < 3) return [];
  const usual = Math.max(...weeks);
  if (current <= usual * 1.3 + 2) return [];
  return [
    point(
      50,
      'warn',
      `Settimana a ${formatKm(current)} km, contro un massimo di ${formatKm(usual)} nelle tre prima`,
      'I chilometri settimanali stanno salendo in fretta.',
      'Tieni i prossimi giorni corti e facili.',
    ),
  ];
}

const TEST_NAMES = { easy: 'Test facile', cooper: 'Test dei 12 minuti', race: 'Prova o gara' };

/** Una corsa segnata come prova: conta il risultato, non il ritmo che "doveva" avere. */
function testPoints({ run }) {
  const pace = formatPace(paceOf(run));
  if (run.test === 'easy') {
    const out = [
      point(
        70,
        'good',
        `Test facile: ${formatKm(run.km, 2)} km a ${pace}`,
        'È il riferimento per le corse facili e per i lunghi.',
        'Rifallo sullo stesso percorso tra qualche settimana e confronta.',
      ),
    ];
    if (run.rpe >= 5) {
      out.push(
        point(
          72,
          'warn',
          `L’hai sentita ${run.rpe}/10: per un test facile è tanto`,
          'Il ritmo facile potrebbe uscire più veloce di quello giusto.',
          'Nelle prossime corse facili comanda il fiato: devi riuscire a parlare.',
        ),
      );
    }
    return out;
  }
  const cooper = run.test === 'cooper';
  return [
    point(
      70,
      'good',
      cooper && run.best?.t720
        ? `12 minuti: ${Math.round(run.best.t720)} metri`
        : `${formatKm(run.km, 2)} km a ${pace}`,
      'È una prova al massimo: da qui escono i ritmi delle schede e la stima sulla mezza.',
      cooper
        ? 'Domani riposo o molto facile.'
        : 'Prenditi qualche giorno facile prima del prossimo lavoro.',
    ),
  ];
}

const VERDICTS = {
  bad: 'Fermati un momento',
  warn: 'Da aggiustare',
  good: 'Ben fatta',
  info: 'Registrata',
};

/** Accorciare è lecito: lo si dice, senza invitare a recuperare. */
function shortPoint({ run, session }) {
  if (!session || isQuality(session.type) || run.km >= session.km * 0.85) return [];
  return [
    point(
      55,
      'info',
      `${formatKm(run.km)} km dei ${formatKm(session.km)} previsti`,
      'Accorciare quando serve è una scelta giusta.',
      'Non recuperare i chilometri: riprendi dal programma.',
    ),
  ];
}

/** I dati che mancano: in fondo alla lista, come suggerimento. */
function missingPoints({ run }) {
  const out = [];
  if (run.rpe == null) {
    out.push(
      point(
        6,
        'info',
        'Manca la fatica percepita',
        'È il dato che mi dice come hai reagito, anche senza cardiofrequenzimetro.',
        'Aggiungi un voto da 1 a 10.',
      ),
    );
  }
  if (!run.hr) {
    out.push(
      point(
        4,
        'info',
        'Niente frequenza cardiaca',
        'Giudico da ritmo, distanza e da come ti sei sentito.',
        'Se l’orologio la registra, importa il file .FIT.',
      ),
    );
  }
  return out;
}

const tunePoint = ({ run }) =>
  point(
    70,
    'good',
    `Gara di prova: ${formatKm(run.km, 2)} km a ${formatPace(paceOf(run))}`,
    'Vale come un test al massimo, se l’hai corsa tutta.',
    'Segnala come gara nella scheda della seduta e aggiorno i ritmi. Poi due giorni facili.',
  );

const HOT_SHIFT = 15;

/** Col caldo il ritmo giusto è più lento: il giudizio ne tiene conto. */
const judged = (ctx, run, session) =>
  run.conditions?.includes('hot') && !session?.adjust?.shift ? shiftZones(ctx, HOT_SHIFT) : ctx;

/** I commenti che dipendono da che cosa doveva essere quella corsa. */
function sessionPoints(input) {
  if (input.run.test) return testPoints(input);
  const type = input.session?.type;
  const easy = !type || EASY_TYPES.includes(type);
  const out = [];
  if (easy) out.push(...easyPoints(input));
  if (type === 'tune_race') out.push(tunePoint(input));
  if (type && isLong(type)) out.push(...longPoints(input));
  if (type && isQuality(type)) out.push(...qualityPoints(input));
  return out;
}

function overallTone(points) {
  const has = (tone) => points.some((p) => p.tone === tone);
  if (has('bad')) return 'bad';
  if (has('warn')) return 'warn';
  return has('good') ? 'good' : 'info';
}

function titleOf(run, session) {
  if (run.test) return TEST_NAMES[run.test];
  return session ? WORKOUTS[session.type].name : 'Corsa fuori programma';
}

/**
 * @param {object} input `run`, `runs` (tutte), `session` (se era nel piano), `plan`, `ctx`, `profile`
 * @returns {{tone: string, verdict: string, points: object[]}}
 */
export function analyzeRun({ run, runs, session = null, plan = null, ctx, profile }) {
  // Una prova si giudica da prova, anche se quel giorno non era in programma.
  const planned = run.test ? null : session;
  const input = { run, runs, session: planned, plan, ctx: judged(ctx, run, planned), profile };
  const hardByDesign = run.test || ['race', 'test_cooper', 'tune_race'].includes(planned?.type);
  const easy = !hardByDesign && (!planned || EASY_TYPES.includes(planned.type));
  // Con dati impossibili i confronti su ritmo e distanza direbbero sciocchezze.
  const found = looksWrong(run)
    ? [...painPoints(input), oddDataPoint(input)]
    : [
        ...painPoints(input),
        ...volumePoint(input),
        ...(hardByDesign ? [] : jumpPoint(input)),
        ...sessionPoints(input),
        ...insightPoints({ ...input, easy }),
        ...shortPoint(input),
        ...missingPoints(input),
      ];
  const points = found.sort((a, b) => b.priority - a.priority).slice(0, MAX_POINTS);
  const tone = overallTone(points);
  return { tone, verdict: VERDICTS[tone], title: titleOf(run, planned), points };
}
