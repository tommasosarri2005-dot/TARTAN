/** Il dettaglio di una corsa: il giudizio del coach, poi i numeri. */
import { removeRun, updateRun } from '../app.js';
import { getTrack } from '../db.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { bindCharts, lineChart } from '../ui/charts.js';
import { routeMap } from '../ui/graphics.js';
import { render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import {
  escapeHtml,
  formatDuration,
  formatKm,
  formatLongDay,
  formatPace,
} from '../utils/format.js';
import { coachBox, reviewOf } from './common.js';
import { bindFeeling, feelingFields, readShoe, shoeField } from './forms.js';
import { offerPainFollowUp } from './pain.js';

const sheet = () => $('#sheet');

function splitsTable(run) {
  if (!run.splits?.length) return '';
  const paces = run.splits.map((s) => s.sec / s.km);
  const [fast, slow] = [Math.min(...paces), Math.max(...paces)];
  const rows = run.splits
    .map((split, i) => {
      const pace = paces[i];
      // La barra più lunga è il km più veloce.
      const share = slow > fast ? 45 + ((slow - pace) / (slow - fast)) * 55 : 100;
      const label = split.km > 0.95 ? i + 1 : formatKm(i + split.km, 2);
      return `<tr><th scope="row">${label}</th>
        <td class="bar"><i style="width:${share.toFixed(0)}%"></i></td>
        <td class="numeric">${formatPace(pace)}</td>
        <td class="numeric">${split.hr || '–'}</td></tr>`;
    })
    .join('');
  return `<h4>Chilometro per chilometro</h4>
    <table class="splits"><thead><tr><th scope="col">Km</th><th></th><th scope="col">Ritmo</th><th scope="col">Cuore</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function lapsTable(run) {
  if (!run.laps || run.laps.length < 2) return '';
  const rows = run.laps
    .map(
      (lap, i) =>
        `<tr><th scope="row">${i + 1}</th><td class="numeric">${formatKm(lap.m / 1000, 2)} km</td><td class="numeric">${formatDuration(lap.sec)}</td><td class="numeric">${formatPace((lap.sec / lap.m) * 1000)}</td><td class="numeric">${lap.hr || '–'}</td></tr>`,
    )
    .join('');
  return `<details class="help"><summary>Giri dell’orologio (${run.laps.length})</summary>
    <table class="splits is-laps"><thead><tr><th scope="col">Giro</th><th scope="col">Distanza</th><th scope="col">Tempo</th><th scope="col">Ritmo</th><th scope="col">Cuore</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}

/** Ritmo, cuore e quota lungo la distanza. */
function profiles(run, track) {
  if (!track || track.d.length < 30) return '';
  const total = track.d.at(-1);
  const bucket = Math.max(100, Math.round(total / 60));
  const samples = [];
  let from = 0;
  for (let i = 1; i < track.d.length; i++) {
    if (track.d[i] - track.d[from] < bucket && i < track.d.length - 1) continue;
    const meters = track.d[i] - track.d[from];
    const seconds = track.t[i] - track.t[from];
    const beats = track.hr.slice(from, i + 1).filter(Boolean);
    if (meters > bucket / 3 && seconds > 0) {
      samples.push({
        x: (track.d[i] + track.d[from]) / 2,
        pace: (seconds / meters) * 1000,
        hr: beats.length ? beats.reduce((a, b) => a + b, 0) / beats.length : null,
        alt: track.alt[i],
      });
    }
    from = i;
  }
  const ticks = [
    { x: samples[0]?.x, label: '0 km' },
    { x: samples.at(-1)?.x, label: `${formatKm(total / 1000)} km` },
  ];
  const at = (s) => `Al km ${formatKm(s.x / 1000)}`;
  const chart = (title, key, options, text, summary) => {
    const points = samples
      .filter((s) => s[key] != null)
      .map((s) => ({ x: s.x, y: s[key], tip: `${at(s)}: ${text(s[key])}` }));
    const svg = lineChart(points, { ...options, label: title, summary, ticks });
    return svg ? `<h4>${title}</h4>${svg}` : '';
  };
  return [
    chart(
      'Ritmo',
      'pace',
      { invert: true },
      (v) => `${formatPace(v)} /km`,
      `Media ${formatPace(run.sec / run.km)} /km · in alto = più veloce`,
    ),
    chart(
      'Frequenza cardiaca',
      'hr',
      {},
      (v) => `${Math.round(v)} battiti`,
      run.hr ? `Media ${run.hr}${run.hrMax ? ` · massima ${run.hrMax}` : ''}` : 'Battiti al minuto',
    ),
    chart(
      'Quota',
      'alt',
      {},
      (v) => `${Math.round(v)} m`,
      run.ascent != null ? `Dislivello positivo ${run.ascent} m` : 'Metri sul livello del mare',
    ),
  ].join('');
}

function confirmDelete(run) {
  askSheet({
    title: 'Elimino la corsa?',
    text: `${formatKm(run.km, 2)} km di ${formatLongDay(run.date)}. Non si può annullare.`,
    actions: [
      {
        label: 'Elimina',
        style: 'is-danger',
        onClick: async () => {
          await removeRun(run.id);
          render();
          closeSheet();
          toast('Corsa eliminata');
        },
      },
      { label: 'Annulla', onClick: () => openRun(run.id) },
    ],
  });
}

function openEdit(run) {
  openSheet(`<h3>Com’è andata</h3>
    <div class="sheet-subtitle">${formatLongDay(run.date)}</div>
    ${feelingFields(run)}
    ${shoeField(run.shoeId)}
    <div class="sheet-actions"><button class="button is-primary" data-save>Salva</button></div>`);
  scrollSheetToTop();
  const read = bindFeeling(sheet(), run);
  onClick(
    '[data-save]',
    () => {
      updateRun(run.id, { ...read(), shoeId: readShoe(sheet()) });
      render();
      if (!offerPainFollowUp(run, () => openRun(run.id))) openRun(run.id);
    },
    sheet(),
  );
}

export async function openRun(id) {
  const run = state.runs.find((r) => r.id === id);
  if (!run) return;
  const track = run.hasTrack ? await getTrack(id) : null;
  const review = reviewOf(run);
  const shoe = state.shoes.find((s) => s.id === run.shoeId);
  openSheet(`<div class="run-sheet">
    <div class="sheet-date">${formatLongDay(run.date)}</div>
    <h3>${review.title}</h3>
    <div class="facts is-big">
      <div><b class="numeric">${formatKm(run.km, 2)}</b><span>km</span></div>
      <div><b class="numeric">${formatDuration(run.sec)}</b><span>tempo</span></div>
      <div><b class="numeric">${formatPace(run.sec / run.km)}</b><span>al km</span></div>
    </div>
    <div class="facts">
      <div><b class="numeric">${run.hr || '–'}</b><span>cuore medio</span></div>
      <div><b class="numeric">${run.rpe || '–'}</b><span>fatica /10</span></div>
      <div><b class="numeric">${run.ascent ?? '–'}</b><span>dislivello m</span></div>
    </div>
    ${coachBox(review)}
    ${run.notes ? `<p class="prose">${escapeHtml(run.notes)}</p>` : ''}
    <button class="link-row" data-edit>Fatica, dolore, scarpe<span>${shoe ? escapeHtml(shoe.name) : 'modifica'}</span></button>
    ${track ? routeMap(track) : ''}
    ${profiles(run, track)}
    ${splitsTable(run)}
    ${lapsTable(run)}
    <div class="sheet-actions"><button class="button is-danger" data-delete>Elimina la corsa</button></div>
  </div>`);
  scrollSheetToTop();
  bindCharts(sheet());
  onClick('[data-edit]', () => openEdit(run), sheet());
  onClick('[data-delete]', () => confirmDelete(run), sheet());
}
