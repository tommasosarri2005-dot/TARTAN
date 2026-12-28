/**
 * Le schede: che cos'è ogni allenamento, a cosa serve, come si fa e come si costruisce.
 *
 * Un allenamento salvato nel piano è solo { type, params }. I passi, i ritmi, i chilometri
 * e i minuti si calcolano qui ogni volta, così dopo un nuovo test i ritmi si aggiornano da soli.
 */
import { formatKm, formatShort } from '../utils/format.js';

const WALK_PACE = 660;
const DEFAULT_EASY_PACE = 420;
const STRIDE_METERS = 80;

/** Ritmo medio di una zona; se manca il dato si stima dal ritmo facile (serve solo per i totali). */
const OFFSETS = { recupero: 30, facile: 0, medio: -35, mezza: -55, soglia: -70, ripetute: -105 };

function zonePace(zone, ctx) {
  const known = ctx.zones?.[zone];
  if (known) return (known[0] + known[1]) / 2;
  const easy = ctx.zones?.facile
    ? (ctx.zones.facile[0] + ctx.zones.facile[1]) / 2
    : ctx.easyPace || DEFAULT_EASY_PACE;
  return Math.max(200, easy + (OFFSETS[zone] ?? 0));
}

/* ---------- Mattoni ---------- */

/** Un tratto continuo, a tempo o a distanza. `shift`: secondi al km in più o in meno sulla zona. */
function segment(ctx, { kind, label, zone, minutes, km, note, shift = 0 }) {
  const pace = zone === 'cammino' ? WALK_PACE : zonePace(zone, ctx) + shift;
  const seconds = minutes ? minutes * 60 : km * pace;
  const distance = km ?? seconds / pace;
  return {
    kind,
    label,
    zone,
    note,
    shift,
    main: km ? `${formatKm(km)} km` : formatShort(seconds),
    seconds,
    km: distance,
  };
}

/** Ripetizioni con recupero tra una e l'altra (l'ultima non ha recupero). */
function repeat(ctx, { label, reps, zone, seconds, meters, rest, restHow, note }) {
  const pace = zonePace(zone, ctx);
  const workSeconds = seconds ?? (meters / 1000) * pace;
  const workKm = meters ? meters / 1000 : workSeconds / pace;
  const restPace = restHow === 'cammino' ? WALK_PACE : zonePace('recupero', ctx);
  const breaks = Math.max(0, reps - 1);
  let size = seconds ? formatShort(seconds) : `${meters} m`;
  if (meters >= 1000) size = `${formatKm(meters / 1000)} km`;
  return {
    kind: 'work',
    label,
    zone,
    note,
    reps,
    main: reps > 1 ? `${reps} × ${size}` : size,
    size: { meters: meters || null, seconds: seconds || null },
    restSeconds: breaks ? rest : 0,
    restHow,
    rest: breaks
      ? `recupero ${formatShort(rest)} ${restHow === 'cammino' ? 'camminando' : 'di corsa lentissima'} tra una e l’altra`
      : null,
    seconds: reps * workSeconds + breaks * rest,
    km: reps * workKm + (breaks * rest) / restPace,
  };
}

function strides(ctx, n, label = 'Allunghi') {
  const each = 20;
  const walk = 60;
  return {
    kind: 'strides',
    label,
    main: `${n} × ${STRIDE_METERS} m`,
    note: 'Parti piano e accelera fino a veloce ma sciolto, non uno sprint. Torna camminando.',
    reps: n,
    seconds: n * (each + walk),
    km: (n * STRIDE_METERS * 2) / 1000,
  };
}

const drills = {
  kind: 'drills',
  label: 'Mobilità e andature',
  main: '4 min',
  note: 'Prima sciogli anche e caviglie, poi le andature: servono ad arrivare pronti alla parte veloce.',
  howTo: [
    ['Slanci della gamba', '10 avanti e indietro e 10 di lato per parte, appoggiato a un muro.'],
    ['Caviglie', '10 giri per parte in ogni direzione.'],
    ['Skip basso', '2 × 20 m: ginocchia poco alte, passi rapidi, appoggio sull’avampiede.'],
    ['Calciata dietro', '2 × 20 m: talloni verso i glutei, busto dritto.'],
    ['Corsa laterale', '2 × 20 m: passi accostati senza incrociare, una volta per lato.'],
  ],
  seconds: 240,
  km: 0.2,
};

const warmUp = (ctx, minutes) =>
  segment(ctx, {
    kind: 'warmup',
    label: 'Riscaldamento',
    zone: 'facile',
    minutes,
    note: 'I primi minuti vanno ancora più piano del solito.',
  });

const coolDown = (ctx, minutes) =>
  segment(ctx, {
    kind: 'cooldown',
    label: 'Defaticamento',
    zone: 'recupero',
    minutes,
    note: 'Poi 3–5 minuti camminando prima di fermarti.',
  });

/** Riscaldamento completo per i lavori veloci. */
const fullWarmUp = (ctx, p) => [warmUp(ctx, p.warm ?? 12), drills, strides(ctx, 3)];

/* ---------- Testi comuni ---------- */

const STOP_ALWAYS =
  'Fermati subito per dolore o peso al petto, capogiro, fiato anomalo (chiama il 112), o per un dolore che ti fa cambiare il modo di correre.';

const QUALITY_MISTAKES = [
  'Partire troppo forte: l’ultima ripetizione deve essere veloce come la prima.',
  'Accorciare il recupero o correrlo forte: serve a far bene la ripetizione dopo.',
  'Saltare il riscaldamento perché “oggi ho poco tempo”: è meglio togliere una ripetizione.',
];

/* ---------- Catalogo ---------- */

/**
 * Per ogni tipo: testi fissi e `build(params, ctx)` che restituisce titolo e passi.
 * `hard` segna i giorni impegnativi (mai due di fila).
 */
export const WORKOUTS = {
  easy: {
    name: 'Corsa facile',
    hard: false,
    icon: 'run',
    purpose:
      'È la base di tutto: allena cuore, polmoni e muscoli a usare meglio l’ossigeno, con poco stress. La maggior parte dei tuoi chilometri deve essere così.',
    how: [
      'Ritmo da conversazione: se non riesci a dire una frase intera, rallenta.',
      'Il ritmo indicato è un tetto più che un obiettivo: andare più piano va benissimo.',
      'In salita guarda la fatica, non il ritmo; se serve cammina.',
    ],
    mistakes: [
      'Correrla troppo forte: è l’errore più comune, e ti fa arrivare stanco ai giorni che contano.',
    ],
    reduced: 'Fai 20 minuti molto lenti, anche alternati a camminata, oppure riposa.',
    build: (p, ctx) => ({
      subtitle: formatShort(p.min * 60),
      steps: [
        segment(ctx, {
          kind: 'run',
          label: 'Corsa a ritmo da conversazione',
          zone: 'facile',
          minutes: p.min,
        }),
      ],
    }),
  },

  strides: {
    name: 'Facile con allunghi',
    hard: false,
    icon: 'bolt',
    purpose:
      'Corsa facile più qualche accelerazione breve: tengono le gambe reattive e migliorano il modo di correre senza affaticare.',
    how: [
      'La parte lunga è una vera corsa facile.',
      'Negli allunghi corri alto, braccia sciolte, passi rapidi; decelera gradualmente.',
      'Falli su un tratto piano e libero.',
    ],
    mistakes: [
      'Trasformare gli allunghi in sprint al massimo.',
      'Non recuperare tra un allungo e l’altro.',
    ],
    reduced: 'Togli gli allunghi e fai solo la corsa facile.',
    build: (p, ctx) => ({
      subtitle: `${formatShort(p.min * 60)} + ${p.n} allunghi`,
      steps: [
        segment(ctx, { kind: 'run', label: 'Corsa facile', zone: 'facile', minutes: p.min }),
        strides(ctx, p.n),
      ],
    }),
  },

  long: {
    name: 'Lungo lento',
    hard: true,
    icon: 'road',
    purpose:
      'L’allenamento più importante per la mezza: abitua gambe, tendini e testa a stare in movimento a lungo e a usare meglio le scorte di energia.',
    how: [
      'Parti più piano di quanto ti verrebbe: i primi 2 km sono di riscaldamento.',
      'Sopra i 75 minuti porta da bere e 30–60 g di carboidrati per ogni ora (gel, banana, caramelle): è anche la prova generale della gara.',
      'Il giorno prima niente gambe pesanti e niente cene nuove.',
    ],
    mistakes: [
      'Andare a ritmo gara “perché mi sento bene”: il lungo serve per la durata, non per la velocità.',
      'Allungarlo oltre il programma: un salto di distanza è la causa più tipica di infortunio.',
    ],
    reduced: 'Accorcia di un terzo e resta molto lento. Se sei malato, salta.',
    build: (p, ctx) => ({
      subtitle: `${formatKm(p.km)} km lenti`,
      steps: [
        segment(ctx, {
          kind: 'run',
          label: 'Corsa lunga e lenta',
          zone: 'facile',
          km: p.km,
          note: 'Se all’inizio sembra troppo facile, è il ritmo giusto.',
        }),
      ],
    }),
  },

  long_prog: {
    name: 'Lungo in progressione',
    hard: true,
    icon: 'road',
    purpose:
      'Insegna a finire in crescendo: la parte veloce arriva con le gambe già stanche, come negli ultimi chilometri della gara.',
    how: [
      'La prima parte è davvero lenta: la progressione riesce solo se parti piano.',
      'Aumenta a gradini, senza strappi.',
      'Bevi e mangia come nel lungo lento.',
    ],
    mistakes: [
      'Cominciare già a ritmo medio.',
      'Finire in volata: l’ultimo km è al ritmo previsto, non oltre.',
    ],
    reduced: 'Falla tutta lenta.',
    build: (p, ctx) => ({
      subtitle: `${formatKm(p.km)} km, ultimi ${formatKm(p.fastKm)} in crescendo`,
      steps: [
        segment(ctx, { kind: 'run', label: 'Parte lenta', zone: 'facile', km: p.km - p.fastKm }),
        segment(ctx, {
          kind: 'work',
          label: 'Finale in crescendo',
          zone: 'medio',
          km: p.fastKm,
          note: 'Puoi chiudere l’ultimo km al ritmo mezza se le gambe rispondono.',
        }),
      ],
    }),
  },

  long_race: {
    name: 'Lungo con ritmo gara',
    hard: true,
    icon: 'flag',
    purpose:
      'La prova generale: blocchi al ritmo della mezza dentro un lungo. Ti fa conoscere il ritmo e provare bevande e gel.',
    how: [
      'Usa scarpe, calze e abbigliamento che pensi di usare in gara.',
      'Nei blocchi cerca il ritmo e tienilo uguale, non inseguire il secondo al chilometro.',
      'Prendi acqua e carboidrati come farai il giorno della gara.',
    ],
    mistakes: [
      'Fare i blocchi più forti del ritmo gara.',
      'Provare un gel nuovo il giorno della gara invece che oggi.',
    ],
    reduced: 'Fai un solo blocco, o tutto lento e più corto.',
    build: (p, ctx) => {
      const easy = Math.max(2, p.km - p.reps * p.blockKm - (p.reps - 1));
      return {
        subtitle: `${formatKm(p.km)} km con ${p.reps} × ${formatKm(p.blockKm)} km a ritmo mezza`,
        steps: [
          segment(ctx, { kind: 'warmup', label: 'Avvio lento', zone: 'facile', km: easy * 0.7 }),
          repeat(ctx, {
            label: 'Blocchi a ritmo mezza',
            reps: p.reps,
            zone: 'mezza',
            meters: p.blockKm * 1000,
            rest: Math.round(zonePace('recupero', ctx)),
            note: 'Tra un blocco e l’altro 1 km molto lento.',
          }),
          segment(ctx, {
            kind: 'cooldown',
            label: 'Chiusura lenta',
            zone: 'facile',
            km: easy * 0.3,
          }),
        ],
      };
    },
  },

  fartlek: {
    name: 'Fartlek',
    hard: true,
    icon: 'bolt',
    purpose:
      'Gioco di ritmo a sensazione: il primo passo verso i lavori veloci, senza l’ansia del cronometro.',
    how: [
      'Nei tratti veloci sali a “impegnativo”: 7–8 su 10, non di più.',
      'Nei tratti lenti corri davvero piano finché il respiro torna tranquillo.',
    ],
    mistakes: QUALITY_MISTAKES,
    reduced: 'Fai metà dei cambi di ritmo, o solo corsa facile.',
    build: (p, ctx) => ({
      subtitle: `${p.reps} × ${formatShort(p.on)} veloce / ${formatShort(p.off)} lento`,
      steps: [
        warmUp(ctx, p.warm ?? 10),
        repeat(ctx, {
          label: 'Cambi di ritmo',
          reps: p.reps,
          zone: 'soglia',
          seconds: p.on,
          rest: p.off,
          note: 'Vai a sensazione: il ritmo indicato è solo un riferimento.',
        }),
        coolDown(ctx, p.cool ?? 8),
      ],
    }),
  },

  hills: {
    name: 'Salite brevi',
    hard: true,
    icon: 'hill',
    purpose:
      'Forza specifica per la corsa: rinforzano polpacci, glutei e tendini e insegnano a spingere, con meno impatto delle ripetute in piano.',
    how: [
      'Cerca una salita regolare, pendenza media (circa 4–8%).',
      'Sali con passi corti e rapidi, busto alto, forte ma sempre composto.',
      'Scendi camminando: il recupero deve essere completo.',
    ],
    mistakes: ['Salire al massimo e “rompere” la corsa.', 'Scendere correndo forte.'],
    reduced: 'Metà delle salite, o solo corsa facile in piano.',
    build: (p, ctx) => ({
      subtitle: `${p.reps} salite da ${formatShort(p.s)}`,
      steps: [
        warmUp(ctx, p.warm ?? 12),
        drills,
        repeat(ctx, {
          label: 'Salite',
          reps: p.reps,
          zone: 'ripetute',
          seconds: p.s,
          rest: p.s * 3,
          restHow: 'cammino',
          note: 'Conta la fatica (8 su 10), non il ritmo.',
        }),
        coolDown(ctx, p.cool ?? 8),
      ],
    }),
  },

  threshold: {
    name: 'Soglia',
    hard: true,
    icon: 'gauge',
    purpose:
      'Alza il ritmo che riesci a tenere a lungo: in gara ti permette di andare più forte restando sotto controllo.',
    how: [
      '“Forte ma comodo”: finisci sapendo che avresti potuto farne ancora un po’.',
      'Meglio 5 secondi al km più piano che 5 più forte.',
      'Se c’è vento o salita, segui la fatica.',
    ],
    mistakes: QUALITY_MISTAKES,
    reduced: 'Togli un blocco o fai 30 minuti di corsa facile.',
    build: (p, ctx) => ({
      subtitle: p.reps > 1 ? `${p.reps} × ${p.min}′ a soglia` : `${p.min}′ continui a soglia`,
      steps: [
        ...fullWarmUp(ctx, p),
        repeat(ctx, {
          label: p.reps > 1 ? 'Blocchi a soglia' : 'Tratto continuo a soglia',
          reps: p.reps,
          zone: 'soglia',
          seconds: p.min * 60,
          rest: p.rest ?? 120,
        }),
        coolDown(ctx, p.cool ?? 10),
      ],
    }),
  },

  intervals: {
    name: 'Ripetute',
    hard: true,
    icon: 'gauge',
    purpose:
      'Lavoro intenso che alza il motore (il consumo massimo di ossigeno): dopo, il ritmo gara sembra più leggero.',
    how: [
      'Forte ma controllato, ritmo uguale in tutte le ripetizioni.',
      'Il recupero è corsa lentissima o cammino, senza fretta.',
      'Se non stai più nel ritmo (oltre 10″ al km più lento), chiudi lì: il lavoro è fatto.',
    ],
    mistakes: QUALITY_MISTAKES,
    reduced: 'Fai metà delle ripetizioni, oppure sostituiscile con corsa facile.',
    build: (p, ctx) => ({
      subtitle: `${p.reps} × ${p.m >= 1000 ? `${formatKm(p.m / 1000)} km` : `${p.m} m`}`,
      steps: [
        ...fullWarmUp(ctx, p),
        repeat(ctx, {
          label: 'Ripetute',
          reps: p.reps,
          zone: 'ripetute',
          meters: p.m,
          rest: p.rest ?? 150,
        }),
        coolDown(ctx, p.cool ?? 10),
      ],
    }),
  },

  race_pace: {
    name: 'Ritmo gara',
    hard: true,
    icon: 'flag',
    purpose:
      'Fissa il ritmo della mezza nelle gambe e nella testa: in gara lo riconoscerai senza guardare sempre l’orologio.',
    how: [
      'I primi metri di ogni blocco servono a trovare il ritmo: non partire in volata.',
      'Guarda il ritmo del chilometro intero, non quello istantaneo del GPS.',
      'Prova a indovinare il ritmo prima di guardare l’orologio.',
    ],
    mistakes: QUALITY_MISTAKES,
    reduced: 'Un blocco in meno.',
    build: (p, ctx) => ({
      subtitle: `${p.reps} × ${formatKm(p.km)} km a ritmo mezza`,
      steps: [
        ...fullWarmUp(ctx, p),
        repeat(ctx, {
          label: 'Blocchi a ritmo mezza',
          reps: p.reps,
          zone: 'mezza',
          meters: p.km * 1000,
          rest: p.rest ?? 120,
        }),
        coolDown(ctx, p.cool ?? 10),
      ],
    }),
  },

  shakeout: {
    name: 'Sgambata pre-gara',
    hard: false,
    icon: 'run',
    purpose:
      'Sciogliere le gambe senza consumare energie. Non allena più nulla: serve a sentirsi pronti.',
    how: [
      'Cortissima e tranquilla.',
      'Prepara pettorale, chip, scarpe, gel e certificato, e controlla orario e percorso.',
    ],
    mistakes: ['Voler “provare la gamba” con un tratto forte.'],
    reduced: 'Salta e riposa: non cambia nulla.',
    build: (p, ctx) => ({
      subtitle: `${p.min}′ + ${p.n} allunghi`,
      steps: [
        segment(ctx, {
          kind: 'run',
          label: 'Corsa leggerissima',
          zone: 'recupero',
          minutes: p.min,
        }),
        strides(ctx, p.n),
      ],
    }),
  },

  tune_race: {
    name: 'Gara di prova',
    hard: true,
    icon: 'flag',
    purpose:
      'Una gara più corta lungo la strada: ti fa provare la partenza, la folla e la colazione, e il risultato aggiorna i ritmi di tutte le schede.',
    how: [
      'Parti più piano di quanto ti dice l’adrenalina: il primo chilometro decide la gara.',
      'Usa scarpe, maglia e colazione che pensi di usare anche alla mezza.',
      'Dopo l’arrivo segna il tempo: da lì ricalcolo i tuoi ritmi.',
    ],
    mistakes: [
      'Trattarla come la gara della vita e saltare il recupero dei giorni dopo.',
      'Provare qualcosa di nuovo: scarpe, gel o colazione mai testati.',
    ],
    reduced: 'Corrila come un allenamento, senza guardare il tempo, o salta: non è obbligatoria.',
    build: (p, ctx) => ({
      subtitle: `${formatKm(p.km)} km al meglio che riesci`,
      steps: [
        warmUp(ctx, 15),
        strides(ctx, 3),
        segment(ctx, {
          kind: 'work',
          label: 'Gara',
          zone: p.km <= 7 ? 'soglia' : 'mezza',
          km: p.km,
          shift: p.km <= 7 ? -5 : -10,
          note: 'Il ritmo scritto è solo un riferimento: conta correrla in modo uniforme.',
        }),
        coolDown(ctx, 10),
      ],
    }),
  },

  runwalk: {
    name: 'Corsa e cammino',
    hard: false,
    icon: 'walk',
    purpose:
      'Il modo più sicuro di iniziare: il cuore si allena da subito, e tendini e ossa hanno il tempo di abituarsi all’impatto.',
    how: [
      'La corsa è lentissima, quasi un trotto: devi riuscire a parlare.',
      'Cammina a passo svelto nei recuperi.',
      'Passa alla settimana dopo solo se questa è andata bene: ripeterla non è un fallimento.',
    ],
    mistakes: [
      'Correre forte nei tratti di corsa.',
      'Saltare avanti di due settimane perché “sto bene”.',
    ],
    reduced: 'Fai la versione della settimana precedente, o 30 minuti di cammino.',
    build: (p, ctx) => ({
      subtitle:
        p.reps > 1
          ? `${p.reps} × ${formatShort(p.run)} di corsa`
          : `${formatShort(p.run)} di corsa continua`,
      steps: [
        segment(ctx, { kind: 'warmup', label: 'Camminata svelta', zone: 'cammino', minutes: 5 }),
        repeat(ctx, {
          label: p.reps > 1 ? 'Corsa lenta alternata al cammino' : 'Corsa lenta continua',
          reps: p.reps,
          zone: 'facile',
          seconds: p.run,
          rest: p.walk,
          restHow: 'cammino',
        }),
        segment(ctx, { kind: 'cooldown', label: 'Camminata', zone: 'cammino', minutes: 5 }),
      ],
    }),
  },

  test_easy: {
    name: 'Test facile',
    hard: false,
    icon: 'test',
    purpose:
      'Misura il tuo ritmo comodo di oggi. Serve a tarare le corse facili e i lunghi, che saranno la gran parte del piano.',
    how: [
      'Percorso piano, lo stesso che potrai rifare tra qualche settimana.',
      'Corri 30 minuti riuscendo sempre a parlare. Non è una gara contro te stesso.',
      'Alla fine segna distanza, fatica da 1 a 10 e, se ce l’hai, la frequenza cardiaca media.',
    ],
    mistakes: ['Correre forte per “fare un bel risultato”: falserebbe tutti i ritmi.'],
    reduced: 'Se oggi non stai bene, rimanda: un test fatto male non serve.',
    build: (p, ctx) => ({
      subtitle: '30 minuti a ritmo da conversazione',
      steps: [
        segment(ctx, { kind: 'warmup', label: 'Camminata svelta', zone: 'cammino', minutes: 5 }),
        segment(ctx, {
          kind: 'work',
          label: 'Corsa facile da misurare',
          zone: 'facile',
          minutes: 30,
        }),
        segment(ctx, { kind: 'cooldown', label: 'Camminata', zone: 'cammino', minutes: 5 }),
      ],
    }),
  },

  test_cooper: {
    name: 'Test dei 12 minuti',
    hard: true,
    icon: 'test',
    purpose:
      'Il test di Cooper: quanta strada fai in 12 minuti al massimo. Dalla distanza si ricavano il tuo livello, i ritmi dei lavori e la previsione sulla mezza.',
    how: [
      'Meglio su una pista (30 giri da 400 m sono 12 km, a te ne serviranno 5–8) o su un percorso piano senza semafori.',
      'Riposa il giorno prima. Niente gambe in palestra nelle 48 ore precedenti.',
      'Parti a un ritmo che pensi di tenere fino in fondo; negli ultimi 3 minuti dai quello che resta.',
      'Conta solo la distanza dei 12 minuti, non riscaldamento e defaticamento. Sul Forerunner premi il giro (lap) all’inizio e alla fine.',
    ],
    mistakes: [
      'Partire a tutta e spegnersi a metà.',
      'Farlo stanco, col caldo forte o dopo un pasto.',
    ],
    reduced: 'Rimanda di qualche giorno: va fatto solo se stai bene.',
    build: (p, ctx) => ({
      subtitle: '12 minuti al massimo, a ritmo costante',
      steps: [
        ...fullWarmUp(ctx, { warm: p.warm ?? 12 }),
        {
          kind: 'work',
          label: 'Test',
          zone: 'massimo',
          main: '12′',
          note: 'Segna la distanza in metri. È il dato che decide i tuoi ritmi.',
          seconds: 720,
          km: 720 / zonePace('soglia', ctx),
        },
        coolDown(ctx, p.cool ?? 10),
      ],
    }),
  },

  race: {
    name: 'Mezza maratona',
    hard: true,
    icon: 'flag',
    purpose: 'Il giorno per cui hai lavorato. 21,097 km.',
    how: [
      'Niente di nuovo: scarpe, vestiti, colazione e gel già provati in allenamento.',
      'Colazione 2–3 ore prima, ricca di carboidrati e facile da digerire.',
      'Parti 5–10″ al km più piano del ritmo gara per i primi 3 km.',
      'Bevi secondo la sete, senza esagerare; 30–60 g di carboidrati l’ora, iniziando dopo 40–45 minuti.',
      'Se al 15º km stai bene, è lì che puoi accelerare.',
    ],
    mistakes: ['Partire col gruppo più veloce di te.', 'Bere a ogni ristoro anche senza sete.'],
    reduced: 'Con febbre o dolore vero, non partire: di gare ce ne sono altre.',
    build: (p, ctx) => ({
      subtitle: '21,1 km',
      steps: [
        segment(ctx, {
          kind: 'warmup',
          label: 'Primi 3 km, trattenuti',
          zone: 'mezza',
          shift: 8,
          km: 3,
          note: 'Se ti sembra troppo piano, è giusto così: il tempo si recupera dopo.',
        }),
        segment(ctx, { kind: 'work', label: 'Ritmo gara', zone: 'mezza', km: 14 }),
        segment(ctx, {
          kind: 'work',
          label: 'Ultimi 4,1 km: quello che hai',
          zone: 'mezza',
          km: 4.1,
        }),
      ],
    }),
  },
};

export const STOP_RULE = STOP_ALWAYS;

const roundKm = (km) => Math.round(km * 10) / 10;

/**
 * Costruisce la scheda completa di un allenamento del piano.
 * @param {{type: string, params: object}} session
 * @param {{zones: object|null, easyPace?: number}} ctx
 */
export function buildWorkout(session, ctx) {
  const workout = WORKOUTS[session.type];
  const built = workout.build(session.params || {}, ctx);
  const seconds = built.steps.reduce((sum, step) => sum + step.seconds, 0);
  const km = built.steps.reduce((sum, step) => sum + step.km, 0);
  return {
    ...workout,
    type: session.type,
    subtitle: built.subtitle,
    steps: built.steps,
    minutes: Math.round(seconds / 60),
    km: roundKm(km),
  };
}
