/** Il calendario che cambia: giorni occupati, gare di prova, sedute da spostare. */
import {
  addBlock,
  addTune,
  comingBlocks,
  comingTunes,
  movesFor,
  moveSession,
  removeBlock,
  removeTune,
} from '../actions/calendar.js';
import { allSessions, findSession, sessionContext } from '../app.js';
import { tuneFits } from '../domain/reschedule.js';
import { buildWorkout } from '../domain/workouts.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { addDays, isValidIso, today } from '../utils/dates.js';
import { escapeHtml, formatDay } from '../utils/format.js';
import { bindChips, chips } from './chips.js';
import { field } from './forms.js';
import { openSession } from './session.js';

const sheet = () => $('#sheet');

const REASONS = [
  ['Vacanza', 'Vacanza'],
  ['Lavoro', 'Lavoro'],
  ['Studio', 'Studio o esami'],
  ['Viaggio', 'Viaggio'],
  ['Altro', 'Altro'],
];

const dateInput = (id, label, value, min = today()) =>
  field(label, `<input type="date" id="${id}" min="${min}" value="${value}">`, id);

const removableRow = (text, small, id) =>
  `<div class="link-row"><span>${text}<small>${small}</small></span><button class="small-button" data-remove="${id}">Togli</button></div>`;

const showError = (message) => {
  const box = $('#form-error', sheet());
  box.textContent = message;
  box.hidden = false;
};

/** Quante sedute sono state spostate o saltate per i periodi segnati. */
function blockEffect() {
  const sessions = allSessions().filter((s) => s.date >= today());
  const moved = sessions.filter((s) => s.movedFrom).length;
  const skipped = sessions.filter((s) => s.blocked).length;
  if (!moved && !skipped) return 'Segnato. Nessuna seduta da toccare';
  return `Spostate ${moved}, saltate ${skipped}: non si recuperano`;
}

export function openBlocks() {
  const rows = comingBlocks()
    .map((b) =>
      removableRow(`${formatDay(b.from)} → ${formatDay(b.to)}`, escapeHtml(b.reason || ''), b.id),
    )
    .join('');
  const values = { reason: 'Vacanza' };
  openSheet(`<h3>Giorni in cui non puoi correre</h3>
    <div class="sheet-subtitle">Le sedute impegnative si spostano se c’è posto. Le altre si saltano, senza recuperi.</div>
    <div class="settings-list">${rows}</div>
    <div class="form-grid is-two">
      ${dateInput('block-from', 'Dal', today())}
      ${dateInput('block-to', 'Al', addDays(today(), 3))}
    </div>
    ${field('Perché', chips('reason', REASONS, values.reason))}
    <p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="sheet-actions"><button class="button is-primary" data-add>Segna il periodo</button></div>`);
  scrollSheetToTop();
  bindChips(sheet(), values);
  onClick(
    '[data-add]',
    () => {
      const from = $('#block-from', sheet()).value;
      const to = $('#block-to', sheet()).value;
      if (!isValidIso(from) || !isValidIso(to)) return showError('Scegli le due date');
      if (to < today()) return showError('Il periodo è già passato');
      addBlock({ from, to, reason: values.reason });
      render();
      openBlocks();
      toast(blockEffect());
    },
    sheet(),
  );
  onClick(
    '[data-remove]',
    ({ dataset }) => {
      removeBlock(dataset.remove);
      render();
      openBlocks();
    },
    sheet(),
  );
}

function tuneProblem(date) {
  if (!isValidIso(date) || date <= today()) return 'Scegli una data dopo oggi';
  if (!tuneFits(state.plan, date)) {
    return 'Deve stare nel piano e almeno dieci giorni prima della mezza';
  }
  return null;
}

export function openTune() {
  if (state.plan?.kind !== 'half') {
    openSheet(`<h3>Gara di prova</h3>
      <p class="prose">Si può aggiungere quando hai il piano per la mezza. Prima completiamo i test o l’avvio.</p>`);
    return;
  }
  const rows = comingTunes()
    .map((r) => removableRow(`${r.km} km`, formatDay(r.date), r.id))
    .join('');
  const values = { km: '10' };
  openSheet(`<h3>Gara di prova</h3>
    <div class="sheet-subtitle">Una 5 o 10 km prima della mezza: allena la testa e aggiorna i ritmi.</div>
    <div class="settings-list">${rows}</div>
    ${dateInput('tune-date', 'Quando', '')}
    ${field(
      'Distanza',
      chips(
        'km',
        [
          ['5', '5 km'],
          ['10', '10 km'],
          ['15', '15 km'],
        ],
        values.km,
      ),
    )}
    <p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="sheet-actions"><button class="button is-primary" data-add>Aggiungi la gara</button></div>`);
  scrollSheetToTop();
  bindChips(sheet(), values);
  onClick(
    '[data-add]',
    () => {
      const date = $('#tune-date', sheet()).value;
      const problem = tuneProblem(date);
      if (problem) return showError(problem);
      if (!addTune({ date, km: Number(values.km) })) {
        return showError('C’è già una gara di prova vicina: lascia almeno due settimane');
      }
      render();
      openTune();
      toast('Gara messa nel piano');
    },
    sheet(),
  );
  onClick(
    '[data-remove]',
    ({ dataset }) => {
      removeTune(dataset.remove);
      render();
      openTune();
    },
    sheet(),
  );
}

export function openMove(id) {
  const session = findSession(id);
  if (!session) return;
  const name = buildWorkout(session, sessionContext(session)).name;
  const rows = movesFor(id)
    .map(
      ({ date, warning }) =>
        `<button class="link-row is-stacked" data-date="${date}"><span>${formatDay(date)}${warning ? `<small>${warning}</small>` : ''}</span></button>`,
    )
    .join('');
  openSheet(`<h3>Sposta: ${name}</h3>
    <div class="sheet-subtitle">Ora è ${formatDay(session.date)}. Ti propongo i giorni che non mettono due sforzi vicini.</div>
    <div class="settings-list">${rows || '<div class="card muted">Nessun giorno adatto vicino: meglio saltarla.</div>'}</div>`);
  scrollSheetToTop();
  onClick(
    '[data-date]',
    ({ dataset }) => {
      moveSession(id, dataset.date);
      render();
      openSession(findSession(id) ? id : null);
      toast('Spostata');
    },
    sheet(),
  );
}
