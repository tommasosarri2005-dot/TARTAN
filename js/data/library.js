/**
 * "Chiedi al coach": le situazioni che capitano davvero, con che cosa fare.
 * Le risposte stanno in library/, un file per argomento.
 */
import { ACHES } from './library/aches.js';
import { FOOD } from './library/food.js';
import { GEAR } from './library/gear.js';
import { HEALTH } from './library/health.js';
import { MIND } from './library/mind.js';
import { PLACES } from './library/places.js';
import { PLANNING } from './library/planning.js';
import { RACING } from './library/racing.js';
import { RUNNING } from './library/running.js';

export const CATEGORIES = [
  { id: 'body', name: 'Dolori e fastidi' },
  { id: 'run', name: 'Mentre corri' },
  { id: 'health', name: 'Salute' },
  { id: 'plan', name: 'Piano e imprevisti' },
  { id: 'weather', name: 'Meteo e posti' },
  { id: 'food', name: 'Cibo e acqua' },
  { id: 'gear', name: 'Scarpe e orologio' },
  { id: 'race', name: 'Gara' },
  { id: 'mind', name: 'Testa e motivazione' },
];

export const LIBRARY = [
  ...ACHES,
  ...RUNNING,
  ...HEALTH,
  ...PLANNING,
  ...PLACES,
  ...FOOD,
  ...GEAR,
  ...RACING,
  ...MIND,
];

const normalize = (text) =>
  String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Parole troppo comuni per aiutare la ricerca. */
const SKIP = new Set(
  'che con per del dei mi il la ho un una di da non sono come cosa quando fa male'.split(' '),
);

const wordsOf = (text) =>
  normalize(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Le ultime lettere cambiano con genere e numero: "gambe" trova anche "gamba". */
function weigh(term, head, body) {
  if (head.includes(term)) return 4;
  // Le parole cortissime valgono solo intere: "gel" non deve trovare "gelo".
  if (term.length <= 3) return body.includes(term) ? 1 : 0;
  const stem = term.length > 4 ? term.slice(0, -1) : term;
  if (head.some((word) => word.startsWith(stem))) return 3;
  return body.some((word) => word.startsWith(stem)) ? 1 : 0;
}

/** Le risposte che parlano di quello che è stato scritto, dalle più pertinenti. */
export function searchLibrary(text, entries = LIBRARY) {
  const terms = wordsOf(text).filter((word) => word.length > 1 && !SKIP.has(word));
  if (!terms.length) return [];
  return (
    entries
      .map((entry) => {
        const head = wordsOf(`${entry.question} ${entry.words}`);
        const body = wordsOf(entry.answer.join(' '));
        return { entry, score: terms.reduce((sum, term) => sum + weigh(term, head, body), 0) };
      })
      .filter((found) => found.score >= 3)
      // A parità di punti vince la domanda più corta, di solito la più centrata.
      .sort((a, b) => b.score - a.score || a.entry.question.length - b.entry.question.length)
      .map((found) => found.entry)
  );
}
