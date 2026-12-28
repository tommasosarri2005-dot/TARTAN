/** "Chiedi al coach": meteo e posti. */
import { q } from './entry.js';

export const PLACES = [
  q(
    'weather',
    'heat',
    'care',
    'Fa molto caldo',
    'afa estate sole umidità',
    [
      'Esci presto o la sera, parti più piano, bevi e accorcia. Il ritmo col caldo scende: guarda la fatica.',
      'Confusione, pelle molto calda, brividi o smettere di sudare sono segni di colpo di calore: ombra, acqua addosso, 112.',
    ],
    'checkin',
  ),
  q('weather', 'freezing', 'ok', 'Fa molto freddo', 'gelo inverno vestirsi', [
    'Vestiti a strati, come se facessero 8–10 gradi in più, con guanti e cappello. Riscaldati più a lungo.',
    'Togliti subito i vestiti bagnati a fine corsa.',
  ]),
  q('weather', 'rain', 'ok', 'Piove', 'pioggia bagnato', [
    'Si corre. Cappellino, niente cotone, vaselina dove sfrega, e attenzione a strisce e tombini.',
    'Con temporale e fulmini invece si rimanda.',
  ]),
  q('weather', 'dark', 'care', 'Corro col buio', 'sera notte inverno sicurezza', [
    'Luce frontale o al petto, qualcosa di riflettente, percorsi illuminati e conosciuti, contromano dove non c’è marciapiede.',
    'Una cuffia sola o nessuna, e dire a qualcuno dove vai.',
  ]),
  q('weather', 'altitude', 'ok', 'Sono in montagna', 'altitudine quota vacanza', [
    'In quota e in salita il ritmo non conta: corri a sensazione. I primi giorni tieni tutto facile.',
  ]),
  q('weather', 'dog', 'care', 'Un cane mi insegue', 'cani animali', [
    'Fermati, non scappare, stai di lato senza fissarlo e parla con calma. Riparti camminando quando si disinteressa.',
  ]),
  q(
    'weather',
    'humid',
    'care',
    'C’è molta umidità',
    'afoso sudore',
    [
      'Il sudore non evapora e il corpo si scalda di più: trattala come un caldo più forte di quello che segna il termometro.',
      'Parti piano, accorcia e bevi.',
    ],
    'checkin',
  ),
  q(
    'weather',
    'ice',
    'care',
    'C’è ghiaccio o neve',
    'scivolare inverno',
    [
      'Meglio rimandare o andare sul tapis. Se esci, passi corti, niente veloci, scarpe con tassello.',
    ],
    'checkin',
  ),
  q('weather', 'storm', 'stop', 'C’è un temporale', 'fulmini tuoni', [
    'Non si corre all’aperto. Se ti sorprende, entra in un edificio o in auto, lontano da alberi, pali e acqua.',
  ]),
  q('weather', 'windy', 'ok', 'C’è tanto vento', 'raffiche controvento', [
    'Corri a sensazione. Parti controvento e torna con il vento a favore. Con raffiche forti evita i viali alberati.',
  ]),
  q('weather', 'fog', 'care', 'C’è nebbia', 'visibilità foschia', [
    'Vestiti visibili e luce anche di giorno, percorsi senza traffico, niente cuffie.',
  ]),
  q(
    'weather',
    'smog',
    'care',
    'C’è smog',
    'inquinamento aria cattiva polveri',
    [
      'Scegli parchi lontani dal traffico e le ore con meno auto. Con allerta alta, corsa facile o al coperto.',
    ],
    'checkin',
  ),
  q('weather', 'beach', 'care', 'Voglio correre in spiaggia', 'sabbia mare scalzo', [
    'La sabbia molle affatica molto polpacci e tendine d’Achille: poco e piano le prime volte.',
    'Scalzo per lunghi tratti no, se non sei abituato.',
  ]),
  q('weather', 'woods', 'ok', 'Voglio correre nei boschi', 'trail sentiero sterrato', [
    'Ottimo per le gambe. Guarda avanti, passi corti, conta la fatica e il tempo, non il ritmo.',
    'Telefono carico, di a qualcuno il giro e controlla il meteo.',
  ]),
  q('weather', 'traffic', 'care', 'Corro in città tra le auto', 'traffico strada incroci', [
    'Marciapiede quando c’è; dove manca, di norma a sinistra guardando chi arriva. Agli incroci rallenta sempre.',
  ]),
  q('weather', 'alone', 'care', 'Corro da solo in posti isolati', 'sicurezza solitudine', [
    'Condividi la posizione, porta il telefono, cambia orari e giri. Fidati della sensazione: se un posto non ti convince, torna.',
  ]),
  q(
    'weather',
    'pool',
    'ok',
    'Posso sostituire la corsa con nuoto o bici?',
    'cross training alternativa',
    [
      'Mantengono il fiato quando le gambe hanno bisogno di tregua. Stessa durata e stessa fatica, non stessi chilometri.',
      'Non sostituiscono del tutto il lungo.',
    ],
  ),
];
