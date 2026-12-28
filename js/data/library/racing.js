/** "Chiedi al coach": la gara. */
import { q } from './entry.js';

export const RACING = [
  q(
    'race',
    'week',
    'ok',
    'Cosa faccio l’ultima settimana?',
    'scarico vigilia',
    [
      'Meno chilometri, un breve richiamo al ritmo gara, niente palestra pesante, niente “ultimo test”.',
      'Sonno regolare tutta la settimana: la notte prima conta poco.',
    ],
    'raceplan',
  ),
  q(
    'race',
    'start-fast',
    'ok',
    'In gara parto sempre troppo forte',
    'partenza adrenalina ritmo',
    [
      'Primi tre chilometri 5–10 secondi al km più piano dell’obiettivo. Guarda l’orologio al primo, non dopo.',
      'Meglio recuperare 40 secondi alla fine che perderne cinque minuti.',
    ],
    'raceplan',
  ),
  q(
    'race',
    'wall',
    'care',
    'Intorno al km 15–18 mi spengo',
    'muro crollo crisi',
    [
      'Quasi sempre è partenza forte, lungo mai abbastanza lungo o niente carboidrati.',
      'In gara: rallenta, bevi, prendi qualcosa di zuccherato, accorcia il passo. Spezza quello che manca in chilometri.',
    ],
    'raceplan',
  ),
  q('race', 'walk', 'ok', 'Posso camminare in gara?', 'camminare fermarsi', [
    'Certo. Trenta secondi di passo ai rifornimenti fanno bere bene e costano pochissimo.',
  ]),
  q('race', 'quit', 'stop', 'Quando devo ritirarmi?', 'abbandonare gara male', [
    'Dolore o peso al petto, capogiri, confusione, respiro anomalo, dolore che ti fa zoppicare: fermati e chiedi ai soccorsi.',
    'Ci sarà un’altra gara.',
  ]),
  q('race', 'race-after', 'ok', 'Cosa faccio dopo la gara?', 'recupero post mezza', [
    'Cammina qualche minuto, bevi, mangia. Due o tre giorni senza correre, poi due settimane di sole uscite facili: sono già nel piano.',
  ]),
  q(
    'race',
    'pacing',
    'ok',
    'Che ritmo tengo in gara?',
    'passo obiettivo strategia',
    [
      'Quello che hai provato in allenamento. Primi 3 km appena più piano, fino al 15 costante, poi quello che resta.',
    ],
    'raceplan',
  ),
  q('race', 'negative-split', 'ok', 'Cos’è il negative split?', 'seconda metà più veloce', [
    'Correre la seconda metà un po’ più forte della prima. È il modo più sicuro di finire bene.',
  ]),
  q(
    'race',
    'race-morning',
    'ok',
    'Cosa faccio la mattina della gara?',
    'sveglia orario preparazione',
    [
      'Sveglia tre ore prima, colazione solita, parti presto, bagno, poi 10 minuti di corsetta e due allunghi.',
    ],
    'raceplan',
  ),
  q('race', 'race-warmup', 'ok', 'Che riscaldamento prima della mezza?', 'scaldarsi via', [
    'Breve: 5–10 minuti facili e due o tre allunghi. Se punti solo ad arrivare, bastano cammino e i primi chilometri lenti.',
  ]),
  q(
    'race',
    'sick-race',
    'stop',
    'Sto male il giorno della gara',
    'febbre gara influenza',
    [
      'Con febbre, sintomi al petto o allo stomaco non si parte. Il pettorale si può perdere, la salute no.',
    ],
    'illness',
  ),
  q(
    'race',
    'hot-race',
    'care',
    'Il giorno della gara fa caldo',
    'temperatura alta gara',
    [
      'Lascia perdere il tempo: parti più piano, bevi a ogni ristoro, bagnati testa e nuca.',
      'Confusione, brividi o gambe che non rispondono: fermati e chiedi aiuto.',
    ],
    'raceplan',
  ),
  q('race', 'start-queue', 'ok', 'Devo andare in bagno prima del via', 'coda bagni griglia', [
    'Arriva almeno un’ora prima: le code sono lunghe. Bevi a piccoli sorsi nell’ultima ora.',
  ]),
  q('race', 'pacers', 'ok', 'Seguo i pacer?', 'palloncini lepri', [
    'Possono aiutare. Controlla comunque l’orologio: a volte vanno più forte in alcuni tratti.',
  ]),
  q(
    'race',
    'pack-list',
    'ok',
    'Cosa preparo la sera prima?',
    'borsa pettorale chip',
    [
      'Scarpe, calze, vestiti provati, pettorale, chip, orologio carico, gel, documento, ricambio asciutto.',
    ],
    'raceplan',
  ),
  q('race', 'missed-goal', 'ok', 'Sono andato peggio del previsto', 'delusione tempo', [
    'Guarda cosa è successo: caldo, partenza, cibo, sonno. Hai finito una mezza, e hai dati veri per la prossima.',
    'Aspetta qualche giorno prima di decidere cosa fare.',
  ]),
  q('race', 'cramp-race', 'care', 'Crampi in gara', 'crampo gara polpaccio', [
    'Rallenta, accorcia il passo, se serve fermati e allunga piano. Riparti camminando.',
    'Se il dolore è una fitta che non passa, non è un crampo: ritirati.',
  ]),
];
