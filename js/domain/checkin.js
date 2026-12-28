/**
 * "Come stai oggi?": da poche risposte a che cosa fare della seduta, e perché.
 *
 * Due conti separati. La stanchezza (sonno, energie, gambe, testa, ieri) decide se
 * alleggerire o riposare. Le condizioni (meteo, posto) decidono come correre: più piano,
 * a sensazione, al coperto o un altro giorno.
 */
import { fitTime, isHardDay, isSpeed, shorten, toEasy } from './adjust.js';
import { fitLong, floorHalf, isLong } from './sizing.js';

const FATIGUE = {
  sleep: {
    short: [1, 'Hai dormito poco.'],
    awful: [2, 'Hai quasi saltato la notte.'],
  },
  energy: {
    tired: [1, 'Ti senti stanco.'],
    empty: [2, 'Ti senti svuotato.'],
  },
  legs: {
    heavy: [1, 'Gambe pesanti.'],
    sore: [2, 'Gambe indolenzite.'],
  },
  stress: { high: [1, 'Giornata pesante di testa: conta anche quella.'] },
  illness: { cold: [1, 'Raffreddore: il corpo sta già lavorando.'] },
  extra: {
    period: [1, 'Ciclo doloroso: oggi si va a sensazione.'],
    vaccine: [2, 'Vaccino recente: il corpo sta già lavorando.'],
    jetlag: [1, 'Il fuso orario scombina sonno ed energie.'],
  },
  yesterday: {
    gym: [1, 'Ieri hai allenato le gambe in palestra.'],
    match: [1, 'Ieri partita: scatti e cambi di direzione lasciano il segno.'],
    bike: [1, 'Ieri bici lunga.'],
    work: [1, 'Tante ore in piedi: le gambe le hanno già usate.'],
    alcohol: [1, 'Con l’alcol si recupera peggio e ci si disidrata.'],
    travel: [0.5, 'Il viaggio irrigidisce.'],
    meal: [1, 'Con poco carburante il lavoro non viene.'],
  },
};

/** Punti di stanchezza e motivi, nell'ordine delle domande. */
export function fatigueOf(answers) {
  const reasons = [];
  let score = 0;
  for (const [key, values] of Object.entries(FATIGUE)) {
    const given = [answers[key]].flat();
    for (const value of given) {
      const found = values[value];
      if (!found) continue;
      score += found[0];
      reasons.push(found[1]);
    }
  }
  return { score, reasons };
}

const WEATHER = {
  warm: {
    shift: 10,
    tips: ['Caldo: parti più piano, porta acqua oltre i 45 minuti e scegli l’ombra.'],
  },
  hot: {
    shift: 20,
    easyOnly: true,
    factor: 0.8,
    effort: true,
    tips: [
      'Molto caldo: corri presto o dopo il tramonto, bevi prima di uscire, guarda la fatica e non il ritmo.',
      'Mal di testa, brividi, confusione o pelle d’oca col caldo: fermati, vai all’ombra, chiama il 112 se non passa.',
    ],
  },
  extreme: {
    shift: 30,
    easyOnly: true,
    factor: 0.6,
    effort: true,
    move: true,
    tips: [
      'Sopra i 32° il colpo di calore è un rischio vero: meglio al coperto, all’alba o un altro giorno.',
    ],
  },
  cold: {
    tips: [
      'Gelo: a strati, guanti e cappello. Riscaldati più a lungo e non fare scatti a muscoli freddi.',
    ],
  },
  ice: {
    move: true,
    tips: ['Ghiaccio o neve: il rischio di cadere non vale la seduta.'],
  },
  storm: {
    move: true,
    tips: ['Con i fulmini non si sta all’aperto.'],
  },
  rain: {
    tips: ['Pioggia: vaselina dove sfrega, cappellino, e attento a tombini e strisce.'],
  },
  wind: {
    effort: true,
    tips: ['Vento: corri a sensazione. Parti controvento e torna con il vento alle spalle.'],
  },
  smog: {
    easyOnly: true,
    tips: ['Aria cattiva: stai lontano dal traffico o corri al coperto, niente lavori intensi.'],
  },
  dark: {
    tips: ['Buio: luce, qualcosa di riflettente e un percorso che conosci. Cuffie a volume basso.'],
  },
  humid: {
    shift: 10,
    tips: ['Umidità alta: il sudore non evapora. Parti piano e bevi.'],
  },
  fog: {
    tips: ['Nebbia: vestiti visibili, luce anche di giorno e strade senza traffico.'],
  },
};

/** Situazioni del corpo che chiedono solo corsa facile. */
const BODY_CARE = {
  blood: {
    easyOnly: true,
    factor: 0.7,
    tips: [
      'Dopo una donazione: il giorno stesso meglio riposare. Nei giorni dopo solo facile; lavori e test possono venire più lenti per due o tre settimane.',
    ],
  },
  antibiotic: {
    easyOnly: true,
    tips: [
      'Con un antibiotico chiedi al medico prima di correre forte: quelli che finiscono in “floxacina” possono rendere fragili i tendini.',
    ],
  },
};

const PLACES = {
  treadmill: {
    tips: [
      'Sul tapis metti l’1% di pendenza e un ventilatore. Il ritmo dell’orologio al polso può sbagliare.',
    ],
  },
  trail: {
    effort: true,
    tips: ['Sterrato e salite: conta la fatica, non il ritmo. In salita ripida cammina pure.'],
  },
  mountain: {
    effort: true,
    tips: ['In montagna il ritmo non conta: corri a sensazione e tieni i primi giorni facili.'],
  },
  sand: {
    effort: true,
    easyOnly: true,
    factor: 0.8,
    tips: ['Sulla sabbia polpacci e tendine d’Achille lavorano molto di più: poco e piano.'],
  },
  track: { tips: ['In pista cambia senso di marcia tra una volta e l’altra, se si può.'] },
};

/** Meteo, posto e stato del corpo, sommati. Sul tapis il meteo non conta. */
export function conditionsOf(answers) {
  const indoor = answers.place === 'treadmill';
  const active = indoor ? [] : answers.weather || [];
  const list = [
    ...(answers.extra || []).map((key) => BODY_CARE[key]),
    ...active.map((key) => WEATHER[key]),
    PLACES[answers.place],
  ].filter(Boolean);
  return {
    shift: Math.max(0, ...list.map((c) => c.shift || 0)),
    factor: Math.min(1, ...list.map((c) => c.factor || 1)),
    easyOnly: list.some((c) => c.easyOnly),
    effort: list.some((c) => c.effort),
    move: list.some((c) => c.move),
    tips: list.flatMap((c) => c.tips),
  };
}

/** Quanto alleggerire: `null` se si fa com'è scritta. */
function easing(score, type) {
  if (score >= 4) return { factor: 0.6 };
  if (score >= 2 && isHardDay(type)) return { factor: 0.75 };
  if (score >= 3) return { factor: 0.67 };
  return null;
}

const mustRest = (answers, score) =>
  score >= 6 ||
  (answers.energy === 'empty' && (answers.sleep === 'awful' || answers.legs === 'sore'));

const VERDICTS = {
  illness: {
    title: 'Oggi riposo',
    text: 'Con febbre, tosse di petto o stomaco sottosopra non si corre.',
  },
  pain: { title: 'Guardiamo il dolore', text: 'Prima di decidere dimmi dove e quanto fa male.' },
  rest: {
    title: 'Oggi riposo',
    text: 'Hai troppi segnali insieme: il riposo oggi allena più della corsa.',
  },
  move: {
    title: 'Meglio spostarla',
    text: 'Fuori non ci sono le condizioni. Cambia giorno, o vai sul tapis.',
  },
  ease: {
    title: 'Alleggeriamo',
    text: 'Fai la versione qui sotto: conta arrivare bene ai prossimi giorni.',
  },
  care: {
    title: 'Si può fare',
    text: 'Parti tranquillo e dopo 10 minuti decidi: se va peggio, accorcia.',
  },
  go: { title: 'Via libera', text: 'Nessun segnale contrario: fai la seduta come è scritta.' },
};

const verdict = (action, extra) => ({
  action,
  ...VERDICTS[action],
  reasons: [],
  tips: [],
  ...extra,
});

const timeFor = (answers) => (answers.time === 'full' ? null : Number(answers.time));

/** Un test fatto in condizioni storte dà ritmi sbagliati: perché rimandarlo, o `null`. */
function postpone(answers, session, { score, outside }) {
  if (score >= 2) return 'Da stanco il risultato sarebbe falsato, e i ritmi con lui. Spostalo.';
  if (outside.easyOnly) return 'Con queste condizioni non si va al massimo. Spostalo.';
  const minutes = timeFor(answers);
  return minutes && session.min > minutes
    ? 'Il test non si accorcia: serve tutto il tempo. Spostalo a un giorno più libero.'
    : null;
}

function raceAdvice(answers, score) {
  const tips = conditionsOf(answers).tips;
  if (score >= 2) {
    tips.unshift(
      'La notte prima di una gara si dorme spesso male: non cambia la prestazione. Parti 10″ al km più piano e decidi a metà.',
    );
  }
  return tips;
}

/**
 * @param {object} answers vedi data/checkin.js
 * @param {{type: string}} session la seduta di oggi
 * @returns {object} `action`, `title`, `text`, `reasons`, `tips` e, se serve, `change`
 */
export function assessDay(answers, session) {
  const { score, reasons } = fatigueOf(answers);
  const outside = conditionsOf(answers);
  const base = { reasons, tips: outside.tips };
  if (answers.illness === 'sick') return verdict('illness', base);
  if (answers.pain === 'yes') return verdict('pain', base);
  if (session.type === 'race' || session.type === 'tune_race') {
    return verdict(score >= 1 || outside.tips.length ? 'care' : 'go', {
      reasons,
      tips: raceAdvice(answers, score),
    });
  }
  if (mustRest(answers, score)) return verdict('rest', base);
  if (outside.move) return verdict('move', base);
  const test = session.type.startsWith('test_');
  const why = test && postpone(answers, session, { score, outside });
  if (why) return verdict('move', { ...base, title: 'Il test meglio un altro giorno', text: why });
  const change = changeFor(answers, session, { score, outside });
  if (change) return verdict('ease', { ...base, change });
  return verdict(score >= 1 ? 'care' : 'go', base);
}

/** Tutto quello che va toccato nella seduta; `null` se resta com'è. */
function changeFor(answers, session, { score, outside }) {
  const ease = easing(score, session.type);
  const minutes = timeFor(answers);
  const change = {
    factor: ease ? Math.min(ease.factor, outside.factor) : outside.factor,
    tired: Boolean(ease),
    easyOnly: outside.easyOnly && isSpeed(session.type),
    minutes: minutes && session.min > minutes ? minutes : null,
    shift: outside.shift,
    effort: outside.effort,
  };
  const reshapes =
    change.tired ||
    change.easyOnly ||
    change.minutes ||
    (change.factor < 1 && isLong(session.type));
  return reshapes || change.shift || change.effort ? change : null;
}

/** La seduta di oggi dopo le correzioni: prima la forma, poi il tempo a disposizione. */
export function applyDay(session, change, ctx) {
  let next = { type: session.type, params: session.params };
  if (change.tired && session.type === 'runwalk') {
    next = session;
  } else if (change.easyOnly) {
    next = toEasy(session, 30, ctx);
  } else if (change.tired) {
    next = shorten(session, change.factor, ctx);
  } else if (change.factor < 1 && isLong(session.type)) {
    next = fitLong(session, Math.max(3, floorHalf(session.params.km * change.factor)));
  }
  if (change.minutes) next = fitTime({ ...session, ...next }, change.minutes, ctx);
  return { type: next.type, params: next.params };
}
