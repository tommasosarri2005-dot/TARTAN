/** Riconosce il file scelto e lo trasforma in una o più corse. */
import { runFromActivity } from '../domain/track.js';
import { parseGarminCsv } from './csv.js';
import { parseFit } from './fit.js';
import { parseGpx, parseTcx } from './xml.js';
import { unzip } from './zip.js';

const MAX_BYTES = 30 * 1024 * 1024;

/** Un file illeggibile dentro lo zip non deve far perdere gli altri. */
async function readZip(buffer) {
  const results = [];
  let problem = null;
  for (const file of await unzip(buffer)) {
    try {
      results.push(...(await readOne(file.name, file.buffer)));
    } catch (error) {
      problem ||= error;
    }
  }
  if (!results.length) throw problem;
  return results;
}

async function readOne(name, buffer) {
  const extension = name.toLowerCase().split('.').pop();
  if (extension === 'zip') return readZip(buffer);
  if (extension === 'csv') {
    return parseGarminCsv(new TextDecoder().decode(buffer)).map((run) => ({
      run: { ...run, splits: [], halves: null, laps: [], best: {}, source: 'csv', hasTrack: false },
      track: null,
    }));
  }
  let activity;
  if (extension === 'fit') activity = parseFit(buffer);
  else if (extension === 'gpx') activity = parseGpx(new TextDecoder().decode(buffer));
  else if (extension === 'tcx') activity = parseTcx(new TextDecoder().decode(buffer));
  else throw new Error('Formato non riconosciuto: servono .FIT, .GPX, .TCX, .ZIP o .CSV');
  if (!['running', 'walking'].includes(activity.sport)) {
    throw new Error('Questa attività non è una corsa');
  }
  return [runFromActivity(activity, extension)];
}

/**
 * @param {File[]} files
 * @returns {Promise<{items: Array<{run, track}>, errors: string[]}>}
 */
export async function readFiles(files) {
  const items = [];
  const errors = [];
  for (const file of files) {
    try {
      if (file.size > MAX_BYTES) throw new Error('File troppo grande');
      items.push(...(await readOne(file.name, await file.arrayBuffer())));
    } catch (error) {
      errors.push(`${file.name}: ${error.message}`);
    }
  }
  return { items, errors };
}
