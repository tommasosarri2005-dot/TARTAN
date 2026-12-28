import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHECKIN_QUESTIONS, defaultAnswers } from '../js/data/checkin.js';
import { changeToday, restoreFull } from '../js/domain/adapt.js';
import { contextFor, fitTime, isSpeed, shorten, toEasy } from '../js/domain/adjust.js';
import { applyDay, assessDay } from '../js/domain/checkin.js';
import { isLong } from '../js/domain/sizing.js';
import { buildWorkout, WORKOUTS } from '../js/domain/workouts.js';
import { ctx, makePlan, sessionsOf } from './helpers.mjs';

const answers = (extra = {}) => ({ ...defaultAnswers(), ...extra });

/** Una seduta per ogni tipo presente nel piano. */
const samples = () => {
  const found = new Map();
  for (const session of sessionsOf(makePlan())) {
    if (!found.has(session.type)) found.set(session.type, session);
  }
  return [...found.values()];
};

test('ogni risposta possibile, da sola, produce un verdetto e una seduta valida', () => {
  let cases = 0;
  for (const session of samples()) {
    for (const question of CHECKIN_QUESTIONS) {
      for (const [value] of question.options) {
        const given = answers({ [question.key]: question.multi ? [value] : value });
        const result = assessDay(given, session);
        assert.ok(result.title && result.text, `${session.type} ${question.key}=${value}`);
        if (result.change) check(session, result.change);
        cases += 1;
      }
    }
  }
  assert.ok(cases > 300, `${cases} casi`);
});

function check(session, change) {
  const next = applyDay(session, change, ctx);
  assert.ok(WORKOUTS[next.type], next.type);
  const built = buildWorkout(next, contextFor({ adjust: change }, ctx));
  assert.ok(built.km > 0 && built.minutes >= 10, `${session.type} → ${next.type}`);
  assert.ok(built.minutes <= session.min * 1.15 + 6, `${session.type}: si allunga`);
  if (change.minutes && !['race', 'runwalk'].includes(next.type)) {
    assert.ok(built.minutes <= change.minutes + 8, `${next.type}: ${built.minutes} min`);
  }
  if (change.easyOnly) assert.ok(!isSpeed(next.type));
}

test('2000 combinazioni a caso: mai una seduta più lunga o impossibile', () => {
  let seed = 7;
  const random = (n) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const sessions = samples();
  for (let i = 0; i < 2000; i++) {
    const given = Object.fromEntries(
      CHECKIN_QUESTIONS.map((q) => {
        const pick = () => q.options[random(q.options.length)][0];
        return [q.key, q.multi ? [...new Set([pick(), pick()])] : pick()];
      }),
    );
    const session = sessions[random(sessions.length)];
    const result = assessDay(given, session);
    if (given.illness === 'sick') assert.equal(result.action, 'illness');
    else if (given.pain === 'yes') assert.equal(result.action, 'pain');
    if (result.change) check(session, result.change);
  }
});

test('giornata buona: via libera; tre segnali: si alleggerisce; troppi: riposo', () => {
  const session = samples().find((s) => isSpeed(s.type));
  assert.equal(assessDay(answers(), session).action, 'go');
  assert.equal(assessDay(answers({ sleep: 'short' }), session).action, 'care');
  assert.equal(assessDay(answers({ sleep: 'short', legs: 'heavy' }), session).action, 'ease');
  const wrecked = answers({ sleep: 'awful', energy: 'empty', legs: 'sore' });
  assert.equal(assessDay(wrecked, session).action, 'rest');
});

test('oltre 32° o col temporale si sposta; sul tapis il meteo non conta', () => {
  const session = samples()[0];
  assert.equal(assessDay(answers({ weather: ['storm'] }), session).action, 'move');
  assert.equal(assessDay(answers({ weather: ['extreme'] }), session).action, 'move');
  const indoor = answers({ weather: ['storm'], place: 'treadmill' });
  assert.equal(assessDay(indoor, session).action, 'go');
});

test('col caldo i ritmi rallentano', () => {
  const session = sessionsOf(makePlan()).find((s) => isSpeed(s.type));
  const result = assessDay(answers({ weather: ['hot'] }), session);
  assert.equal(result.change.shift, 20);
  assert.ok(contextFor({ adjust: result.change }, ctx).zones.facile[0] > ctx.zones.facile[0]);
});

test('accorciare non allunga mai, per ogni tipo e ogni tempo', () => {
  for (const session of samples()) {
    for (const minutes of [20, 30, 45]) {
      const next = fitTime(session, minutes, ctx);
      assert.ok(
        buildWorkout(next, ctx).minutes <= Math.max(session.min, minutes) + 6,
        session.type,
      );
    }
    for (const factor of [0.6, 0.67, 0.75]) {
      assert.ok(buildWorkout(shorten(session, factor, ctx), ctx).km <= session.km * 1.05 + 0.3);
    }
    assert.ok(!isSpeed(toEasy(session, 30, ctx).type) && !isLong(toEasy(session, 30, ctx).type));
  }
});

test('la scelta di oggi si può annullare', () => {
  const session = sessionsOf(makePlan()).find((s) => isSpeed(s.type));
  const before = [session.type, session.km, JSON.stringify(session.params)];
  changeToday(session, toEasy(session, 30, ctx), ctx, { adjust: { shift: 20 } });
  assert.ok(session.light && session.adjust);
  changeToday(session, shorten(session, 0.6, ctx), ctx);
  restoreFull(session, ctx);
  assert.deepEqual([session.type, session.km, JSON.stringify(session.params)], before);
  assert.ok(!session.light && !session.adjust);
});

test('ogni risposta diversa dal normale cambia qualcosa nel consiglio', () => {
  const session = { type: 'threshold', params: { reps: 3, min: 8 }, km: 8, min: 50 };
  const normal = JSON.stringify(assessDay(answers(), session));
  for (const question of CHECKIN_QUESTIONS) {
    for (const [value, label] of question.options.slice(question.multi ? 0 : 1)) {
      // Strada e pista sono i posti normali: non cambiano il lavoro.
      if (question.key === 'place' && value === 'track') continue;
      const given = answers({ [question.key]: question.multi ? [value] : value });
      if (question.key === 'time' && Number(value) >= session.min) continue;
      assert.notEqual(
        JSON.stringify(assessDay(given, session)),
        normal,
        `${question.key}: ${label}`,
      );
    }
  }
});

test('dopo una donazione o con un antibiotico il lavoro veloce diventa facile', () => {
  const session = { type: 'intervals', params: { reps: 6, m: 600 }, km: 8.9, min: 55 };
  for (const extra of ['blood', 'antibiotic']) {
    const result = assessDay(answers({ extra: [extra] }), session);
    assert.equal(result.action, 'ease', extra);
    assert.equal(applyDay(session, result.change, ctx).type, 'easy', extra);
  }
});
