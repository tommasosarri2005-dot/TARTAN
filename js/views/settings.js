/** Impostazioni: profilo, salute, scarpe, backup, informazioni. */
import { GROUP_MARK } from '../data/group.js';
import { addShoe, health, planTests, refresh, removeShoe, shoeKm } from '../app.js';
import { APP_VERSION } from '../config.js';
import { clearTracks } from '../db.js';
import { createEmptyState, replaceState, save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render, switchTab } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { isInstalled } from '../ui/viewport.js';
import { escapeHtml, formatKm, parseDecimal } from '../utils/format.js';
import { exportBackup, pickBackup } from './backup.js';
import { field, textInput } from './forms.js';
import { openGarminGuide } from './garmin.js';
import { editProfile } from './onboarding.js';

const sheet = () => $('#sheet');

const row = (action, label, value = '') =>
  `<button class="link-row" data-action="${action}"><span>${label}</span><span>${value}</span></button>`;

async function wipe() {
  await clearTracks();
  replaceState(createEmptyState());
  closeSheet();
  switchTab('home');
  render();
}

export function confirmEndDemo() {
  askSheet({
    title: 'Cancello i dati di esempio?',
    text: 'Poi ti faccio le domande per costruire il tuo piano.',
    actions: [
      { label: 'Cancella e inizia', style: 'is-primary', onClick: () => wipe() },
      { label: 'Resto ancora' },
    ],
  });
}

function confirmWipe() {
  askSheet({
    title: 'Cancello tutto?',
    text: `Profilo, piano e ${state.runs.length} corse. Senza un backup non si recuperano.`,
    actions: [
      { label: 'Cancella tutto', style: 'is-danger', onClick: () => wipe() },
      { label: 'Annulla', onClick: openSettings },
    ],
  });
}

function openShoes() {
  const list = state.shoes
    .map(
      (shoe) =>
        `<div class="link-row"><span>${escapeHtml(shoe.name)}<small>${formatKm(shoeKm(shoe), 0)} km</small></span><button class="small-button" data-remove="${shoe.id}">Togli</button></div>`,
    )
    .join('');
  openSheet(`<h3>Scarpe</h3>
    <div class="sheet-subtitle">Segnale sulle corse: ti avviso quando sono da cambiare.</div>
    <div class="settings-list">${list}</div>
    ${field('Nuovo paio', textInput('shoe-name', { placeholder: 'Marca e modello' }), 'shoe-name')}
    ${field('Km già fatti', textInput('shoe-km', { mode: 'numeric', placeholder: '0' }), 'shoe-km')}
    <div class="sheet-actions"><button class="button is-primary" data-add>Aggiungi il paio</button></div>`);
  scrollSheetToTop();
  onClick(
    '[data-add]',
    () => {
      const name = $('#shoe-name', sheet()).value.trim();
      if (!name) {
        toast('Scrivi il nome delle scarpe');
        return;
      }
      addShoe(name, Math.max(0, parseDecimal($('#shoe-km', sheet()).value || '0') || 0));
      render();
      openShoes();
    },
    sheet(),
  );
  onClick(
    '[data-remove]',
    ({ dataset }) => {
      removeShoe(dataset.remove);
      render();
      openShoes();
    },
    sheet(),
  );
}

/** Il via libera del medico sblocca test e lavori veloci. */
function confirmCleared() {
  askSheet({
    title: 'Il medico ti ha dato l’ok?',
    text: 'Conferma solo dopo una visita in cui hai detto che vuoi preparare una mezza maratona. Da qui in poi proporrò anche test al massimo e lavori intensi.',
    actions: [
      {
        label: 'Sì, ho l’ok',
        style: 'is-primary',
        onClick: () => {
          state.health.cleared = true;
          if (state.profile.canRun30 !== false) planTests();
          refresh();
          render();
          closeSheet();
          toast('Salvato. Ora puoi fare il test dei 12 minuti');
        },
      },
      { label: 'Non ancora', onClick: openSettings },
    ],
  });
}

function endInjury() {
  askSheet({
    title: 'Il dolore è passato?',
    text: 'Corri senza zoppicare e senza fastidio anche il giorno dopo? Se non sei sicuro, aspetta.',
    actions: [
      {
        label: 'Sì, è passato',
        style: 'is-primary',
        onClick: () => {
          state.health.answers.injury = false;
          if (state.profile.canRun30 !== false) planTests();
          refresh();
          render();
          closeSheet();
          toast('Bene. Riparti con calma');
        },
      },
      { label: 'Non ancora', onClick: openSettings },
    ],
  });
}

export function openSettings() {
  const status = health();
  const certificate = state.set.certificate ? 'ce l’ho' : 'da fare';
  openSheet(`<h3>Impostazioni</h3>
    <div class="settings-list">
      ${row('profile', 'Profilo, obiettivo e giorni', 'modifica')}
      ${row('shoes', 'Scarpe', state.shoes.length || 'aggiungi')}
      ${row('garmin', 'Collega il Garmin', 'guida')}
      ${status.needsDoctor && !state.health.cleared ? row('cleared', 'Il medico mi ha dato l’ok', 'conferma') : ''}
      ${status.injured ? row('injury', 'Il dolore è passato', 'conferma') : ''}
      ${row('certificate', 'Certificato agonistico', certificate)}
      ${row('export', 'Salva un backup')}
      ${row('import', 'Ripristina un backup')}
      ${state.set.demo ? row('demo', 'Cancella i dati di esempio') : ''}
      ${row('wipe', 'Cancella tutti i dati')}
    </div>
    ${isInstalled() || globalThis.claude ? '' : '<p class="hint">Sull’iPhone: apri Tartan in Safari, tocca Condividi e poi “Aggiungi alla schermata Home”.</p>'}
    <p class="hint">I dati restano su questo telefono e non vengono inviati a nessuno. Fai un backup ogni tanto.</p>
    <p class="hint">Tartan dà indicazioni generali di allenamento: non è un medico e non fa diagnosi.</p>
    <p class="hint">Animazione di apertura: scarpe 3D “Running Shoes 01” di punkduck, <a href="https://creativecommons.org/licenses/by/3.0/deed.it" target="_blank" rel="noopener">licenza CC BY 3.0</a>, ricolorate.</p>
    <p class="app-version">TARTAN ${APP_VERSION}<br>${GROUP_MARK}</p>`);
  scrollSheetToTop();
  const actions = {
    profile: () => {
      closeSheet();
      editProfile();
    },
    shoes: openShoes,
    garmin: openGarminGuide,
    cleared: confirmCleared,
    injury: endInjury,
    certificate: () => {
      state.set.certificate = !state.set.certificate;
      save();
      render();
      openSettings();
    },
    export: exportBackup,
    import: pickBackup,
    demo: confirmEndDemo,
    wipe: confirmWipe,
  };
  onClick('[data-action]', ({ dataset }) => actions[dataset.action](), sheet());
}
