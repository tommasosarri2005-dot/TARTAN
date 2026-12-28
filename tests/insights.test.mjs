import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeRun } from '../js/domain/coach.js';
import { addDays } from '../js/utils/dates.js';
import { ctx } from './helpers.mjs';

const profile = { age: 30 };
const run = (date, more = {}) => ({ id: `r-${date}`, date, km: 8, sec: 8 * 410, ...more });
const TODAY = '2027-03-18';

/** I titoli dei commenti a una corsa fuori programma, con quelle di prima. */
const whats = (last, previous = []) =>
  analyzeRun({ run: last, runs: [...previous, last], ctx, profile })
    .points.map((p) => p.what)
    .join(' | ');

test('dopo una pausa il coach dà il bentornato', () => {
  assert.match(whats(run(TODAY), [run(addDays(TODAY, -14))]), /Bentornato: 14 giorni/);
  assert.doesNotMatch(whats(run(TODAY), [run(addDays(TODAY, -5))]), /Bentornato/);
});

test('quattro giorni di fila chiedono uno stacco', () => {
  const previous = [1, 2, 3].map((i) => run(addDays(TODAY, -i)));
  assert.match(whats(run(TODAY), previous), /4 giorni di corsa di fila/);
});

test('con un passo impossibile parla solo dei dati, non di ritmi o record', () => {
  const got = analyzeRun({
    run: run(TODAY, { km: 20, sec: 2400 }),
    runs: [run(TODAY, { km: 20, sec: 2400 })],
    ctx,
    profile,
  });
  assert.equal(got.points.length, 1);
  assert.match(got.points[0].what, /Dati da controllare/);
});

test('stesso ritmo e cuore più basso è un buon segno, più alto un avviso', () => {
  const previous = [3, 8, 12].map((i) => run(addDays(TODAY, -i), { hr: 150 }));
  assert.match(whats(run(TODAY, { hr: 140 }), previous), /Cuore più basso del solito/);
  assert.match(whats(run(TODAY, { hr: 162 }), previous), /Cuore più alto del solito/);
});

test('un battito medio quasi al massimo fa controllare il sensore, salvo farmaci', () => {
  assert.match(whats(run(TODAY, { hr: 182 })), /quasi al massimo/);
  const meds = analyzeRun({
    run: run(TODAY, { hr: 182 }),
    runs: [],
    ctx,
    profile: { age: 30, hrMeds: true },
  });
  assert.ok(!meds.points.some((p) => p.what.includes('quasi al massimo')));
});

test('il ritmo a elastico si nota solo quando i chilometri sono molto diversi', () => {
  const splits = (list) => list.map((sec) => ({ km: 1, sec }));
  assert.match(whats(run(TODAY, { splits: splits([420, 350, 430, 345, 425, 360]) })), /elastico/);
  assert.doesNotMatch(whats(run(TODAY, { splits: splits([410, 405, 412, 408, 411]) })), /elastico/);
});

test('il mese di costanza si festeggia una volta sola', () => {
  // Lunedì 15 marzo 2027: due corse in ognuna delle ultime quattro settimane.
  const week = (start) => [run(start), run(addDays(start, 2))];
  const before = [week('2027-02-22'), week('2027-03-01'), week('2027-03-08')].flat();
  const second = run('2027-03-17');
  assert.match(whats(second, [...before, run('2027-03-15')]), /mese pieno di costanza/);
  assert.doesNotMatch(whats(run('2027-03-19'), [...before, run('2027-03-15'), second]), /costanza/);
});
