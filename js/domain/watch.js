/**
 * Traduce una scheda nei passi da inserire in Garmin Connect per mandarla all'orologio.
 */
import { formatKm, formatPaceRange, formatShort } from '../utils/format.js';

const PACED = ['facile', 'soglia', 'ripetute', 'mezza', 'medio'];
const TYPE_NAMES = {
  warmup: 'Riscaldamento',
  cooldown: 'Defaticamento',
  run: 'Corsa',
  work: 'Corsa',
};

/** Un obiettivo di passo ha senso solo sui tratti da tenere a un ritmo preciso. */
function target(step, zones) {
  // Riscaldamento e defaticamento vanno a sensazione (tranne la partenza controllata in gara).
  if (['warmup', 'cooldown'].includes(step.kind) && !step.shift) return null;
  const range = PACED.includes(step.zone) ? zones?.[step.zone] : null;
  if (!range) return null;
  const shift = step.shift || 0;
  return `passo ${formatPaceRange(range.map((pace) => pace + shift))} /km`;
}

const duration = ({ meters, seconds }) =>
  meters ? `distanza ${formatKm(meters / 1000, 2)} km` : `tempo ${formatShort(seconds)}`;

const simple = (name, length, goal = null) => ({ name, length, goal });

function single(step, zones) {
  if (step.kind === 'drills') {
    return [simple('Riposo', 'pressione del tasto Lap', 'mobilità e andature')];
  }
  if (step.kind === 'strides') {
    return [
      {
        repeat: step.reps,
        steps: [
          simple('Corsa', 'distanza 0,08 km', 'in progressione, senza obiettivo'),
          simple('Recupero', 'tempo 1′', 'camminando'),
        ],
      },
    ];
  }
  const byDistance = step.main.endsWith(' km');
  const length = byDistance ? `distanza ${step.main}` : `tempo ${formatShort(step.seconds)}`;
  return [simple(TYPE_NAMES[step.kind] || 'Altro', length, target(step, zones))];
}

function repeated(step, zones) {
  const run = simple('Corsa', duration(step.size), target(step, zones));
  if (step.reps <= 1) return [run];
  const rest = simple(
    'Recupero',
    `tempo ${formatShort(step.restSeconds)}`,
    step.restHow === 'cammino' ? 'camminando' : null,
  );
  return [{ repeat: step.reps, steps: [run, rest] }];
}

/**
 * @returns {Array<{name?: string, length?: string, goal?: string|null, repeat?: number, steps?: Array}>}
 */
export function watchSteps(workout, zones) {
  // Nelle prove un passo da seguire falserebbe il risultato; in corsa e cammino conta il fiato.
  const free = workout.type.startsWith('test_') || workout.type === 'runwalk';
  const paces = free ? null : zones;
  return workout.steps.flatMap((step) => (step.size ? repeated(step, paces) : single(step, paces)));
}
