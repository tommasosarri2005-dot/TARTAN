/**
 * Dai punti registrati dall'orologio ai numeri di una corsa:
 * chilometri, tempo in movimento, parziali, migliori prestazioni, dislivello.
 */
import { toIso } from '../utils/dates.js';

const EARTH_M = 6_371_000;
const STOPPED_GAP_S = 10;
const STOPPED_SPEED = 0.8; // metri al secondo
const ASCENT_STEP_M = 3;
export const BEST_DISTANCES = [1000, 5000, 10000, 21097.5];
const MAX_TRACK_POINTS = 2500;

export function metersBetween(a, b) {
  const rad = Math.PI / 180;
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * EARTH_M;
}

/** Distanza (se manca) e tempo in movimento per ogni punto. */
export function measure(points) {
  let distance = 0;
  let moving = 0;
  let previous = null;
  let position = null;
  return points.map((point) => {
    const before = distance;
    if (point.d != null) {
      distance = Math.max(distance, point.d);
    } else if (point.lat != null && point.lon != null) {
      if (position) distance += metersBetween(position, point);
      position = point;
    }
    if (previous) {
      const seconds = point.t - previous.t;
      const stopped = seconds > STOPPED_GAP_S && (distance - before) / seconds < STOPPED_SPEED;
      if (seconds > 0 && !stopped) moving += seconds;
    }
    previous = point;
    return { ...point, d: distance, m: moving };
  });
}

/** Valore di `key` alla distanza `meters`, interpolando tra due punti. */
function at(points, meters, key, hint = 0) {
  let i = hint;
  while (i < points.length - 1 && points[i].d < meters) i += 1;
  const b = points[i];
  const a = points[Math.max(0, i - 1)];
  const share = b.d > a.d ? (meters - a.d) / (b.d - a.d) : 0;
  return { value: a[key] + (b[key] - a[key]) * Math.min(1, Math.max(0, share)), index: i };
}

const average = (values) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;

const heartBetween = (points, from, to) =>
  average(points.filter((p) => p.d > from && p.d <= to && p.hr).map((p) => p.hr));

export function splitsOf(points) {
  const total = points.at(-1)?.d || 0;
  const splits = [];
  let previous = points[0]?.m || 0;
  let hint = 0;
  for (let start = 0; start < total - 50; start += 1000) {
    const end = Math.min(total, start + 1000);
    const { value, index } = at(points, end, 'm', hint);
    hint = index;
    splits.push({
      km: (end - start) / 1000,
      sec: Math.round(value - previous),
      hr: heartBetween(points, start, end),
    });
    previous = value;
  }
  return splits;
}

/** Il tempo più breve in cui si sono coperti `meters` metri consecutivi. */
export function bestTime(points, meters) {
  if ((points.at(-1)?.d || 0) < meters) return null;
  let best = Infinity;
  let start = 0;
  for (let end = 1; end < points.length; end++) {
    const target = points[end].d - meters;
    if (target < points[0].d) continue;
    while (start < end - 1 && points[start + 1].d <= target) start += 1;
    const a = points[start];
    const b = points[start + 1];
    const share = b.d > a.d ? (target - a.d) / (b.d - a.d) : 0;
    best = Math.min(best, points[end].m - (a.m + (b.m - a.m) * share));
  }
  return Number.isFinite(best) && best > 0 ? Math.round(best) : null;
}

/** I metri più lunghi coperti in `seconds` secondi di movimento: serve per leggere i test. */
export function bestDistance(points, seconds) {
  if (!points.length || points.at(-1).m - points[0].m < seconds - 5) return null;
  let best = 0;
  let start = 0;
  for (let end = 1; end < points.length; end++) {
    const target = points[end].m - seconds;
    if (target < points[0].m - 5) continue;
    while (start < end - 1 && points[start + 1].m <= target) start += 1;
    const a = points[start];
    const b = points[start + 1];
    const share = b.m > a.m ? Math.min(1, Math.max(0, (target - a.m) / (b.m - a.m))) : 0;
    best = Math.max(best, points[end].d - (a.d + (b.d - a.d) * share));
  }
  return best > 0 ? Math.round(best) : null;
}

export function ascentOf(points) {
  let floor = null;
  let gain = 0;
  for (const { alt } of points) {
    if (alt == null) continue;
    if (floor == null || alt < floor) {
      floor = alt;
    } else if (alt - floor >= ASCENT_STEP_M) {
      gain += alt - floor;
      floor = alt;
    }
  }
  return floor == null ? null : Math.round(gain);
}

export function halvesOf(points) {
  const total = points.at(-1)?.d || 0;
  if (total < 2000) return null;
  const middle = at(points, total / 2, 'm').value;
  const end = points.at(-1).m;
  const km = total / 2000;
  return {
    first: Math.round((middle - points[0].m) / km),
    second: Math.round((end - middle) / km),
    hr1: heartBetween(points, 0, total / 2),
    hr2: heartBetween(points, total / 2, total),
  };
}

/** Il percorso alleggerito, per mappa e grafici. */
export function thinTrack(points, max = MAX_TRACK_POINTS) {
  const step = Math.max(1, Math.ceil(points.length / max));
  const kept = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  const round = (value, digits) => (value == null ? null : Number(value.toFixed(digits)));
  return {
    t: kept.map((p) => round(p.m, 0)),
    d: kept.map((p) => round(p.d, 0)),
    lat: kept.map((p) => round(p.lat, 5)),
    lon: kept.map((p) => round(p.lon, 5)),
    hr: kept.map((p) => p.hr ?? null),
    alt: kept.map((p) => round(p.alt, 1)),
  };
}

/** I migliori tratti: tempo sulle distanze classiche e metri in 12 e 30 minuti. */
function bestEfforts(points) {
  const best = {};
  for (const distance of BEST_DISTANCES) {
    const time = bestTime(points, distance);
    if (time) best[Math.round(distance)] = time;
  }
  for (const window of [720, 1800]) {
    const covered = bestDistance(points, window);
    if (covered) best[`t${window}`] = covered;
  }
  return best;
}

const lapsOf = (laps = []) =>
  laps
    .filter((lap) => lap.m > 0 && lap.sec > 0)
    .map((lap) => ({ m: Math.round(lap.m), sec: Math.round(lap.sec), hr: lap.hr || null }));

/**
 * Trasforma un'attività letta da file in una corsa dell'app.
 * @returns {{run: object, track: object|null}}
 */
export function runFromActivity(activity, source) {
  const points = measure(activity.points || []);
  const { summary = {} } = activity;
  const meters = summary.m || points.at(-1)?.d;
  const seconds = summary.sec || points.at(-1)?.m;
  if (!(meters > 100) || !(seconds > 30)) throw new Error('L’attività è vuota o troppo corta');
  const hr = summary.hr || average(points.filter((p) => p.hr).map((p) => p.hr));
  const hasRoute = points.some((p) => p.lat != null);
  const run = {
    date: toIso(new Date(activity.start)),
    start: activity.start,
    km: Math.round(meters / 10) / 100,
    sec: Math.round(seconds),
    hr: hr || null,
    hrMax: summary.hrMax || points.reduce((max, p) => Math.max(max, p.hr || 0), 0) || null,
    ascent: summary.ascent ?? ascentOf(points),
    cadence: summary.cadence || null,
    splits: points.length > 1 ? splitsOf(points) : [],
    halves: points.length > 1 ? halvesOf(points) : null,
    laps: lapsOf(activity.laps),
    best: bestEfforts(points),
    source,
    hasTrack: points.length > 1 && (hasRoute || points.some((p) => p.hr)),
  };
  return { run, track: run.hasTrack ? thinTrack(points) : null };
}
