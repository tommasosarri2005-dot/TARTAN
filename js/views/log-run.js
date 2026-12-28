/** Aggiungere una corsa: da file dell'orologio oppure a mano. */
import { addRuns, allSessions } from '../app.js';
import { ICONS } from '../data/icons.js';
import { readFiles } from '../import/index.js';
import { state } from '../state.js';
import { $, $$, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { daysBetween, today } from '../utils/dates.js';
import {
  escapeHtml,
  formatDay,
  formatDuration,
  formatKm,
  formatPace,
  parseDecimal,
  parseRaceTime,
} from '../utils/format.js';
import { bindFeeling, feelingFields, field, readShoe, shoeField, textInput } from './forms.js';
import { openGarminGuide } from './garmin.js';
import { offerPainFollowUp } from './pain.js';
import { openRun } from './run.js';
import { couldBeTest, testPreset } from './test-preset.js';
import { openTestResult } from './test-result.js';

const sheet = () => $('#sheet');
const lastShoe = () => state.runs.findLast((run) => run.shoeId)?.shoeId;

const GARMIN_LINK =
  '<button class="small-button" data-garmin>Come prendo il file dal Garmin?</button>';

const DEMO_WARNING =
  '<div class="warning is-note">Stai guardando i dati di esempio: le corse che aggiungi ora spariscono quando inizi con i tuoi.</div>';

/** La prova in programma a cui una corsa appena salvata potrebbe rispondere. */
function pendingTestFor(run) {
  return allSessions().find((session) => {
    if (!session.type.startsWith('test_') || session.tested) return false;
    const near = Math.abs(daysBetween(session.date, run.date)) <= 2;
    // Una prova di inizio percorso resta aperta finché non ha un risultato.
    const open = state.testSessions.includes(session) ? session.status !== 'done' : true;
    return near && open && couldBeTest(session.type.replace('test_', ''), run);
  });
}

function offerTest(run, session) {
  const kind = session.type.replace('test_', '');
  askSheet({
    title: 'Era il test?',
    text: `Se hai fatto questa corsa come ${kind === 'easy' ? 'test facile' : 'test dei 12 minuti'}, la uso per calcolare i tuoi ritmi.`,
    actions: [
      {
        label: 'Sì, era il test',
        style: 'is-primary',
        onClick: () =>
          openTestResult(kind, {
            preset: testPreset(kind, run) || {},
            date: run.date,
            runId: run.id,
          }),
      },
      { label: 'No, una corsa normale', onClick: () => openRun(run.id) },
    ],
  });
}

/** La corsa era la gara di prova in programma e il suo tempo non è ancora servito? */
const wasTune = (run) =>
  run.date !== state.tests.race?.date &&
  allSessions().some((s) => s.type === 'tune_race' && s.runId === run.id);

function offerTune(run) {
  askSheet({
    title: 'Era la gara di prova?',
    text: 'Se l’hai corsa al massimo, uso questo tempo per aggiornare i ritmi.',
    actions: [
      {
        label: 'Sì, aggiorna i ritmi',
        style: 'is-primary',
        onClick: () =>
          openTestResult('race', {
            preset: testPreset('race', run),
            date: run.date,
            runId: run.id,
          }),
      },
      { label: 'No', onClick: () => openRun(run.id) },
    ],
  });
}

/** Che cosa mostrare dopo aver salvato una sola corsa: prima le domande che contano. */
function followUp(run) {
  const test = run.test ? null : pendingTestFor(run);
  if (test) offerTest(run, test);
  else if (offerPainFollowUp(run, () => openRun(run.id))) return;
  else if (wasTune(run)) offerTune(run);
  else openRun(run.id);
}

async function saveAndShow(items) {
  const { added, updated, duplicates } = await addRuns(items);
  render();
  const touched = [...added, ...updated];
  if (touched.length === 1) followUp(touched[0]);
  else closeSheet();
  if (!touched.length) {
    toast(duplicates ? 'Corsa già presente' : 'Niente da salvare');
  } else if (touched.length > 1) {
    toast(`${added.length} corse aggiunte, ${updated.length} completate`);
  } else if (updated.length) {
    toast('Ho completato la corsa che avevi già');
  }
}

/** Dopo aver letto i file: controllo, fatica e dolore, poi si salva. */
function preview(items, errors, session) {
  const single = items.length === 1;
  const rows = items
    .slice(-8)
    .reverse()
    .map(
      ({ run }) =>
        `<div class="preview-row"><b>${formatDay(run.date)}</b><span class="numeric">${formatKm(run.km, 2)} km · ${formatDuration(run.sec)} · ${formatPace(run.sec / run.km)} /km</span></div>`,
    )
    .join('');
  openSheet(`<h3>${single ? 'Corsa letta' : `${items.length} corse trovate`}</h3>
    <div class="sheet-subtitle">${single ? 'Controlla i dati e dimmi com’è andata.' : 'Quelle già presenti non vengono doppiate.'}</div>
    <div class="preview">${rows}${items.length > 8 ? `<p class="hint">…e altre ${items.length - 8}.</p>` : ''}</div>
    ${errors.length ? `<div class="warning">${errors.map(escapeHtml).join('<br>')}</div>` : ''}
    ${state.set.demo ? DEMO_WARNING : ''}
    ${single ? feelingFields() + shoeField(lastShoe()) : ''}
    <div class="sheet-actions"><button class="button is-primary" data-save>Salva</button></div>`);
  scrollSheetToTop();
  const read = single ? bindFeeling(sheet()) : null;
  onClick(
    '[data-save]',
    (button) => {
      button.disabled = true;
      if (single) {
        Object.assign(items[0].run, read(), { shoeId: readShoe(sheet()) });
        if (session && session.date <= items[0].run.date) items[0].run.sessionId = session.id;
      }
      saveAndShow(items);
    },
    sheet(),
  );
}

async function handleFiles(files, session) {
  if (!files.length) return;
  toast('Leggo il file…');
  const read = await readFiles(files);
  // Una data nel futuro vuol dire orologio regolato male: meglio non sporcare il piano.
  const items = read.items.filter(({ run }) => run.date <= today());
  const errors = [...read.errors];
  if (items.length < read.items.length) {
    errors.push('Ho scartato delle corse con la data nel futuro: controlla la data dell’orologio.');
  }
  if (!items.length) {
    openSheet(`<h3>Non sono riuscito a leggerlo</h3>
      <div class="warning">${(errors.length ? errors : ['Nessuna corsa nel file']).map(escapeHtml).join('<br>')}</div>
      ${GARMIN_LINK}
      <div class="sheet-actions"><button class="button is-primary" data-retry>Riprova</button></div>`);
    onClick('[data-retry]', () => openLogRun({ session }), sheet());
    onClick('[data-garmin]', openGarminGuide, sheet());
    return;
  }
  preview(items, errors, session);
}

function saveManual(session, read) {
  const root = sheet();
  const date = $('#run-date', root).value;
  const km = parseDecimal($('#run-km', root).value);
  const sec = parseRaceTime($('#run-time', root).value, km);
  const hrText = $('#run-hr', root).value.trim();
  const hr = hrText ? Number(hrText) : null;
  let problem = null;
  if (!date || date > today()) {
    problem = 'Controlla la data: non può essere nel futuro';
  } else if (!km || km < 0.3 || km > 100) {
    problem = 'Scrivi i chilometri, per esempio 8,4';
  } else if (!sec || sec / km < 150 || sec / km > 1200) {
    problem = 'Controlla il tempo: scrivilo come 48:30 oppure 1:05:00';
  } else if (hr != null && !(hr >= 60 && hr <= 230)) {
    problem = 'La frequenza deve stare tra 60 e 230';
  }
  const error = $('#form-error', root);
  if (problem) {
    error.textContent = problem;
    error.hidden = false;
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  const run = {
    date,
    start: null,
    km,
    sec,
    hr,
    hrMax: null,
    ascent: null,
    splits: [],
    halves: null,
    laps: [],
    best: {},
    source: 'manual',
    shoeId: readShoe(root),
    notes: $('#run-notes', root).value.trim(),
    ...read(),
  };
  if (session && session.date <= date) run.sessionId = session.id;
  saveAndShow([{ run, track: null }]);
}

export function openLogRun({ session = null, date = null } = {}) {
  const day = date || session?.date || today();
  openSheet(`<h3>Aggiungi una corsa</h3>
    <div class="sheet-subtitle">Il file dell’orologio è la scelta migliore: ha percorso, parziali e cuore.</div>
    ${state.set.demo ? DEMO_WARNING : ''}
    <label class="button is-primary file-button">${ICONS.file} Scegli il file Garmin
      <input type="file" id="run-files" multiple>
    </label>
    <p class="hint">.FIT, .GPX, .TCX, lo .ZIP di Garmin o il .CSV con lo storico.</p>
    ${GARMIN_LINK}
    <div class="divider"><span>oppure a mano</span></div>
    ${field('Giorno', `<input type="date" id="run-date" max="${today()}" value="${day > today() ? today() : day}">`, 'run-date')}
    <div class="form-grid">
      ${field('Chilometri', textInput('run-km', { mode: 'decimal', placeholder: '8,4' }), 'run-km')}
      ${field('Tempo', textInput('run-time', { placeholder: '48:30' }), 'run-time')}
      ${field('Cuore medio', textInput('run-hr', { mode: 'numeric', placeholder: 'facolt.' }), 'run-hr')}
    </div>
    ${feelingFields()}
    ${shoeField(lastShoe())}
    ${field('Note', '<textarea id="run-notes" rows="2" placeholder="Caldo, percorso, sensazioni"></textarea>', 'run-notes')}
    <p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="sheet-actions"><button class="button is-primary" data-save-manual>Salva la corsa</button></div>`);
  scrollSheetToTop();
  const read = bindFeeling(sheet());
  $$('#run-files', sheet()).forEach((input) => {
    input.onchange = () => handleFiles([...input.files], session);
  });
  onClick('[data-save-manual]', () => saveManual(session, read), sheet());
  onClick('[data-garmin]', openGarminGuide, sheet());
}
