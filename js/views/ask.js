/** "Chiedi al coach": cerca la tua situazione e leggi che cosa fare. */
import { todaySession } from '../app.js';
import { CATEGORIES, LIBRARY, searchLibrary } from '../data/library.js';
import { ICONS } from '../data/icons.js';
import { $, onClick } from '../ui/dom.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { escapeHtml } from '../utils/format.js';
import { openBlocks, openTune } from './agenda.js';
import { openCheckin } from './checkin.js';
import { openGarminGuide } from './garmin.js';
import { openIllness } from './illness.js';
import { editProfile } from './onboarding.js';
import { openPain } from './pain.js';
import { openRacePlan } from './raceplan.js';

const sheet = () => $('#sheet');

const LEVELS = {
  ok: { tone: 'good', label: 'Normale amministrazione' },
  care: { tone: 'warn', label: 'Con attenzione' },
  stop: { tone: 'bad', label: 'Fermati' },
};

const ACTIONS = {
  checkin: ['Come stai oggi?', () => openCheckin(todaySession()?.id)],
  pain: ['Segnala il dolore', () => openPain()],
  illness: ['Segna che non stai bene', () => openIllness()],
  block: ['Segna i giorni', () => openBlocks()],
  tune: ['Aggiungi la gara', () => openTune()],
  goal: ['Cambia l’obiettivo', () => editProfile('goal')],
  sports: ['Segna i giorni di sport', () => editProfile('week')],
  raceplan: ['Apri il piano gara', () => openRacePlan()],
  garmin: ['Guida Garmin', () => openGarminGuide()],
};

const rows = (entries) =>
  entries
    .map(
      (e) =>
        `<button class="link-row ask-row level-${e.level}" data-entry="${e.id}"><span>${e.question}</span><span>${ICONS.chevron}</span></button>`,
    )
    .join('');

/** L'elenco sotto la ricerca: i risultati, oppure la categoria scelta. */
function listing(view) {
  if (view.query.trim()) {
    const found = searchLibrary(view.query).slice(0, 12);
    return found.length
      ? rows(found)
      : '<div class="card muted">Non trovo niente. Prova con una parola sola, per esempio “ginocchio” o “caldo”.</div>';
  }
  return rows(LIBRARY.filter((e) => e.cat === view.category));
}

function showList(view) {
  const tabs = CATEGORIES.map(
    (c) =>
      `<button type="button" class="chip ${c.id === view.category ? 'is-active' : ''}" data-cat="${c.id}">${c.name}</button>`,
  ).join('');
  openSheet(`<h3>Chiedi al coach</h3>
    <div class="sheet-subtitle">${LIBRARY.length} situazioni vere, con cosa fare.</div>
    <input type="search" id="ask-query" class="search" placeholder="Es. crampo, caldo, ginocchio" value="${escapeHtml(view.query)}" aria-label="Cerca" autocomplete="off">
    <div class="chips is-choice">${tabs}</div>
    <div class="settings-list" id="ask-list">${listing(view)}</div>`);
  scrollSheetToTop();
  const root = sheet();
  const bindEntries = () =>
    onClick('[data-entry]', ({ dataset }) => showEntry(dataset.entry, view), root);
  bindEntries();
  onClick('[data-cat]', ({ dataset }) => showList({ category: dataset.cat, query: '' }), root);
  $('#ask-query', root).oninput = (event) => {
    view.query = event.target.value;
    $('#ask-list', root).innerHTML = listing(view);
    bindEntries();
  };
}

function showEntry(id, view) {
  const entry = LIBRARY.find((e) => e.id === id);
  const level = LEVELS[entry.level];
  const action = ACTIONS[entry.act];
  openSheet(`<h3>${entry.question}</h3>
    <div class="verdict tone-${level.tone}"><b>${level.label}</b></div>
    ${entry.answer.map((text) => `<p class="prose">${text}</p>`).join('')}
    <div class="sheet-actions">
      ${action ? `<button class="button is-primary" data-act>${action[0]}</button>` : ''}
      <button class="button" data-back>Altre domande</button>
    </div>
    <p class="hint">Indicazioni generali: non sostituiscono un medico.</p>`);
  scrollSheetToTop();
  onClick('[data-back]', () => showList(view), sheet());
  if (action) onClick('[data-act]', action[1], sheet());
}

export const openAsk = ({ category = CATEGORIES[0].id } = {}) => showList({ category, query: '' });
