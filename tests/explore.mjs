// Stampa un piano per guardarlo a occhio: node tests/explore.mjs
import { trainingPaces } from '../js/domain/fitness.js';
import { fitnessIndex } from '../js/domain/fitness.js';
import { generatePlan } from '../js/domain/plan.js';
import { buildWorkout } from '../js/domain/workouts.js';
import { formatDay, formatPaceRange } from '../js/utils/format.js';

const [longest = 8, weeklyKm = 15, cooper = 2400, weeks = 16, days = 3, aim = 'finish'] =
  process.argv.slice(2);
const index = fitnessIndex(Number(cooper), 720);
const paces = trainingPaces({ index, easyPace: null });
const today = '2027-01-04';
const race = new Date(Date.UTC(2027, 0, 4 + Number(weeks) * 7 - 1)).toISOString().slice(0, 10);
const profile = {
  longestKm: Number(longest),
  weeklyKm: Number(weeklyKm),
  weeklyRuns: 2,
  days: Number(days),
  runDays: [1, 3, 5, 6],
  longDay: 6,
  legDays: [0, 4],
  goal: { date: race, aim },
};
const plan = generatePlan({
  profile,
  fitness: { index, zones: paces.zones },
  health: { blockHard: false },
  today,
});
console.log(
  'indice',
  index.toFixed(1),
  Object.entries(paces.zones)
    .map(([k, v]) => `${k} ${formatPaceRange(v)}`)
    .join('  '),
);
for (const week of plan.weeks) {
  const km = week.sessions.reduce((sum, s) => sum + s.km, 0);
  console.log(
    `\nS${week.number} ${week.phase}${week.deload ? ' (leggera)' : ''} · ${km.toFixed(1)} km`,
  );
  for (const s of week.sessions) {
    const w = buildWorkout(s, { zones: paces.zones });
    console.log(
      `   ${formatDay(s.date).padEnd(12)} ${w.name.padEnd(24)} ${w.subtitle}  [${s.km} km, ${s.min}']`,
    );
  }
}
console.log('\nAvvisi:', plan.warnings);
