/** "Chiedi al coach": quello che succede mentre corri. */
import { q } from './entry.js';

export const RUNNING = [
  q('run', 'breath', 'ok', 'Ho subito il fiatone', 'affanno respiro fiato corto', [
    'Stai partendo troppo forte. Vai così piano da riuscire a dire una frase intera, anche alternando cammino.',
    'Se il fiato corto è nuovo, sproporzionato allo sforzo o viene con dolore al petto, fermati e senti un medico.',
  ]),
  q(
    'run',
    'too-slow',
    'ok',
    'Correndo facile vado lentissimo: va bene?',
    'lento piano ritmo facile',
    [
      'Sì. La corsa facile serve per durata e recupero, non per fare tempo. La maggior parte dei chilometri deve stare lì.',
      'Se per stare facile devi camminare in salita, cammina.',
    ],
  ),
  q(
    'run',
    'heart-high',
    'care',
    'Il cuore è molto più alto del solito',
    'battiti frequenza cardiaca alta',
    [
      'Caldo, poco sonno, caffè, stress, poca acqua o un malanno in arrivo alzano i battiti anche di 10.',
      'Rallenta e guarda il dato nei giorni dopo. Battito irregolare, capogiro o fiato anomalo: fermati e chiama il medico o il 112.',
    ],
  ),
  q(
    'run',
    'first-km',
    'ok',
    'Il primo chilometro è sempre il più duro',
    'riscaldamento partenza gambe',
    [
      'Normale: cuore e muscoli impiegano qualche minuto ad accendersi. Parti al passo più lento della giornata e lascia che il ritmo venga.',
    ],
  ),
  q(
    'run',
    'dizzy',
    'stop',
    'Ho capogiri, nausea forte o vista annebbiata',
    'svenimento giramento testa',
    [
      'Fermati subito, siediti o sdraiati, chiedi aiuto. Se non passa in pochi minuti, o c’è dolore al petto, chiama il 112.',
      'Non riprendere ad allenarti finché un medico non ha capito perché è successo.',
    ],
  ),
  q('run', 'chest', 'stop', 'Ho dolore o peso al petto', 'cuore torace palpitazioni', [
    'Fermati e chiama il 112. Non guidare da solo fino al pronto soccorso.',
    'Vale anche se passa: prima di correre di nuovo serve il medico.',
  ]),
  q('run', 'toilet', 'ok', 'In corsa mi scappa il bagno', 'intestino diarrea del runner stomaco', [
    'Succede a molti. Nelle tre ore prima evita fibre, fritti, latticini e caffè abbondante, e prova cosa ti fa stare tranquillo.',
    'Nei lunghi scegli percorsi con un bagno. Sangue nelle feci o problema che resta: medico.',
  ]),
  q('run', 'treadmill', 'ok', 'Posso allenarmi sul tapis roulant?', 'tapis palestra indoor', [
    'Sì. Metti l’1% di pendenza, un ventilatore e fidati della fatica più che del ritmo dell’orologio.',
    'Prima della gara almeno i lunghi conviene farli fuori, per abituare le gambe all’asfalto.',
  ]),
  q('run', 'group', 'ok', 'Corro con amici più veloci', 'compagnia gruppo', [
    'Nei giorni facili comanda il più lento: se non riesci a parlare, stacca e vai al tuo passo.',
    'Il gruppo veloce, al massimo, al posto di un lavoro in programma: non in più.',
  ]),
  q('run', 'breathing', 'ok', 'Devo respirare con il naso?', 'bocca respirazione', [
    'Respira come ti viene, anche con bocca e naso insieme. Conta riuscire a parlare nelle corse facili.',
  ]),
  q('run', 'posture', 'ok', 'Come devo correre? Appoggio e postura', 'tecnica tallone avampiede', [
    'Busto alto appena inclinato in avanti, spalle morbide, passi che cadono sotto il corpo e non lontano davanti.',
    'Non cambiare di colpo l’appoggio del piede: i tendini impiegano mesi ad adattarsi.',
  ]),
  q(
    'run',
    'cadence',
    'ok',
    'Che cos’è la cadenza? La devo cambiare?',
    'passi al minuto frequenza',
    [
      'È il numero di passi al minuto. Non esiste un valore giusto per tutti.',
      'Se i passi sono molto lunghi e lenti, accorciarli di poco può ridurre il colpo a ogni appoggio.',
    ],
  ),
  q('run', 'hills-how', 'ok', 'Come si corre in salita e in discesa?', 'salite discese tecnica', [
    'In salita passi corti, sguardo avanti, fatica costante. Camminare i tratti ripidi è normale.',
    'In discesa passi brevi e frequenti, senza frenare con il tallone. Le discese stancano più di quanto sembra.',
  ]),
  q('run', 'heart-or-pace', 'ok', 'Guardo il cuore o il ritmo?', 'battiti passo zone', [
    'Nei giorni facili comandano fiato e fatica; il ritmo è un tetto. Nei lavori veloci il ritmo aiuta.',
    'Il cuore è in ritardo nelle ripetizioni brevi e sale con caldo e stress: usalo come controllo, non come padrone.',
  ]),
  q('run', 'effort-scale', 'ok', 'Cos’è la fatica da 1 a 10?', 'rpe percepita voto', [
    '2 o 3: parli senza pensarci. 5: parli a frasi brevi. 7 o 8: poche parole. 10: non potresti fare un metro di più.',
    'Scrivila dopo ogni corsa: è il dato che vale anche senza orologio.',
  ]),
  q(
    'run',
    'stops',
    'ok',
    'Se mi fermo ai semafori vale lo stesso?',
    'pause interruzioni autopausa',
    [
      'Per le corse facili e i lunghi sì. Per test e ripetute meglio un percorso senza interruzioni.',
    ],
  ),
  q('run', 'when', 'ok', 'Meglio correre la mattina o la sera?', 'orario ora del giorno', [
    'Quando riesci a farlo con costanza. La sera molti vanno più forte, la mattina salta meno.',
    'Se la gara è al mattino, nelle ultime settimane fai alcuni lunghi a quell’ora.',
  ]),
  q('run', 'reflux', 'care', 'Mi torna su il cibo o ho bruciore', 'reflusso acidità stomaco', [
    'Lascia più tempo dopo mangiato, evita fritti, cioccolato, menta, agrumi e bibite gassate prima di uscire.',
    'Un bruciore al petto che compare con lo sforzo può non essere lo stomaco: fermati e fatti controllare.',
  ]),
  q(
    'run',
    'wheeze',
    'care',
    'Dopo la corsa tossisco o fischia il respiro',
    'asma da sforzo sibilo',
    [
      'Può essere il respiro che si chiude con lo sforzo, più facile con aria fredda, secca o piena di pollini.',
      'Parlane con il medico: si controlla bene. Intanto riscaldamento lungo e, col freddo, uno scaldacollo sulla bocca.',
    ],
  ),
  q('run', 'leak', 'ok', 'Correndo mi scappa la pipì', 'incontinenza pavimento pelvico', [
    'Succede a molte persone, soprattutto dopo un parto, e si può migliorare.',
    'Un fisioterapista del pavimento pelvico è la figura giusta. Non bere meno per evitarlo.',
  ]),
  q(
    'run',
    'skipped-beats',
    'stop',
    'Sento il cuore che salta o va a scatti',
    'aritmia battito irregolare palpitazioni',
    [
      'Fermati. Con capogiro, dolore al petto, fiato corto o svenimento chiama il 112.',
      'Anche se passa da solo, prima di correre ancora serve un medico, con un elettrocardiogramma.',
    ],
  ),
  q(
    'run',
    'faint-after',
    'stop',
    'Sono svenuto durante o dopo la corsa',
    'sincope perso conoscenza',
    [
      'Chiedi aiuto e chiama il 112. Lo svenimento durante lo sforzo va sempre capito.',
      'Niente corsa finché un medico non ti ha visitato e dato il via libera.',
    ],
  ),
];
