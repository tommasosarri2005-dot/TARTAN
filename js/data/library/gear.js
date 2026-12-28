/** "Chiedi al coach": scarpe e orologio. */
import { q } from './entry.js';

export const GEAR = [
  q('gear', 'shoes-when', 'ok', 'Quando cambio le scarpe?', 'usura chilometri suola', [
    'Di solito fra 500 e 800 km, prima se la suola è liscia, la gomma sotto è schiacciata o compaiono fastidi nuovi.',
    'Aggiungile nelle impostazioni: conto io i chilometri.',
  ]),
  q('gear', 'new-shoes', 'ok', 'Ho scarpe nuove', 'rodaggio prime uscite', [
    'Alternale alle vecchie per due o tre settimane, partendo da uscite brevi.',
    'Mai nuove il giorno della gara, né molto diverse all’improvviso (piastra in carbonio, drop basso).',
  ]),
  q(
    'gear',
    'laps',
    'ok',
    'A cosa serve il tasto giro (lap)?',
    'orologio garmin ripetute',
    [
      'Segna l’inizio e la fine di ogni ripetizione: così posso dirti se le hai fatte al ritmo giusto e regolari.',
    ],
    'garmin',
  ),
  q(
    'gear',
    'watch-wrong',
    'ok',
    'L’orologio segna dati strani',
    'gps battiti sbagliati',
    [
      'Aspetta il segnale GPS prima di partire. Il cardio al polso sbaglia col freddo e se il cinturino è lento: stringilo un dito sopra l’osso.',
      'Se una corsa è chiaramente sbagliata, cancellala e scrivila a mano.',
    ],
    'garmin',
  ),
  q('gear', 'shoe-choice', 'ok', 'Come scelgo le scarpe?', 'modello numero misura', [
    'La più comoda appena calzata, con un centimetro circa davanti al dito più lungo. Provale nel pomeriggio, con le tue calze.',
    'Non esiste il modello giusto per tutti.',
  ]),
  q('gear', 'carbon', 'care', 'Scarpe con la piastra in carbonio?', 'piastra veloci gara', [
    'Non servono per arrivare in fondo. Se le usi, abituati prima con qualche seduta: caricano polpacci e piedi in modo diverso.',
  ]),
  q('gear', 'socks', 'ok', 'Calze e abbigliamento', 'maglia pantaloncini tessuto', [
    'Tessuti tecnici, niente cotone, vestiti già provati. Calze senza cuciture che sfregano.',
  ]),
  q('gear', 'bra', 'ok', 'Reggiseno sportivo', 'seno supporto', [
    'Uno da corsa, ad alto sostegno, della taglia giusta. Si sostituisce quando l’elastico cede.',
  ]),
  q('gear', 'two-pairs', 'ok', 'Servono due paia di scarpe?', 'rotazione', [
    'Non è obbligatorio. Alternarle dà il tempo di asciugare e aiuta a non arrivare in gara con scarpe finite.',
  ]),
  q('gear', 'no-watch', 'ok', 'Non ho l’orologio', 'telefono senza garmin', [
    'Va benissimo: guidati con il fiato e scrivi a mano distanza, tempo e fatica.',
  ]),
  q(
    'gear',
    'wrist-hr',
    'ok',
    'Il cardio al polso sbaglia?',
    'battiti sensore fascia',
    [
      'Può sbagliare, soprattutto col freddo, con il cinturino lento e nelle ripetizioni. La fascia toracica è più precisa.',
    ],
    'garmin',
  ),
  q('gear', 'battery', 'ok', 'L’orologio si scarica', 'batteria gara', [
    'Caricalo la sera prima, togli notifiche e musica. Se si spegne, corri a sensazione: sai già farlo.',
  ]),
  q(
    'gear',
    'auto-pause',
    'ok',
    'Autolap e autopausa: li tengo?',
    'giro automatico pausa',
    [
      'Giro automatico ogni chilometro sì. Autopausa meglio spenta in gara e nei test, perché nasconde le soste.',
    ],
    'garmin',
  ),
  q('gear', 'headphones', 'care', 'Posso correre con le cuffie?', 'musica auricolari', [
    'In allenamento sì, a volume basso o a conduzione ossea, e senza nel traffico. In gara controlla il regolamento.',
  ]),
];
