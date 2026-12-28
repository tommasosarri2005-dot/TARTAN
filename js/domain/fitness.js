/**
 * Livello di forma, ritmi di allenamento e previsioni.
 *
 * Base: le equazioni di Daniels e Gilbert (1979), che legano distanza e tempo di una prova
 * massimale a un "indice di forma". Da quell'indice si ricavano i ritmi delle diverse intensità
 * e il tempo equivalente su altre distanze. Sono stime: valgono per chi ha anche la resistenza
 * per quella distanza, e si correggono con i test ripetuti.
 */

export const HALF_M = 21097.5;
const MIN_INDEX = 20;
const MAX_INDEX = 85;

/** Ossigeno richiesto (ml/kg/min) a una velocità in metri al minuto. */
export const oxygenCost = (v) => -4.6 + 0.182258 * v + 0.000104 * v * v;

/** Frazione del massimo che si riesce a tenere per `minutes` minuti. */
export const sustainedFraction = (minutes) =>
  0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes);

export function fitnessIndex(meters, seconds) {
  if (!(meters > 0) || !(seconds > 0)) return null;
  const minutes = seconds / 60;
  const index = oxygenCost(meters / minutes) / sustainedFraction(minutes);
  return Math.min(MAX_INDEX, Math.max(MIN_INDEX, index));
}

/** Velocità (m/min) che costa quell'ossigeno: l'inversa di `oxygenCost`. */
export function velocityFor(vo2) {
  const a = 0.000104;
  const b = 0.182258;
  return (-b + Math.sqrt(b * b + 4 * a * (4.6 + vo2))) / (2 * a);
}

/** Secondi al km per correre a una frazione dell'indice. */
export const paceAt = (index, fraction) => 60000 / velocityFor(index * fraction);

/** Tempo in secondi su `meters` equivalente a quell'indice (ricerca per bisezione). */
export function predictSeconds(index, meters) {
  let fast = meters / 8;
  let slow = meters / 0.8;
  for (let i = 0; i < 60; i++) {
    const middle = (fast + slow) / 2;
    const minutes = middle / 60;
    const value = oxygenCost(meters / minutes) / sustainedFraction(minutes);
    if (value > index) fast = middle;
    else slow = middle;
  }
  return Math.round((fast + slow) / 2);
}

/** Le intensità usate nelle schede. `rpe` è la fatica percepita da 1 a 10. */
export const ZONES = {
  recupero: { name: 'Recupero', rpe: '2', talk: 'Potresti parlare senza fermarti mai.' },
  facile: { name: 'Facile', rpe: '3–4', talk: 'Riesci a dire frasi intere.' },
  medio: { name: 'Medio', rpe: '5–6', talk: 'Frasi brevi, respiro profondo ma regolare.' },
  mezza: {
    name: 'Ritmo mezza',
    rpe: '6–7',
    talk: 'Poche parole alla volta, concentrato ma controllato.',
  },
  soglia: {
    name: 'Soglia',
    rpe: '7',
    talk: 'Qualche parola: forte ma sostenibile per 40–60 minuti.',
  },
  ripetute: { name: 'Ripetute', rpe: '8–9', talk: 'Una parola alla volta. Forte, mai uno sprint.' },
  massimo: { name: 'Massimo', rpe: '9–10', talk: 'Il meglio che riesci a tenere costante.' },
};

const FRACTIONS = {
  recupero: [0.6, 0.55],
  facile: [0.72, 0.6],
  medio: [0.82, 0.76],
  soglia: [0.88, 0.83],
  ripetute: [1.0, 0.95],
};

const roundPace = (seconds) => Math.round(seconds / 5) * 5;
const range = (fast, slow) => [roundPace(fast), roundPace(slow)];

/**
 * Ritmi di allenamento (secondi al km, [più veloce, più lento]).
 * @param {object} data
 * @param {number|null} data.index indice di forma, `null` se non c'è una prova massimale
 * @param {number|null} data.easyPace ritmo del test di corsa facile
 * @param {number|null} data.easyRpe fatica dichiarata in quel test
 * @param {number|null} data.targetSeconds obiettivo sulla mezza
 */
export function trainingPaces({ index, easyPace = null, easyRpe = null, targetSeconds = null }) {
  const notes = [];
  if (!index && !easyPace) return { zones: null, notes };
  if (!index) {
    notes.push(
      'Senza il test dei 12 minuti conosco solo il tuo ritmo facile: il resto va fatto a sensazione.',
    );
    return {
      zones: {
        recupero: range(easyPace + 25, easyPace + 60),
        facile: range(easyPace - 10, easyPace + 30),
      },
      notes,
    };
  }
  const zones = {};
  for (const [key, [fast, slow]] of Object.entries(FRACTIONS)) {
    zones[key] = range(paceAt(index, fast), paceAt(index, slow));
  }
  if (easyPace) {
    const [fast, slow] = zones.facile;
    const tooHard = easyRpe != null && easyRpe >= 6;
    if (easyPace > (fast + slow) / 2) {
      // Il corpo dice che il facile è più lento della formula: comanda il corpo, entro un limite.
      const felt = Math.min(easyPace, slow + 30);
      zones.facile = range(felt - 15, felt + 30);
      zones.recupero = range(felt + 25, felt + 60);
      if (easyPace > slow) {
        notes.push('Il ritmo facile è tarato sul test dei 30 minuti, più lento della formula.');
      }
    } else if (easyPace < fast && !tooHard) {
      notes.push(
        'Nel test facile sei andato più forte del facile stimato: o il test dei 12 minuti non era al massimo, o la corsa facile era troppo veloce. Nel dubbio rallenta.',
      );
    }
    if (tooHard) {
      notes.push('Il test facile ti è costato molta fatica: nelle prossime corse facili rallenta.');
    }
  }
  const predicted = predictSeconds(index, HALF_M);
  const wanted =
    (targetSeconds ? Math.max(targetSeconds, predicted * 0.98) : predicted * 1.02) /
    (HALF_M / 1000);
  // Una mezza dura più di un'ora: il suo ritmo non può essere più veloce della soglia.
  const threshold = (zones.soglia[0] + zones.soglia[1]) / 2;
  const racePace = Math.max(wanted, threshold + 3);
  zones.mezza = range(racePace - 5, racePace + 5);
  return { zones, notes };
}

/** Previsione sulla mezza come intervallo: più largo se mancano ancora chilometri nelle gambe. */
export function halfPrediction(index, { longestKm = 0, weeklyKm = 0 } = {}) {
  if (!index) return null;
  const central = predictSeconds(index, HALF_M);
  const needsEndurance = longestKm < 16 || weeklyKm < 20;
  return {
    central,
    low: Math.round(central * 0.98),
    high: Math.round(central * (needsEndurance ? 1.08 : 1.04)),
    needsEndurance,
  };
}

/** Frequenza massima: quella misurata, altrimenti la stima di Tanaka (±10 battiti e oltre). */
export function maxHeartRate({ hrMax, age }) {
  if (hrMax) return { value: hrMax, estimated: false };
  if (age) return { value: Math.round(208 - 0.7 * age), estimated: true };
  return null;
}

const HR_FRACTIONS = {
  recupero: [0.6, 0.7],
  facile: [0.65, 0.79],
  medio: [0.79, 0.84],
  mezza: [0.83, 0.89],
  soglia: [0.87, 0.92],
  ripetute: [0.93, 0.98],
};

export function heartZones(profile) {
  // Con farmaci che frenano il battito le zone cardiache non dicono più niente.
  if (profile?.hrMeds) return null;
  const max = maxHeartRate(profile || {});
  if (!max) return null;
  const zones = {};
  for (const [key, [low, high]] of Object.entries(HR_FRACTIONS)) {
    zones[key] = [Math.round(max.value * low), Math.round(max.value * high)];
  }
  return { zones, ...max };
}
