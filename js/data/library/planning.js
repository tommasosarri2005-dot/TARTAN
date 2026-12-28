/** "Chiedi al coach": piano e imprevisti. */
import { q } from './entry.js';

export const PLANNING = [
  q('plan', 'missed', 'ok', 'Ho saltato un allenamento', 'perso recuperare domani', [
    'Non recuperarlo e non sommare due sedute. Riparti dalla prossima in programma.',
    'Se era il lungo e hai un giorno libero entro due giorni, puoi spostarlo, lontano da altri lavori.',
  ]),
  q(
    'plan',
    'week-off',
    'care',
    'Sono stato fermo una settimana o più',
    'stop pausa ferie ripresa',
    [
      'Una settimana costa pochissimo: riprendi con le uscite facili. Oltre i dieci giorni riparti al 75% circa, oltre le tre settimane al 60%.',
      'L’app lo fa da sola guardando le corse registrate: aggiungile, se hai corso.',
    ],
  ),
  q(
    'plan',
    'busy',
    'ok',
    'So già che per qualche giorno non potrò correre',
    'vacanza lavoro esami viaggio',
    [
      'Segna il periodo: le sedute impegnative si spostano se c’è posto, le altre si saltano senza recuperarle.',
      'Se puoi fare anche solo 20–30 minuti ogni tre o quattro giorni, la forma regge molto meglio.',
    ],
    'block',
  ),
  q(
    'plan',
    'short-time',
    'ok',
    'Ho solo mezz’ora',
    'poco tempo fretta',
    [
      'Meglio mezz’ora che niente. Dimmi quanto tempo hai e taglio la seduta tenendo il senso: prima il riscaldamento lungo, poi qualche ripetizione.',
    ],
    'checkin',
  ),
  q(
    'plan',
    'move',
    'ok',
    'Voglio cambiare giorno a un allenamento',
    'spostare scambiare calendario',
    [
      'Apri la scheda e tocca “Sposta”: ti propongo i giorni che non mettono due sforzi vicini.',
      'Se i giorni scelti non ti vanno mai bene, cambiali nel profilo: il piano si ridistribuisce.',
    ],
  ),
  q(
    'plan',
    'double',
    'care',
    'Posso fare più chilometri di quelli scritti?',
    'aumentare di più extra',
    [
      'Qualche minuto in un giorno facile non cambia nulla. Allungare di molto il lungo o correre un giorno in più sì: è il modo più comune di farsi male.',
      'Il rischio sale soprattutto quando una singola uscita supera di oltre il 10% la più lunga dell’ultimo mese.',
    ],
  ),
  q(
    'plan',
    'other-sport',
    'ok',
    'Faccio anche calcio, padel o bici',
    'altri sport partita palestra',
    [
      'Contano come fatica. Mettili nel profilo: eviterò i lavori veloci il giorno dopo.',
      'Calcio e padel stancano le gambe come una seduta veloce; bici e nuoto molto meno.',
    ],
    'sports',
  ),
  q('plan', 'strength', 'ok', 'La palestra serve davvero?', 'forza pesi squat', [
    'Sì: due sedute a settimana con carichi pesanti e qualche salto migliorano l’economia di corsa. Trovi la scheda nei giorni segnati.',
    'Mai le gambe pesanti il giorno prima del lungo o del lavoro veloce.',
  ]),
  q(
    'plan',
    'tune-up',
    'ok',
    'Voglio fare una 10 km prima della mezza',
    'gara di prova intermedia 5 km',
    [
      'Ottima idea, almeno dieci giorni prima della mezza. Aggiungila: alleggerisco i giorni intorno e il risultato aggiorna i ritmi.',
    ],
    'tune',
  ),
  q(
    'plan',
    'date-change',
    'ok',
    'La gara è cambiata o è stata annullata',
    'rinviata spostata data',
    [
      'Cambia la data nell’obiettivo: il piano si rifà e quello che hai già corso resta.',
      'Se non hai un’altra gara, scegline una fra tre o quattro mesi: senza un traguardo è più facile perdersi.',
    ],
    'goal',
  ),
  q(
    'plan',
    'too-hard',
    'care',
    'Il piano è troppo duro per me',
    'fatica non ce la faccio',
    [
      'Controlla prima che i giorni facili siano davvero facili. Se non basta, riduci i giorni di corsa nel profilo o scegli “arrivare in fondo” come obiettivo.',
      'Se i ritmi ti sembrano impossibili, rifai i test: forse sono tarati su una giornata troppo buona.',
    ],
    'goal',
  ),
  q('plan', 'too-easy', 'ok', 'Il piano è troppo facile', 'poco noia più veloce', [
    'La facilità nei giorni facili è voluta. Se anche i lavori veloci ti lasciano fresco, rifai il test dei 12 minuti: i ritmi si aggiornano.',
  ]),
  q(
    'plan',
    'busy-period',
    'ok',
    'Ho un periodo pieno di studio o lavoro',
    'esami stress turni',
    [
      'Tieni due uscite: il lungo e una corsa facile. Il resto è un di più.',
      'Lo stress stanca come un allenamento: meglio poco e regolare.',
    ],
    'block',
  ),
  q(
    'plan',
    'travelling',
    'ok',
    'Sono in viaggio',
    'trasferta vacanza albergo',
    [
      'Corri facile e a tempo, dove capita. Anche il tapis dell’albergo va bene.',
      'Non inseguire i chilometri: al ritorno riprendi dal programma.',
    ],
    'block',
  ),
  q(
    'plan',
    'comeback',
    'care',
    'Come rientro dopo un infortunio?',
    'ripresa stop lungo rientro',
    [
      'A gradini: cammino senza dolore, corsa e cammino, corsa breve, facile, poi quasi tutto. Un gradino alla volta.',
      'Segnala il dolore nell’app: tengo il conto e ti dico quando salire.',
    ],
    'pain',
  ),
  q('plan', 'no-gym', 'ok', 'Non posso andare in palestra', 'forza a casa corpo libero', [
    'Polpacci su un gradino, affondi, ponte con una gamba, plank laterale: bastano venti minuti due volte a settimana.',
    'Nella scheda di forza puoi scegliere “A casa”.',
  ]),
  q('plan', 'same-day', 'ok', 'Palestra e corsa lo stesso giorno?', 'doppia seduta', [
    'Si può. Metti per prima quella che conta di più quel giorno e lascia qualche ora in mezzo.',
    'Non fare gambe pesanti e lavoro veloce a ridosso.',
  ]),
  q(
    'plan',
    'after-match',
    'ok',
    'Il giorno dopo la partita cosa faccio?',
    'calcetto padel recupero',
    [
      'Corsa facile o riposo. I lavori veloci aspettano un giorno.',
      'Segna nel profilo i giorni di sport: li evito da solo.',
    ],
    'sports',
  ),
  q('plan', 'two-days', 'ok', 'Posso correre due giorni di fila?', 'consecutivi', [
    'Sì, se almeno uno è facile. Due giornate dure attaccate no.',
  ]),
  q(
    'plan',
    'extra-day',
    'care',
    'Voglio aggiungere un giorno di corsa',
    'un allenamento in più frequenza',
    [
      'Fallo dal profilo, così il piano ridistribuisce i chilometri invece di sommarli.',
      'Meglio dopo qualche settimana senza fastidi.',
    ],
    'sports',
  ),
  q(
    'plan',
    'behind',
    'care',
    'Sono indietro: arriverò pronto?',
    'ritardo saltato molto',
    [
      'Conta il lungo che hai davvero fatto nell’ultimo mese. Intorno ai 16 km la mezza è alla portata.',
      'Se manca tanto e la gara è vicina, punta ad arrivare in fondo, anche camminando a tratti, o rimanda.',
    ],
    'goal',
  ),
  q(
    'plan',
    'new-goal',
    'ok',
    'Posso cambiare obiettivo a metà?',
    'tempo arrivare in fondo',
    ['Sì, dal profilo. Il piano si rifà da dove sei e tiene lo storico.'],
    'goal',
  ),
  q(
    'plan',
    'after-half',
    'ok',
    'Dopo la mezza, e adesso?',
    'prossima gara dopo',
    [
      'Due settimane tranquille, sono già nel piano. Poi scegli: un’altra mezza più forte, una 10 km veloce, o correre senza gara.',
    ],
    'goal',
  ),
  q(
    'plan',
    'beginner',
    'ok',
    'Non ho mai corso: da dove parto?',
    'principiante zero inizio',
    [
      'Da corsa e cammino, tre volte a settimana. Nel profilo dì che non reggi 30 minuti: il piano parte da lì.',
      'Se hai problemi di salute o sei fermo da anni, prima un controllo medico.',
    ],
    'goal',
  ),
  q('plan', 'marathon', 'ok', 'E la maratona?', '42 km lunga', [
    'In Tartan è ancora in lavorazione. Prima conviene una mezza fatta bene e senza dolori.',
  ]),
  q('plan', 'short-long', 'care', 'Posso saltare il lungo e fare solo veloci?', 'lungo inutile', [
    'No: per la mezza il lungo è la seduta che conta di più. Se il tempo è poco, taglia altrove.',
  ]),
  q('plan', 'race-pace-when', 'ok', 'Quando provo il ritmo gara?', 'ritmo mezza specifico', [
    'Nella fase specifica, con tratti al ritmo mezza dentro il lungo o in settimana. Prima serve la base.',
  ]),
  q(
    'plan',
    'test-again',
    'ok',
    'Ogni quanto rifaccio i test?',
    'ripetere cooper aggiornare ritmi',
    [
      'Ogni sei o otto settimane, nelle settimane leggere. Non negli ultimi 35 giorni prima della gara.',
      'Anche una gara di prova aggiorna i ritmi.',
    ],
    'tune',
  ),
];
