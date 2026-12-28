/** "Chiedi al coach": testa e motivazione. */
import { q } from './entry.js';

export const MIND = [
  q('mind', 'motivation', 'ok', 'Non ho voglia di uscire', 'pigrizia motivazione', [
    'Regola dei dieci minuti: vestiti, esci e corri piano per dieci minuti. Se ancora non va, torni a casa senza colpe.',
    'Se la voglia manca da settimane e sei sempre stanco, è un segnale: riduci e recupera.',
  ]),
  q('mind', 'anxiety', 'ok', 'Ho ansia per la gara', 'paura agitazione', [
    'È normale. Prepara tutto la sera prima, arriva presto, decidi un ritmo per i primi chilometri e pensa solo a quello.',
    'Se l’ansia ti toglie il sonno per giorni o diventa pesante anche fuori dalla corsa, parlarne con qualcuno aiuta davvero.',
  ]),
  q('mind', 'bored', 'ok', 'Mi annoio a correre piano', 'noia musica', [
    'Cambia percorso, corri in compagnia, ascolta un podcast con una cuffia. Gli allunghi nel finale svegliano le gambe.',
  ]),
  q('mind', 'compare', 'ok', 'Vedo che gli altri vanno molto più forte', 'confronto strava lento', [
    'Ognuno ha anni di corsa diversi alle spalle. Il confronto che serve è con te di due mesi fa: lo trovi nelle statistiche.',
  ]),
  q('mind', 'quit-guilt', 'ok', 'Ho mollato e mi sento in colpa', 'ricominciare abbandono', [
    'Succede. Si riparte da una corsa breve e facile, senza recuperare nulla.',
    'La costanza si misura in mesi, non nell’ultima settimana.',
  ]),
  q(
    'mind',
    'must-run',
    'care',
    'Mi sento obbligato a correre anche quando sto male',
    'dipendenza senso di colpa riposo',
    [
      'Il riposo fa parte dell’allenamento. Se saltare un giorno ti fa stare molto male, merita attenzione.',
      'Parlarne con il medico o uno psicologo aiuta davvero.',
    ],
  ),
  q(
    'mind',
    'hard-moments',
    'ok',
    'Come tengo duro nei momenti difficili?',
    'testa crisi concentrazione',
    [
      'Spezza la strada in pezzi piccoli, controlla spalle e respiro, ripetiti una frase breve che ti sei preparato.',
    ],
  ),
  q('mind', 'night-before', 'ok', 'La notte prima non dormo', 'insonnia gara vigilia', [
    'È comune e pesa poco. Conta il sonno delle notti precedenti. Stenditi e riposa senza guardare l’ora.',
  ]),
  q('mind', 'lonely', 'ok', 'Mi pesa correre sempre da solo', 'gruppo compagnia squadra', [
    'Cerca un gruppo di corsa nella tua zona o un compagno per il lungo. Nei giorni facili decide il più lento.',
  ]),
  q('mind', 'plateau', 'ok', 'Non miglioro più', 'stallo fermo progressi', [
    'I progressi arrivano a scalini. Controlla sonno, giorni facili davvero facili e costanza.',
    'Se da settimane peggiori e sei sempre stanco, scarica e fai un controllo.',
  ]),
];
