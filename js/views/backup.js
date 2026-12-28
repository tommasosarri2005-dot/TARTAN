/** Esporta e ripristina tutti i dati, percorsi compresi. */
import { refresh } from '../app.js';
import { clearTracks, getTrack, saveTrack } from '../db.js';
import { replaceState, save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { today } from '../utils/dates.js';

async function buildBackup() {
  const tracks = {};
  for (const run of state.runs) {
    if (!run.hasTrack) continue;
    const track = await getTrack(run.id);
    if (track) tracks[run.id] = track;
  }
  return JSON.stringify({ app: 'tartan', version: 1, date: today(), state, tracks });
}

/** Prova i modi disponibili di consegnare un file, dal più comodo. */
async function deliver(filename, text) {
  const downloads = await globalThis.claude?.use?.('downloads').catch(() => null);
  if (downloads) {
    await downloads.save({ filename, data: text });
    return true;
  }
  // Dentro un'anteprima protetta i download non partono: resta la copia del testo.
  if (globalThis.claude) return false;
  const file = new File([text], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return true;
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

function offerCopy(text) {
  openSheet(`<h3>Copia il backup</h3>
    <div class="sheet-subtitle">Qui non posso creare il file: copia il testo e salvalo in una nota.</div>
    <textarea id="backup-text" rows="6" readonly></textarea>
    <div class="sheet-actions"><button class="button is-primary" data-copy>Copia</button></div>`);
  const area = $('#backup-text');
  area.value = text;
  onClick(
    '[data-copy]',
    async () => {
      try {
        await navigator.clipboard.writeText(text);
        toast('Backup copiato');
      } catch {
        area.select();
        toast('Seleziona tutto e copia');
      }
    },
    $('#sheet'),
  );
}

export async function exportBackup() {
  const text = await buildBackup();
  try {
    if (!(await deliver(`tartan-backup-${today()}.json`, text))) {
      offerCopy(text);
      return;
    }
    state.set.lastBackup = Date.now();
    save();
    toast('Backup salvato');
  } catch (error) {
    if (error?.name !== 'AbortError') offerCopy(text);
  }
}

async function restore(data) {
  await clearTracks();
  replaceState(data.state);
  for (const [id, track] of Object.entries(data.tracks || {})) await saveTrack(id, track);
  if (state.profile) refresh();
  closeSheet();
  render();
  toast('Dati ripristinati');
}

function parse(text) {
  try {
    const data = JSON.parse(text);
    if (data?.app === 'tartan' && Array.isArray(data.state?.runs)) return data;
  } catch {
    // Il messaggio lo dà chi chiama.
  }
  return null;
}

function accept(text) {
  const data = parse(text);
  if (!data) {
    toast('Non è un backup di Tartan');
    return;
  }
  if (!state.profile) {
    restore(data);
    return;
  }
  askSheet({
    title: 'Sostituisco i dati?',
    text: `Il backup del ${data.date} ha ${data.state.runs.length} corse. Quello che c’è ora nell’app viene cancellato.`,
    actions: [
      { label: 'Sostituisci', style: 'is-danger', onClick: () => restore(data) },
      { label: 'Annulla' },
    ],
  });
}

export function pickBackup() {
  openSheet(`<h3>Ripristina un backup</h3>
    <div class="sheet-subtitle">Scegli il file, oppure incolla il testo copiato.</div>
    <label class="button is-primary file-button">Scegli il file
      <input type="file" id="backup-file" accept=".json,application/json">
    </label>
    <textarea id="backup-paste" rows="4" placeholder="Incolla qui il testo del backup" aria-label="Testo del backup"></textarea>
    <div class="sheet-actions"><button class="button" data-paste>Usa il testo</button></div>`);
  $('#backup-file').onchange = async (event) => {
    const [file] = event.target.files;
    if (file) accept(await file.text());
  };
  onClick('[data-paste]', () => accept($('#backup-paste').value.trim()), $('#sheet'));
}
