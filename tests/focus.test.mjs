import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekFocus } from '../js/domain/focus.js';
import { weekRecap } from '../js/domain/recap.js';
import { isLong } from '../js/domain/sizing.js';
import { addDays } from '../js/utils/dates.js';
import { ctx, makePlan, runFor } from './helpers.mjs';

const plan = makePlan();

test('ogni settimana del piano ha da una a tre cose che contano', () => {
  for (const week of plan.weeks) {
    const tips = weekFocus({ week, raceDate: plan.raceDate, today: week.start });
    assert.ok(tips.length >= 1 && tips.length <= 3, week.start);
    for (const tip of tips) assert.doesNotMatch(tip, /undefined|NaN|null/);
  }
  assert.deepEqual(weekFocus({ week: undefined, today: '2027-01-04' }), []);
});

test('nella settimana della gara si parla solo di gara', () => {
  const week = plan.weeks.find((w) => w.sessions.some((s) => s.type === 'race'));
  const tips = weekFocus({ week, raceDate: plan.raceDate, today: week.start });
  assert.match(tips[0], /provati/);
  assert.match(weekFocus({ week, raceDate: plan.raceDate, today: plan.raceDate })[0], /stasera/);
});

test('il bilancio riconosce il lungo fatto, i giorni facili giusti e il riposo mancato', () => {
  const week = plan.weeks[1];
  const sessions = week.sessions.map((s) => ({ ...s, status: 'done', runId: `r-${s.date}` }));
  const done = { ...plan, weeks: [{ ...week, sessions }] };
  const runs = sessions.map((s) => runFor(s, { rpe: 3 }));
  const recap = weekRecap({ plan: done, runs, monday: week.start, zones: ctx.zones });
  const text = recap.points.map((p) => p.what).join(' | ');
  if (sessions.some((s) => isLong(s.type))) assert.match(text, /Lungo fatto/);
  assert.match(text, /giorni facili sono stati facili/);
  const daily = Array.from({ length: 6 }, (_, i) => ({
    id: `d${i}`,
    date: addDays(week.start, i),
    km: 4,
    sec: 4 * 420,
  }));
  const tired = weekRecap({ plan: done, runs: daily, monday: week.start, zones: ctx.zones });
  assert.match(tired.points.map((p) => p.what).join(' | '), /6 giorni di corsa su 7/);
});
