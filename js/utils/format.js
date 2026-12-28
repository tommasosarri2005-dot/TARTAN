/** Numeri, tempi e date scritti all'italiana. */
import { daysBetween, fromIso } from './dates.js';

export const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const WEEKDAYS_LONG = [
  'lunedì',
  'martedì',
  'mercoledì',
  'giovedì',
  'venerdì',
  'sabato',
  'domenica',
];
const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];

export const monthName = (index) => MONTHS[index];

export function formatNumber(value, decimals = 1) {
  if (!Number.isFinite(value)) return '–';
  const fixed = value.toFixed(decimals);
  return (decimals ? fixed.replace(/\.?0+$/, '') : fixed).replace('.', ',');
}

export const formatKm = (km, decimals = 1) => formatNumber(km, decimals);

/** 3725 → "1:02:05", 605 → "10:05". */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '–';
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Ore e minuti, per le previsioni: 7500 → "2:05". */
export function formatHours(seconds) {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Secondi per km → "5:40". */
export const formatPace = (secondsPerKm) =>
  Number.isFinite(secondsPerKm) && secondsPerKm > 0 ? formatDuration(secondsPerKm) : '–';

export const formatPaceRange = (range) =>
  range ? `${formatPace(range[0])}–${formatPace(range[1])}` : 'a sensazione';

/** Minuti di allenamento: 95 → "1 h 35". */
export function formatMinutes(minutes) {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const rest = total % 60;
  return rest ? `${Math.floor(total / 60)} h ${String(rest).padStart(2, '0')}` : `${total / 60} h`;
}

/** Secondi di un tratto breve: 30 → "30″", 90 → "1′30″", 480 → "8′". */
export function formatShort(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (!m) return `${s}″`;
  return s ? `${m}′${String(s).padStart(2, '0')}″` : `${m}′`;
}

/** Sotto i 2′30″ al km non corre nessuno; oltre i 20′ si sta camminando piano. */
const MIN_PACE = 150;
const MAX_PACE = 1200;

/** "1:45:30", "1.45.30", "45:10" → secondi; `null` se non si capisce. */
export function parseDuration(text) {
  const parts = String(text ?? '')
    .trim()
    .replace(/[.h'′]/g, ':')
    .replace(/["″]/g, '')
    .split(':')
    .filter((part) => part !== '');
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((n) => n > 59)) return null;
  return numbers.reduce((total, n) => total * 60 + n, 0);
}

/**
 * Il tempo di una corsa o di una gara di `km` chilometri, letto con buon senso:
 * "48" sono 48 minuti e "1:05" un'ora e cinque, se come secondi non avrebbero senso.
 */
export function parseRaceTime(text, km) {
  const value = parseDuration(text);
  if (value == null || !(km > 0)) return value;
  const tooFast = (seconds) => seconds / km < MIN_PACE;
  if (tooFast(value) && !tooFast(value * 60) && (value * 60) / km <= MAX_PACE) return value * 60;
  return value;
}

/** "12,5" → 12.5; `null` se non è un numero. */
export function parseDecimal(text) {
  const clean = String(text ?? '')
    .trim()
    .replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

/** "lun 4 gen" */
export function formatDay(iso) {
  const date = fromIso(iso);
  const weekday = WEEKDAYS[(date.getDay() + 6) % 7].toLowerCase();
  return `${weekday} ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`;
}

/** "4 gen" */
export function formatDayMonth(iso) {
  const date = fromIso(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`;
}

/** "lunedì 4 gennaio" */
export function formatLongDay(iso) {
  const date = fromIso(iso);
  return `${WEEKDAYS_LONG[(date.getDay() + 6) % 7]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "dal 6 luglio", ma "dall’8 maggio" e "dal 1° giugno". */
export function fromDate(date) {
  const text = formatDate(date);
  const day = Number(text.split(' ')[0]);
  if (day === 8 || day === 11) return `dall’${text}`;
  return day === 1 ? `dal ${text.replace('1 ', '1° ')}` : `dal ${text}`;
}

export function formatDate(iso) {
  const date = fromIso(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "oggi", "domani", "ieri" oppure il giorno. */
export function relativeDay(iso, reference) {
  const delta = daysBetween(reference, iso);
  if (delta === 0) return 'oggi';
  if (delta === 1) return 'domani';
  if (delta === -1) return 'ieri';
  return formatDay(iso);
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Per scrivere nell'HTML testi inseriti dall'utente o letti dai file. */
export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
