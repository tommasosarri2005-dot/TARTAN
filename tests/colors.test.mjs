import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FAMILIES,
  FREE,
  dayMap,
  dayToOpen,
  defaultYear,
  doneTests,
  familyOf,
  lastDayOf,
  lastMonth,
  monthsFrom,
  shiftMonth,
  yearStats,
} from '../js/domain/calendar.js';
import { WORKOUTS } from '../js/domain/workouts.js';

const session = (date, type, status = 'todo', runId) => ({ date, type, status, runId });
const run = (id, date, km = 5) => ({ id, date, km, sec: km * 360 });

test('ogni tipo di allenamento ha il suo colore', () => {
  for (const type of Object.keys(WORKOUTS)) assert.notEqual(familyOf(type), FREE, type);
  const letters = [...FAMILIES, FREE].map((family) => family.letter);
  assert.equal(new Set(letters).size, letters.length);
});

test('mesi: avanti e indietro a cavallo dell’anno', () => {
  assert.equal(shiftMonth('2026-12-01', 1), '2027-01-01');
  assert.equal(shiftMonth('2027-01-01', -1), '2026-12-01');
  assert.equal(shiftMonth('2027-11-01', 3), '2028-02-01');
  assert.deepEqual(monthsFrom('2026-12-01', 3), ['2026-12-01', '2027-01-01', '2027-02-01']);
  assert.equal(lastDayOf('2028-02-01'), '2028-02-29');
});

test('il giorno prende il colore di quello che hai fatto, non di quello previsto', () => {
  const days = dayMap({
    sessions: [
      session('2027-01-04', 'long', 'done', 'a'),
      session('2027-01-06', 'intervals', 'missed'),
      session('2027-01-07', 'easy'),
    ],
    // La corsa del lungo è stata fatta il giorno dopo.
    runs: [run('a', '2027-01-05', 12), run('b', '2027-01-07', 4)],
    raceDate: '2027-05-02',
  });
  assert.equal(days.has('2027-01-04'), false);
  assert.equal(days.get('2027-01-05').family.id, 'long');
  assert.equal(days.get('2027-01-05').done, true);
  assert.equal(days.get('2027-01-06').off, true);
  assert.equal(days.get('2027-01-07').family, FREE);
  assert.equal(days.get('2027-05-02').family.id, 'race');
});

test('i due test fatti restano sul calendario', () => {
  const tests = doneTests({ easy: { date: '2026-12-29', meters: 4300, sec: 1800 }, cooper: null });
  assert.equal(tests.length, 1);
  const days = dayMap({ sessions: [], runs: [run('g', '2026-12-29', 4.3)], tests });
  assert.equal(days.get('2026-12-29').family.id, 'test');
  assert.equal(days.get('2026-12-29').done, true);
  assert.equal(days.get('2026-12-29').km, 4.3);
});

test('una seduta valida vince su una saltata nello stesso giorno', () => {
  const days = dayMap({
    sessions: [session('2027-01-04', 'long', 'skipped'), session('2027-01-04', 'easy')],
    runs: [],
  });
  assert.equal(days.get('2027-01-04').family.id, 'easy');
  assert.equal(days.get('2027-01-04').off, false);
});

test('statistiche dell’anno: giorni, settimane di fila e mese migliore', () => {
  const dates = ['2027-01-04', '2027-01-12', '2027-01-13', '2027-02-02', '2026-12-30'];
  const days = dayMap({ sessions: [], runs: dates.map((date, i) => run(String(i), date)) });
  const stats = yearStats(days, 2027);
  assert.equal(stats.active, 4);
  assert.equal(stats.streak, 2);
  assert.equal(stats.best, 0);
  assert.equal(yearStats(days, 2030).best, null);
});

test('quale anno e quale giorno aprire', () => {
  const days = dayMap({
    sessions: [session('2026-12-30', 'test_easy'), session('2027-01-09', 'long')],
    runs: [],
    raceDate: '2027-05-02',
  });
  assert.equal(defaultYear(days, '2026-12-28'), 2027);
  assert.equal(defaultYear(days, '2027-06-01'), 2027);
  assert.equal(lastMonth(days, '2026-12-28'), '2027-05-01');
  assert.equal(dayToOpen('2026-12-01', days, '2026-12-28'), '2026-12-28');
  assert.equal(dayToOpen('2027-01-01', days, '2026-12-28'), '2027-01-09');
  assert.equal(dayToOpen('2027-03-01', days, '2026-12-28'), '2027-03-01');
});
