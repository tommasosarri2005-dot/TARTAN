/**
 * Costruisce il piano per la mezza maratona.
 *
 * Regole dichiarate (spiegate anche nell'app):
 * - il lungo cresce al massimo del 10% rispetto al più lungo degli ultimi 30 giorni;
 * - una settimana leggera ogni quattro;
 * - mai due giorni impegnativi di fila, e al massimo un lavoro veloce a settimana;
 * - nelle settimane leggere, lontano dalla gara, si rifà il test dei 12 minuti;
 * - le ultime due settimane scaricano i chilometri ma non la vivacità;
 * - dopo la gara ci sono due settimane di recupero.
 */
import { addDays, daysBetween, weekdayOf, weekStart } from '../utils/dates.js';
import { formatKm } from '../utils/format.js';
import { halfPrediction } from './fitness.js';
import { bodyCare } from './screening.js';
import {
  easyWithin,
  fitLong,
  fitQuality,
  floorHalf,
  isLong,
  isQuality,
  nextLong,
} from './sizing.js';
import { buildWorkout } from './workouts.js';

export const PHASES = {
  runwalk: { name: 'Avvio', text: 'Corsa e cammino fino a 30 minuti di corsa continua.' },
  base: { name: 'Base', text: 'Resistenza e abitudine: quasi tutto facile.' },
  build: { name: 'Costruzione', text: 'Il lungo cresce e arrivano soglia e ripetute.' },
  specific: { name: 'Specifico', text: 'Il ritmo della mezza diventa il protagonista.' },
  taper: { name: 'Scarico', text: 'Meno chilometri, stessa vivacità: arrivi fresco.' },
  recovery: { name: 'Recupero', text: 'Dopo la gara: prima riposo, poi corse corte e facili.' },
};

const MAX_LONG_MINUTES = 150;
/** Sotto questa distanza dalla gara non si fanno più test al massimo. */
const LAST_TEST_DAYS = 35;
/** Tetto dei chilometri a settimana: per giorni di corsa, e per livello e obiettivo. */
const VOLUME_CAP = { 2: 28, 3: 40, 4: 52, 5: 65 };
const LEVEL_CAP = {
  principiante: { finish: 30, time: 34 },
  intermedio: { finish: 40, time: 48 },
  avanzato: { finish: 55, time: 65 },
};

/* ---------- Scale dei lavori veloci ---------- */

const fartlek = (reps, on, off) => ({ type: 'fartlek', params: { reps, on, off } });
const hills = (reps, s) => ({ type: 'hills', params: { reps, s } });
const threshold = (reps, min) => ({ type: 'threshold', params: { reps, min, rest: 120 } });
const intervals = (reps, m) => ({
  type: 'intervals',
  params: { reps, m, rest: m > 800 ? 180 : 150 },
});
const racePace = (reps, km) => ({ type: 'race_pace', params: { reps, km, rest: 120 } });
const strides = { type: 'strides', params: { min: 30, n: 5 } };

const LADDERS = {
  base: [
    strides,
    fartlek(6, 60, 90),
    hills(6, 20),
    fartlek(8, 60, 60),
    hills(8, 30),
    fartlek(5, 120, 120),
    threshold(3, 6),
    hills(10, 30),
  ],
  build: {
    time: [
      threshold(3, 8),
      intervals(6, 600),
      threshold(2, 12),
      intervals(5, 800),
      threshold(3, 10),
      intervals(6, 800),
      threshold(1, 25),
      intervals(5, 1000),
    ],
    finish: [
      threshold(3, 6),
      fartlek(6, 120, 90),
      threshold(3, 8),
      hills(8, 30),
      threshold(2, 12),
      fartlek(5, 180, 120),
      threshold(2, 15),
      intervals(5, 600),
    ],
  },
  specific: {
    time: [
      racePace(3, 2),
      threshold(2, 15),
      racePace(2, 3),
      intervals(5, 1000),
      racePace(2, 4),
      threshold(1, 25),
      racePace(3, 3),
      racePace(2, 5),
    ],
    finish: [
      racePace(3, 1.5),
      threshold(3, 8),
      racePace(2, 2.5),
      threshold(2, 12),
      racePace(2, 3),
      fartlek(8, 60, 60),
      racePace(2, 4),
      racePace(3, 2),
    ],
  },
};

function scaleForLevel(session, level) {
  if (level === 'intermedio') return session;
  const params = { ...session.params };
  if (level === 'principiante') {
    if (session.type === 'strides') params.min = Math.min(params.min, 20);
    if (session.type === 'intervals') {
      params.reps = Math.max(3, Math.round(params.reps * 0.75));
      params.m = Math.min(params.m, 600);
    }
    if (session.type === 'threshold') params.min = Math.min(params.min, params.reps > 1 ? 8 : 15);
    if (session.type === 'race_pace') params.km = Math.max(1, floorHalf(params.km * 0.75));
    if (session.type === 'hills' || session.type === 'fartlek') {
      params.reps = Math.max(4, Math.round(params.reps * 0.75));
    }
  } else {
    if (session.type === 'intervals') params.reps += 1;
    if (session.type === 'race_pace') params.km = floorHalf(params.km * 1.2);
  }
  return { type: session.type, params };
}

export function runnerLevel({ weeklyKm = 0, longestKm = 0 }, index) {
  if ((index && index < 35) || weeklyKm < 12 || longestKm < 6) return 'principiante';
  if (index >= 45 && weeklyKm >= 30) return 'avanzato';
  return 'intermedio';
}

/* ---------- Giorni della settimana ---------- */

const circular = (a, b) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);

/** I giorni in cui le gambe lavorano già: palestra e partite. */
export const busyDays = ({ legDays = [], matchDays = [] }) => [
  ...new Set([...legDays, ...matchDays]),
];

/**
 * Sceglie i giorni: il lungo nel giorno preferito, il lavoro veloce lontano dal lungo
 * da palestra e partite, le corse facili ben distanziate.
 */
export function assignDays(count, profile) {
  const { runDays = [], longDay = 6 } = profile;
  const legDays = busyDays(profile);
  const preferred = new Set(runDays);
  const all = [0, 1, 2, 3, 4, 5, 6].filter((day) => day !== longDay);
  const qualityCost = (day) => {
    let cost = 0;
    if (day === (longDay + 6) % 7) cost += 1000;
    if (day === (longDay + 1) % 7) cost += 300;
    if (preferred.size && !preferred.has(day)) cost += 100;
    if (legDays.includes(day)) cost += 60;
    if (legDays.includes((day + 6) % 7)) cost += 50;
    return cost - circular(day, longDay) * 5 + ((day - longDay + 7) % 7) * 0.1;
  };
  const quality = [...all].sort((a, b) => qualityCost(a) - qualityCost(b))[0];
  const chosen = [longDay, quality];
  const easy = [];
  while (chosen.length < count) {
    const cost = (day) => {
      const nearest = Math.min(...chosen.map((other) => circular(day, other)));
      let value = -nearest * 10;
      if (preferred.size && !preferred.has(day)) value += 100;
      if (legDays.includes(day)) value += 5;
      return value + day * 0.1;
    };
    const next = all.filter((day) => !chosen.includes(day)).sort((a, b) => cost(a) - cost(b))[0];
    chosen.push(next);
    easy.push(next);
  }
  return { long: longDay, quality, easy: easy.sort((a, b) => a - b) };
}

/* ---------- Struttura delle settimane ---------- */

/** Fase e settimane leggere per le settimane prima dello scarico. */
export function phaseLayout(buildable) {
  let specific = Math.min(6, Math.max(buildable >= 5 ? 2 : 0, Math.round(buildable * 0.35)));
  let base =
    buildable >= 8 ? Math.max(3, Math.round(buildable * 0.3)) : Math.round(buildable * 0.25);
  if (buildable > 20) {
    specific = 6;
    base = buildable - 14;
  }
  return Array.from({ length: buildable }, (_, i) => {
    let phase = 'build';
    if (i < base) phase = 'base';
    else if (i >= buildable - specific) phase = 'specific';
    return { phase, deload: (i + 1) % 4 === 0 && i < buildable - 1 };
  });
}

/** Chilometri del lungo, settimana per settimana. */
export function longProgression(layout, start, peak) {
  const longs = [];
  let last = null;
  layout.forEach(({ deload }, i) => {
    const toTaper = layout.length - i;
    const cap = toTaper > 8 ? Math.min(peak, Math.max(start, 14)) : peak;
    let km;
    if (i === 0) km = Math.min(start, cap);
    else if (deload) km = Math.max(3, floorHalf(last * 0.75));
    else km = Math.min(cap, nextLong(last));
    // Arrivati in cima si alterna: un lungo pieno e uno più corto, chiudendo con quello pieno.
    if (!deload && last >= peak && (layout.length - 1 - i) % 2 === 1) km = floorHalf(peak * 0.85);
    else if (!deload) last = km;
    longs.push(km);
  });
  return longs;
}

/** Settimane necessarie (scarico compreso) per arrivare a un lungo di `target` km. */
export function weeksNeeded(start, target = 16) {
  let km = start;
  let weeks = 1;
  while (km < target - 0.01 && weeks < 80) {
    weeks += 1;
    if (weeks % 4 !== 0) km = Math.min(target, nextLong(km));
  }
  return weeks + 2;
}

/* ---------- Piano ---------- */

const midpoint = (range) => (range ? (range[0] + range[1]) / 2 : null);
export const easyPaceOf = (ctx) => midpoint(ctx.zones?.facile) || ctx.easyPace || 420;

let idCounter = 0;
const newId = (date) => `${date}-${(idCounter++).toString(36)}${Math.floor(Math.random() * 1e4)}`;

export function makeSession(date, { type, params }, ctx) {
  const built = buildWorkout({ type, params }, ctx);
  return {
    id: newId(date),
    date,
    type,
    params,
    planned: { type, params },
    km: built.km,
    min: built.minutes,
    status: 'todo',
  };
}

function startingDate(today) {
  return 7 - weekdayOf(today) >= 3 ? today : addDays(weekStart(today), 7);
}

function frequency(profile, weekIndex, health) {
  const wanted = Math.min(5, Math.max(2, profile.days || 3));
  const start = Math.max(2, Math.min(wanted, (profile.weeklyRuns || 0) + 1));
  const count = Math.min(wanted, start + Math.floor(weekIndex / 4));
  return health.blockHard ? Math.min(3, count) : count;
}

/** Chilometri da fare in una settimana: mai più del 10% oltre la più carica delle ultime quattro. */
function volumeFor({ deload, previous, profile, level, aim, long, count }) {
  const wanted = Math.min(5, Math.max(2, profile.days || 3));
  // Chi corre già di più non viene ridotto.
  const cap = Math.max(Math.min(VOLUME_CAP[wanted], LEVEL_CAP[level][aim]), profile.weeklyKm || 0);
  if (!previous.length) {
    return Math.min(cap, Math.max((profile.weeklyKm || 0) * 1.1, long + (count - 1) * 2.5));
  }
  // Tornare ai chilometri che si fanno già non è un salto.
  const reference = Math.max(...previous.slice(-4), Math.min(profile.weeklyKm || 0, cap));
  return deload ? reference * 0.75 : Math.min(cap, reference * 1.1);
}

export const weekKm = (week) =>
  week.sessions.reduce((sum, session) => sum + (session.type === 'race' ? 0 : session.km), 0);

/** Il lavoro della settimana. Nelle settimane leggere lontane dalla gara si rifà il test. */
function pickQuality({ phase, deload }, position, { aim, level, health, care, retest }) {
  if (health.blockHard) return { type: 'easy', params: { min: 30 } };
  if (deload) return retest ? { type: 'test_cooper', params: {} } : strides;
  const ladder =
    phase === 'base' ? LADDERS.base : LADDERS[phase][aim === 'time' ? 'time' : 'finish'];
  const session = ladder[position % ladder.length];
  // Con molto peso da portare, le salite chiedono troppo a ginocchia e tendini.
  return scaleForLevel(
    care === 'high' && session.type === 'hills' ? fartlek(6, 60, 90) : session,
    level,
  );
}

function pickLong({ phase, deload }, position, km, health) {
  const plain = { type: 'long', params: { km } };
  if (health.blockHard || deload || phase === 'base' || km < 9) return plain;
  if (phase === 'build') {
    return position % 3 === 2 ? fitLong({ type: 'long_prog', params: { fastKm: 2 } }, km) : plain;
  }
  if (km >= 11 && position % 2 === 0) {
    const blockKm = 2 + Math.min(2, Math.floor(position / 2));
    return fitLong({ type: 'long_race', params: { reps: 2, blockKm } }, km);
  }
  return position % 4 === 1 ? fitLong({ type: 'long_prog', params: { fastKm: 3 } }, km) : plain;
}

/**
 * Il test dei 12 minuti non si accorcia: al massimo si accorciano riscaldamento e defaticamento.
 * Se anche così supera il lungo possibile, in questa settimana non si fa.
 */
function fitTest(longKm, ctx) {
  const params = longKm < 8 ? { warm: 8, cool: 5 } : {};
  const fits = buildWorkout({ type: 'test_cooper', params }, ctx).km <= longKm * 1.08;
  return fits
    ? { type: 'test_cooper', params }
    : fitQuality(strides, Math.max(3.5, longKm * 0.9), ctx);
}

/** Le sedute di una settimana normale. */
function weekSessions(options) {
  const { week, long, quality, count, volume, longLimit, profile, ctx, level } = options;
  const limit = Math.max(3.5, longLimit * 0.9);
  const days = assignDays(count, profile);
  const fitted =
    quality.type === 'test_cooper'
      ? fitTest(longLimit, ctx)
      : fitQuality(quality, Math.max(3.5, options.qualityLimit ?? limit), ctx);
  const plan = [
    [days.long, long],
    [days.quality, fitted],
  ];
  if (days.easy.length) {
    const used = long.params.km + buildWorkout(fitted, ctx).km;
    const each = Math.max(0, volume - used) / days.easy.length;
    const maxMinutes = { principiante: 45, intermedio: 60, avanzato: 70 }[level];
    const minutes = Math.round((each * easyPaceOf(ctx)) / 60 / 5) * 5;
    days.easy.forEach((day, i) => {
      const min = Math.min(maxMinutes, Math.max(20, minutes));
      const withStrides = i === days.easy.length - 1 && count >= 4 && week.phase !== 'base';
      plan.push([day, easyWithin(min, limit, ctx, withStrides ? 4 : 0)]);
    });
  }
  const sessions = plan
    .map(([day, session]) => makeSession(addDays(week.start, day), session, ctx))
    .sort((a, b) => a.date.localeCompare(b.date));
  // Se i chilometri non bastano per un giorno in più, meglio un giorno in meno.
  const total = sessions.reduce((sum, session) => sum + session.km, 0);
  if (days.easy.length && total > volume * 1.12) {
    return weekSessions({ ...options, count: count - 1 });
  }
  return sessions;
}

/** Gli ultimi giorni prima della gara. */
function raceSessions(raceDate, count, ctx, health, limit) {
  const easy = (min) => easyWithin(min, limit, ctx);
  const sharpen = health.blockHard
    ? easy(30)
    : fitQuality(
        { type: 'race_pace', params: { reps: 3, km: 1, rest: 120, warm: 10, cool: 8 } },
        limit,
        ctx,
      );
  // Oltre alla gara, nella sua settimana non ci sono più uscite di quelle di sempre.
  const sessions = [
    [raceDate, { type: 'race', params: {} }],
    [addDays(raceDate, -5), sharpen],
  ];
  if (count >= 3) sessions.push([addDays(raceDate, -3), easy(30)]);
  if (count >= 4) {
    const shakeout = { type: 'shakeout', params: { min: 15, n: 3 } };
    sessions.push([addDays(raceDate, -1), health.blockHard ? easy(15) : shakeout]);
  }
  return sessions.map(([date, session]) => makeSession(date, session, ctx));
}

/** La settimana della gara può cominciare in quella prima: lì si fa posto. */
function placeRaceDays(weeks, sessions, { raceDate, startDate, count }) {
  const sharpenDate = addDays(raceDate, -5);
  const dayBefore = addDays(sharpenDate, -1);
  for (const week of weeks) {
    const takesSharpen = week.start === weekStart(sharpenDate);
    if (takesSharpen) Object.assign(week, { phase: 'taper', deload: false });
    week.sessions = week.sessions.filter((session) => {
      if (session.date < startDate || session.date >= sharpenDate) return false;
      const hard = isLong(session.type) || isQuality(session.type);
      if (hard && session.date === dayBefore) return false;
      return !(takesSharpen && isQuality(session.type));
    });
  }
  for (const session of sessions) {
    if (session.date < startDate) continue;
    weeks.find((week) => week.start === weekStart(session.date))?.sessions.push(session);
  }
  // Con la gara a inizio settimana gli ultimi giorni si sommano a quelli normali: si tolgono i facili.
  const fixed = new Set(sessions);
  for (const week of weeks) {
    const tooMany = () => week.sessions.filter((s) => s.type !== 'race').length > count;
    for (const session of [...week.sessions]) {
      const extra = !fixed.has(session) && !isLong(session.type) && !isQuality(session.type);
      if (tooMany() && extra) week.sessions.splice(week.sessions.indexOf(session), 1);
    }
  }
}

const byDate = (a, b) => a.date.localeCompare(b.date);

/** Due settimane dopo la gara: niente lavori e niente obiettivi. */
function addRecovery(weeks, { raceDate, profile, health, ctx, count, longest }) {
  const preferred = profile.runDays?.length ? profile.runDays : [1, 3, 5];
  const dates = Array.from({ length: 14 }, (_, i) => addDays(raceDate, i + 1)).filter((date) =>
    preferred.includes(weekdayOf(date)),
  );
  const limit = Math.max(3.5, Math.min(10, floorHalf(longest * 0.5)));
  const first = dates.filter((d) => daysBetween(raceDate, d) >= 3 && daysBetween(raceDate, d) <= 7);
  const second = dates.filter((d) => daysBetween(raceDate, d) > 7).slice(-Math.min(3, count));
  const planned = first.slice(0, 2).map((date, i) => [date, easyWithin(20 + i * 5, limit, ctx)]);
  second.forEach((date, i) => {
    const session =
      weekdayOf(date) === profile.longDay
        ? { type: 'long', params: { km: limit } }
        : easyWithin(30, limit, ctx, i && !health.blockHard ? 4 : 0);
    planned.push([date, session]);
  });
  let added = 0;
  for (const [date, session] of planned) {
    let week = weeks.find((w) => w.start === weekStart(date));
    if (!week) {
      added += 1;
      week = {
        start: weekStart(date),
        phase: 'recovery',
        deload: false,
        recovery: added,
        sessions: [],
      };
      weeks.push(week);
    }
    week.sessions.push(makeSession(date, session, ctx));
    week.sessions.sort(byDate);
  }
}

/** Numera le settimane di preparazione: l'ultima è quella della gara. */
function numberWeeks(plan, weeks) {
  let number = 0;
  for (const week of weeks) {
    if (week.recovery) continue;
    number += 1;
    week.number = number;
  }
  plan.totalWeeks = number;
}

/**
 * Rifacendo il piano, quello che è già passato resta nello storico.
 * Finita una gara comincia un ciclo nuovo, con la numerazione da capo.
 */
export function keepHistory(previous, next) {
  const firstWeek = next.weeks[0].start;
  const newCycle = previous.raceDate < next.startDate;
  const from = newCycle ? weekStart(previous.raceDate) : '';
  // Una seduta anticipata da un giorno che ora tocca al piano nuovo non va tenuta due volte.
  const stays = (s) => s.status === 'done' || !(s.movedFrom >= next.startDate);
  const past = previous.weeks
    .filter((w) => w.start >= from && w.start < firstWeek)
    .map((w) => ({ ...w, sessions: w.sessions.filter(stays) }));
  const current = previous.weeks.find((w) => w.start === firstWeek);
  const done = current?.sessions.filter((s) => s.date < next.startDate && stays(s)) || [];
  next.weeks[0].sessions = [...done, ...next.weeks[0].sessions].sort(byDate);
  const own = next.weeks;
  next.weeks = [...past, ...own];
  next.log = previous.log || [];
  numberWeeks(next, newCycle ? own : next.weeks);
  return next;
}

/** La penultima settimana: chilometri ridotti, ritmo gara per restare vivaci. */
function taperWeek(start, { maxLong, peakVolume, count, profile, health, ctx, level }) {
  const week = { start, phase: 'taper', deload: false };
  const km = Math.max(3, floorHalf(maxLong * 0.65));
  const sharpen = health.blockHard
    ? { type: 'easy', params: { min: 30 } }
    : scaleForLevel(racePace(2, 2), level);
  week.sessions = weekSessions({
    week,
    long: { type: 'long', params: { km } },
    quality: sharpen,
    count,
    volume: peakVolume * 0.65,
    longLimit: km,
    qualityLimit: Math.min(km * 0.9, peakVolume * 0.65 - km),
    profile,
    ctx,
    level,
  });
  return week;
}

/**
 * @param {object} input
 * @param {object} input.profile corridore e obiettivo (`goal.date`, `goal.aim`, `goal.targetSeconds`)
 * @param {{zones: object|null, index: number|null, easyPace?: number}} input.fitness
 * @param {{blockHard: boolean, injured?: boolean, message?: string}} input.health
 * @param {string} input.today data di oggi
 * @returns {object|{error: string}} il piano, con le settimane e gli avvisi
 */
export function generatePlan({ profile, fitness, health, today, from }) {
  const raceDate = profile.goal?.date;
  const startDate = startingDate(from || today);
  if (!raceDate || daysBetween(startDate, raceDate) < 6) return { error: 'too-close' };
  const firstWeek = weekStart(startDate);
  const total = daysBetween(firstWeek, weekStart(raceDate)) / 7 + 1;
  const taperWeeks = total >= 4 ? 2 : 1;
  const buildable = total - taperWeeks;
  const ctx = { zones: fitness.zones, easyPace: fitness.easyPace };
  const level = runnerLevel(profile, fitness.index);
  const aim = profile.goal.aim === 'time' ? 'time' : 'finish';
  const care = bodyCare(profile);

  // Un lungo isolato, lontano dai chilometri soliti, non è un punto di partenza sicuro.
  // Chi non sta correndo (0 km a settimana) riparte da poco, qualunque distanza abbia fatto una volta.
  const usual = profile.weeklyKm ? Math.max(4, floorHalf(profile.weeklyKm * 0.75)) : 5;
  const start = Math.max(3, Math.min(30, profile.longestKm || 3, usual));
  const timeCap = floorHalf((MAX_LONG_MINUTES * 60) / easyPaceOf(ctx));
  let target = aim === 'time' ? 20 : 18;
  if (aim === 'time' && (profile.days || 3) >= 4 && start >= 14) target = 21;
  const peak = Math.min(target, timeCap);

  const layout = phaseLayout(buildable);
  const longs = longProgression(layout, start, peak);
  const maxLong = longs.length ? Math.max(...longs) : Math.min(start, peak);
  const totals = [];

  const position = { base: 0, build: 0, specific: 0 };
  const longPosition = { base: 0, build: 0, specific: 0 };
  const weeks = layout.map((info, i) => {
    const week = { start: addDays(firstWeek, i * 7), ...info };
    const retest = i > 0 && daysBetween(week.start, raceDate) >= LAST_TEST_DAYS;
    const quality = pickQuality(info, position[info.phase], { aim, level, health, care, retest });
    const long = pickLong(info, longPosition[info.phase], longs[i], health);
    if (!info.deload) {
      position[info.phase] += 1;
      longPosition[info.phase] += 1;
    }
    const count = frequency(profile, i, health);
    week.sessions = weekSessions({
      week,
      long,
      quality,
      count,
      volume: volumeFor({
        deload: info.deload,
        previous: totals,
        profile,
        level,
        aim,
        long: longs[i],
        count,
      }),
      longLimit: longs[i],
      profile,
      ctx,
      level,
    });
    totals.push(weekKm(week));
    return week;
  });

  const count = frequency(profile, buildable, health);
  const peakVolume = totals.length ? Math.max(...totals) : profile.weeklyKm || start * 2;
  if (taperWeeks === 2) {
    const monday = addDays(firstWeek, buildable * 7);
    weeks.push(taperWeek(monday, { maxLong, peakVolume, count, profile, health, ctx, level }));
  }
  weeks.push({ start: weekStart(raceDate), phase: 'taper', deload: false, sessions: [] });

  const raceLimit = Math.max(3.5, Math.min(8, maxLong * 0.6));
  placeRaceDays(weeks, raceSessions(raceDate, count, ctx, health, raceLimit), {
    raceDate,
    startDate,
    count,
  });
  weeks.forEach((week) => week.sessions.sort(byDate));

  const plan = {
    kind: 'half',
    version: 1,
    createdAt: today,
    startDate,
    raceDate,
    level,
    restricted: Boolean(health.blockHard),
    peakKm: maxLong,
    baselineKm: start,
    weeks,
    log: [],
  };
  numberWeeks(plan, weeks);
  addRecovery(weeks, { raceDate, profile, health, ctx, count, longest: maxLong });
  plan.warnings = planWarnings(plan, { profile, fitness, health, start });
  return plan;
}

function planWarnings(plan, { profile, fitness, health, start }) {
  const warnings = [];
  if (health.message) warnings.push(health.message);
  const care = bodyCare(profile);
  if (care === 'high') {
    warnings.push(
      'Con la corporatura che hai indicato il piano è più prudente: niente salite. Fai prima una visita, corri dove puoi su fondo morbido e se serve alterna qualche minuto di cammino: vale come allenamento.',
    );
  }
  if (care === 'low') {
    warnings.push(
      'Con la corporatura che hai indicato conviene parlare con un medico prima di preparare una mezza: per reggere l’allenamento bisogna mangiare abbastanza.',
    );
  }
  if (plan.peakKm < 15) {
    const needed = weeksNeeded(start);
    warnings.push(
      `Con ${plan.totalWeeks} settimane il lungo arriva a ${formatKm(plan.peakKm)} km: sono pochi per correre tutta la mezza. Ne servono circa ${needed}: ti conviene scegliere una gara più avanti, oppure mettere in conto di camminare a tratti.`,
    );
  } else if (plan.peakKm < 17) {
    warnings.push(
      `Il lungo arriverà al massimo a ${formatKm(plan.peakKm)} km: abbastanza per finire, ma parti in gara con prudenza.`,
    );
  }
  const predicted = halfPrediction(fitness.index, profile);
  const target = profile.goal.aim === 'time' ? profile.goal.targetSeconds : null;
  if (predicted && target && target < predicted.central * 0.93) {
    warnings.push(
      'Il tempo che ti sei dato è molto più veloce di quello che i test indicano oggi. I ritmi del piano restano quelli di oggi: se migliori, il prossimo test li aggiorna.',
    );
  }
  const busy = busyDays(profile);
  const clash = plan.weeks.some((week) =>
    week.sessions.some((s) => isLong(s.type) && busy.includes(weekdayOf(s.date))),
  );
  if (clash) {
    warnings.push('Il lungo cade in un giorno di palestra o partita: sposta uno dei due.');
  }
  return warnings;
}

/* ---------- Avvio: corsa e cammino ---------- */

export const RUNWALK_STEPS = [
  { reps: 8, run: 60, walk: 90 },
  { reps: 7, run: 90, walk: 90 },
  { reps: 6, run: 120, walk: 90 },
  { reps: 5, run: 180, walk: 90 },
  { reps: 4, run: 300, walk: 120 },
  { reps: 3, run: 480, walk: 120 },
  { reps: 2, run: 720, walk: 120 },
  { reps: 2, run: 900, walk: 60 },
  { reps: 1, run: 1800, walk: 0 },
];

/** Per chi non corre ancora 30 minuti di fila: nove settimane, tre sedute. */
export function generateRunWalk({ profile, health, today }) {
  const startDate = startingDate(today);
  const ctx = { zones: null, easyPace: 480 };
  const days = assignDays(3, profile);
  const weekdays = [days.long, days.quality, ...days.easy].sort((a, b) => a - b);
  const weeks = RUNWALK_STEPS.map((step, i) => {
    const start = addDays(weekStart(startDate), i * 7);
    const sessions = weekdays
      .map((day) => addDays(start, day))
      .filter((date) => date >= startDate)
      .map((date) => makeSession(date, { type: 'runwalk', params: step }, ctx));
    return { start, number: i + 1, phase: 'runwalk', deload: false, sessions };
  });
  const raceDate = profile.goal?.date || null;
  const warnings = health.message ? [health.message] : [];
  // Dopo l'avvio si parte da circa 4 km continui: quante settimane servono in tutto?
  const needed = RUNWALK_STEPS.length + weeksNeeded(4);
  const available = raceDate ? Math.floor(daysBetween(today, raceDate) / 7) : needed;
  if (available < needed) {
    warnings.push(
      `Alla gara mancano ${available} settimane. Fra avvio e preparazione ne servono circa ${needed} per arrivare bene in fondo: scegli una gara più avanti, oppure metti in conto di camminare a tratti.`,
    );
  }
  return {
    kind: 'runwalk',
    version: 1,
    createdAt: today,
    startDate,
    raceDate,
    weeks,
    log: [],
    warnings,
  };
}

/** Le due date dei test: a distanza di almeno due giorni. */
export function scheduleTests({ profile, health, today }) {
  const preferred = profile.runDays?.length ? profile.runDays : [1, 3, 5];
  const nextFrom = (from) => {
    for (let i = 0; i < 7; i++) {
      const date = addDays(from, i);
      if (preferred.includes(weekdayOf(date)) && !busyDays(profile).includes(weekdayOf(date))) {
        return date;
      }
    }
    return from;
  };
  const ctx = { zones: null };
  const first = nextFrom(today);
  const tests = [makeSession(first, { type: 'test_easy', params: {} }, ctx)];
  if (!health.blockHard) {
    tests.push(makeSession(nextFrom(addDays(first, 2)), { type: 'test_cooper', params: {} }, ctx));
  }
  return tests;
}
