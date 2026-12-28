import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heartItem, idleItem, legsItem, longRunItem, testItem } from '../js/domain/signals.js';
import { addDays } from '../js/utils/dates.js';
import { ctx, makePlan } from './helpers.mjs';

const today = '2027-02-15';
const plan = makePlan();
const easy = ctx.zones.facile[0] + 20;
const runAt = (back, hr, pace = easy) => ({
  id: `r${back}`,
  date: addDays(today, -back),
  km: 6,
  sec: 6 * pace,
  hr,
});

test('sosta lunga: lo dice, ma non se c’è già un malanno aperto', () => {
  const runs = [runAt(12, 140)];
  assert.match(idleItem({ plan, runs, today }).title, /12 giorni/);
  assert.equal(idleItem({ plan, runs, today, episodes: [{ kind: 'pain', closed: null }] }), null);
  assert.equal(idleItem({ plan, runs: [runAt(3, 140)], today }), null);
  assert.equal(idleItem({ plan, runs: [], today }), null);
});

test('gambe pesanti per tre giorni', () => {
  const checkins = Object.fromEntries(
    [0, 1, 2].map((i) => [addDays(today, -i), { legs: i ? 'heavy' : 'sore' }]),
  );
  assert.ok(legsItem({ checkins, today }));
  assert.equal(legsItem({ checkins: { [today]: { legs: 'heavy' } }, today }), null);
});

test('due lunghi persi si notano, quelli nei giorni occupati no', () => {
  const lost = (extra) => ({
    weeks: [
      {
        sessions: [7, 14].map((back) => ({
          date: addDays(today, -back),
          type: 'long',
          status: 'missed',
          ...extra,
        })),
      },
    ],
  });
  assert.ok(longRunItem({ plan: lost(), today }));
  assert.equal(longRunItem({ plan: lost({ blocked: true }), today }), null);
});

test('il cuore: più alto avvisa, più basso incoraggia, con le medicine tace', () => {
  const before = [20, 27, 34].map((back) => runAt(back, 140));
  const item = (hr, extra = {}) =>
    heartItem({
      runs: [...before, ...[2, 5, 9].map((back) => runAt(back, hr))],
      today,
      zones: ctx.zones,
      ...extra,
    });
  assert.equal(item(150).tone, 'warn');
  assert.equal(item(133).tone, 'good');
  assert.equal(item(142), null);
  assert.equal(item(150, { hrMeds: true }), null);
});

test('il test scaduto si ricorda, ma non a ridosso della gara', () => {
  const tests = { cooper: { date: addDays(today, -60) } };
  const half = { kind: 'half', raceDate: addDays(today, 40) };
  assert.ok(testItem({ plan: half, tests, today }));
  assert.equal(testItem({ plan: { ...half, raceDate: addDays(today, 10) }, tests, today }), null);
  assert.equal(testItem({ plan: half, tests: { cooper: { date: today } }, today }), null);
});
