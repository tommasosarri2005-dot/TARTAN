/** Le domande di "Come stai oggi?". La prima risposta di ogni domanda è quella normale. */
export const CHECKIN_QUESTIONS = [
  {
    key: 'illness',
    label: 'Salute',
    options: [
      ['none', 'Sto bene'],
      ['cold', 'Raffreddore leggero'],
      ['sick', 'Febbre, tosse o stomaco'],
    ],
  },
  {
    key: 'pain',
    label: 'Dolori',
    options: [
      ['no', 'Nessuno'],
      ['yes', 'Ho un dolore'],
    ],
  },
  {
    key: 'sleep',
    label: 'Sonno di stanotte',
    options: [
      ['ok', 'Bene'],
      ['short', 'Meno di 6 ore'],
      ['awful', 'Quasi niente'],
    ],
  },
  {
    key: 'energy',
    label: 'Energie',
    options: [
      ['ok', 'Normali'],
      ['tired', 'Stanco'],
      ['empty', 'Svuotato'],
    ],
  },
  {
    key: 'legs',
    label: 'Gambe',
    options: [
      ['ok', 'Fresche'],
      ['heavy', 'Un po’ pesanti'],
      ['sore', 'Indolenzite'],
    ],
  },
  {
    key: 'stress',
    label: 'Testa',
    options: [
      ['ok', 'Tranquilla'],
      ['high', 'Giornata pesante'],
    ],
  },
  {
    key: 'yesterday',
    label: 'Nelle ultime 24 ore',
    multi: true,
    options: [
      ['gym', 'Gambe in palestra'],
      ['match', 'Partita o padel'],
      ['bike', 'Bici lunga'],
      ['work', 'Tante ore in piedi'],
      ['alcohol', 'Ho bevuto'],
      ['travel', 'Viaggio lungo'],
      ['meal', 'Ho mangiato poco'],
    ],
  },
  {
    key: 'extra',
    label: 'C’è altro di particolare?',
    multi: true,
    options: [
      ['period', 'Ciclo doloroso'],
      ['vaccine', 'Vaccino appena fatto'],
      ['blood', 'Ho donato il sangue'],
      ['antibiotic', 'Prendo un antibiotico'],
      ['jetlag', 'Jet lag'],
    ],
  },
  {
    key: 'time',
    label: 'Tempo che hai',
    options: [
      ['full', 'Quanto serve'],
      ['45', '45 minuti'],
      ['30', '30 minuti'],
      ['20', '20 minuti'],
    ],
  },
  {
    key: 'place',
    label: 'Dove corri',
    options: [
      ['road', 'Strada o parco'],
      ['track', 'Pista'],
      ['trail', 'Sterrato o colline'],
      ['mountain', 'In montagna'],
      ['sand', 'Spiaggia'],
      ['treadmill', 'Tapis roulant'],
    ],
  },
  {
    key: 'weather',
    label: 'Fuori c’è',
    multi: true,
    options: [
      ['warm', 'Caldo (22–27°)'],
      ['hot', 'Molto caldo (28–32°)'],
      ['extreme', 'Oltre 32°'],
      ['cold', 'Gelo (sotto 0°)'],
      ['ice', 'Ghiaccio o neve'],
      ['storm', 'Temporale'],
      ['rain', 'Pioggia'],
      ['humid', 'Molta umidità'],
      ['wind', 'Vento forte'],
      ['fog', 'Nebbia'],
      ['smog', 'Aria cattiva'],
      ['dark', 'Buio'],
    ],
  },
];

export function defaultAnswers() {
  return Object.fromEntries(CHECKIN_QUESTIONS.map((q) => [q.key, q.multi ? [] : q.options[0][0]]));
}
