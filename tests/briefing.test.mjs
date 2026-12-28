import test from 'node:test';
import assert from 'node:assert/strict';
import { situationsFor, STRENGTH_SITUATIONS } from '../js/data/situations.js';
import { briefing, needsBriefing } from '../js/domain/briefing.js';
import { WORKOUTS } from '../js/domain/workouts.js';

const today = '2027-04-10';
const session = { date: today, type: 'long', params: { km: 14 }, status: 'todo' };
const run = (date, extra = {}) => ({ id: date, date, km: 8, sec: 3000, rpe: 4, ...extra });
const titles = (input) =>
  briefing({ session, workout: { minutes: 100 }, today, ...input }).map((i) => i.title);

test('ogni tipo di seduta ha le sue situazioni, più quelle di ogni corsa', () => {
  const common = situationsFor('tipo-che-non-esiste').length;
  for (const type of Object.keys(WORKOUTS)) {
    const list = situationsFor(type);
    assert.ok(list.length > common, type);
    const whens = list.map((s) => s.when);
    assert.equal(new Set(whens).size, whens.length, `${type}: situazioni doppie`);
    for (const { when, then } of list) assert.ok(when && then, type);
    assert.ok(
      list.some((s) => s.stop && /112/.test(s.then)),
      type,
    );
  }
  assert.ok(STRENGTH_SITUATIONS.length >= 5);
});

test('si parla solo delle sedute di oggi e di domani ancora da fare', () => {
  assert.ok(needsBriefing(session, today));
  assert.ok(needsBriefing({ ...session, date: '2027-04-11' }, today));
  assert.ok(!needsBriefing({ ...session, date: '2027-04-12' }, today));
  assert.ok(!needsBriefing({ ...session, status: 'done' }, today));
});

test('senza dati parla solo di quello che sa: il lungo da rifornire', () => {
  assert.deepEqual(titles({}), ['Porta da mangiare', 'La prima volta']);
});

test('dolore recente, pausa e farmaci passano davanti, al massimo quattro voci', () => {
  const got = titles({
    profile: { hrMeds: true, age: 50, legDays: [4] },
    runs: [run('2027-03-20', { pain: { level: 3, area: 'shin' } })],
  });
  assert.equal(got.length, 4);
  assert.ok(got[0].startsWith('Il cuore'));
  assert.ok(got.some((t) => t.startsWith('Sono 21 giorni')));
});

test('il dolore dell’ultima corsa recente viene ricordato con la zona', () => {
  const got = titles({ runs: [run('2027-04-07', { pain: { level: 3, area: 'shin' } })] });
  assert.equal(got[0], 'Occhio: tibia');
});

test('dice Ieri o Oggi a seconda di quando è la seduta', () => {
  const profile = { legDays: [4], matchDays: [] };
  // Il 9 aprile 2027 è venerdì (4), il 10 sabato.
  assert.ok(titles({ profile }).includes('Ieri: giorno di gambe'));
  const tomorrow = briefing({
    session: { ...session, date: '2027-04-11' },
    workout: { minutes: 40 },
    profile: { legDays: [5], matchDays: [] },
    today,
  }).map((i) => i.title);
  assert.ok(tomorrow.includes('Oggi: giorno di gambe'));
});

test('l’ultima partenza troppo forte viene ricordata', () => {
  const splits = [300, 360, 365, 362, 358].map((sec) => ({ km: 1, sec }));
  const got = titles({ runs: [run('2027-04-07', { splits })] });
  assert.ok(got.includes('L’ultima volta sei partito forte'));
});

test('settimana della gara e scarpe consumate', () => {
  const got = titles({
    raceDate: '2027-04-14',
    shoes: [{ id: 's', name: 'Vecchie', startKm: 800 }],
    runs: [run('2027-04-07', { shoeId: 's' })],
  });
  assert.equal(got[0], 'Settimana della gara');
  assert.ok(got.some((t) => t.startsWith('Vecchie:')));
});
