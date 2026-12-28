/**
 * Dati di esempio, per guardare l'app senza averla ancora usata: una persona inventata
 * a cinque settimane dall'inizio. Si cancellano con un tocco.
 */
import { addRuns, addShoe, fitness, health, paceContext } from '../app.js';
import { clearTracks } from '../db.js';
import { createEmptyState, replaceState, save, state } from '../state.js';
import { addDays, daysBetween, fromIso, today, weekStart } from '../utils/dates.js';
import { fitnessIndex, heartZones } from './fitness.js';
import { generatePlan } from './plan.js';
import { isQuality } from './sizing.js';
import { runFromActivity } from './track.js';
import { buildWorkout } from './workouts.js';

const CENTER = { lat: 45.07, lon: 9.3 };
const METERS_PER_DEGREE = 111_320;

/** Numeri "a caso" ma sempre uguali, così l'esempio non cambia a ogni apertura. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** La seduta trasformata in tratti: quanti metri, a che ritmo, con che battito. */
function chunks(workout, ctx, heart, shift) {
  const beats = (zone) => {
    const range = heart?.zones[zone];
    return range ? (range[0] + range[1]) / 2 : 140;
  };
  const paceOf = (zone, fallback) => {
    const range = ctx.zones?.[zone];
    return range ? (range[0] + range[1]) / 2 : fallback;
  };
  const list = [];
  for (const step of workout.steps) {
    if (step.kind === 'work' && step.reps > 1) {
      const pace = paceOf(step.zone, step.seconds / step.km);
      const workKm = (step.km * 0.75) / step.reps;
      const restKm = (step.km * 0.25) / Math.max(1, step.reps - 1);
      for (let i = 0; i < step.reps; i++) {
        list.push({ m: workKm * 1000, pace, hr: beats(step.zone) });
        if (i < step.reps - 1) {
          list.push({ m: restKm * 1000, pace: paceOf('recupero', 440), hr: beats('recupero') });
        }
      }
      continue;
    }
    const pace = step.zone === 'cammino' ? 660 : paceOf(step.zone, step.seconds / step.km || 390);
    const quick = step.zone === 'facile' ? shift : 0;
    list.push({
      m: step.km * 1000,
      pace: pace - quick,
      hr: beats(step.zone || 'facile') + quick * 0.35,
    });
  }
  return list.filter((c) => c.m > 1);
}

/** Un'attività come quella che uscirebbe dal file dell'orologio. */
function activity(date, parts, random) {
  const total = parts.reduce((sum, p) => sum + p.m, 0);
  const radius = total / (2 * Math.PI * 1.15);
  const turn = random() * Math.PI * 2;
  const start = fromIso(date).setHours(18, 30, 0, 0);
  const points = [];
  let meters = 0;
  let time = 0;
  let hr = 108;
  // L'andatura oscilla piano, come quella vera, senza saltare da un secondo all'altro.
  let drift = 0;
  for (const part of parts) {
    let left = part.m;
    while (left > 0.5) {
      drift = drift * 0.92 + (random() - 0.5) * 0.016;
      const speed = (1000 / part.pace) * (1 + drift);
      const step = Math.min(left, speed * 5);
      left -= step;
      meters += step;
      time += step / speed;
      hr += (part.hr + (meters / total) * 6 - hr) * 0.12 + (random() - 0.5) * 2;
      const angle = turn + (meters / total) * Math.PI * 2;
      const r = radius * (1 + 0.22 * Math.sin(angle * 3) + 0.1 * Math.cos(angle * 5));
      points.push({
        t: Math.round(time),
        d: meters,
        lat: CENTER.lat + (r * Math.sin(angle)) / METERS_PER_DEGREE,
        lon: CENTER.lon + (r * Math.cos(angle) * 1.5) / (METERS_PER_DEGREE * 0.707),
        alt: 72 + 6 * Math.sin(angle * 2) + random() * 0.6,
        hr: Math.round(hr),
      });
    }
  }
  return { start, points, summary: {}, laps: [] };
}

export async function loadDemo() {
  await clearTracks();
  replaceState(createEmptyState());
  const now = today();
  const began = addDays(now, -35);
  state.profile = {
    name: 'Alex',
    age: 27,
    hrMax: null,
    weeklyRuns: 3,
    weeklyKm: 17,
    longestKm: 8,
    canRun30: true,
    days: 3,
    runDays: [1, 3, 6],
    longDay: 6,
    legDays: [0],
    goal: { date: addDays(weekStart(now), 7 * 9 + 6), aim: 'time', targetSeconds: 6600 },
  };
  const first = addDays(began, -2);
  state.tests.easy = { date: addDays(first, -3), meters: 4420, sec: 1800, rpe: 3, hr: 141 };
  state.tests.cooper = { date: first, meters: 2380, sec: 720 };
  state.tests.history = [{ date: first, index: Math.round(fitnessIndex(2380, 720) * 10) / 10 }];
  state.plan = generatePlan({
    profile: state.profile,
    fitness: fitness(),
    health: health(),
    today: began,
  });
  state.set.demo = true;
  state.set.seenWarning = 1;

  const shoe = addShoe('Scarpe da allenamento', 540);
  const random = seeded(21);
  const ctx = paceContext();
  const heart = heartZones(state.profile);
  const past = state.plan.weeks
    .flatMap((week) => week.sessions)
    .filter((session) => session.date < now);
  const items = past
    .map((session, index) => {
      const age = daysBetween(session.date, now);
      // Una seduta saltata, per far vedere che il piano non si spaventa.
      if (index === past.length - 8) return null;
      const workout = buildWorkout(session, ctx);
      // Una giornata facile corsa troppo forte: è l'errore che il coach riconosce.
      const shift = index === past.length - 2 ? 38 : (random() - 0.6) * 12;
      const { run, track } = runFromActivity(
        activity(session.date, chunks(workout, ctx, heart, shift), random),
        'demo',
      );
      run.shoeId = shoe.id;
      run.rpe =
        shift > 30
          ? 6
          : isQuality(session.type)
            ? 6 + Math.round(random())
            : 3 + Math.round(random());
      run.pain = age >= 7 && age < 10 ? { level: 2, where: 'polpaccio destro' } : { level: 0 };
      return { run, track };
    })
    .filter(Boolean);
  await addRuns(items);
  save();
}
