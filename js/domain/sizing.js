/**
 * Adatta un allenamento a un limite di chilometri: nessuna seduta della settimana
 * deve diventare, di fatto, più lunga del lungo (è il salto che fa infortunare).
 */
import { buildWorkout } from './workouts.js';

const LONG_TYPES = ['long', 'long_prog', 'long_race'];
export const isLong = (type) => LONG_TYPES.includes(type);
export const isQuality = (type) =>
  ['fartlek', 'hills', 'threshold', 'intervals', 'race_pace'].includes(type);

export const floorHalf = (km) => Math.floor(km * 2 + 1e-9) / 2;

/** Il passo successivo di un lungo: mai più del 10% oltre il precedente. */
export function nextLong(km) {
  const limit = km * 1.1;
  const half = floorHalf(limit);
  // Cifra tonda quando costa poco; altrimenti il decimale, per non perdere strada ogni settimana.
  return half > km && limit - half < 0.2 ? half : Math.floor(limit * 10 + 1e-9) / 10;
}

/** Un lungo di `km` chilometri con la parte veloce che ci sta davvero. */
export function fitLong({ type, params }, km) {
  if (type === 'long_prog' && km >= 7) {
    const fastKm = Math.min(params.fastKm, Math.max(1, Math.floor(km * 0.25)));
    return { type, params: { km, fastKm } };
  }
  if (type === 'long_race') {
    let { reps, blockKm } = params;
    const fits = () => reps * blockKm + (reps - 1) + 3 <= km && reps * blockKm <= km * 0.6;
    while (!fits() && blockKm > 2) blockKm -= 1;
    while (!fits() && reps > 1) reps -= 1;
    if (fits()) return { type, params: { km, reps, blockKm } };
  }
  return { type: 'long', params: { km } };
}

/** Riduce di un gradino un lavoro veloce; `null` se è già al minimo. */
export function smaller(type, p) {
  const warm = p.warm ?? 12;
  const cool = p.cool ?? 10;
  if (warm > 10) return { ...p, warm: 10, cool: Math.min(cool, 8) };
  if (type === 'threshold') {
    if (p.min > 8) return { ...p, min: p.min - (p.reps > 1 ? 2 : 5) };
    if (p.reps > 2) return { ...p, reps: p.reps - 1 };
    if (p.min > 5) return { ...p, min: p.min - 1 };
  }
  if (type === 'intervals') {
    if (p.reps > 4) return { ...p, reps: p.reps - 1 };
    if (p.m > 400) return { ...p, m: p.m - 200 };
    if (p.reps > 3) return { ...p, reps: p.reps - 1 };
  }
  if (type === 'race_pace') {
    if (p.km > 1) return { ...p, km: p.km - 0.5 };
    if (p.reps > 2) return { ...p, reps: p.reps - 1 };
  }
  if ((type === 'fartlek' || type === 'hills') && p.reps > 4) return { ...p, reps: p.reps - 1 };
  if (warm > 8) return { ...p, warm: 8, cool: 5 };
  return null;
}

/** Corsa facile (con o senza allunghi) che non supera `limit` chilometri. */
export function easyWithin(minutes, limit, ctx, strides = 0) {
  let min = minutes;
  const type = strides ? 'strides' : 'easy';
  const params = () => (strides ? { min, n: strides } : { min });
  while (min > 10 && buildWorkout({ type, params: params() }, ctx).km > limit) min -= 1;
  return { type, params: params() };
}

export function fitQuality(session, limit, ctx) {
  if (session.type === 'easy') return easyWithin(session.params.min, limit, ctx);
  let params = { ...session.params };
  while (buildWorkout({ type: session.type, params }, ctx).km > limit) {
    const next = smaller(session.type, params);
    if (!next) return easyWithin(30, limit, ctx, 4);
    params = next;
  }
  return { type: session.type, params };
}
