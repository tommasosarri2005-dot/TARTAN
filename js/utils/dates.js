/** Date come stringhe 'AAAA-MM-GG' nel fuso del telefono. La settimana parte di lunedì. */

export const DAY_MS = 86_400_000;

const pad = (number) => String(number).padStart(2, '0');

export const toIso = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Mezzogiorno, così il cambio dell'ora non sposta mai il giorno. */
export function fromIso(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export const today = () => toIso(new Date());

export function addDays(iso, days) {
  const date = fromIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** Giorni da `from` a `to` (positivo se `to` viene dopo). */
export const daysBetween = (from, to) => Math.round((fromIso(to) - fromIso(from)) / DAY_MS);

/** 0 = lunedì … 6 = domenica. */
export const weekdayOf = (iso) => (fromIso(iso).getDay() + 6) % 7;

export const weekStart = (iso) => addDays(iso, -weekdayOf(iso));

export const isValidIso = (iso) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && toIso(fromIso(iso)) === iso;
