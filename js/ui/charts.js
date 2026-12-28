/**
 * Grafici disegnati in SVG, una sola serie ciascuno. Toccando (o passando col mouse)
 * compare il valore di quel punto nella riga sopra il grafico.
 */
import { escapeHtml } from '../utils/format.js';

const W = 340;
const H = 150;
const PAD = { top: 16, right: 8, bottom: 20, left: 8 };
const innerW = W - PAD.left - PAD.right;
const innerH = H - PAD.top - PAD.bottom;

const readout = (text) => `<div class="chart-readout" aria-live="polite">${escapeHtml(text)}</div>`;

/** Barra con la punta arrotondata, appoggiata alla linea di base. */
function barPath(x, y, width, height, radius = 4) {
  const r = Math.min(radius, width / 2, height);
  return `M${x} ${y + height}V${y + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${y + height}z`;
}

/**
 * @param {Array<{label: string, value: number, ghost?: number, current?: boolean, tip: string}>} items
 *   `ghost` è il previsto: un contorno neutro dietro la barra del fatto.
 */
export function barChart(items, { summary, label }) {
  const max = Math.max(1, ...items.map((i) => Math.max(i.value, i.ghost || 0)));
  const slot = innerW / items.length;
  const width = Math.min(22, slot - 6);
  const base = PAD.top + innerH;
  const bars = items.map((item, index) => {
    const x = PAD.left + slot * index + (slot - width) / 2;
    const height = (item.value / max) * innerH;
    const ghost = ((item.ghost || 0) / max) * innerH;
    const text = index % 2 === (items.length - 1) % 2 ? item.label : '';
    return `<g class="chart-slot" data-tip="${escapeHtml(item.tip)}">
      <rect class="chart-hit" x="${PAD.left + slot * index}" y="0" width="${slot}" height="${H}"/>
      ${ghost ? `<path class="chart-ghost" d="${barPath(x, base - ghost, width, ghost)}"/>` : ''}
      ${item.value ? `<path class="chart-bar" d="${barPath(x, base - Math.max(2, height), width, Math.max(2, height))}"/>` : ''}
      <text class="chart-axis${item.current ? ' is-current' : ''}" x="${x + width / 2}" y="${H - 5}">${text}</text>
    </g>`;
  });
  return `<figure class="chart">${readout(summary)}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(label)}">
      <line class="chart-base" x1="${PAD.left}" x2="${W - PAD.right}" y1="${base}" y2="${base}"/>
      ${bars.join('')}
    </svg></figure>`;
}

/**
 * Linea con area leggera sotto.
 * @param {Array<{x: number, y: number, tip: string}>} points
 * @param {object} options `invert`: in alto i valori più piccoli (il ritmo)
 */
export function lineChart(points, { summary, label, invert = false, ticks = [], markers = false }) {
  const usable = points.filter((p) => Number.isFinite(p.y));
  if (usable.length < 2) return '';
  const xs = usable.map((p) => p.x);
  const ys = usable.map((p) => p.y);
  const minX = Math.min(...xs);
  const spanX = Math.max(...xs) - minX || 1;
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  const margin = (maxY - minY) * 0.12 || 1;
  minY -= margin;
  maxY += margin;
  const px = (x) => PAD.left + ((x - minX) / spanX) * innerW;
  const py = (y) => {
    const share = (y - minY) / (maxY - minY);
    return PAD.top + (invert ? share : 1 - share) * innerH;
  };
  const line = usable.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`);
  const base = PAD.top + innerH;
  const area = `${line.join('')}L${px(xs.at(-1)).toFixed(1)} ${base}L${px(xs[0]).toFixed(1)} ${base}z`;
  const slots = usable.map((p, i) => {
    const left = i ? (px(usable[i - 1].x) + px(p.x)) / 2 : 0;
    const right = i < usable.length - 1 ? (px(p.x) + px(usable[i + 1].x)) / 2 : W;
    return `<g class="chart-slot" data-tip="${escapeHtml(p.tip)}">
      <rect class="chart-hit" x="${left}" y="0" width="${Math.max(0, right - left)}" height="${H}"/>
      <line class="chart-cross" x1="${px(p.x)}" x2="${px(p.x)}" y1="${PAD.top}" y2="${base}"/>
      <circle class="chart-dot${markers ? ' is-shown' : ''}" cx="${px(p.x)}" cy="${py(p.y)}" r="4"/>
    </g>`;
  });
  const axis = ticks.map(
    (tick, i) =>
      `<text class="chart-axis" style="text-anchor:${i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}" x="${px(tick.x)}" y="${H - 5}">${escapeHtml(tick.label)}</text>`,
  );
  return `<figure class="chart">${readout(summary)}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(label)}">
      <line class="chart-base" x1="${PAD.left}" x2="${W - PAD.right}" y1="${base}" y2="${base}"/>
      <path class="chart-area" d="${area}"/>
      <path class="chart-line" d="${line.join('')}"/>
      ${slots.join('')}${axis.join('')}
    </svg></figure>`;
}

/** Collega il tocco ai grafici dentro `root`. */
export function bindCharts(root) {
  for (const chart of root.querySelectorAll('.chart')) {
    const text = chart.querySelector('.chart-readout');
    const summary = text.textContent;
    const svg = chart.querySelector('svg');
    let active = null;
    const select = (slot) => {
      active?.classList.remove('is-active');
      active = slot;
      active?.classList.add('is-active');
      text.textContent = active ? active.dataset.tip : summary;
    };
    const fromEvent = (event) => {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const slot = target?.closest('.chart-slot');
      if (slot && svg.contains(slot)) select(slot);
    };
    svg.addEventListener('pointerdown', fromEvent);
    svg.addEventListener('pointermove', fromEvent);
    svg.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') select(null);
    });
  }
}
