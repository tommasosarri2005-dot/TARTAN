/** Segnalare un dolore e seguirlo fino al rientro. */
import {
  checkPain,
  findEpisode,
  openPain as openPains,
  removeEpisode,
  reportPain,
} from '../actions/health.js';
import { areaById, BODY_AREAS, guessArea } from '../data/body.js';
import { assessPain, LADDER, needsProfessional, PAIN_SIGNS } from '../domain/pain.js';
import { $, markActive, onClick } from '../ui/dom.js';
import { ICONS } from '../data/icons.js';
import { render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { addDays, today } from '../utils/dates.js';
import { bindChips, chips } from './chips.js';
import { field } from './forms.js';

const sheet = () => $('#sheet');

const TREND = [
  ['better', 'Meglio'],
  ['same', 'Uguale'],
  ['worse', 'Peggio'],
];

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const list = (items) => `<ul class="bullets">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;

function levelScale(level) {
  const buttons = Array.from(
    { length: 11 },
    (_, i) =>
      `<button type="button" data-level="${i}" class="${level === i ? 'is-active' : ''}">${i}</button>`,
  ).join('');
  return `<div class="scale is-pain">${buttons}</div>
    <p class="hint">0 = niente · 3 = fastidio · 5 = fa male ma cammino bene · 8 = fortissimo</p>`;
}

const signRows = () =>
  `<div class="check-list">${PAIN_SIGNS.map(
    (s) =>
      `<button type="button" class="check-row" data-sign="${s.key}" aria-pressed="false"><span>${s.text}</span><i>${ICONS.check}</i></button>`,
  ).join('')}</div>`;

/** La scala del rientro, con il gradino a cui sei. */
function ladder(step) {
  const rows = LADDER.map((rung, i) => {
    const state = i < step ? 'is-done' : i === step ? 'is-now' : '';
    return `<li class="${state}"><b>${rung.title}</b>${i === step ? `<p>${rung.text}</p>` : ''}</li>`;
  }).join('');
  return `<h4>Il rientro, un gradino alla volta</h4><ol class="ladder">${rows}</ol>
    <p class="hint">Si sale con un controllo senza peggioramenti, al massimo un gradino al giorno.</p>`;
}

function movement({ up, down, closed }) {
  if (closed) return '<p class="prose">Episodio chiuso. Bene: il piano torna normale.</p>';
  if (up) return '<p class="prose">Va meglio: sali di un gradino. Il piano è aggiornato.</p>';
  if (down) {
    return '<p class="prose">È peggiorato: torno indietro di un gradino. Il piano è aggiornato.</p>';
  }
  return '';
}

function showResult(report, outcome) {
  const { episode } = outcome;
  const area = areaById(episode.area);
  const result = assessPain({ ...report, area: episode.area });
  const open = !episode.closed;
  openSheet(`<h3>${capital(area.short)}</h3>
    <div class="verdict tone-${result.tone}"><b>${result.title}</b>
      ${result.reasons.length ? `<p>${result.reasons.join(' ')}</p>` : ''}</div>
    ${movement(outcome)}
    ${open && needsProfessional(episode, today()) ? '<div class="warning">Fatti vedere da un medico o da un fisioterapista: porta con te le date e i voti che hai segnato qui.</div>' : ''}
    <h4>Cosa fare adesso</h4>
    ${list(result.advice)}
    ${open && episode.step != null ? ladder(episode.step) : ''}
    ${open ? `<h4>Da sapere</h4><p class="prose">${area.often}</p><p class="prose">Puoi fare: ${area.keep}</p>` : ''}
    <p class="hint">Sono indicazioni generali, non una diagnosi.</p>
    <div class="sheet-actions">
      <button class="button is-primary" data-ok>Ho capito</button>
      <button class="button" data-wrong>Segnalato per errore: cancella</button>
    </div>`);
  scrollSheetToTop();
  onClick('[data-ok]', closeSheet, sheet());
  onClick(
    '[data-wrong]',
    () => {
      removeEpisode(episode.id);
      render();
      closeSheet();
      toast('Cancellato');
    },
    sheet(),
  );
}

function history(episode) {
  const rows = episode.log
    .slice(-5)
    .map((c) => `${c.date.slice(8)}/${c.date.slice(5, 7)}: ${c.level}/10`)
    .join(' · ');
  return `<p class="hint">Finora: ${rows}</p>`;
}

/**
 * @param {object} options `episodeId` per aggiornare un dolore aperto; `area` e `level`
 *   per partire già compilati (per esempio da una corsa appena salvata)
 */
export function openPain({ episodeId = null, area = null, level = null } = {}) {
  const episode = episodeId ? findEpisode(episodeId) : null;
  const values = { area: episode?.area || area || '', trend: 'same' };
  let chosen = level;
  const where = episode
    ? history(episode)
    : field(
        'Dove?',
        chips(
          'area',
          BODY_AREAS.map((a) => [a.id, capital(a.short)]),
          values.area,
        ),
      );
  openSheet(`<h3>${episode ? `Come va: ${areaById(episode.area).short}` : 'Segnala un dolore'}</h3>
    <div class="sheet-subtitle">${episode ? 'Rispondi per come è oggi.' : 'Due minuti, e adatto il piano.'}</div>
    ${where}
    ${field('Quanto fa male oggi?', levelScale(chosen))}
    ${field('Cosa noti', signRows())}
    ${episode ? field('Rispetto all’ultima volta', chips('trend', TREND, values.trend)) : ''}
    <p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="sheet-actions"><button class="button is-primary" data-save>Cosa devo fare?</button></div>`);
  scrollSheetToTop();
  const root = sheet();
  bindChips(root, values);
  onClick(
    '[data-level]',
    ({ dataset }) => {
      chosen = Number(dataset.level);
      markActive('[data-level]', (data) => Number(data.level) === chosen, root);
    },
    root,
  );
  const signs = new Set();
  onClick(
    '[data-sign]',
    (button) => {
      const key = button.dataset.sign;
      if (signs.has(key)) signs.delete(key);
      else signs.add(key);
      button.setAttribute('aria-pressed', String(signs.has(key)));
    },
    root,
  );
  onClick('[data-save]', () => submit(episode, values, chosen, signs), root);
}

function problemWith(episode, area, level, signs) {
  if (!area) return 'Scegli dove fa male';
  if (level == null) return 'Dai un voto da 0 a 10';
  if (!episode && level === 0 && !signs.size) {
    return 'Con 0 e nessun segnale non c’è nulla da segnare';
  }
  return null;
}

function submit(episode, values, level, signs) {
  const problem = problemWith(episode, values.area, level, signs);
  if (problem) {
    const box = $('#form-error', sheet());
    box.textContent = problem;
    box.hidden = false;
    box.scrollIntoView({ block: 'nearest' });
    return;
  }
  const report = {
    area: values.area,
    level,
    trend: values.trend,
    ...Object.fromEntries([...signs].map((key) => [key, true])),
  };
  const outcome = episode ? checkPain(episode.id, report) : reportPain(report);
  render();
  showResult(report, outcome);
}

/**
 * Dopo una corsa recente con un dolore serio propone di seguirlo.
 * @param {Function} otherwise che cosa mostrare se preferisci di no
 * @returns {boolean} `true` se ha fatto la domanda
 */
export function offerPainFollowUp(run, otherwise) {
  if (!(run.pain?.level >= 4) || run.date < addDays(today(), -3)) return false;
  const guess = guessArea(run.pain.where);
  const area = guess === 'other' ? null : guess;
  const open = openPains().find((e) => e.area === area && !e.closed);
  // Già aggiornato dopo quella corsa: non serve richiederlo.
  if (open && open.log.at(-1).date >= run.date) return false;
  askSheet({
    title: 'Seguiamo quel dolore?',
    text: 'Rispondi a tre domande: decido se alleggerire o fermarti, e preparo il rientro.',
    actions: [
      {
        label: 'Sì, vediamo',
        style: 'is-primary',
        onClick: () => openPain({ episodeId: open?.id, area, level: run.pain.level }),
      },
      { label: 'Non adesso', onClick: otherwise },
    ],
  });
  return true;
}
