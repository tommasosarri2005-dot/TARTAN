import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptPlan, changeToday } from '../js/domain/adapt.js';
import { isHardDay, isSpeed, shorten } from '../js/domain/adjust.js';
import { applyRestriction } from '../js/domain/restrictions.js';
import { buildWorkout } from '../js/domain/workouts.js';
import {
  applyBlocks,
  applyTunes,
  isBlocked,
  isRaceDay,
  liftBlocks,
  liftTunes,
  moveInPlan,
  moveOptions,
  tuneFits,
} from '../js/domain/reschedule.js';
import { keepHistory } from '../js/domain/plan.js';
import { isLong } from '../js/domain/sizing.js';
import { addDays, daysBetween } from '../js/utils/dates.js';
import { ctx, doneBefore, makePlan, sessionsOf } from './helpers.mjs';

const shape = (plan) =>
  JSON.stringify(sessionsOf(plan).map((s) => [s.id, s.date, s.type, s.params, s.status]));

const dates = (plan) => sessionsOf(plan).map((s) => s.date);
const unique = (list) => new Set(list).size === list.length;

test('ogni giorno proposto per spostare è usabile e non crea doppioni', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  for (const session of plan.weeks[3].sessions) {
    for (const { date } of moveOptions(plan, session, { today, blocks: [] })) {
      const copy = structuredClone(plan);
      assert.ok(moveInPlan(copy, session.id, date), date);
      assert.ok(unique(dates(copy)), `doppione spostando al ${date}`);
      assert.equal(sessionsOf(copy).length, sessionsOf(plan).length);
      for (const week of copy.weeks) {
        for (const s of week.sessions) {
          const offset = daysBetween(week.start, s.date);
          assert.ok(offset >= 0 && offset < 7, `${s.date} fuori dalla sua settimana`);
        }
      }
    }
  }
});

test('un periodo occupato sposta o salta le sedute, e toglierlo rimette tutto', () => {
  const plan = makePlan();
  const today = plan.weeks[4].start;
  const original = shape(plan);
  for (let length = 1; length <= 14; length++) {
    const blocks = [{ id: 'b', from: addDays(today, 1), to: addDays(today, length) }];
    applyBlocks(plan, blocks, today);
    const live = sessionsOf(plan).filter((s) => s.status !== 'skipped' && s.date >= today);
    assert.ok(
      !live.some((s) => isBlocked(s.date, blocks) && s.type !== 'race'),
      `${length} giorni`,
    );
    assert.ok(unique(dates(plan)));
    const once = shape(plan);
    applyBlocks(plan, blocks, today);
    assert.equal(shape(plan), once, 'applicare due volte cambia il piano');
    liftBlocks(plan, today);
    assert.equal(shape(plan), original, `dopo ${length} giorni non torna uguale`);
  }
});

test('le sedute saltate per un periodo passato non diventano "perse"', () => {
  const plan = makePlan();
  const today = plan.weeks[4].start;
  const blocks = [{ id: 'b', from: today, to: addDays(today, 13) }];
  applyBlocks(plan, blocks, today);
  const later = addDays(today, 7);
  applyBlocks(plan, blocks, later);
  adaptPlan(plan, { runs: doneBefore(plan, today), today: later, ctx });
  const inside = sessionsOf(plan).filter((s) => s.date >= today && s.date < later);
  assert.ok(!inside.some((s) => s.status === 'missed'));
});

test('la gara di prova entra nel piano, protegge i giorni vicini e si può togliere', () => {
  const plan = makePlan();
  const today = plan.weeks[2].start;
  const original = shape(plan);
  for (let offset = 0; offset < 14; offset++) {
    const date = addDays(plan.weeks[6].start, offset);
    const races = [{ id: 'g', date, km: 10 }];
    applyTunes(plan, races, today, ctx);
    assert.equal(sessionsOf(plan).filter((s) => s.type === 'tune_race').length, 1, date);
    assert.ok(unique(dates(plan)));
    const near = sessionsOf(plan).filter((s) => {
      const days = daysBetween(date, s.date);
      return days !== 0 && days >= -3 && days <= 2;
    });
    assert.ok(!near.some((s) => isSpeed(s.type) && s.type !== 'tune_race'), date);
    assert.ok(!near.some((s) => isHardDay(s.type) && s.type === 'intervals'));
    applyTunes(plan, races, today, ctx);
    assert.equal(sessionsOf(plan).filter((s) => s.type === 'tune_race').length, 1);
    liftTunes(plan, today);
    assert.equal(shape(plan), original, `non torna uguale dopo ${date}`);
  }
});

test('niente gara di prova a ridosso della mezza', () => {
  const plan = makePlan();
  assert.equal(tuneFits(plan, addDays(plan.raceDate, -7)), false);
  assert.equal(tuneFits(plan, addDays(plan.raceDate, -14)), true);
  assert.equal(tuneFits(plan, addDays(plan.raceDate, 30)), false);
});

test('non si sposta una seduta su un giorno in cui hai già corso', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  const [session] = plan.weeks[3].sessions;
  const free = moveOptions(plan, session, { today, blocks: [] })[0].date;
  const again = moveOptions(plan, session, { today, blocks: [], ran: new Set([free]) });
  assert.ok(!again.some((o) => o.date === free));
});

test('una seduta saltata da te non risulta fatta con la corsa di un altro giorno', () => {
  const plan = makePlan();
  const session = plan.weeks[1].sessions[0];
  session.status = 'skipped';
  const run = {
    id: 'x',
    date: addDays(session.date, -1),
    km: session.km,
    sec: session.km * 400,
  };
  adaptPlan(plan, { runs: [run], today: session.date, ctx });
  assert.equal(session.status, 'skipped');
});

test('il giorno di una gara di prova resta tale anche se alleggerito', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  const race = { id: 'g1', date: plan.weeks[3].sessions.at(-1).date, km: 10 };
  applyTunes(plan, [race], today, ctx);
  const day = sessionsOf(plan).find((s) => s.date === race.date);
  const easy = { type: 'easy', params: { min: 20 } };
  changeToday(day, easy, ctx);
  // Ricalcolando, la scelta resta e la data non diventa spostabile.
  applyTunes(plan, [race], today, ctx);
  assert.equal(day.type, 'easy');
  assert.ok(day.light && isRaceDay(day));
  for (const other of plan.weeks[3].sessions.filter((s) => s !== day)) {
    const moves = moveOptions(plan, other, { today, blocks: [] });
    assert.ok(!moves.some((o) => o.date === race.date));
  }
  // Tolta la gara, torna la seduta di prima, senza residui.
  applyTunes(plan, [], today, ctx);
  const after = sessionsOf(plan).find((s) => s.date === race.date);
  assert.ok(!after || (!after.light && !after.full && !isRaceDay(after)));
});

test('vicino a una gara di prova la versione ridotta scelta da te non si perde', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  const near = plan.weeks[3].sessions.at(-1);
  const race = { id: 'g2', date: addDays(near.date, -2), km: 5 };
  const easy = { type: 'easy', params: { min: 15 } };
  applyTunes(plan, [race], today, ctx);
  changeToday(near, easy, ctx);
  applyTunes(plan, [race], today, ctx);
  assert.equal(near.params.min, 15);
});

test('una seduta già corsa non diventa una gara di prova a posteriori', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  const done = plan.weeks[3].sessions.at(-1);
  done.status = 'done';
  const before = JSON.stringify(done);
  applyTunes(plan, [{ id: 'g3', date: done.date, km: 10 }], today, ctx);
  assert.equal(JSON.stringify(done), before);
});

test('rifacendo il piano una seduta anticipata non resta doppia', () => {
  const plan = makePlan();
  const week = plan.weeks[3];
  const original = week.sessions[0].date;
  const early = plan.weeks[2].sessions.at(-1);
  const moved = { ...early, id: 'spostata', date: addDays(week.start, -1), movedFrom: original };
  plan.weeks[2].sessions.push(moved);
  const next = makePlan();
  next.weeks = next.weeks.slice(3);
  next.startDate = week.start;
  const merged = keepHistory(plan, next);
  assert.ok(!sessionsOf(merged).some((s) => s.id === 'spostata'));
  assert.equal(sessionsOf(merged).filter((s) => s.date === original).length, 1);
});

test('due sedute spostate dallo stesso giorno finiscono sempre nello stesso posto', () => {
  const plan = makePlan();
  const today = plan.weeks[3].start;
  const week = plan.weeks[4];
  const hard = week.sessions.find((s) => isHardDay(s.type));
  week.sessions.push({ ...structuredClone(hard), id: `${hard.id}-b` });
  const blocks = [{ id: 'b', from: hard.date, to: hard.date }];
  applyBlocks(plan, blocks, today);
  const first = sessionsOf(plan)
    .map((s) => `${s.id}:${s.date}`)
    .sort();
  applyBlocks(plan, blocks, today);
  applyBlocks(plan, blocks, today);
  assert.deepEqual(
    sessionsOf(plan)
      .map((s) => `${s.id}:${s.date}`)
      .sort(),
    first,
  );
});

test('nell’ultima settimana non si sposta un lungo, e niente passa oltre la gara', () => {
  const plan = makePlan();
  const race = plan.raceDate;
  for (const week of plan.weeks) {
    for (const session of week.sessions) {
      const options = moveOptions(plan, session, { today: week.start, blocks: [] });
      for (const { date } of options) {
        assert.equal(date < race, session.date < race, `${session.type} ${session.date} → ${date}`);
        if (isLong(session.type) && daysBetween(session.date, race) >= 7) {
          assert.ok(daysBetween(date, race) >= 7, `lungo ${session.date} → ${date}`);
        }
        if (isHardDay(session.type) && session.date < race) {
          assert.ok(daysBetween(date, race) >= 3, `${session.type} ${session.date} → ${date}`);
        }
      }
    }
  }
});

test('quello che sostituisce una seduta non dura mai più della seduta', () => {
  const short = [
    { type: 'fartlek', params: { reps: 4, on: 1, off: 2 } },
    { type: 'hills', params: { reps: 5, s: 20 } },
    { type: 'easy', params: { min: 22 } },
  ];
  for (const session of short) {
    const built = buildWorkout(session, ctx);
    const full = { ...session, km: built.km };
    const variants = [
      shorten(full, 0.67, ctx),
      applyRestriction(full, { mode: 'nospeed' }, ctx).next,
      applyRestriction(full, { mode: 'easy', maxMin: 40 }, ctx).next,
      applyRestriction(full, { mode: 'runwalk' }, ctx).next,
    ];
    for (const next of variants) {
      const { minutes } = buildWorkout(next, ctx);
      assert.ok(minutes <= built.minutes + 2, `${session.type} → ${next.type}: ${minutes} min`);
    }
  }
});
