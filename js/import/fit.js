/**
 * Lettore dei file .FIT di Garmin (e degli altri orologi che usano lo stesso formato).
 * Legge solo i messaggi che servono: sessione, giri, registrazioni al secondo.
 */

const FIT_EPOCH_S = 631_065_600; // 31 dicembre 1989
const SEMICIRCLES = 180 / 2 ** 31;

/** Tipo base → [byte, lettore, valore "vuoto"]. */
const BASE_TYPES = {
  0x00: [1, 'getUint8', 0xff],
  0x01: [1, 'getInt8', 0x7f],
  0x02: [1, 'getUint8', 0xff],
  0x83: [2, 'getInt16', 0x7fff],
  0x84: [2, 'getUint16', 0xffff],
  0x85: [4, 'getInt32', 0x7fffffff],
  0x86: [4, 'getUint32', 0xffffffff],
  0x88: [4, 'getFloat32', NaN],
  0x89: [8, 'getFloat64', NaN],
  0x0a: [1, 'getUint8', 0],
  0x8b: [2, 'getUint16', 0],
  0x8c: [4, 'getUint32', 0],
};

const MESSAGES = {
  18: 'session',
  19: 'lap',
  20: 'record',
};

function readDefinition(view, offset, hasDeveloperData) {
  const little = view.getUint8(offset + 1) === 0;
  const global = view.getUint16(offset + 2, little);
  const count = view.getUint8(offset + 4);
  let cursor = offset + 5;
  const fields = [];
  for (let i = 0; i < count; i++, cursor += 3) {
    fields.push({
      num: view.getUint8(cursor),
      size: view.getUint8(cursor + 1),
      type: view.getUint8(cursor + 2),
    });
  }
  let developerBytes = 0;
  if (hasDeveloperData) {
    const developerCount = view.getUint8(cursor);
    cursor += 1;
    for (let i = 0; i < developerCount; i++, cursor += 3) {
      developerBytes += view.getUint8(cursor + 1);
    }
  }
  return { definition: { little, global, fields, developerBytes }, next: cursor };
}

function readData(view, offset, definition) {
  const values = {};
  let cursor = offset;
  for (const { num, size, type } of definition.fields) {
    const base = BASE_TYPES[type];
    // Testi e vettori non servono: si saltano.
    if (base && size === base[0]) {
      const [, reader, empty] = base;
      const value = view[reader](cursor, definition.little);
      if (value !== empty && !Number.isNaN(value)) values[num] = value;
    }
    cursor += size;
  }
  return { values, next: cursor + definition.developerBytes };
}

/** Tutti i messaggi utili di un file (anche più file FIT concatenati). */
function readMessages(buffer) {
  const view = new DataView(buffer);
  const messages = { session: [], lap: [], record: [] };
  let start = 0;
  let found = false;
  while (start + 12 <= view.byteLength) {
    const headerSize = view.getUint8(start);
    const signature = String.fromCharCode(...[8, 9, 10, 11].map((i) => view.getUint8(start + i)));
    if ((headerSize !== 12 && headerSize !== 14) || signature !== '.FIT') break;
    found = true;
    const end = start + headerSize + view.getUint32(start + 4, true);
    if (end > view.byteLength) throw new Error('Il file .FIT è incompleto');
    const definitions = [];
    let offset = start + headerSize;
    let lastTimestamp = 0;
    while (offset < end) {
      const header = view.getUint8(offset);
      offset += 1;
      let local = header & 0x0f;
      let compressed = null;
      if (header & 0x80) {
        local = (header >> 5) & 0x03;
        compressed = header & 0x1f;
      } else if (header & 0x40) {
        const read = readDefinition(view, offset, Boolean(header & 0x20));
        definitions[local] = read.definition;
        offset = read.next;
        continue;
      }
      const definition = definitions[local];
      if (!definition) throw new Error('Il file .FIT è rovinato');
      const { values, next } = readData(view, offset, definition);
      offset = next;
      if (values[253] != null) {
        lastTimestamp = values[253];
      } else if (compressed != null && lastTimestamp) {
        lastTimestamp += (compressed - (lastTimestamp & 0x1f) + 32) & 0x1f;
        values[253] = lastTimestamp;
      }
      const name = MESSAGES[definition.global];
      if (name) messages[name].push(values);
    }
    start = end + 2; // il controllo finale
  }
  if (!found) throw new Error('Non è un file .FIT');
  return messages;
}

const scaled = (value, scale, offset = 0) => (value == null ? null : value / scale - offset);
const unix = (timestamp) => (timestamp == null ? null : (timestamp + FIT_EPOCH_S) * 1000);

const SPORTS = { 1: 'running', 2: 'cycling', 5: 'swimming', 11: 'walking', 17: 'hiking' };

const sportOf = (session) => SPORTS[session[5]] || (session[5] == null ? 'running' : 'other');
const isOnFoot = (session) => ['running', 'walking'].includes(sportOf(session));

/** In un'attività mista (triathlon, cambio di sport) si tiene solo la corsa più lunga. */
function onlyTheRun({ session, lap, record }) {
  const mixed = new Set(session.map(sportOf)).size > 1;
  const runs = session.filter(isOnFoot);
  if (!mixed || !runs.length) return { session, lap, record };
  const main = runs.reduce((best, s) => ((s[9] || 0) > (best[9] || 0) ? s : best));
  const from = main[2];
  const to = from + Math.ceil((main[7] ?? main[8] ?? 0) / 1000);
  const kept = record.filter((r) => r[253] >= from && r[253] <= to);
  const base = kept.find((r) => r[5] != null)?.[5] ?? 0;
  return {
    session: [main],
    lap: lap.filter((l) => l[2] >= from && l[2] < to),
    record: kept.map((r) => (r[5] == null ? r : { ...r, 5: r[5] - base })),
  };
}

export function parseFit(buffer) {
  const { session, lap, record } = onlyTheRun(readMessages(buffer));
  const total = session[0] || {};
  const startMs = unix(total[2] ?? record[0]?.[253]);
  if (startMs == null) throw new Error('Nel file .FIT non c’è nessuna attività');
  const points = record
    .filter((r) => r[253] != null)
    .map((r) => ({
      t: (unix(r[253]) - startMs) / 1000,
      d: scaled(r[5], 100),
      lat: r[0] == null ? null : r[0] * SEMICIRCLES,
      lon: r[1] == null ? null : r[1] * SEMICIRCLES,
      hr: r[3] ?? null,
      alt: scaled(r[78] ?? r[2], 5, 500),
    }));
  const sum = (key, scale) => {
    const values = session.map((s) => s[key]).filter((v) => v != null);
    return values.length ? values.reduce((a, b) => a + b, 0) / scale : null;
  };
  return {
    start: startMs,
    sport: sportOf(total),
    points,
    laps: lap.map((l) => ({
      m: scaled(l[9], 100),
      sec: scaled(l[8] ?? l[7], 1000),
      hr: l[15] ?? null,
    })),
    summary: {
      m: sum(9, 100),
      sec: sum(8, 1000) ?? sum(7, 1000),
      hr: total[16] ?? null,
      hrMax: total[17] ?? null,
      ascent: total[22] ?? null,
      // Nella corsa l'orologio conta i passi di una gamba sola.
      cadence: total[18] ? total[18] * 2 : null,
    },
  };
}
