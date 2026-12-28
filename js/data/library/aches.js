/** "Chiedi al coach": dolori e fastidi. */
import { q } from './entry.js';

export const ACHES = [
  q(
    'body',
    'soreness',
    'ok',
    'Ho le gambe indolenzite dal giorno prima',
    'doms acido lattico dure',
    [
      'È il classico indolenzimento che arriva uno o due giorni dopo uno sforzo nuovo, soprattutto discese o palestra. Non è acido lattico: passa da solo.',
      'Se è uguale sulle due gambe e sciogliendoti migliora, fai la corsa facile. Niente lavori veloci finché fa male scendere le scale.',
    ],
    'checkin',
  ),
  q(
    'body',
    'pain-or-soreness',
    'care',
    'Come capisco se è stanchezza o un infortunio?',
    'dolore normale differenza',
    [
      'La fatica muscolare è diffusa, da entrambi i lati, migliora scaldandoti e sparisce in due giorni.',
      'Un problema ha di solito un punto preciso, un lato solo, cresce mentre corri, cambia l’appoggio o si sente a riposo. In questi casi segnalalo.',
    ],
    'pain',
  ),
  q(
    'body',
    'niggle',
    'care',
    'Ho un fastidio leggero: corro lo stesso?',
    'dolorino leggero posso correre',
    [
      'Fino a 3 su 10, stabile, senza zoppicare e sparito entro il mattino dopo: di solito sì, ma facile.',
      'Se cresce durante la corsa, o il giorno dopo è peggio, togli il prossimo lavoro veloce e accorcia.',
    ],
    'pain',
  ),
  q(
    'body',
    'shin',
    'care',
    'Mi fanno male le tibie',
    'stinchi periostite tibia',
    [
      'Un fastidio largo, lungo il bordo interno, è il tipico segno di troppo carico: riduci chilometri e discese per una o due settimane.',
      'Un punto grande come un dito che fa male a premerlo, o dolore di notte, va visto da un medico: potrebbe essere l’osso.',
    ],
    'pain',
  ),
  q(
    'body',
    'knee',
    'care',
    'Mi fa male il ginocchio',
    'rotula bandelletta',
    [
      'Davanti, scendendo le scale: spesso è la rotula che si lamenta del carico. Fuori, sempre allo stesso minuto: di solito la fascia laterale.',
      'In entrambi i casi niente discese e niente lunghi oltre il punto in cui compare. Se si gonfia, si blocca o cede, fallo vedere subito.',
    ],
    'pain',
  ),
  q(
    'body',
    'calf-sudden',
    'stop',
    'Ho sentito una fitta al polpaccio e non riesco a correre',
    'strappo stiramento polpaccio',
    [
      'Fermati subito, non provare a finire. Niente stretching e niente massaggio forte nei primi giorni.',
      'Se fai fatica a camminare o c’è un livido, serve un medico. Il rientro si fa a gradini.',
    ],
    'pain',
  ),
  q('body', 'cramps', 'care', 'Mi vengono i crampi', 'crampo polpaccio contrattura', [
    'In corsa: rallenta o fermati, allunga piano il muscolo, riparti più lento.',
    'Quasi sempre vengono quando vai più forte o più a lungo di quanto sei abituato. Aiutano la progressione dei lunghi, la forza per polpacci e cosce, bere e mangiare nelle uscite lunghe.',
  ]),
  q('body', 'stitch', 'ok', 'Ho una fitta al fianco (milza)', 'milza fianco fitta respiro', [
    'Rallenta, espira a fondo premendo con la mano sul punto, respira con la pancia. Passa in un paio di minuti.',
    'Per prevenirla: niente pasti o bevande abbondanti nelle due ore prima, partenza graduale.',
  ]),
  q('body', 'blisters', 'ok', 'Ho le vesciche', 'vescica sfregamento piede', [
    'Se è chiusa lasciala chiusa e proteggila con un cerotto per vesciche. Se è aperta, pulisci e copri.',
    'Controlla calze (tecniche, non di cotone), numero della scarpa e allacciatura. In gara solo calze e scarpe già provate.',
  ]),
  q('body', 'toenails', 'ok', 'Mi diventano nere le unghie', 'unghia nera', [
    'Di solito la punta della scarpa è stretta o il piede scivola in avanti. Serve mezzo numero in più e l’allacciatura che blocca il tallone.',
    'Unghie corte e dritte. Se fa molto male o si gonfia, fallo vedere.',
  ]),
  q('body', 'chafing', 'ok', 'Ho irritazioni da sfregamento', 'cosce capezzoli ascelle vaselina', [
    'Vaselina o crema apposita prima di uscire su cosce, ascelle e sotto il reggiseno; cerotti sui capezzoli nei lunghi.',
    'Capi aderenti senza cuciture, e mai cotone quando piove o fa caldo.',
  ]),
  q('body', 'headache', 'care', 'Mi viene mal di testa dopo la corsa', 'testa emicrania', [
    'Spesso è poca acqua, poco cibo, caldo o sole. Bevi, mangia qualcosa e riposa al fresco.',
    'Un mal di testa improvviso e violento, o con confusione, vista strana o vomito, è un’emergenza: chiama il 112.',
  ]),
  q(
    'body',
    'achilles',
    'care',
    'Mi fa male il tendine d’Achille',
    'achille tallone tendinite',
    [
      'Se è rigido al mattino e si scalda correndo, è carico troppo: togli salite, allunghi e scarpe molto basse per un paio di settimane.',
      'Se è gonfio, se senti un nodulo o uno schiocco, o non riesci a salire sulla punta del piede, fallo vedere subito.',
    ],
    'pain',
  ),
  q(
    'body',
    'plantar',
    'care',
    'Ho male sotto il tallone appena mi alzo',
    'fascite plantare pianta del piede',
    [
      'Il dolore ai primi passi del mattino è tipico della fascia sotto il piede sovraccaricata.',
      'Riduci chilometri e salite, non camminare scalzo a lungo, fai polpacci e piede con calma. Se dura più di due o tre settimane, fatti vedere.',
    ],
    'pain',
  ),
  q(
    'body',
    'itband',
    'care',
    'Il lato del ginocchio fa male sempre allo stesso chilometro',
    'bandelletta esterno ginocchio',
    [
      'È il comportamento tipico della fascia laterale: compare puntuale e costringe a fermarsi.',
      'Accorcia prima di quel chilometro, evita discese e rinforza i fianchi. Correrci sopra lo peggiora.',
    ],
    'pain',
  ),
  q(
    'body',
    'groin',
    'stop',
    'Ho un dolore profondo all’inguine o all’anca',
    'inguine anca femore profondo',
    [
      'Un dolore profondo che peggiora appoggiando il peso o saltellando può venire dall’osso del femore: non va corso.',
      'Fatti vedere presto da un medico, anche se riesci a camminare.',
    ],
    'pain',
  ),
  q(
    'body',
    'bone-point',
    'stop',
    'Ho un punto sull’osso che fa male anche di notte',
    'frattura da stress osso notturno',
    [
      'Un punto piccolo e preciso, che fa male a premerlo, a riposo o di notte, può essere una sofferenza dell’osso.',
      'Niente corsa e niente salti finché un medico non l’ha valutato.',
    ],
    'pain',
  ),
  q(
    'body',
    'ankle',
    'care',
    'Ho preso una storta',
    'caviglia distorsione',
    [
      'Se non riesci a fare quattro passi, gonfia molto o fa male sulle ossa ai lati, serve un medico.',
      'Se è lieve, qualche giorno senza corsa, poi appoggio su un piede solo senza dolore prima di ripartire.',
    ],
    'pain',
  ),
  q(
    'body',
    'back',
    'care',
    'Mi fa male la schiena',
    'lombare schiena bassa',
    [
      'Un indolenzimento che migliora muovendosi di solito permette corse facili in piano.',
      'Dolore che scende nella gamba, formicolii, debolezza o problemi a trattenere urina: medico subito.',
    ],
    'pain',
  ),
  q('body', 'calf-tight', 'care', 'Ho i polpacci sempre duri', 'polpaccio rigido', [
    'Succede quando aumentano chilometri, salite, allunghi o si cambia scarpa.',
    'Scaldati di più, fai i sollevamenti sulle punte due volte a settimana e togli le salite per qualche giorno.',
  ]),
  q(
    'body',
    'calf-swollen',
    'stop',
    'Ho un polpaccio gonfio, caldo o arrossato',
    'trombosi gonfiore gamba viaggio',
    [
      'Gonfiore, calore e dolore a riposo in una sola gamba possono essere un coagulo, anche dopo un viaggio lungo, un gesso o un intervento.',
      'Non correre e non massaggiare: contatta subito un medico. Con fiato corto o dolore al petto chiama il 112.',
    ],
  ),
  q(
    'body',
    'hamstring',
    'care',
    'Mi tira dietro la coscia',
    'flessori posteriori coscia',
    [
      'Se è una tensione leggera, corri solo facile e niente allunghi né salite ripide.',
      'Una fitta improvvisa che ti ferma è uno stop: niente stretching forzato nei primi giorni.',
    ],
    'pain',
  ),
  q('body', 'numb', 'care', 'Mi si addormentano i piedi', 'formicolio intorpidimento dita', [
    'Spesso sono le stringhe troppo strette o la scarpa stretta davanti: allenta e salta un occhiello sul collo del piede.',
    'Se succede anche a riposo, o da un lato solo con dolore alla schiena, parlane con il medico.',
  ]),
  q('body', 'neck', 'ok', 'Mi fanno male spalle e collo', 'spalle tensione braccia', [
    'Braccia rilassate, gomiti piegati, mani morbide. Ogni tanto lascia cadere le braccia e scuoti le spalle.',
  ]),
  q('body', 'fall', 'care', 'Sono caduto correndo', 'caduta ferita botta', [
    'Lava bene le ferite con acqua e controlla la data dell’ultimo richiamo antitetanico.',
    'Se hai battuto la testa, hai perso conoscenza, vomiti, sei confuso o non riesci a muovere un arto, chiama il 112.',
  ]),
  q(
    'body',
    'dark-urine',
    'stop',
    'Dopo uno sforzo ho muscoli gonfi e pipì scura',
    'rabdomiolisi urine marroni',
    [
      'Muscoli molto doloranti e gonfi con urine color coca-cola dopo uno sforzo duro sono un’urgenza.',
      'Vai subito al pronto soccorso o chiama il 112.',
    ],
  ),
  q('body', 'stretching', 'ok', 'Devo fare stretching?', 'allungamento prima dopo', [
    'Prima di correre meglio muoversi: slanci e andature. L’allungamento statico, leggero, va bene dopo o in un altro momento.',
    'Non è quello che previene gli infortuni: contano di più carico graduale, forza e sonno.',
  ]),
  q('body', 'massage', 'ok', 'Massaggi e rullo servono?', 'foam roller massaggio recupero', [
    'Possono far sentire le gambe meglio. Non sostituiscono riposo, cibo e sonno.',
    'Non massaggiare forte un punto appena infortunato.',
  ]),
  q('body', 'ice-heat', 'ok', 'Ghiaccio o caldo?', 'borsa del ghiaccio', [
    'Nei primi giorni dopo una botta o una storta il freddo, 10–15 minuti avvolto in un panno, dà sollievo.',
    'Il caldo aiuta rigidità e tensioni vecchie. Nessuno dei due è una cura da solo.',
  ]),
];
