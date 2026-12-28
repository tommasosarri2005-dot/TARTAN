/**
 * Per ogni allenamento: come capire se è andato bene e cosa fare dopo.
 */
const EASY_AFTER = [
  'Bevi a sete e mangia normalmente: non serve altro.',
  'Domani puoi fare quello che prevede il piano.',
];
const QUALITY_AFTER = [
  'Entro un paio d’ore un pasto con carboidrati e una fonte di proteine.',
  'Il giorno dopo facile o riposo: è lì che il lavoro diventa forma.',
  'Gambe dure il giorno dopo è normale; un punto preciso che fa male no.',
];
const LONG_AFTER = [
  'Cammina qualche minuto, poi metti addosso qualcosa di asciutto.',
  'Entro un’ora qualcosa con carboidrati e proteine, poi un pasto vero. Bevi nelle ore dopo.',
  'Niente lavori veloci domani e, se puoi, dormi un po’ di più stanotte.',
];
const TEST_AFTER = [
  'Segna subito il risultato: è quello che aggiorna i tuoi ritmi.',
  'Due giorni tranquilli: un test al massimo costa quanto un allenamento duro.',
];

export const OUTCOMES = {
  easy: {
    good: [
      'Riuscivi a dire una frase intera senza spezzarla.',
      'Sei arrivato con la voglia di continuare ancora un po’.',
    ],
    after: EASY_AFTER,
  },
  strides: {
    good: [
      'La parte lenta è rimasta lenta.',
      'Gli allunghi erano sciolti: veloci, non a tutta, con le spalle rilassate.',
    ],
    after: EASY_AFTER,
  },
  long: {
    good: [
      'Gli ultimi chilometri avevano più o meno il ritmo dei primi.',
      'Hai bevuto, e mangiato se durava più di 75 minuti.',
      'Il giorno dopo cammini e fai le scale senza dolori precisi.',
    ],
    after: LONG_AFTER,
  },
  long_prog: {
    good: [
      'La prima metà ti è sembrata quasi troppo facile.',
      'Hai accelerato a gradini, senza strappi.',
      'Il finale era impegnativo ma non al massimo.',
    ],
    after: LONG_AFTER,
  },
  long_race: {
    good: [
      'Il tratto a ritmo gara è venuto regolare, chilometro dopo chilometro.',
      'Ne avresti avuto ancora un pochino.',
      'Lo stomaco ha retto quello che hai preso: è quello che userai in gara.',
    ],
    after: LONG_AFTER,
  },
  fartlek: {
    good: [
      'I tratti veloci erano vivaci ma sempre controllati.',
      'Nei tratti lenti il fiato è tornato prima di ripartire.',
    ],
    after: QUALITY_AFTER,
  },
  hills: {
    good: [
      'L’ultima salita è salita come la prima.',
      'In discesa sei sceso camminando o pianissimo.',
      'Busto dritto e passi corti, senza piegarti in avanti.',
    ],
    after: QUALITY_AFTER,
  },
  threshold: {
    good: [
      'Il ritmo è stato costante dal primo all’ultimo blocco.',
      'Riuscivi a dire solo poche parole, ma non eri al limite.',
      'Avresti retto ancora qualche minuto.',
    ],
    after: QUALITY_AFTER,
  },
  intervals: {
    good: [
      'Le ripetute sono uscite con tempi vicini tra loro.',
      'L’ultima non è stata la più lenta di molto.',
      'Hai rispettato il recupero senza accorciarlo.',
    ],
    after: QUALITY_AFTER,
  },
  race_pace: {
    good: [
      'Hai trovato il ritmo senza guardare sempre l’orologio.',
      'Il respiro era impegnato ma regolare.',
    ],
    after: QUALITY_AFTER,
  },
  shakeout: {
    good: ['Hai corso poco e piano, e ti senti le gambe sveglie, non stanche.'],
    after: ['Gambe a riposo, cena conosciuta e tutto pronto per domani.'],
  },
  runwalk: {
    good: [
      'I tratti di corsa erano così lenti da poter parlare.',
      'Non è comparso dolore, né durante né il mattino dopo.',
    ],
    after: ['Un giorno di pausa prima della prossima uscita: lascia il tempo di adattarsi.'],
  },
  test_easy: {
    good: [
      'Hai corso a un ritmo davvero comodo, senza voler fare bella figura.',
      'Il ritmo è stato regolare.',
    ],
    after: EASY_AFTER,
  },
  test_cooper: {
    good: [
      'Gli ultimi minuti sono stati i più duri, non i più lenti di molto.',
      'Hai dato tutto senza partire in volata.',
    ],
    after: TEST_AFTER,
  },
  tune_race: {
    good: [
      'La seconda metà è venuta veloce quanto la prima, o di più.',
      'Hai provato colazione, riscaldamento e vestiti della mezza.',
    ],
    after: TEST_AFTER,
  },
  race: {
    good: [
      'Sei partito più piano di quanto avresti voluto.',
      'Hai bevuto e mangiato secondo il piano, non secondo la sete del momento.',
      'Sei arrivato: la prima mezza si ricorda per quello.',
    ],
    after: [
      'Continua a camminare per qualche minuto, copriti e bevi.',
      'Mangia appena lo stomaco lo permette.',
      'Una settimana senza forzare: qualche uscita breve solo se ne hai voglia.',
      'Malessere, confusione, dolore al petto o urine scure nelle ore dopo: chiama un medico o il 112.',
    ],
  },
};
