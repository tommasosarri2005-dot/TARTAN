/**
 * "Se succede…": quello che può andare storto durante una seduta, e che cosa fare.
 *
 * Indicazioni generali per chi corre, non diagnosi. Le situazioni che richiedono di fermarsi
 * hanno `stop: true` e nella scheda si vedono in rosso.
 */
const s = (when, then) => ({ when, then });
const stop = (when, then) => ({ when, then, stop: true });

/** Valgono per qualsiasi uscita. */
const ANY_RUN = [
  stop(
    'sento dolore o peso al petto',
    'Fermati subito e chiama il 112. Non tornare a casa correndo e non aspettare che passi.',
  ),
  stop(
    'mi gira la testa o mi sento svenire',
    'Fermati, siediti o sdraiati con le gambe su, fatti aiutare. Se sei svenuto o non passa in pochi minuti, chiama il 112.',
  ),
  stop(
    'un dolore mi fa correre storto',
    'La seduta è finita lì. Torna camminando e segnalalo nell’app.',
  ),
  s(
    'ho una fitta al fianco',
    'Rallenta, espira a fondo mentre appoggi il piede del lato opposto e premi dove fa male. Se serve cammina un minuto.',
  ),
  s(
    'mi viene un crampo',
    'Fermati, allunga piano il muscolo senza strappi, poi riparti camminando. Se torna, chiudi la seduta.',
  ),
  s(
    'comincia un temporale',
    'Con i fulmini interrompi: entra in un edificio o in auto. Non ripararti sotto un albero.',
  ),
  s(
    'l’orologio non trova il GPS o segna ritmi assurdi',
    'Corri a sensazione e a tempo. Il GPS sbaglia tra palazzi alti, nei boschi e nelle gallerie.',
  ),
  s(
    'ho bisogno del bagno',
    'Cammina finché il bisogno cala e torna per la strada dei bar o dei bagni pubblici. Se succede spesso, mangia prima e con meno fibre.',
  ),
  s(
    'un cane mi punta',
    'Fermati, non fissarlo, non urlare e non dargli le spalle. Allontanati piano e riparti quando è lontano.',
  ),
  s(
    'metto male un piede',
    'Fermati e prova ad appoggiare. Se non reggi il peso o gonfia subito, niente corsa e fatti vedere.',
  ),
];

const EASY = [
  s(
    'non riesco a stare così piano',
    'Accorcia il passo e guarda il fiato, non il ritmo. Vanno bene anche brevi tratti camminando.',
  ),
  s(
    'vado molto più lento del solito',
    'Va bene: caldo, vento, poco sonno e gambe stanche si sentono. Non inseguire il numero.',
  ),
  s(
    'mi sento benissimo e voglio spingere',
    'Resta piano. La corsa facile serve a questo, e la voglia usala nel prossimo lavoro.',
  ),
  s(
    'dopo dieci minuti le gambe sono ancora di legno',
    'Continua pianissimo fino a metà. Se non migliorano, torna indietro: un giorno corto non rovina niente.',
  ),
  s(
    'corro con qualcuno più veloce',
    'Accordatevi prima sul ritmo di chi va più piano, oppure separatevi e ritrovatevi alla fine.',
  ),
  s(
    'il percorso ha una salita lunga',
    'Passi corti, fatica costante. Se il fiato scappa, cammina: in discesa non recuperare il tempo.',
  ),
];

const LONG = [
  s(
    'dopo pochi chilometri sono già stanco',
    'Rallenta di 20–30 secondi al km e mangia qualcosa. Se è la testa vai avanti, se sono le gambe accorcia il giro.',
  ),
  s(
    'a metà mi si svuotano le gambe',
    'Di solito manca carburante o sei partito forte. Prendi carboidrati, cammina due minuti e riparti più piano.',
  ),
  s(
    'finisco l’acqua',
    'Passa da una fontanella o da un bar. Col caldo accorcia: non vale finire il percorso a secco.',
  ),
  s(
    'il gel mi dà fastidio allo stomaco',
    'Prendilo a piccoli sorsi con acqua. Se non va, prova banana, datteri o bevanda zuccherata, sempre in allenamento.',
  ),
  s(
    'comincia a far male un ginocchio dopo un certo chilometro',
    'Non stringere i denti: accorcia lì, segnalalo e osserva se torna allo stesso punto.',
  ),
  s(
    'sono lontano da casa e non ce la faccio',
    'Cammina. Porta sempre telefono e qualche euro o un biglietto del bus: è un piano B normale.',
  ),
  stop(
    'col caldo mi sento confuso, ho brividi o smetto di sudare',
    'È un’emergenza: fermati, bagnati, vai all’ombra e chiama il 112.',
  ),
  s(
    'ho irritazioni da sfregamento',
    'Vaselina o crema antisfregamento prima, maglia tecnica aderente, niente cotone. Sul momento copri con un cerotto.',
  ),
  s(
    'non ho tempo di finirlo',
    'Meglio un lungo più corto e tranquillo che tutta la distanza tirata. Non recuperare il resto domani.',
  ),
];

const QUALITY = [
  s(
    'la prima ripetizione mi viene troppo forte',
    'Succede quasi a tutti. Rallenta subito: il lavoro riesce se l’ultima è veloce quanto la prima.',
  ),
  s(
    'non riesco a tenere il ritmo',
    'Allunga il recupero di 30 secondi. Se ancora non va, togli una o due ripetizioni: non forzare il passo.',
  ),
  s(
    'arrivo in fondo senza fatica',
    'Ottimo. Non aggiungere ripetizioni: sarà il prossimo test ad alzare i ritmi.',
  ),
  s(
    'il fiato non torna nel recupero',
    'Cammina invece di corricchiare e aspetta di riuscire a dire una frase. Se succede a ogni recupero, chiudi qui.',
  ),
  s(
    'il riscaldamento mi ha già stancato',
    'Fallo più piano. Se anche così sei stanco, oggi trasforma la seduta in corsa facile.',
  ),
  s(
    'tira un muscolo durante una ripetizione',
    'Smetti di spingere subito. Qualche minuto pianissimo solo se non fa male, poi a casa.',
  ),
  s(
    'c’è vento forte contro',
    'Tieni la stessa fatica, non lo stesso ritmo: controvento sarai più lento ed è giusto così.',
  ),
  s(
    'non ho un posto piano',
    'Vai bene anche con un anello breve o a tempo invece che a distanza. Evita incroci e marciapiedi stretti.',
  ),
  s(
    'l’orologio non suona le ripetizioni',
    'Controlla di aver caricato l’allenamento, oppure usa il tasto giro all’inizio e alla fine di ogni tratto.',
  ),
];

const HILLS = [
  s(
    'non trovo una salita adatta',
    'Va bene un cavalcavia, una rampa o il tapis inclinato al 5–6%.',
  ),
  s(
    'i polpacci bruciano subito',
    'Passi corti, appoggio con tutto l’avampiede e busto appena avanti. Recupera per intero in discesa camminando.',
  ),
  s(
    'in discesa mi fanno male le ginocchia',
    'Scendi camminando o piano con passi brevi. Se fa male anche così, passa a ripetizioni in piano.',
  ),
  s(
    'il ritmo in salita è lentissimo',
    'In salita non si guarda il ritmo: stessa fatica in tutte le ripetizioni.',
  ),
];

const STRIDES = [
  s(
    'ho le gambe pesanti',
    'Fanne due, sciolti. Se restano dure, salta gli allunghi: la corsa facile basta.',
  ),
  s(
    'non so quanto spingere',
    'Veloce ma elegante, mai al massimo. Dovresti finire pensando di poter andare ancora più forte.',
  ),
  s(
    'non ho un tratto libero',
    'Falli dove capita in piano e senza incroci, anche in andata e ritorno.',
  ),
];

const RUNWALK = [
  s(
    'finito il tratto di corsa ho il fiatone',
    'Corri più piano, quasi sul posto. Il tratto di cammino serve a tornare a parlare.',
  ),
  s(
    'mi sento forte e voglio correre di più',
    'Oggi no. Tendini e ossa si adattano più lentamente del fiato: rispetta gli intervalli.',
  ),
  s(
    'non riesco a finire le ripetizioni',
    'Fermati a quelle che hai fatto. La prossima volta ripeti lo stesso livello prima di salire.',
  ),
  s(
    'mi fanno male stinchi o polpacci',
    'Cammina. Se il giorno dopo c’è ancora, salta una seduta e segnalalo.',
  ),
  s(
    'mi vergogno a camminare',
    'È l’allenamento, non una resa: così si costruisce la corsa continua senza farsi male.',
  ),
];

const TEST = [
  s(
    'sono partito troppo forte',
    'Rallenta di poco e tieni duro fino in fondo. Il risultato conta lo stesso, la prossima volta andrà meglio.',
  ),
  s(
    'il percorso ha semafori o interruzioni',
    'Scegli un anello senza fermate. Se ti fermi più volte, il risultato non è affidabile: rifallo.',
  ),
  s(
    'oggi è una giornata storta',
    'Rimandalo di uno o due giorni: un test fatto male dà ritmi sbagliati per settimane.',
  ),
  s('fa molto caldo o c’è vento', 'Spostalo alla mattina presto o a un altro giorno.'),
  s(
    'non so se ho finito il test o mi sono risparmiato',
    'Nel test dei 12 minuti devi arrivare alla fine senza poter continuare allo stesso passo.',
  ),
];

const RACE = [
  s(
    'non ho dormito la notte prima',
    'È comune e non cambia la prestazione. Fai colazione e riscaldamento come al solito.',
  ),
  s(
    'al via c’è folla e vado piano',
    'Non fare zig zag: perdi energie. Il tempo si recupera poco alla volta nei chilometri dopo.',
  ),
  s(
    'il primo chilometro è uscito troppo veloce',
    'Frena subito e torna al ritmo previsto. Ogni secondo guadagnato all’inizio si paga con gli interessi alla fine.',
  ),
  s(
    'perdo il gruppo dei pacer',
    'Lascialo andare e corri la tua gara. Spesso i pacer vanno più forte del previsto in alcuni tratti.',
  ),
  s(
    'al ristoro non riesco a bere',
    'Rallenta o cammina qualche secondo, stringi il bicchiere a imbuto e bevi a piccoli sorsi.',
  ),
  s(
    'al km 16 sono in crisi',
    'Accorcia il passo, bevi, prendi zuccheri e punta solo al prossimo chilometro. Camminare 30 secondi è lecito.',
  ),
  s(
    'ho un dolore che cresce',
    'Se ti cambia l’appoggio, ritirati. Ci sarà un’altra gara, un infortunio serio ti toglie mesi.',
  ),
  s('sto meglio del previsto', 'Aspetta il km 15 prima di accelerare, e fallo poco alla volta.'),
  s(
    'mi si slaccia una scarpa',
    'Spostati di lato, allaccia con il doppio nodo e riparti senza scatti.',
  ),
];

export const STRENGTH_SITUATIONS = [
  s(
    'il giorno dopo non riesco a scendere le scale',
    'È indolenzimento da esercizi nuovi. La prossima volta fai una serie in meno e risali piano.',
  ),
  s(
    'un esercizio mi fa male a un’articolazione',
    'Toglilo o riduci il movimento. Dolore no: fatica muscolare sì.',
  ),
  s('non ho pesi', 'Fai gli stessi movimenti a una gamba sola e più lenti: contano lo stesso.'),
  s(
    'ho solo dieci minuti',
    'Polpacci e un esercizio per i fianchi, due serie ciascuno. Meglio poco che niente.',
  ),
  s(
    'domani ho il lungo o un lavoro veloce',
    'Spostala di un giorno o falla leggera, senza salti e senza arrivare al limite.',
  ),
  stop(
    'sento uno strappo o un dolore improvviso',
    'Interrompi, non allungare a forza e fatti vedere se non riesci ad appoggiare o a muoverti.',
  ),
];

const BY_TYPE = {
  easy: EASY,
  shakeout: EASY,
  strides: [...STRIDES, ...EASY.slice(0, 3)],
  long: LONG,
  long_prog: [...LONG, ...QUALITY.slice(0, 2)],
  long_race: [...LONG, ...QUALITY.slice(0, 2)],
  fartlek: QUALITY,
  threshold: QUALITY,
  intervals: QUALITY,
  race_pace: QUALITY,
  hills: [...HILLS, ...QUALITY.slice(0, 4)],
  runwalk: RUNWALK,
  test_easy: [...TEST.slice(1, 4), ...EASY.slice(0, 2)],
  test_cooper: TEST,
  race: RACE,
  tune_race: RACE,
};

/** Che cosa può succedere in quel tipo di seduta: prima il suo, poi quello di ogni corsa. */
export function situationsFor(type) {
  return [...(BY_TYPE[type] || []), ...ANY_RUN];
}
