import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OUTCOMES } from '../js/data/outcomes.js';
import { WORKOUTS } from '../js/domain/workouts.js';

test('ogni allenamento dice quando è andato bene e che cosa fare dopo', () => {
  assert.deepEqual(Object.keys(OUTCOMES).sort(), Object.keys(WORKOUTS).sort());
  for (const [type, { good, after }] of Object.entries(OUTCOMES)) {
    assert.ok(good.length >= 1 && after.length >= 1, type);
    for (const line of [...good, ...after]) assert.match(line, /^\p{Lu}.*\.$/u, `${type}: ${line}`);
  }
});
