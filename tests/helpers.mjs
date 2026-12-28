/** Un atleta di prova e il suo piano, usati da più file di test. */
import { fitnessIndex, trainingPaces } from '../js/domain/fitness.js';
import { generatePlan } from '../js/domain/plan.js';

export const index = fitnessIndex(2400, 720);
export const ctx = { zones: trainingPaces({ index }).zones };
export const profile = {
  age: 25,
  longestKm: 9,
  weeklyKm: 20,
  weeklyRuns: 3,
  days: 3,
  runDays: [1, 3, 6],
  longDay: 6,
  legDays: [],
  goal: { date: '2027-05-09', aim: 'finish' },
};
export const TODAY = '2027-01-04';

export const makePlan = (extra = {}) =>
  generatePlan({
    profile: { ...profile, ...extra },
    fitness: { index, zones: ctx.zones },
    health: {},
    today: TODAY,
  });

export const sessionsOf = (plan) => plan.weeks.flatMap((w) => w.sessions);

export const runFor = (session, extra = {}) => ({
  id: `r-${session.date}`,
  date: session.date,
  km: session.km,
  sec: Math.round(session.km * 410),
  ...extra,
});

/** Segna come fatte tutte le sedute prima di `date`. */
export const doneBefore = (plan, date) =>
  sessionsOf(plan)
    .filter((s) => s.date < date)
    .map((s) => runFor(s));
