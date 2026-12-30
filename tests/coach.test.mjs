import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { adaptPlan } from '../js/domain/adapt.js';
import { fitnessIndex, halfPrediction, trainingPaces } from '../js/domain/fitness.js';
import { generatePlan } from '../js/domain/plan.js';
import { gels, pacing, passages, sweatRate, targetTime, timeAt } from '../js/domain/race.js';
import { weekRecap } from '../js/domain/recap.js';
import { isLong, isQuality } from '../js/domain/sizing.js';
import { STRENGTH_STAGES, strengthDays, strengthSession } from '../js/domain/strength.js';
import { watchSteps } from '../js/domain/watch.js';
import { buildWorkout } from '../js/domain/workouts.js';
import { addDays, daysBetween } from '../js/utils/dates.js';
import { fromDate } from '../js/utils/format.js';

const index = fitnessIndex(2400, 720);
const { zones } = trainingPaces({ index, easyPace: 400 });
const profile = {
  longestKm: 9,
  weeklyKm: 20,
  weeklyRuns: 3,
  days: 3,
  runDays: [1, 3, 6],
  longDay: 6,
  legDays: [],
  goal: { date: '2027-05-02', aim: 'finish' },
};
const makePlan = (extra = {}) =>
  generatePlan({
    profile: { ...profile, ...extra },
    fitness: { index, zones, easyPace: 400 },
    health: { blockHard: false },
    today: '2027-01-04',
  });
const ctx = { zones, easyPace: 400 };
const sessionsOf = (plan) => plan.weeks.flatMap((w) => w.sessions);
const runOn = (date, km, pace, more = {}) => ({
  id: `r-${date}-${km}`,
  date,
  km,
  sec: Math.round(km * pace),
  ...more,
});

test('la forza non cade mai il giorno prima di una seduta impegnativa', () => {
  for (const runDays of [
    [0, 2, 5],
    [1, 3, 6],
    [0, 1, 3, 5],
    [2, 4],
  ]) {
    const plan = makePlan({ runDays, days: runDays.length, longDay: runDays.at(-1) });
    const hard = new Set(
      sessionsOf(plan)
        .filter((s) => isLong(s.type) || isQuality(s.type) || s.type === 'race')
        .map((s) => s.date),
    );
    for (const week of plan.weeks) {
      for (const day of strengthDays(week, { profile, injured: false, plan })) {
        assert.ok(!hard.has(addDays(day.date, 1)), `${day.date} è la vigilia di un giorno duro`);
        const toRace = daysBetween(day.date, plan.raceDate);
        assert.ok(toRace < 0 || toRace > 4, `${day.date} è troppo vicino alla gara`);
      }
    }
  }
});

test('con un dolore la forza si ferma; ogni fase ha esercizi per palestra e casa', () => {
  const plan = makePlan();
  assert.deepEqual(strengthDays(plan.weeks[1], { profile, injured: true, plan }), []);
  for (const { key: stage } of STRENGTH_STAGES) {
    for (const place of ['gym', 'home']) {
      const session = strengthSession({ stage, addon: false }, { place });
      assert.ok(session.exercises.length >= 3, `${stage} ${place}`);
      assert.ok(session.minutes > 0);
    }
  }
});

test('il piano gara somma esattamente il tempo scelto', () => {
  for (const seconds of [4500, 6600, 9000]) {
    const plan = pacing(seconds);
    const finish = passages(plan.segments).at(-1).seconds;
    assert.ok(Math.abs(finish - seconds) <= 1, `${finish} contro ${seconds}`);
    assert.ok(plan.segments[0].pace > plan.segments.at(-1).pace, 'si parte più piano');
    assert.ok(timeAt(plan.segments, 5) < timeAt(plan.segments, 10));
  }
  assert.ok(pacing(6600, 'hot').total > pacing(6600, 'cool').total);
});

test('gel solo oltre i 75 minuti, mai a ridosso dell’arrivo', () => {
  assert.deepEqual(gels(pacing(4200).segments, 4200), []);
  const list = gels(pacing(7200).segments, 7200);
  assert.deepEqual(
    list.map((g) => g.min),
    [35, 65, 95],
  );
  assert.ok(list.every((g) => g.min * 60 <= 7200 - 900));
});

test('un obiettivo molto oltre le prove non diventa il ritmo di gara', () => {
  const prediction = halfPrediction(index, { longestKm: 18, weeklyKm: 35 });
  const goal = { aim: 'time', targetSeconds: prediction.low - 600 };
  const careful = targetTime({ goal, prediction, zone: zones.mezza });
  assert.equal(careful.fromGoal, false);
  assert.equal(careful.tooFast, 10);
  assert.ok(careful.seconds > goal.targetSeconds);
  const chosen = targetTime({ goal, prediction, zone: zones.mezza, useGoal: true });
  assert.equal(chosen.seconds, goal.targetSeconds);
  const fine = targetTime({ goal: { aim: 'time', targetSeconds: prediction.low }, prediction });
  assert.equal(fine.fromGoal, true);
  assert.equal(targetTime({ goal: { aim: 'finish' }, prediction: null }), null);
});

test('il sudore si calcola e rifiuta numeri impossibili', () => {
  assert.equal(sweatRate({ before: 70, after: 69.2, drunk: 0.3, minutes: 60 }), 1.1);
  assert.equal(sweatRate({ before: 70, after: 60, drunk: 0, minutes: 60 }), null);
  assert.equal(sweatRate({ before: 70, after: 69, drunk: 0, minutes: 10 }), null);
  assert.equal(sweatRate({ before: 70, after: 71, drunk: 0, minutes: 60 }), null);
});

test('i passi per l’orologio non hanno ritmi da inseguire durante i test', () => {
  const steps = watchSteps(buildWorkout({ type: 'test_cooper', params: {} }, ctx), zones);
  const goals = steps.flatMap((s) => (s.repeat ? s.steps : [s])).map((s) => s.goal);
  assert.ok(goals.every((goal) => !goal?.startsWith('passo')));
  const intervals = watchSteps(
    buildWorkout({ type: 'intervals', params: { reps: 5, m: 800, rest: 150 } }, ctx),
    zones,
  );
  const block = intervals.find((s) => s.repeat === 5);
  assert.equal(block.steps.length, 2);
  assert.match(block.steps[0].goal, /^passo /);
});

test('fermi da tre settimane con la gara vicina: avviso, detto una volta sola', () => {
  const plan = makePlan();
  const runs = [runOn('2027-03-20', 12, 400)];
  adaptPlan(plan, { runs, today: '2027-04-12', ctx });
  assert.equal(plan.raceRisk, true);
  const after = plan.log.length;
  adaptPlan(plan, { runs, today: '2027-04-14', ctx });
  adaptPlan(plan, { runs, today: '2027-04-16', ctx });
  const texts = plan.log.map((entry) => entry.text);
  assert.equal(new Set(texts).size, texts.length, 'nessun avviso ripetuto');
  assert.ok(plan.log.length <= after + 2);
  adaptPlan(plan, { runs: [runOn('2027-04-10', 8, 400)], today: '2027-04-12', ctx });
  assert.equal(plan.raceRisk, false);
});

test('il bilancio della settimana riconosce settimana piena, saltata e tirata', () => {
  const plan = makePlan();
  const week = plan.weeks[1];
  const all = week.sessions.map((s) => runOn(s.date, s.km, 420));
  adaptPlan(plan, { runs: all, today: addDays(week.start, 7), ctx });
  const full = weekRecap({ plan, runs: all, monday: week.start, zones });
  assert.equal(full.tone, 'good');

  const none = weekRecap({ plan, runs: [], monday: week.start, zones });
  assert.equal(none.points.length, 1);
  assert.match(none.points[0].what, /Nessuna corsa/);

  const hard = week.sessions.map((s) => runOn(s.date, s.km, zones.facile[0] - 60));
  const rushed = weekRecap({ plan, runs: hard, monday: week.start, zones });
  assert.ok(rushed.points.some((p) => /troppo forte|troppo forti/.test(p.what)));

  const hurt = [runOn(week.start, 4, 420, { pain: { level: 6 } })];
  assert.equal(weekRecap({ plan, runs: hurt, monday: week.start, zones }).tone, 'bad');

  assert.equal(weekRecap({ plan, runs: [], monday: '2026-01-05', zones }), null);
  assert.equal(weekRecap({ plan, runs: [], monday: plan.weeks.at(-1).start, zones }), null);
});

test('le date hanno l’articolo giusto', () => {
  assert.match(fromDate('2027-05-08'), /^dall’8 /);
  assert.match(fromDate('2027-06-01'), /^dal 1° /);
  assert.match(fromDate('2027-07-06'), /^dal 6 /);
});

test('il service worker mette da parte tutti i file dell’app', () => {
  const root = new URL('..', import.meta.url).pathname;
  const worker = readFileSync(join(root, 'sw.js'), 'utf8');
  for (const folder of ['js', 'css', 'icons', 'intro']) {
    for (const file of readdirSync(join(root, folder), { recursive: true })) {
      if (!/\.(js|css|png|svg|jpg|mp4)$/.test(file)) continue;
      assert.ok(worker.includes(`'./${folder}/${file}'`), `manca ${folder}/${file}`);
    }
  }
});
