/** Totali, andamento settimanale, primati. */
import { addDays, weekStart } from '../utils/dates.js';

export function totals(runs, from = '0000-00-00', to = '9999-99-99') {
  const inside = runs.filter((run) => run.date >= from && run.date <= to);
  return {
    count: inside.length,
    km: inside.reduce((sum, run) => sum + run.km, 0),
    sec: inside.reduce((sum, run) => sum + run.sec, 0),
  };
}

/** Una voce per settimana, le ultime `count`: chilometri fatti e previsti. */
export function weeklySeries(runs, plan, today, count = 10) {
  const current = weekStart(today);
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(current, -7 * (count - 1 - i));
    const end = addDays(start, 6);
    const week = plan?.weeks.find((w) => w.start === start);
    const planned = week?.sessions.reduce((sum, s) => sum + s.km, 0) || 0;
    const done = totals(runs, start, end);
    const longest = runs
      .filter((run) => run.date >= start && run.date <= end)
      .reduce((max, run) => Math.max(max, run.km), 0);
    return { start, km: done.km, count: done.count, planned, longest, current: start === current };
  });
}

const RECORD_DISTANCES = [
  { key: 1000, label: '1 km' },
  { key: 5000, label: '5 km' },
  { key: 10000, label: '10 km' },
  { key: 21098, label: 'Mezza maratona' },
];

/** Il miglior tempo per ogni distanza, dai percorsi GPS o da corse di quella lunghezza esatta. */
export function records(runs) {
  return RECORD_DISTANCES.map(({ key, label }) => {
    let best = null;
    for (const run of runs) {
      let sec = run.best?.[key];
      const km = key === 21098 ? 21.0975 : key / 1000;
      // Senza percorso vale la corsa intera, se la distanza è quella (entro l'1%).
      if (!sec && !run.hasTrack && run.km >= km * 0.995 && run.km <= km * 1.01) sec = run.sec;
      if (sec && (!best || sec < best.sec)) best = { sec, date: run.date, id: run.id };
    }
    return { key, label, km: key === 21098 ? 21.0975 : key / 1000, ...best };
  });
}

/** Quanta parte del tempo di corsa è stata davvero facile (parziali al km). */
export function easyShare(runs, zones) {
  if (!zones?.facile) return null;
  const limit = zones.facile[0] - 10;
  let easy = 0;
  let total = 0;
  for (const run of runs) {
    const parts = run.splits?.length ? run.splits : [{ km: run.km, sec: run.sec }];
    for (const { km, sec } of parts) {
      if (!km || !sec) continue;
      total += sec;
      if (sec / km >= limit) easy += sec;
    }
  }
  return total ? Math.round((easy / total) * 100) : null;
}

export const longestKm = (runs, from = '0000-00-00') =>
  runs.reduce((max, run) => (run.date >= from && run.km > max ? run.km : max), 0);
