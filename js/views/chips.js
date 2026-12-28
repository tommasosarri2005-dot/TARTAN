/** Gruppi di pastiglie dentro una finestra: una scelta, o più d'una se il valore è un elenco. */
import { $$, onClick } from '../ui/dom.js';

const isOn = (current, value) =>
  Array.isArray(current) ? current.includes(value) : current === value;

/** @param {Array<[string, string]>} options coppie valore, etichetta */
export function chips(group, options, current) {
  const buttons = options.map(([value, label]) => {
    const on = isOn(current, value);
    return `<button type="button" class="chip ${on ? 'is-active' : ''}" data-group="${group}" data-value="${value}" aria-pressed="${on}">${label}</button>`;
  });
  return `<div class="chips is-choice" role="group">${buttons.join('')}</div>`;
}

/** Collega le pastiglie a `values`, che viene aggiornato a ogni tocco. */
export function bindChips(root, values) {
  onClick(
    '[data-group]',
    ({ dataset: { group, value } }) => {
      const current = values[group];
      if (!Array.isArray(current)) values[group] = value;
      else if (current.includes(value)) values[group] = current.filter((v) => v !== value);
      else values[group] = [...current, value];
      for (const other of $$(`[data-group="${group}"]`, root)) {
        const on = isOn(values[group], other.dataset.value);
        other.classList.toggle('is-active', on);
        other.setAttribute('aria-pressed', String(on));
      }
    },
    root,
  );
}
