import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitnessIndex, trainingPaces } from '../js/domain/fitness.js';
import { generatePlan, generateRunWalk, scheduleTests, weekKm } from '../js/domain/plan.js';
import { isLong, isQuality } from '../js/domain/sizing.js';
import { buildWorkout, WORKOUTS } from '../js/domain/workouts.js';
import { addDays, daysBetween, weekdayOf, weekStart } from '../js/utils/dates.js';

/** Generatore ripetibile: se un profilo fallisce, fallisce sempre nello stesso modo. */
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomCase(seed) {
  const r = random(seed);
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const today = addDays('2027-01-01', int(0, 364));
  const raceDate = addDays(today, int(8, 250));
  const runDays = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.5);
  const longestKm = int(3, 24);
  const profile = {
    longestKm,
    weeklyKm: int(3, 60),
    weeklyRuns: int(0, 5),
    days: int(2, 5),
    runDays,
    longDay: int(0, 6),
    legDays: r() < 0.6 ? [int(0, 6), int(0, 6)] : [],
    goal: { date: raceDate, aim: r() < 0.5 ? 'finish' : 'time', targetSeconds: int(5000, 9000) },
  };
  const hasCooper = r() < 0.85;
  const index = hasCooper ? fitnessIndex(int(1400, 3400), 720) : null;
  const easyPace = int(300, 560);
  const { zones } = trainingPaces({ index, easyPace });
  const health = { blockHard: r() < 0.12 };
  return { today, profile, health, fitness: { index, zones, easyPace } };
}

const CASES = Array.from({ length: 4000 }, (_, seed) => ({ seed, ...randomCase(seed + 1) }));
const PLANS = CASES.map((c) => ({ ...c, plan: generatePlan(c) })).filter((c) => !c.plan.error);
const allSessions = (plan) => plan.weeks.flatMap((week) => week.sessions);
const isHard = (s) => isLong(s.type) || isQuality(s.type) || s.type === 'race';

function check(name, rule) {
  test(name, () => {
    for (const c of PLANS) {
      const problem = rule(c);
      if (problem) assert.fail(`seed ${c.seed}: ${problem}\n${JSON.stringify(c.profile)}`);
    }
  });
}

test('quasi tutti i casi producono un piano', () => {
  assert.ok(PLANS.length > 3800, String(PLANS.length));
});

check('le sedute stanno tra oggi e la gara, e la gara c’è una volta sola', ({ plan, today }) => {
  const sessions = allSessions(plan);
  const races = sessions.filter((s) => s.type === 'race');
  if (races.length !== 1 || races[0].date !== plan.raceDate) return 'gara mancante o doppia';
  const out = sessions.find((s) => s.date < today || s.date > addDays(plan.raceDate, 14));
  if (out) return `seduta fuori periodo ${out.date}`;
  const after = sessions.find(
    (s) =>
      s.date > plan.raceDate &&
      (!['easy', 'strides', 'long'].includes(s.type) || daysBetween(plan.raceDate, s.date) < 3),
  );
  if (after) return `dopo la gara: ${after.date} ${after.type}`;
  const dates = sessions.map((s) => s.date);
  if (new Set(dates).size !== dates.length) return 'due sedute nello stesso giorno';
  return plan.weeks.some((w) => w.sessions.some((s) => weekStart(s.date) !== w.start))
    ? 'seduta nella settimana sbagliata'
    : null;
});

check('nessuna corsa supera di oltre il 10% la più lunga dei 30 giorni prima', ({ plan }) => {
  const sessions = allSessions(plan).filter((s) => s.type !== 'race');
  const baseline = { date: plan.createdAt, km: plan.baselineKm };
  const done = [baseline];
  for (const s of sessions) {
    const recent = done.filter((d) => daysBetween(d.date, s.date) <= 30);
    const longest = recent.length ? Math.max(...recent.map((d) => d.km)) : plan.baselineKm;
    const limit = Math.max(3.6, longest * 1.1 + 0.15);
    if (s.km > limit) return `${s.date} ${s.type} ${s.km} km, limite ${limit.toFixed(2)}`;
    done.push(s);
  }
  return null;
});

check('mai due giorni impegnativi di fila', ({ plan }) => {
  const hard = allSessions(plan).filter(isHard);
  for (let i = 1; i < hard.length; i++) {
    if (daysBetween(hard[i - 1].date, hard[i].date) < 2) {
      return `${hard[i - 1].date} ${hard[i - 1].type} → ${hard[i].date} ${hard[i].type}`;
    }
  }
  return null;
});

check('al massimo un lavoro veloce e un lungo a settimana', ({ plan }) => {
  for (const week of plan.weeks) {
    if (week.sessions.filter((s) => isQuality(s.type)).length > 1) return `S${week.number} veloci`;
    if (week.sessions.filter((s) => isLong(s.type)).length > 1) return `S${week.number} lunghi`;
  }
  return null;
});

check('non più sedute dei giorni scelti', ({ plan, profile }) => {
  const week = plan.weeks
    .filter((w) => w.phase !== 'taper')
    .find((w) => w.sessions.length > profile.days);
  return week ? `S${week.number}: ${week.sessions.length}` : null;
});

check('volume settimanale senza salti', ({ plan, profile }) => {
  const totals = [];
  const partial = weekdayOf(plan.startDate) !== 0;
  const training = plan.weeks.filter((w) => !['taper', 'recovery'].includes(w.phase));
  for (const week of training.slice(partial ? 1 : 0)) {
    const km = weekKm(week);
    if (totals.length) {
      const reference = Math.max(...totals.slice(-4), profile.weeklyKm, profile.longestKm * 1.5);
      const limit = reference * 1.1 + 6;
      if (km > limit) return `S${week.number}: ${km.toFixed(1)} km contro ${reference.toFixed(1)}`;
    }
    totals.push(km);
  }
  return null;
});

check('lo scarico scarica', ({ plan }) => {
  const taper = plan.weeks.filter((w) => w.phase === 'taper');
  const normal = plan.weeks.filter((w) => !['taper', 'recovery'].includes(w.phase));
  if (normal.length < 4 || taper.length < 2) return null;
  const peak = Math.max(...normal.map(weekKm));
  // Con piani piccolissimi le sedute minime non si possono ridurre oltre.
  if (peak < 20) return null;
  return weekKm(taper[0]) > peak * 0.9 ? `${weekKm(taper[0])} contro ${peak}` : null;
});

check('con il via libera medico mancante niente lavori veloci', ({ plan, health }) => {
  if (!health.blockHard) return null;
  const bad = allSessions(plan).find(
    (s) => isQuality(s.type) || ['strides', 'shakeout', 'long_race', 'long_prog'].includes(s.type),
  );
  return bad ? bad.type : null;
});

check('ogni scheda si costruisce con numeri sensati', ({ plan, fitness }) => {
  for (const s of allSessions(plan)) {
    const w = buildWorkout(s, { zones: fitness.zones, easyPace: fitness.easyPace });
    if (!(w.km > 0) || !(w.minutes > 0)) return `${s.type} ${JSON.stringify(s.params)}`;
    if (w.steps.some((step) => !(step.seconds >= 0) || !(step.km >= 0))) return `passi ${s.type}`;
    if (/NaN|undefined|Infinity/.test(JSON.stringify(w.steps) + w.subtitle)) {
      return `testo ${s.type}`;
    }
    if (s.type !== 'race' && w.minutes > 175) return `${s.type} di ${w.minutes} minuti`;
  }
  return null;
});

check('il lungo non cade mai nel giorno sbagliato', ({ plan, profile }) => {
  const long = allSessions(plan).find(
    (s) => isLong(s.type) && weekdayOf(s.date) !== profile.longDay,
  );
  return long ? long.date : null;
});

test('le settimane di corsa e cammino crescono fino a 30 minuti continui', () => {
  const plan = generateRunWalk({
    profile: { longDay: 6, runDays: [1, 3, 6] },
    health: {},
    today: '2027-01-04',
  });
  assert.equal(plan.weeks.length, 9);
  const last = plan.weeks.at(-1).sessions.at(-1);
  assert.equal(last.params.run, 1800);
  for (const week of plan.weeks) assert.equal(week.sessions.length, 3);
});

test('i due test sono distanziati di almeno due giorni', () => {
  for (const c of CASES.slice(0, 500)) {
    const [a, b] = scheduleTests(c);
    assert.ok(a.date >= c.today);
    if (c.health.blockHard) assert.equal(b, undefined);
    else assert.ok(daysBetween(a.date, b.date) >= 2, `${a.date} ${b.date}`);
  }
});

test('ogni tipo di allenamento ha i suoi testi', () => {
  for (const [key, w] of Object.entries(WORKOUTS)) {
    assert.ok(w.name && w.purpose && w.how.length && w.mistakes.length && w.reduced, key);
  }
});
