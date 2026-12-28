import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planContext } from '../js/domain/context.js';
import { isLong, isQuality } from '../js/domain/sizing.js';
import { ctx, makePlan } from './helpers.mjs';

const plan = makePlan();
const sessions = plan.weeks.flatMap((w) => w.sessions);

test('ogni seduta del piano sa dove si trova, senza buchi nel testo', () => {
  for (const session of sessions) {
    const lines = planContext(plan, session, ctx);
    if (session.type === 'race') assert.deepEqual(lines, []);
    else assert.ok(lines.length >= 1, session.type);
    for (const line of lines) assert.doesNotMatch(line, /undefined|NaN|null|\(\)/);
  }
});

test('i lunghi mostrano la progressione e l’ultimo lo dice', () => {
  const longs = sessions.filter((s) => isLong(s.type));
  assert.match(planContext(plan, longs[1], ctx).join(' '), /prima .* questo .* il prossimo/);
  assert.match(planContext(plan, longs.at(-1), ctx).join(' '), /ultimo lungo/);
  const quality = sessions.filter((s) => isQuality(s.type));
  assert.match(planContext(plan, quality[1], ctx).join(' '), /ultimo lavoro veloce/);
  assert.deepEqual(planContext(null, longs[0], ctx), []);
});
