/** Riconoscere la stessa corsa arrivata due volte, e unire i dati senza perderne. */

/** Quanto è ricca una fonte: il file dell'orologio ha percorso, giri e cuore. */
const RANK = { manual: 0, csv: 1, gpx: 2, tcx: 2, fit: 3 };

const SAME_START_MS = 120_000;
const PERSONAL = ['rpe', 'shoeId', 'notes', 'sessionId', 'test', 'conditions'];

const within = (a, b, share) => Math.abs(a - b) <= Math.max(a, b) * share;

/**
 * Due corse sono la stessa se iniziano nello stesso momento, oppure se quel giorno i numeri
 * coincidono. Una corsa scritta a mano è approssimata: le si lascia più margine.
 */
export function isSameRun(a, b) {
  if (a.start && b.start) return Math.abs(a.start - b.start) < SAME_START_MS;
  if (a.date !== b.date) return false;
  if (a.source === 'manual' || b.source === 'manual') {
    return within(a.km, b.km, 0.05) && within(a.sec, b.sec, 0.05);
  }
  return Math.abs(a.km - b.km) < 0.1 && Math.abs(a.sec - b.sec) < 60;
}

const hasValue = (value) => value != null && value !== '';

/**
 * Unisce la corsa già salvata con quella appena arrivata.
 * @returns {{merged: object, richer: boolean}} `richer`: i dati della nuova sostituiscono i vecchi
 */
export function mergeRuns(known, incoming) {
  const richer = (RANK[incoming.source] ?? 0) > (RANK[known.source] ?? 0);
  const [base, extra] = richer ? [incoming, known] : [known, incoming];
  const merged = { ...base, id: known.id, hasTrack: known.hasTrack };
  for (const key of ['hr', 'hrMax', 'ascent', 'cadence']) {
    if (!hasValue(merged[key]) && hasValue(extra[key])) merged[key] = extra[key];
  }
  // Quello che hai scritto tu vale più di un campo vuoto, da qualunque parte arrivi.
  for (const key of PERSONAL) {
    const value = hasValue(incoming[key]) ? incoming[key] : known[key];
    if (hasValue(value)) merged[key] = value;
  }
  const pain = incoming.pain?.level ? incoming.pain : known.pain || incoming.pain;
  if (pain) merged.pain = pain;
  return { merged, richer };
}
