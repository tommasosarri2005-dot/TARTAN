/** Inserire il risultato di un test (o di una gara già corsa). */
import { addRuns, recordResult, tagTest, testDone, updateRun } from '../app.js';
import { ICONS } from '../data/icons.js';
import { readFiles } from '../import/index.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { today } from '../utils/dates.js';
import { formatDuration, parseDecimal, parseDuration, parseRaceTime } from '../utils/format.js';
import { field, textInput } from './forms.js';
import { testPreset } from './test-preset.js';

const sheet = () => $('#sheet');

const FORMS = {
  easy: {
    title: 'Test facile',
    text: 'Scrivi solo la parte corsa, senza la camminata.',
  },
  cooper: {
    title: 'Test dei 12 minuti',
    text: 'Quanti metri hai fatto nei 12 minuti al massimo.',
  },
  race: {
    title: 'Una gara o un tempo recente',
    text: 'Vale un tempo fatto al massimo nelle ultime 8 settimane, da 3 km in su.',
  },
};

function fields(kind, preset) {
  if (kind === 'cooper') {
    return field(
      'Metri in 12 minuti',
      textInput('test-meters', {
        mode: 'numeric',
        placeholder: '2400',
        value: preset.meters || '',
      }),
      'test-meters',
    );
  }
  const distance = field(
    'Distanza in km',
    textInput('test-km', {
      mode: 'decimal',
      placeholder: kind === 'easy' ? '4,5' : '10',
      value: preset.meters ? String(preset.meters / 1000).replace('.', ',') : '',
    }),
    'test-km',
  );
  const time = field(
    'Tempo',
    textInput('test-time', {
      placeholder: kind === 'easy' ? '30:00' : '52:10',
      value: preset.sec ? formatDuration(preset.sec) : kind === 'easy' ? '30:00' : '',
    }),
    'test-time',
  );
  const extra =
    kind === 'easy'
      ? `${field('Fatica da 1 a 10', textInput('test-rpe', { mode: 'numeric', placeholder: '3', value: preset.rpe || '' }), 'test-rpe')}
         ${field('Cuore medio (se ce l’hai)', textInput('test-hr', { mode: 'numeric', value: preset.hr || '' }), 'test-hr')}`
      : '';
  return `<div class="form-grid is-two">${distance}${time}${extra}</div>`;
}

function read(kind, date) {
  const root = sheet();
  const value = (id) => $(id, root)?.value.trim() || '';
  if (kind === 'cooper') {
    const meters = parseDecimal(value('#test-meters'));
    if (!meters || meters < 900 || meters > 4500) {
      return { error: 'I metri devono stare tra 900 e 4500' };
    }
    return { result: { date, meters: Math.round(meters) } };
  }
  const km = parseDecimal(value('#test-km'));
  const text = value('#test-time');
  const sec = kind === 'race' ? parseRaceTime(text, km) : parseDuration(text);
  if (!km || !sec) return { error: 'Scrivi distanza e tempo (es. 10 e 52:10)' };
  const pace = sec / km;
  if (pace < 160 || pace > 900) return { error: 'Distanza e tempo non tornano: controlla' };
  const meters = Math.round(km * 1000);
  if (kind === 'race') {
    if (km < 3 || km > 45) return { error: 'Serve una distanza da 3 km in su' };
    return { result: { date, meters, sec } };
  }
  const rpe = parseDecimal(value('#test-rpe'));
  if (rpe != null && (rpe < 1 || rpe > 10)) return { error: 'La fatica va da 1 a 10' };
  const hr = parseDecimal(value('#test-hr'));
  return { result: { date, meters, sec, rpe, hr: hr && hr >= 60 && hr <= 230 ? hr : null } };
}

function done(outcome) {
  render();
  if (outcome === 'plan') {
    askSheet({
      title: 'Il tuo piano è pronto',
      text: 'L’ho costruito sui risultati dei test. Trovi la settimana nella prima pagina e tutto il percorso in Schede.',
      actions: [{ label: 'Vediamo', style: 'is-primary' }],
    });
    return;
  }
  closeSheet();
  if (outcome === 'paces') toast('Ritmi aggiornati');
  else if (!testDone('cooper')) toast('Salvato. Ora resta il test dei 12 minuti');
  else if (!testDone('easy')) toast('Salvato. Ora resta la corsa facile');
  else toast('Salvato');
}

/** Dal file dell'orologio si pescano i numeri del test. */
async function fromFile(kind, files) {
  const { items, errors } = await readFiles(files);
  if (!items.length) {
    toast(errors[0] ? 'File non leggibile' : 'Nessuna corsa nel file');
    return;
  }
  const { run } = items[0];
  if (run.date > today()) {
    toast('Il file ha una data nel futuro: controlla la data dell’orologio');
    return;
  }
  const preset = testPreset(kind, run);
  if (!preset) {
    toast('In questo file non trovo il dato: inseriscilo a mano');
    return;
  }
  openTestResult(kind, { preset, date: run.date, items });
}

/**
 * Lega la corsa alla prova: da quella importata adesso (`items`) o già salvata (`runId`).
 */
async function linkRun(kind, { items, runId }) {
  if (items) {
    tagTest(items[0].run, kind);
    await addRuns(items);
    return;
  }
  const run = state.runs.find((r) => r.id === runId);
  if (!run) return;
  const tagged = { ...run };
  tagTest(tagged, kind);
  updateRun(runId, { test: tagged.test, sessionId: tagged.sessionId });
}

export function openTestResult(
  kind,
  { preset = {}, date = today(), items = null, runId = null } = {},
) {
  const form = FORMS[kind];
  openSheet(`<h3>${form.title}</h3>
    <div class="sheet-subtitle">${form.text}</div>
    <label class="button file-button">${ICONS.file} Prendi i dati dal file Garmin
      <input type="file" id="test-file">
    </label>
    ${items || runId ? '<p class="hint">Ho compilato i campi con il tratto migliore della corsa: controllali.</p>' : ''}
    <div class="divider"><span>${items || runId ? 'dati' : 'oppure a mano'}</span></div>
    ${field('Giorno', `<input type="date" id="test-date" max="${today()}" value="${date}">`, 'test-date')}
    ${fields(kind, preset)}
    <p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="sheet-actions"><button class="button is-primary" data-save>Salva il risultato</button></div>`);
  scrollSheetToTop();
  $('#test-file', sheet()).onchange = (event) => fromFile(kind, [...event.target.files]);
  onClick(
    '[data-save]',
    async (button) => {
      const day = $('#test-date', sheet()).value || today();
      const { result, error } = read(kind, day > today() ? today() : day);
      if (error) {
        const box = $('#form-error', sheet());
        box.textContent = error;
        box.hidden = false;
        return;
      }
      button.disabled = true;
      await linkRun(kind, { items, runId });
      done(recordResult(kind, result));
    },
    sheet(),
  );
}
