/** Lo zip che Garmin Connect dà con "Esporta originale": dentro c'è il file .FIT. */

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const MAX_ENTRIES = 200;
const MAX_FILE_BYTES = 40 * 1024 * 1024;

async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Questo telefono non sa aprire gli zip: estrai il file .FIT e scegli quello');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_FILE_BYTES) throw new Error('File troppo grande');
    parts.push(value);
  }
  return new Blob(parts).arrayBuffer();
}

/** @returns {Promise<Array<{name: string, buffer: ArrayBuffer}>>} i file di attività contenuti */
export async function unzip(buffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) throw new Error('Zip non valido');
  const count = Math.min(MAX_ENTRIES, view.getUint16(end + 10, true));
  let cursor = view.getUint32(end + 16, true);
  const files = [];
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== DIRECTORY_ENTRY) throw new Error('Zip non valido');
    const method = view.getUint16(cursor + 10, true);
    const compressed = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const local = view.getUint32(cursor + 42, true);
    const name = decoder.decode(new Uint8Array(buffer, cursor + 46, nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    // Gli zip fatti su Mac contengono doppioni di servizio che non sono attività.
    if (!/\.(fit|gpx|tcx)$/i.test(name) || /(^|\/)(__MACOSX\/|\._)/.test(name)) continue;
    const dataStart =
      local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = new Uint8Array(buffer, dataStart, compressed);
    if (method === 0) files.push({ name, buffer: data.slice().buffer });
    else if (method === 8) files.push({ name, buffer: await inflate(data) });
  }
  if (!files.length) throw new Error('Nello zip non ci sono file .FIT, .GPX o .TCX');
  return files;
}
