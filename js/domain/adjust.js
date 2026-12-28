/**
 * Come si trasforma una seduta: più facile, più corta, nel tempo che hai, a ritmi spostati.
 * Ogni funzione restituisce { type, params } e non modifica quella di partenza.
 */
import { easyWithin, fitLong, floorHalf, isLong, isQuality, smaller } from './sizing.js';
import { buildWorkout } from './workouts.js';

/** Lavori veloci e test al massimo: le prime cose da togliere quando qualcosa non va. */
export const isSpeed = (type) => isQuality(type) || type === 'test_cooper';

/** Le giornate impegnative: mai due di fila. */
export const isHardDay = (type) =>
  isLong(type) || isSpeed(type) || type === 'race' || type === 'tune_race';

/** Corsa e cammino per rientrare dopo un dolore. */
export const COMEBACK_RUNWALK = { type: 'runwalk', params: { reps: 6, run: 120, walk: 120 } };

const same = ({ type, params }) => ({ type, params: { ...params } });
const round5 = (value) => Math.round(value / 5) * 5;

/** Ritmi spostati di `seconds` al km (caldo, sterrato, giornata storta). */
export function shiftZones(ctx, seconds) {
  if (!seconds) return ctx;
  const move = (range) => range.map((value) => value + seconds);
  const zones = ctx.zones
    ? Object.fromEntries(Object.entries(ctx.zones).map(([key, range]) => [key, move(range)]))
    : null;
  return { ...ctx, zones, easyPace: ctx.easyPace ? ctx.easyPace + seconds : ctx.easyPace };
}

/** I ritmi da usare per quella seduta: quelli di sempre, o quelli corretti per la giornata. */
export const contextFor = (session, ctx) => shiftZones(ctx, session?.adjust?.shift || 0);

/** Corsa facile di `minutes` minuti al posto di quello che c'era, e mai più lunga di quello. */
export const toEasy = (session, minutes, ctx) =>
  easyWithin(
    Math.min(minutes, buildWorkout(session, ctx).minutes),
    Math.max(3.5, session.km || 99),
    ctx,
  );

/** La versione ridotta: `factor` è quanto resta (0,67 = due terzi). */
export function shorten(session, factor, ctx) {
  if (isSpeed(session.type)) return toEasy(session, round5(45 * factor), ctx);
  if (isLong(session.type)) {
    return fitLong(session, Math.max(3, floorHalf(session.params.km * factor)));
  }
  if (session.params.min) {
    return easyWithin(Math.max(20, round5(session.params.min * factor)), 99, ctx);
  }
  return same(session);
}

const minutesOf = (session, ctx) => buildWorkout(session, ctx).minutes;

function fitLongTime(session, minutes, ctx) {
  const probe = buildWorkout({ type: 'long', params: { km: 10 } }, ctx);
  const pace = (probe.minutes * 60) / probe.km;
  const km = Math.max(3, floorHalf((minutes * 60) / pace));
  return fitLong(session, Math.min(session.params.km, km));
}

/** Toglie un pezzo alla volta dai lavori veloci finché stanno nel tempo. */
function fitQualityTime(session, minutes, ctx) {
  let params = { ...session.params };
  while (minutesOf({ type: session.type, params }, ctx) > minutes) {
    const next = smaller(session.type, params);
    if (!next) return fitEasyTime(minutes, ctx, 4);
    params = next;
  }
  return { type: session.type, params };
}

/** Una corsa facile (con allunghi se c'è spazio) che sta nei minuti dati. */
function fitEasyTime(minutes, ctx, strides = 0) {
  let min = minutes;
  const build = () =>
    strides && min >= 20
      ? { type: 'strides', params: { min, n: strides } }
      : { type: 'easy', params: { min } };
  while (min > 15 && minutesOf(build(), ctx) > minutes) min -= 1;
  return build();
}

/** Meno ripetizioni di corsa e cammino, mai meno di una. */
function fitRunWalkTime(session, minutes, ctx) {
  let { reps } = session.params;
  const build = () => ({ type: 'runwalk', params: { ...session.params, reps } });
  while (reps > 1 && minutesOf(build(), ctx) > minutes) reps -= 1;
  return build();
}

/** La seduta che ci sta in `minutes` minuti, cercando di non perderne il senso. */
export function fitTime(session, minutes, ctx) {
  if (session.type === 'race' || session.type.startsWith('test_')) return same(session);
  if (minutesOf(session, ctx) <= minutes) return same(session);
  if (isLong(session.type)) return fitLongTime(session, minutes, ctx);
  if (isQuality(session.type)) return fitQualityTime(session, minutes, ctx);
  if (session.type === 'runwalk') return fitRunWalkTime(session, minutes, ctx);
  return fitEasyTime(minutes, ctx, session.params.n || 0);
}
