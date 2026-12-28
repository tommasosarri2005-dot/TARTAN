/** "Chiedi al coach": cibo e acqua. */
import { q } from './entry.js';

export const FOOD = [
  q('food', 'before', 'ok', 'Cosa mangio prima di correre?', 'colazione pasto prima', [
    'Un pasto normale 3 ore prima, oppure uno spuntino leggero di carboidrati (pane e marmellata, banana) 60–90 minuti prima.',
    'Poco grasso e poca fibra. Il giorno della gara solo cose già provate.',
  ]),
  q('food', 'fasted', 'care', 'Posso correre a digiuno?', 'stomaco vuoto mattina', [
    'Per una corsa facile e breve sì, se ti senti bene. Per lungo e lavori veloci no: rendono meno e il recupero peggiora.',
    'Se ti gira la testa, fermati e mangia.',
  ]),
  q(
    'food',
    'during',
    'ok',
    'Cosa prendo durante il lungo?',
    'gel integratori carboidrati borraccia',
    [
      'Sotto i 60–75 minuti basta acqua se fa caldo. Oltre, 30–60 grammi di carboidrati per ogni ora: gel, caramelle, banana, bevande.',
      'Provali in allenamento: in gara niente novità.',
    ],
  ),
  q('food', 'water', 'ok', 'Quanto devo bere?', 'idratazione sete acqua', [
    'A sete. Come riferimento nei lunghi 400–800 ml l’ora, di più col caldo.',
    'Bere troppo è pericoloso quanto bere poco: non devi mai finire la corsa più pesante di quando sei partito.',
  ]),
  q('food', 'after', 'ok', 'Cosa mangio dopo?', 'recupero proteine', [
    'Entro un paio d’ore un pasto o uno spuntino con carboidrati e proteine: latte e cereali, panino, yogurt e frutta.',
  ]),
  q('food', 'caffeine', 'ok', 'Il caffè prima aiuta?', 'caffeina gel', [
    'Può aiutare la resa, ma provala in allenamento: a qualcuno dà agitazione, battiti alti o mal di pancia.',
    'Se hai problemi di cuore o pressione, chiedi al medico.',
  ]),
  q(
    'food',
    'alcohol',
    'care',
    'Ho bevuto ieri sera',
    'alcol birra vino sbronza',
    [
      'Con i postumi niente lavori veloci: ci si disidrata e il cuore è più alto. Al massimo una corsetta leggera dopo aver bevuto acqua e mangiato.',
    ],
    'checkin',
  ),
  q(
    'food',
    'gels',
    'ok',
    'Quali gel e quando?',
    'gel dosaggio maltodestrine',
    [
      'Di norma uno ogni 30–40 minuti dopo i primi 40, con un sorso d’acqua. Guarda sull’etichetta quanti carboidrati ha.',
      'Scegli in allenamento quello che lo stomaco accetta e usa lo stesso in gara.',
    ],
    'raceplan',
  ),
  q(
    'food',
    'race-breakfast',
    'ok',
    'Colazione prima della gara',
    'mattina gara mangiare',
    [
      'Circa tre ore prima: carboidrati conosciuti, come pane, marmellata, banana, riso. Poco grasso e poca fibra.',
      'Niente di mai provato.',
    ],
    'raceplan',
  ),
  q('food', 'carb-load', 'ok', 'Devo fare il carico di carboidrati?', 'pasta sera prima', [
    'Per una mezza non serve un carico vero. Nei due giorni prima tieni i carboidrati a ogni pasto, senza abbuffate.',
  ]),
  q('food', 'salt', 'ok', 'Servono i sali?', 'elettroliti sodio magnesio', [
    'Sotto l’ora di solito no. Nei lunghi col caldo, o se lasci aloni bianchi sui vestiti, una bevanda con sodio aiuta.',
  ]),
  q('food', 'overdrink', 'care', 'Posso bere troppo?', 'iponatriemia troppa acqua', [
    'Sì. Bere oltre la sete per ore può abbassare il sodio nel sangue.',
    'Mal di testa, nausea, confusione, mani gonfie dopo aver bevuto molto: è un’urgenza, chiama il 112.',
  ]),
  q('food', 'plant-based', 'ok', 'Sono vegetariano o vegano', 'dieta vegetale proteine', [
    'Si corre benissimo, curando proteine, ferro e vitamina B12. Se sei vegano la B12 va integrata: parlane con il medico.',
  ]),
  q('food', 'supplements', 'care', 'Servono integratori?', 'creatina aminoacidi vitamine', [
    'Per una mezza bastano cibo, sonno e allenamento. Gli integratori si prendono per un motivo, con il parere di un medico.',
    'Se fai gare tesserato, attento ai prodotti non controllati: possono contenere sostanze vietate.',
  ]),
  q('food', 'evening-food', 'ok', 'Corro la sera: cosa mangio?', 'cena merenda', [
    'Uno spuntino di carboidrati un’ora o due prima, poi la cena normale. Se il lavoro è duro, non saltare la cena.',
  ]),
  q(
    'food',
    'race-stomach',
    'care',
    'Con la tensione ho lo stomaco sottosopra',
    'nausea ansia mangiare',
    [
      'Mangia cose semplici e in piccole quantità, anche liquide. In allenamento prova la stessa colazione della gara.',
    ],
  ),
];
