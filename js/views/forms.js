/** Campi comuni ai moduli: fatica, dolore, scarpe. */
import { ICONS } from '../data/icons.js';
import { state } from '../state.js';
import { $, $$, markActive, onClick } from '../ui/dom.js';
import { escapeHtml } from '../utils/format.js';

/** Le condizioni che cambiano il giudizio su una corsa. */
const CONDITIONS = [
  ['hot', 'Caldo'],
  ['trail', 'Salite o sterrato'],
  ['treadmill', 'Tapis roulant'],
];

const PAIN_LEVELS = [
  { value: 0, label: 'Nessuno' },
  { value: 2, label: '1–3' },
  { value: 4, label: '4–5' },
  { value: 7, label: '6–10' },
];

export const field = (label, control, id) =>
  `<div class="form-field"><label class="field-label"${id ? ` for="${id}"` : ''}>${label}</label>${control}</div>`;

export const textInput = (
  id,
  { value = '', placeholder = '', mode = 'text', type = 'text' } = {},
) =>
  `<input id="${id}" type="${type}" inputmode="${mode}" autocomplete="off" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}">`;

export function feelingFields({ rpe = null, pain = null, conditions = [] } = {}) {
  const level = pain?.level ?? 0;
  const chosen = level >= 6 ? 7 : level >= 4 ? 4 : level > 0 ? 2 : 0;
  const rpeButtons = Array.from(
    { length: 10 },
    (_, i) =>
      `<button type="button" data-rpe="${i + 1}" class="${rpe === i + 1 ? 'is-active' : ''}">${i + 1}</button>`,
  ).join('');
  const painButtons = PAIN_LEVELS.map(
    (p) =>
      `<button type="button" data-pain="${p.value}" class="${chosen === p.value ? 'is-active' : ''}">${p.label}</button>`,
  ).join('');
  const check = (id, checked, text) =>
    `<button type="button" class="check-row" id="${id}" aria-pressed="${Boolean(checked)}"><span>${text}</span><i>${ICONS.check}</i></button>`;
  const conditionButtons = CONDITIONS.map(([id, label]) => {
    const on = conditions.includes(id);
    return `<button type="button" class="chip ${on ? 'is-active' : ''}" data-condition="${id}" aria-pressed="${on}">${label}</button>`;
  }).join('');
  return `
    ${field('Com’era (facoltativo)', `<div class="chips is-choice">${conditionButtons}</div>`)}
    ${field('Quanta fatica, da 1 a 10', `<div class="scale">${rpeButtons}</div><p class="hint">3 = facile, parli bene · 6 = impegnativa · 9 = quasi al limite</p>`)}
    ${field('Dolore', `<div class="segmented">${painButtons}</div>`)}
    <div id="pain-details" ${chosen ? '' : 'hidden'}>
      ${field('Dove', textInput('pain-where', { value: pain?.where || '', placeholder: 'Es. tibia destra' }), 'pain-where')}
      ${check('pain-gait', pain?.gait, 'Mi fa cambiare il modo di correre')}
      ${check('pain-rest', pain?.rest, 'Lo sento anche da fermo o di notte')}
    </div>`;
}

/** Collega i campi e restituisce una funzione che legge i valori scelti. */
export function bindFeeling(root, initial = {}) {
  let rpe = initial.rpe ?? null;
  let level = null;
  const conditions = new Set(initial.conditions || []);
  onClick(
    '[data-condition]',
    (button) => {
      const id = button.dataset.condition;
      if (conditions.has(id)) conditions.delete(id);
      else conditions.add(id);
      button.classList.toggle('is-active', conditions.has(id));
      button.setAttribute('aria-pressed', String(conditions.has(id)));
    },
    root,
  );
  onClick(
    '[data-rpe]',
    ({ dataset }) => {
      rpe = rpe === Number(dataset.rpe) ? null : Number(dataset.rpe);
      markActive('[data-rpe]', (data) => Number(data.rpe) === rpe, root);
    },
    root,
  );
  onClick(
    '[data-pain]',
    ({ dataset }) => {
      level = Number(dataset.pain);
      markActive('[data-pain]', (data) => Number(data.pain) === level, root);
      $('#pain-details', root).hidden = !level;
    },
    root,
  );
  onClick(
    '.check-row',
    (button) => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    },
    root,
  );
  const pressed = (id) => $(id, root)?.getAttribute('aria-pressed') === 'true';
  return () => {
    const chosen = level ?? initial.pain?.level ?? 0;
    return {
      rpe,
      conditions: [...conditions],
      pain: chosen
        ? {
            level: chosen,
            where: $('#pain-where', root)?.value.trim() || '',
            gait: pressed('#pain-gait'),
            rest: pressed('#pain-rest'),
          }
        : { level: 0 },
    };
  };
}

export function shoeField(selected) {
  if (!state.shoes.length) return '';
  const options = state.shoes
    .map(
      (s) =>
        `<option value="${s.id}" ${s.id === selected ? 'selected' : ''}>${escapeHtml(s.name)}</option>`,
    )
    .join('');
  return field(
    'Scarpe',
    `<select id="shoe"><option value="">Non segnate</option>${options}</select>`,
    'shoe',
  );
}

export const readShoe = (root) => $$('#shoe', root)[0]?.value || null;
