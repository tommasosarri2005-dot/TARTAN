/**
 * L'elenco delle attività che Garmin Connect (dal sito) esporta in CSV: serve per caricare
 * in un colpo lo storico. Niente percorso né giri, solo i totali di ogni uscita.
 */
import { parseDuration } from '../utils/format.js';

/** Divide il CSV rispettando le virgolette. */
export function splitCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.slice(0, clean.indexOf('\n') + 1 || clean.length);
  const separator = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (quoted) {
      if (char !== '"') {
        cell += char;
      } else if (clean[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = false;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

const COLUMNS = {
  type: [/tipo di attivit/i, /activity type/i],
  date: [/^data$/i, /^date$/i],
  distance: [/^distanza$/i, /^distance$/i],
  time: [/^tempo$/i, /^time$/i, /^durata$/i],
  hr: [/fc media/i, /avg hr/i, /frequenza cardiaca media/i],
  hrMax: [/fc max/i, /max hr/i],
  ascent: [/ascesa totale/i, /total ascent/i, /dislivello positivo/i],
};

/** "1.234,5", "1,234.5", "12,3" → numero. */
export function localeNumber(text) {
  let clean = String(text ?? '').replace(/[^\d.,]/g, '');
  if (!clean) return null;
  const lastComma = clean.lastIndexOf(',');
  const lastDot = clean.lastIndexOf('.');
  if (lastComma > lastDot) clean = clean.replace(/\./g, '').replace(',', '.');
  else clean = clean.replace(/,/g, '');
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** Per battiti e dislivello: "1,234" e "1.234" sono milleduecentotrentaquattro. */
export function wholeNumber(text) {
  const clean = String(text ?? '').replace(/[^\d.,]/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(clean)) return Number(clean.replace(/[.,]/g, ''));
  const value = localeNumber(clean);
  return value == null ? null : Math.round(value);
}

/** @returns {Array<object>} le corse trovate (le altre attività vengono ignorate) */
export function parseGarminCsv(text) {
  const rows = splitCsv(text);
  const header = rows[0] || [];
  const column = {};
  for (const [key, patterns] of Object.entries(COLUMNS)) {
    column[key] = header.findIndex((name) => patterns.some((p) => p.test(name.trim())));
  }
  if (column.date < 0 || column.distance < 0 || column.time < 0) {
    throw new Error('Non riconosco le colonne: serve il CSV delle attività di Garmin Connect');
  }
  const runs = [];
  for (const row of rows.slice(1)) {
    const type = column.type >= 0 ? row[column.type] : 'corsa';
    if (!/corsa|running|run\b|tapis|treadmill|trail/i.test(type)) continue;
    const date = row[column.date].match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    const km = localeNumber(row[column.distance]);
    const sec = parseDuration(row[column.time].split(/[.,]/)[0]);
    if (!date || !km || !sec || km > 300) continue;
    const [, y, m, d, hh = '12', mm = '00'] = date;
    const optional = (key) => (column[key] >= 0 ? wholeNumber(row[column[key]]) : null);
    runs.push({
      date: `${y}-${m}-${d}`,
      start: new Date(+y, +m - 1, +d, +hh, +mm).getTime(),
      km,
      sec,
      hr: optional('hr') || null,
      hrMax: optional('hrMax') || null,
      ascent: optional('ascent'),
    });
  }
  return runs;
}
