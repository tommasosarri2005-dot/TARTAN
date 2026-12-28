/** "Chiedi al coach": salute. */
import { q } from './entry.js';

export const HEALTH = [
  q(
    'health',
    'cold',
    'care',
    'Ho il raffreddore: posso correre?',
    'raffreddato naso gola',
    [
      'Se i sintomi sono solo sopra il collo (naso, gola leggera) puoi fare una corsa facile e più corta.',
      'Febbre, tosse di petto, dolori ovunque o stomaco sottosopra: niente corsa.',
    ],
    'illness',
  ),
  q(
    'health',
    'fever',
    'stop',
    'Ho la febbre o l’influenza',
    'influenza febbre ammalato',
    [
      'Non si corre, nemmeno piano: allenarsi con la febbre affatica anche il cuore.',
      'Si riparte dopo almeno un giorno intero senza febbre e senza medicine, poi a gradini per circa tanti giorni quanti sei stato male.',
    ],
    'illness',
  ),
  q(
    'health',
    'antibiotic',
    'care',
    'Sto prendendo un antibiotico o il cortisone',
    'farmaci tendini floxacina',
    [
      'Alcuni antibiotici (quelli il cui nome finisce in “floxacina”) e il cortisone possono rendere i tendini più fragili, anche per settimane.',
      'Chiedi al medico prima di correre forte, e al primo dolore a un tendine fermati e avvisalo.',
    ],
    'illness',
  ),
  q(
    'health',
    'painkiller',
    'stop',
    'Posso prendere un antinfiammatorio e correre?',
    'ibuprofene oki moment antidolorifico',
    [
      'Meglio di no. Copre il dolore che ti sta avvisando e, sotto sforzo e con poca acqua, pesa su stomaco e reni.',
      'Se ti serve un antidolorifico per correre, oggi non è giornata di corsa.',
    ],
  ),
  q('health', 'vaccine', 'ok', 'Ho appena fatto un vaccino', 'vaccinazione braccio', [
    'Il giorno stesso e quello dopo stai leggero. Se viene febbre o ti senti male, riposa come per un’influenza.',
  ]),
  q(
    'health',
    'sleep',
    'care',
    'Dormo poco in questo periodo',
    'sonno insonnia stanchezza turni',
    [
      'Il recupero avviene dormendo: sotto le 7 ore per più notti cala la resa e salgono gli infortuni.',
      'Tieni le uscite facili, rinvia il lavoro veloce a un giorno migliore e non compensare allungando i weekend.',
    ],
    'checkin',
  ),
  q(
    'health',
    'cycle',
    'ok',
    'Ho il ciclo: cambia qualcosa?',
    'mestruazioni dolori donne',
    [
      'Ti puoi allenare come sempre se stai bene. Nei giorni pesanti corri a sensazione e accorcia senza sensi di colpa.',
      'Ciclo che salta per mesi, stanchezza continua o fratture da poco: parlane con un medico, può essere che mangi troppo poco per quanto ti alleni.',
    ],
    'checkin',
  ),
  q('health', 'pregnancy', 'stop', 'Sono incinta o ho partorito da poco', 'gravidanza parto', [
    'Questo piano non è pensato per te adesso: serve il parere di chi ti segue, che conosce la tua situazione.',
    'Molte donne continuano a muoversi, ma con regole diverse da quelle di una preparazione a una gara.',
  ]),
  q('health', 'iron', 'care', 'Sono stanco da settimane senza motivo', 'ferro anemia spossatezza', [
    'Se il ritmo facile ti costa sempre di più, il cuore è più alto e dormi ma non recuperi, fai un controllo con esami del sangue, ferro compreso.',
    'Intanto togli i lavori veloci e tieni solo uscite brevi e facili.',
  ]),
  q(
    'health',
    'certificate',
    'care',
    'Serve il certificato medico?',
    'visita agonistica runcard tessera',
    [
      'In Italia per una mezza competitiva serve di norma il certificato agonistico per l’atletica, con tessera o Runcard. Controlla il regolamento della tua gara.',
      'La visita con elettrocardiogramma sotto sforzo è anche un buon controllo prima di allenarsi forte.',
    ],
  ),
  q('health', 'asthma', 'care', 'Ho l’asma', 'broncodilatatore spray', [
    'Si può correre, con la terapia impostata dal medico e lo spray a portata di mano come ti ha indicato.',
    'Riscaldamento lungo; con aria fredda, smog o molti pollini meglio al coperto. Se lo spray non basta, fermati e chiama il 112.',
  ]),
  q('health', 'diabetes', 'care', 'Ho il diabete', 'glicemia insulina', [
    'Prima di iniziare serve un piano con il tuo diabetologo: la corsa cambia la glicemia anche molte ore dopo.',
    'Porta sempre zuccheri rapidi, controlla come ti ha detto lui e avvisa chi corre con te.',
  ]),
  q('health', 'pressure', 'care', 'Ho la pressione alta', 'ipertensione pastiglie', [
    'La corsa facile di solito fa bene, ma va deciso con il medico, soprattutto per i lavori intensi.',
    'Se prendi farmaci che cambiano il battito, segnalo nel profilo: guiderò la corsa sulla fatica.',
  ]),
  q('health', 'blood', 'care', 'Ho donato il sangue', 'donazione avis plasma', [
    'Il giorno della donazione niente corsa. Nei due giorni dopo solo facile, se ti senti bene.',
    'Per due o tre settimane lavori e test possono venire più lenti: è normale. Non donare a ridosso della gara.',
  ]),
  q(
    'health',
    'allergy',
    'ok',
    'Ho l’allergia ai pollini',
    'polline antistaminico raffreddore da fieno',
    [
      'Guarda il bollettino dei pollini, evita prati e giornate ventose nei picchi, fai la doccia appena rientri.',
      'Alcuni antistaminici danno sonnolenza: chiedi al medico o al farmacista.',
    ],
  ),
  q('health', 'jetlag', 'ok', 'Ho il jet lag', 'fuso orario viaggio aereo', [
    'I primi giorni solo facile, meglio all’aria aperta e di giorno. Lavori veloci quando dormi di nuovo bene.',
  ]),
  q('health', 'weight', 'care', 'Voglio correre per cambiare il mio peso', 'dimagrire calorie', [
    'Questo piano serve a preparare una gara. Mangiare troppo poco per quanto corri porta stanchezza, malanni e infortuni.',
    'Per il peso fatti seguire da un medico o un dietista, che tenga conto dell’allenamento.',
  ]),
  q(
    'health',
    'low-energy',
    'care',
    'Mi ammalo e mi faccio male spesso',
    'energia bassa mangiare poco recupero',
    [
      'Malanni, dolori alle ossa, sonno cattivo e prestazioni in calo insieme possono voler dire che il recupero non basta, anche quello del cibo.',
      'Riduci il carico e parlane con un medico.',
    ],
  ),
  q('health', 'minor', 'care', 'Ho meno di 18 anni', 'ragazzo bambino figlio minorenne giovane', [
    'Allenati con un adulto o un allenatore che ti segua: chi è in crescita ha bisogno di gradualità diversa.',
    'La mezza in gara è di norma riservata ai maggiorenni.',
  ]),
  q('health', 'senior', 'ok', 'Ho più di 60 anni', 'vecchio anziano età', [
    'Si può fare benissimo. Serve più recupero tra gli sforzi, forza due volte a settimana e un controllo medico prima di iniziare.',
  ]),
  q(
    'health',
    'surgery',
    'care',
    'Ho avuto un intervento',
    'operazione chirurgia rientro',
    [
      'I tempi li decide chi ti ha operato. Quando hai il via libera riparti da corsa e cammino, non da dove eri.',
    ],
    'illness',
  ),
  q('health', 'head', 'stop', 'Ho preso un colpo in testa', 'commozione trauma cranico', [
    'Niente corsa. Serve una valutazione medica, anche se ti senti bene.',
    'Mal di testa che cresce, vomito, sonnolenza, confusione o vista doppia: 112.',
  ]),
  q(
    'health',
    'resting-hr',
    'care',
    'Al mattino ho il battito più alto del solito',
    'frequenza a riposo recupero',
    [
      'Qualche battito in più capita. Se sono 7–10 in più per diversi giorni, può essere stanchezza o un malanno in arrivo.',
      'Fai solo facile finché torna normale.',
    ],
    'checkin',
  ),
  q('health', 'smoking', 'ok', 'Fumo: posso prepararmi lo stesso?', 'sigarette tabacco', [
    'Puoi iniziare, meglio dopo aver parlato con il medico. Ogni sigaretta in meno si sente nel fiato.',
    'Per smettere esistono centri antifumo gratuiti o quasi: il medico ti indirizza.',
  ]),
  q('health', 'sunburn', 'care', 'Mi sono scottato al sole', 'scottatura insolazione', [
    'Con scottatura forte, brividi, nausea o mal di testa niente corsa: il corpo si raffredda peggio.',
    'La prossima volta crema, cappellino e ore meno calde.',
  ]),
  q('health', 'glasses', 'ok', 'Ho problemi di vista o porto gli occhiali', 'lenti occhiali', [
    'Lenti a contatto o occhiali con fermo, e la luce giusta col buio. Se vedi poco, percorsi conosciuti o un compagno.',
  ]),
];
