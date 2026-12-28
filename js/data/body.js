/**
 * Le zone del corpo in cui un corridore si fa più spesso male.
 *
 * Non servono a fare diagnosi: servono a dare un consiglio sensato su che cosa togliere,
 * che cosa si può continuare a fare e quando il dolore va fatto vedere subito.
 * `bone`: lì un dolore in un punto preciso dell'osso può essere da sovraccarico dell'osso.
 */
export const BODY_AREAS = [
  {
    id: 'foot_sole',
    name: 'Pianta del piede o tallone',
    short: 'piede (pianta)',
    bone: true,
    often:
      'Spesso dà fastidio ai primi passi del mattino e dopo essere stato fermo, poi si scalda.',
    avoid: 'Salite, ripetute, scarpe consumate e camminare a lungo scalzo sul duro.',
    keep: 'Polpacci lenti con un gradino, se non fanno male.',
    cross: 'Bici e nuoto di solito si possono fare.',
    words: /pianta|tallone|fascite|calcagn|sotto il piede/i,
  },
  {
    id: 'foot_top',
    name: 'Sopra il piede (ossa davanti)',
    short: 'piede (sopra)',
    bone: true,
    often: 'Un dolore preciso su un osso del piede, che cresce correndo, va preso molto sul serio.',
    avoid: 'Corsa, salti e saltelli finché qualcuno non l’ha guardato, se il punto è preciso.',
    keep: 'Lacci meno stretti se è un dolore di sfregamento.',
    cross: 'Nuoto. La bici solo se non senti niente.',
    words: /metatars|dorso|sopra il piede|collo del piede/i,
  },
  {
    id: 'ankle',
    name: 'Caviglia',
    short: 'caviglia',
    bone: false,
    often: 'Dopo una storta serve qualche giorno e poi ritrovare l’equilibrio su un piede.',
    avoid: 'Sterrato, curve strette e discese.',
    keep: 'Equilibrio su una gamba, appena si riesce senza dolore.',
    cross: 'Bici e nuoto, se non dà fastidio.',
    words: /cavigli|storta|malleol/i,
  },
  {
    id: 'achilles',
    name: 'Tendine d’Achille',
    short: 'tendine d’Achille',
    bone: false,
    often:
      'Rigido al mattino e a inizio corsa. Peggiora con salite e velocità, migliora con un carico lento e graduale.',
    avoid: 'Salite, ripetute, saltelli, e lo stretching forzato del polpaccio.',
    keep: 'Polpacci lenti e controllati, se il dolore resta basso.',
    cross: 'Bici e nuoto.',
    words: /achille|dietro.*cavigli/i,
  },
  {
    id: 'calf',
    name: 'Polpaccio',
    short: 'polpaccio',
    bone: false,
    often:
      'Una fitta improvvisa che obbliga a fermarsi fa pensare a uno stiramento: niente corsa finché cammini male.',
    avoid: 'Velocità, salite e partenze brusche.',
    keep: 'Camminare, e dopo qualche giorno polpacci leggeri senza dolore.',
    cross: 'Bici leggera e nuoto.',
    words: /polpacc|gemell|soleo/i,
  },
  {
    id: 'shin',
    name: 'Tibia (stinco)',
    short: 'tibia',
    bone: true,
    often:
      'Un fastidio largo lungo l’osso di solito è carico eccessivo. Un punto preciso che fa male a premerlo è un’altra cosa.',
    avoid: 'Asfalto in discesa, salti, aumenti di chilometri.',
    keep: 'Polpacci a ginocchio piegato, se non fanno male.',
    cross: 'Bici e nuoto.',
    words: /tibi|stinco|periost/i,
  },
  {
    id: 'knee_front',
    name: 'Ginocchio, davanti',
    short: 'ginocchio (davanti)',
    bone: false,
    often:
      'Si sente in discesa, sulle scale e dopo essere stato seduto a lungo. Di solito si gestisce riducendo il carico.',
    avoid: 'Discese, affondi profondi, salti e lunghi oltre quello che tolleri.',
    keep: 'Esercizi per anche e cosce nel range che non dà dolore.',
    cross: 'Bici con sella alta e poca resistenza, nuoto senza rana.',
    words: /rotul|davanti.*ginocch|ginocch.*davanti|ginocch/i,
  },
  {
    id: 'knee_outer',
    name: 'Ginocchio, lato esterno',
    short: 'ginocchio (esterno)',
    bone: false,
    often:
      'Spesso compare sempre dopo gli stessi minuti di corsa e in discesa, poi costringe a fermarsi.',
    avoid: 'Discese e correre oltre il minuto in cui di solito compare.',
    keep: 'Esercizi per glutei e anche.',
    cross: 'Nuoto. La bici solo se non dà fastidio.',
    words: /bandelletta|ileo|lato esterno|esterno.*ginocch|ginocch.*esterno/i,
  },
  {
    id: 'knee_inner',
    name: 'Ginocchio, interno o dietro',
    short: 'ginocchio (interno)',
    bone: false,
    often: 'Se il ginocchio si gonfia, si blocca o cede, va fatto vedere presto.',
    avoid: 'Cambi di direzione, sterrato irregolare e discese.',
    keep: 'Cosce e glutei in esercizi controllati.',
    cross: 'Nuoto a stile, bici leggera.',
    words: /menisc|interno.*ginocch|ginocch.*interno|dietro.*ginocch/i,
  },
  {
    id: 'thigh_front',
    name: 'Coscia davanti',
    short: 'coscia (davanti)',
    bone: true,
    often:
      'Indolenzimento dopo discese o palestra è normale. Un dolore profondo e preciso sul femore no.',
    avoid: 'Discese e velocità.',
    keep: 'Camminare e bici leggera.',
    cross: 'Nuoto e bici leggera.',
    words: /quadricip|coscia davanti|femore/i,
  },
  {
    id: 'hamstring',
    name: 'Coscia dietro',
    short: 'coscia (dietro)',
    bone: false,
    often:
      'Una fitta mentre acceleri è il classico stiramento. Un fastidio sordo vicino al gluteo va caricato piano.',
    avoid: 'Allunghi, ripetute, salite veloci e allungamenti forzati.',
    keep: 'Ponte per i glutei, se non dà dolore.',
    cross: 'Nuoto e bici leggera.',
    words: /ischio|bicipite femorale|coscia dietro|flessor/i,
  },
  {
    id: 'groin',
    name: 'Inguine o anca davanti',
    short: 'inguine o anca',
    bone: true,
    often:
      'Un dolore profondo all’inguine che aumenta correndo può venire dal collo del femore: è tra i casi da far vedere subito.',
    avoid: 'Corsa e salti finché non sai da dove viene.',
    keep: 'Solo quello che non lo provoca per niente.',
    cross: 'Nuoto senza rana.',
    words: /inguin|pube|pubalg|anca davanti/i,
  },
  {
    id: 'hip',
    name: 'Anca di lato o gluteo',
    short: 'anca o gluteo',
    bone: false,
    often: 'Spesso si sente stando su una gamba sola, sulle scale o sdraiato su quel lato.',
    avoid: 'Discese, correre sul bordo inclinato della strada e accavallare le gambe.',
    keep: 'Esercizi per i glutei nel range senza dolore.',
    cross: 'Nuoto e bici.',
    words: /anca|glute|piriform|troc/i,
  },
  {
    id: 'back',
    name: 'Schiena bassa',
    short: 'schiena',
    bone: false,
    often:
      'Di solito passa muovendosi. Se scende lungo la gamba, con formicolio o debolezza, va visto.',
    avoid: 'Stacchi e squat pesanti finché dà fastidio.',
    keep: 'Camminare, plank e ponte se non fanno male.',
    cross: 'Nuoto a stile o dorso.',
    words: /schiena|lombar|sciatic/i,
  },
  {
    id: 'other',
    name: 'Un altro punto',
    short: 'altra zona',
    bone: false,
    often:
      'Conta come si comporta: se cresce mentre corri o resta il giorno dopo, è carico troppo.',
    avoid: 'Quello che lo fa comparire.',
    keep: 'Quello che non lo fa sentire.',
    cross: 'Bici o nuoto, se non danno dolore.',
    words: null,
  },
];

export const areaById = (id) => BODY_AREAS.find((area) => area.id === id) || BODY_AREAS.at(-1);

/** Indovina la zona da quello che è stato scritto a mano ("tibia destra"). */
export function guessArea(text) {
  const clean = String(text || '').trim();
  if (!clean) return 'other';
  const order = [
    'achilles',
    'shin',
    'calf',
    'foot_sole',
    'foot_top',
    'ankle',
    'knee_outer',
    'knee_inner',
  ];
  const rest = BODY_AREAS.map((area) => area.id).filter((id) => !order.includes(id));
  const found = [...order, ...rest].find((id) => areaById(id).words?.test(clean));
  return found || 'other';
}
