import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activePain, adaptPlan, lightenToday, matchRuns, readiness } from '../js/domain/adapt.js';
import { analyzeRun } from '../js/domain/coach.js';
import { fitnessIndex, trainingPaces } from '../js/domain/fitness.js';
import { generatePlan } from '../js/domain/plan.js';
import { isLong, isQuality, nextLong } from '../js/domain/sizing.js';
import { addDays } from '../js/utils/dates.js';

const index = fitnessIndex(2400, 720);
const ctx = { zones: trainingPaces({ index }).zones };
const profile = {
  age: 25,
  longestKm: 9,
  weeklyKm: 20,
  weeklyRuns: 3,
  days: 3,
  runDays: [1, 3, 6],
  longDay: 6,
  legDays: [],
  goal: { date: '2027-05-09', aim: 'finish' },
};
const TODAY = '2027-01-04';
const makePlan = () =>
  generatePlan({ profile, fitness: { index, zones: ctx.zones }, health: {}, today: TODAY });
const sessionsOf = (plan) => plan.weeks.flatMap((w) => w.sessions);
const runFor = (session, extra = {}) => ({
  id: `r-${session.date}`,
  date: session.date,
  km: session.km,
  sec: Math.round(session.km * 410),
  ...extra,
});

/** Segna come fatte tutte le sedute prima di `date`. */
const doneBefore = (plan, date) =>
  sessionsOf(plan)
    .filter((s) => s.date < date)
    .map((s) => runFor(s));

test('se si fa tutto, il piano non cambia', () => {
  const plan = makePlan();
  const date = plan.weeks[5].start;
  const before = JSON.stringify(sessionsOf(plan).map((s) => [s.date, s.params]));
  adaptPlan(plan, { runs: doneBefore(plan, date), today: date, ctx });
  assert.equal(JSON.stringify(sessionsOf(plan).map((s) => [s.date, s.params])), before);
  assert.ok(
    sessionsOf(plan)
      .filter((s) => s.date < date)
      .every((s) => s.status === 'done'),
  );
});

test('dopo lunghi saltati il lungo torna entro il 10% di quello fatto', () => {
  const plan = makePlan();
  const date = plan.weeks[9].start;
  const runs = doneBefore(plan, plan.weeks[5].start);
  runs.push({ id: 'x', date: addDays(date, -3), km: 5, sec: 2000, sessionId: 'none' });
  const news = adaptPlan(plan, { runs, today: date, ctx });
  const next = sessionsOf(plan).find((s) => s.date >= date && isLong(s.type));
  const longest = Math.max(...runs.filter((r) => r.date >= addDays(date, -30)).map((r) => r.km));
  assert.ok(next.km <= nextLong(longest) + 0.05, `${next.km} contro ${longest}`);
  assert.ok(news.length && plan.log.length);
});

test('ricalcolare due volte dà lo stesso risultato', () => {
  const plan = makePlan();
  const date = plan.weeks[8].start;
  const runs = doneBefore(plan, plan.weeks[4].start);
  adaptPlan(plan, { runs, today: date, ctx });
  const once = JSON.stringify(plan.weeks);
  adaptPlan(plan, { runs, today: date, ctx });
  assert.equal(JSON.stringify(plan.weeks), once);
});

test('con un dolore forte le sedute della settimana si sospendono', () => {
  const plan = makePlan();
  const date = plan.weeks[4].start;
  const runs = doneBefore(plan, date);
  runs.at(-1).pain = { level: 7, where: 'Tibia' };
  runs.at(-1).date = addDays(date, -1);
  assert.equal(activePain(runs, date).grade, 'stop');
  adaptPlan(plan, { runs, today: date, ctx });
  const soon = sessionsOf(plan).filter((s) => s.date >= date && s.date < addDays(date, 6));
  assert.ok(soon.length && soon.every((s) => s.status === 'paused'));
});

test('con un dolore medio niente lavori veloci per una settimana', () => {
  const plan = makePlan();
  const date = plan.weeks[6].start;
  const runs = doneBefore(plan, date);
  runs.at(-1).pain = { level: 4 };
  adaptPlan(plan, { runs, today: date, ctx });
  const soon = sessionsOf(plan).filter((s) => s.date >= date && s.date < addDays(date, 6));
  assert.ok(soon.every((s) => !isQuality(s.type)));
});

test('un dolore passato non pesa più', () => {
  const runs = [
    { id: 'a', date: '2027-02-01', km: 5, pain: { level: 7 } },
    { id: 'b', date: '2027-02-09', km: 5, pain: { level: 0 } },
  ];
  assert.equal(activePain(runs, '2027-02-10'), null);
});

test('la corsa del giorno dopo vale per la seduta se la distanza è simile', () => {
  const sessions = [{ id: 's', date: '2027-02-02', km: 8 }];
  const { matches } = matchRuns(sessions, [{ id: 'r', date: '2027-02-03', km: 8.3 }]);
  assert.equal(matches.get('s').id, 'r');
  assert.equal(matchRuns(sessions, [{ id: 'r', date: '2027-02-03', km: 3 }]).matches.size, 0);
});

test('com’è la giornata: febbre e dolore fermano, due segnali alleggeriscono', () => {
  assert.equal(readiness({ fever: true }).action, 'rest');
  assert.equal(readiness({ pain: true }).action, 'rest');
  assert.equal(readiness({ sleep: true, tired: true }).action, 'easier');
  assert.equal(readiness({}).action, 'ok');
});

test('la versione ridotta resta dopo il ricalcolo', () => {
  const plan = makePlan();
  const session = sessionsOf(plan).find((s) => isQuality(s.type));
  lightenToday(session, ctx);
  const km = session.km;
  adaptPlan(plan, { runs: doneBefore(plan, session.date), today: session.date, ctx });
  assert.equal(session.km, km);
  assert.ok(!isQuality(session.type) && session.note);
});

const review = (run, session) =>
  analyzeRun({
    run: { id: 'r', date: '2027-02-07', ...run },
    runs: [{ id: 'old', date: '2027-02-01', km: 8, sec: 3300 }],
    session,
    ctx,
    profile: { age: 25 },
  });

test('il coach si accorge di una corsa facile troppo tirata', () => {
  const result = review(
    { km: 6, sec: 6 * 320, rpe: 7, hr: 175 },
    { type: 'easy', km: 6, params: { min: 40 } },
  );
  assert.equal(result.tone, 'warn');
  assert.match(result.points[0].what, /Troppo forte/);
  assert.equal(result.points.filter((p) => /Troppo forte/.test(p.what)).length, 1);
});

test('il coach mette il dolore forte davanti a tutto', () => {
  const result = review({ km: 14, sec: 6000, pain: { level: 8, where: 'Ginocchio' } });
  assert.equal(result.tone, 'bad');
  assert.match(result.points[0].what, /Dolore 8/);
});

test('il coach segnala il salto di distanza', () => {
  const result = review({ km: 12, sec: 12 * 410, rpe: 4 });
  assert.ok(result.points.some((p) => /oltre la tua corsa più lunga/.test(p.what)));
});

test('nelle ripetute guarda i giri veloci, non la media', () => {
  const zone = ctx.zones.ripetute;
  const work = (pace) => ({ m: 800, sec: Math.round(0.8 * pace) });
  const rest = { m: 250, sec: 150 };
  const laps = [{ m: 2000, sec: 830 }];
  for (let i = 0; i < 5; i++) laps.push(work(zone[0] + 3), rest);
  const result = review(
    { km: 9, sec: 3300, rpe: 8, laps },
    { type: 'intervals', km: 9, params: { reps: 5, m: 800 } },
  );
  assert.ok(
    result.points.some((p) => p.what.startsWith('5 ripetizioni')),
    JSON.stringify(result.points),
  );
});

test('una corsa nel ritmo è promossa', () => {
  const pace = (ctx.zones.facile[0] + ctx.zones.facile[1]) / 2;
  const result = review(
    { km: 6, sec: 6 * pace, rpe: 3, hr: 140 },
    { type: 'easy', km: 6, params: {} },
  );
  assert.equal(result.tone, 'good');
});
