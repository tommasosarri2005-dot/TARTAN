import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BODY_AREAS, guessArea } from '../js/data/body.js';
import { CATEGORIES, LIBRARY, searchLibrary } from '../js/data/library.js';
import { adaptPlan } from '../js/domain/adapt.js';
import { isSpeed } from '../js/domain/adjust.js';
import {
  closeIfOver,
  ILLNESSES,
  makeIllness,
  recover,
  returnDays,
  returnEnd,
} from '../js/domain/illness.js';
import {
  addCheck,
  assessPain,
  LADDER,
  makeEpisode,
  needsProfessional,
  PAIN_SIGNS,
  startStep,
} from '../js/domain/pain.js';
import { isStale, openEpisodes, restrictionOn } from '../js/domain/restrictions.js';
import { isLong } from '../js/domain/sizing.js';
import { addDays } from '../js/utils/dates.js';
import { ctx, doneBefore, makePlan, sessionsOf } from './helpers.mjs';

const report = (extra = {}) => ({ area: 'knee_front', level: 3, trend: 'same', ...extra });

test('ogni zona e ogni segnale danno una risposta completa', () => {
  for (const area of BODY_AREAS) {
    for (let level = 0; level <= 10; level++) {
      for (const sign of [null, ...PAIN_SIGNS.map((s) => s.key)]) {
        const result = assessPain({ area: area.id, level, ...(sign && { [sign]: true }) });
        assert.ok(result.title && result.advice.length, `${area.id} ${level} ${sign}`);
        if (['urgent', 'doctor'].includes(result.grade)) assert.ok(result.reasons.length);
      }
    }
  }
});

test('i segnali seri non diventano mai un semplice "tieni d’occhio"', () => {
  for (const key of ['pop', 'weight', 'hotcalf']) {
    assert.equal(assessPain(report({ level: 1, [key]: true })).grade, 'urgent', key);
  }
  assert.equal(assessPain(report({ area: 'shin', level: 2, spot: true })).grade, 'doctor');
  assert.equal(assessPain(report({ level: 8 })).grade !== 'watch', true);
  assert.equal(assessPain(report({ level: 0 })).grade, 'clear');
  assert.equal(assessPain(report({ level: 2 })).grade, 'watch');
});

test('il dolore descritto a parole trova la zona', () => {
  assert.equal(guessArea('dolore sotto il piede'), 'foot_sole');
  assert.equal(guessArea('tendine di achille'), 'achilles');
  assert.equal(guessArea(''), 'other');
});

test('il ritorno va un gradino per volta e torna giù se peggiora', () => {
  let day = '2027-01-10';
  const episode = makeEpisode(report({ level: 7, gait: true }), day, 'p1');
  assert.equal(episode.step, 0);
  const check = (level, extra = {}) => {
    day = addDays(day, 2);
    return addCheck(episode, report({ level, ...extra }), day);
  };
  check(2);
  assert.equal(episode.step, 1);
  check(1);
  assert.equal(episode.step, 2);
  const worse = check(6);
  assert.ok(worse.down && episode.step < 2);
  let guard = 0;
  while (!episode.closed && guard++ < 20) check(0);
  assert.equal(episode.closed, day);
  assert.ok(guard >= LADDER.length - 1, `chiuso troppo presto, dopo ${guard} controlli`);
});

test('due controlli nello stesso giorno non fanno salire due gradini', () => {
  const episode = makeEpisode(report({ level: 7 }), '2027-01-10', 'p1');
  addCheck(episode, report({ level: 1 }), '2027-01-12');
  const step = episode.step;
  addCheck(episode, report({ level: 0 }), '2027-01-12');
  assert.equal(episode.step, step);
});

test('un fastidio lieve non blocca il piano e si chiude quando passa', () => {
  const episode = makeEpisode(report({ level: 2 }), '2027-01-10', 'p1');
  assert.equal(episode.step, startStep('watch'));
  assert.equal(restrictionOn('2027-01-11', { episodes: [episode], today: '2027-01-10' }), null);
  addCheck(episode, report({ level: 0 }), '2027-01-12');
  assert.equal(episode.closed, '2027-01-12');
});

test('dopo dieci giorni di dolore si manda dal medico', () => {
  const episode = makeEpisode(report({ level: 4 }), '2027-01-10', 'p1');
  assert.equal(needsProfessional(episode, '2027-01-11'), false);
  addCheck(episode, report({ level: 3 }), '2027-01-21');
  assert.equal(needsProfessional(episode, '2027-01-21'), true);
});

test('un dolore abbandonato non blocca il piano per sempre', () => {
  const episode = makeEpisode(report({ level: 8 }), '2027-01-10', 'p1');
  assert.equal(isStale(episode, '2027-01-20'), false);
  assert.equal(isStale(episode, '2027-02-10'), true);
  assert.equal(openEpisodes([episode], '2027-02-10').length, 0);
});

test('il rientro dalla malattia dura in proporzione e poi finisce', () => {
  for (const info of ILLNESSES) {
    const episode = makeIllness(info.id, '2027-01-10', 'i1');
    const before = restrictionOn('2027-01-11', { episodes: [episode], today: '2027-01-11' });
    assert.equal(before.mode, info.stop ? 'norun' : 'easy', info.id);
    recover(episode, '2027-01-15');
    if (!info.stop) {
      assert.equal(episode.closed, '2027-01-15');
      continue;
    }
    assert.ok(returnDays(episode) >= info.minReturn && returnDays(episode) <= 14);
    closeIfOver(episode, addDays(returnEnd(episode), 1));
    assert.equal(episode.closed, returnEnd(episode));
    assert.equal(
      restrictionOn(addDays(returnEnd(episode), 1), { episodes: [episode], today: '2027-01-16' }),
      null,
    );
  }
});

/** Il piano alla settimana 6, con tutto fatto fino a lì. */
function midPlan() {
  const plan = makePlan();
  const today = plan.weeks[5].start;
  return { plan, today, runs: doneBefore(plan, today) };
}

const snapshot = (plan) =>
  JSON.stringify(sessionsOf(plan).map((s) => [s.date, s.type, s.params, s.status, s.note]));

test('con la febbre il piano si ferma, e riparte quando l’episodio sparisce', () => {
  const { plan, today, runs } = midPlan();
  adaptPlan(plan, { runs, today, ctx });
  const original = snapshot(plan);
  const episodes = [makeIllness('flu', today, 'i1')];
  adaptPlan(plan, { runs, today, ctx, episodes });
  const soon = sessionsOf(plan).filter((s) => s.date >= today && s.date <= addDays(today, 6));
  assert.ok(soon.length && soon.every((s) => s.status === 'paused' && s.note));
  adaptPlan(plan, { runs, today, ctx, episodes: [] });
  assert.equal(snapshot(plan), original);
});

test('con un dolore in rientro non restano lavori veloci nei giorni vicini', () => {
  const { plan, today, runs } = midPlan();
  const episode = makeEpisode(report({ level: 5 }), today, 'p1');
  for (const step of [0, 2, 3, 4, 5]) {
    episode.step = step;
    adaptPlan(plan, { runs, today, ctx, episodes: [episode] });
    const soon = sessionsOf(plan).filter(
      (s) => s.date >= today && s.date <= addDays(today, 10) && s.status === 'todo',
    );
    assert.ok(!soon.some((s) => isSpeed(s.type)), `gradino ${step}`);
    if (step === 3) assert.ok(!soon.some((s) => isLong(s.type)));
    for (const s of soon) assert.ok(s.km > 0 && s.min > 0, `${s.type} ${s.km}`);
  }
});

test('ricalcolare con dolore e malattia insieme dà sempre lo stesso piano', () => {
  const { plan, today, runs } = midPlan();
  const episodes = [
    makeEpisode(report({ level: 5 }), today, 'p1'),
    makeIllness('gut', today, 'i1'),
  ];
  adaptPlan(plan, { runs, today, ctx, episodes });
  const once = snapshot(plan);
  adaptPlan(plan, { runs, today, ctx, episodes });
  assert.equal(snapshot(plan), once);
});

test('un dolore segnato nella corsa vale finché non arriva un aggiornamento', () => {
  const { plan, today, runs } = midPlan();
  runs.at(-1).pain = { level: 7, where: 'Tibia' };
  adaptPlan(plan, { runs, today, ctx });
  const stopped = () => sessionsOf(plan).some((s) => s.date >= today && s.status === 'paused');
  assert.ok(stopped());
  const episode = makeEpisode(report({ area: 'shin', level: 2 }), today, 'p1');
  adaptPlan(plan, { runs, today, ctx, episodes: [episode] });
  assert.ok(!stopped());
});

test('le domande al coach sono tante, senza doppioni, e la ricerca trova quella giusta', () => {
  const ids = LIBRARY.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 170);
  for (const entry of LIBRARY) {
    assert.ok(
      CATEGORIES.some((c) => c.id === entry.cat),
      entry.id,
    );
    assert.ok(['ok', 'care', 'stop'].includes(entry.level), entry.id);
    assert.ok(entry.question && entry.words && entry.answer.length, entry.id);
  }
  const first = (text) => searchLibrary(text)[0]?.id;
  assert.equal(first('caldo'), 'heat');
  assert.equal(first('gel'), 'gels');
  assert.equal(first('sonno'), 'sleep');
  assert.equal(first('inguine'), 'groin');
  assert.equal(first('polpaccio gonfio'), 'calf-swollen');
  assert.equal(first('sono incinta'), 'pregnancy');
});
