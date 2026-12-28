/** A che punto sei: volume, lungo, previsione sulla mezza, primati. */
import { currentProfile, fitness, paceContext, prediction, shoeKm } from '../app.js';
import { HALF_KM } from '../config.js';
import { easyShare, longestKm, records, totals, weeklySeries } from '../domain/stats.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { barChart, bindCharts, lineChart } from '../ui/charts.js';
import { showPage } from '../ui/router.js';
import { addDays, fromIso, today } from '../utils/dates.js';
import {
  escapeHtml,
  formatDate,
  formatDuration,
  formatHours,
  formatKm,
  formatPace,
  formatDayMonth,
  monthName,
} from '../utils/format.js';
import { emptyState, pageHeader, recapSection, runRow } from './common.js';
import { openRun } from './run.js';

let showAll = false;

const metric = (value, label) =>
  `<div class="metric"><b class="numeric">${value}</b><span>${label}</span></div>`;

function hero(now) {
  const first = `${now.slice(0, 7)}-01`;
  const month = totals(state.runs, first, now);
  const year = totals(state.runs, `${now.slice(0, 4)}-01-01`, now);
  const all = totals(state.runs);
  const last4 = totals(state.runs, addDays(now, -27), now);
  return `<section class="card stat-hero">
    <div class="stat-main"><b class="numeric">${formatKm(month.km)}</b><span>km a ${monthName(fromIso(now).getMonth()).toLowerCase()}</span></div>
    <div class="metrics">
      ${metric(formatKm(last4.km / 4), 'km a settimana')}
      ${metric(last4.km ? formatPace(last4.sec / last4.km) : '–', 'ritmo medio')}
      ${metric(month.count, month.count === 1 ? 'corsa nel mese' : 'corse nel mese')}
      ${metric(formatKm(year.km, 0), 'km nell’anno')}
      ${metric(formatKm(all.km, 0), 'km totali')}
      ${metric(formatHours(all.sec), 'di corsa')}
    </div>
  </section>`;
}

function weekly(now) {
  const series = weeklySeries(state.runs, state.plan, now, 10);
  const current = series.at(-1);
  const volume = barChart(
    series.map((w) => ({
      label: formatDayMonth(w.start),
      value: w.km,
      ghost: w.planned,
      current: w.current,
      tip: `Settimana del ${formatDayMonth(w.start)}: ${formatKm(w.km)} km${w.planned ? ` su ${formatKm(w.planned, 0)} previsti` : ''}`,
    })),
    {
      label: 'Chilometri per settimana',
      summary: `Questa settimana ${formatKm(current.km)} km${current.planned ? ` su ${formatKm(current.planned, 0)}` : ''}`,
    },
  );
  const longs = barChart(
    series.map((w) => ({
      label: formatDayMonth(w.start),
      value: w.longest,
      current: w.current,
      tip: `Settimana del ${formatDayMonth(w.start)}: corsa più lunga ${formatKm(w.longest)} km`,
    })),
    {
      label: 'Corsa più lunga di ogni settimana',
      summary: `Più lunga delle ultime 10 settimane: ${formatKm(Math.max(...series.map((w) => w.longest)))} km su ${formatKm(HALF_KM)}`,
    },
  );
  return `<div class="section-title">Chilometri a settimana</div>
    <div class="card">${volume}${state.plan ? '<p class="hint">Il contorno è il previsto dal piano.</p>' : ''}</div>
    <div class="section-title">Il lungo</div>
    <div class="card">${longs}</div>`;
}

function predictionCard() {
  const range = prediction();
  if (!range) {
    return `<div class="section-title">Previsione sulla mezza</div>
      <div class="card muted">Per stimare il tempo serve una prova al massimo: il test dei 12 minuti o una gara. La trovi in Schede → Ritmi.</div>`;
  }
  const profile = currentProfile();
  const goal = state.profile.goal;
  const history = state.tests.history;
  const chart = lineChart(
    history.map((entry, i) => ({
      x: i,
      y: entry.index,
      tip: `${formatDate(entry.date)}: indice di forma ${formatKm(entry.index)}`,
    })),
    {
      label: 'Indice di forma nel tempo',
      summary: `Indice di forma ${formatKm(fitness().index)}`,
      markers: true,
    },
  );
  const why = range.needsEndurance
    ? `È la stima di un corridore che ha le gambe per la distanza. Con ${formatKm(profile.longestKm)} km di uscita più lunga e ${formatKm(profile.weeklyKm, 0)} km a settimana conta la parte alta.`
    : 'Vale con il lungo completato, buona forma il giorno della gara e percorso piatto.';
  const target =
    goal?.aim === 'time'
      ? `<p class="prose">Il tuo obiettivo è ${formatDuration(goal.targetSeconds)}: ${
          goal.targetSeconds >= range.central - 60
            ? 'è dentro quello che i dati dicono oggi.'
            : goal.targetSeconds >= range.low - 90
              ? 'è al limite alto: possibile se la preparazione fila liscia.'
              : 'oggi è fuori portata. Riguardiamolo al prossimo test.'
        }</p>`
      : '';
  return `<div class="section-title">Previsione sulla mezza</div>
    <div class="card">
      <div class="prediction"><b class="numeric">${formatHours(range.low)} – ${formatHours(range.high)}</b><span>${formatPace(range.low / HALF_KM)} – ${formatPace(range.high / HALF_KM)} al km, tempo in ore e minuti</span></div>
      <p class="prose">${why}</p>
      ${target}
      ${chart}
    </div>`;
}

function recordsCard() {
  const items = records(state.runs)
    .map((r) =>
      r.sec
        ? `<button class="record" data-run="${r.id}"><span>${r.label}</span><b class="numeric">${formatDuration(r.sec)}</b><small>${formatPace(r.sec / r.km)} /km · ${formatDayMonth(r.date)}</small></button>`
        : `<div class="record is-empty"><span>${r.label}</span><b>–</b><small>da correre</small></div>`,
    )
    .join('');
  return `<div class="section-title">Primati</div><div class="records">${items}</div>`;
}

function easyCard(now) {
  const recent = state.runs.filter((run) => run.date >= addDays(now, -27));
  const share = easyShare(recent, paceContext().zones);
  if (share == null) return '';
  const verdict =
    share >= 75
      ? 'Bene: la maggior parte del tempo è facile, ed è quello che ti permette di reggere le sedute dure.'
      : share >= 60
        ? 'Un po’ troppo svelto nelle giornate facili: rallenta lì, non nelle ripetute.'
        : 'Stai correndo quasi tutto forte. È il modo più comune per arrivare stanchi e farsi male.';
  return `<div class="section-title">Quanto corri facile</div>
    <div class="card">
      <div class="meter-head"><b class="numeric">${share}%</b><span>del tempo nelle ultime 4 settimane · riferimento 80%</span></div>
      <div class="meter"><i style="width:${share}%"></i><s style="left:80%"></s></div>
      <p class="prose">${verdict}</p>
    </div>`;
}

function shoesCard() {
  if (!state.shoes.length) return '';
  const rows = state.shoes
    .map((shoe) => {
      const km = shoeKm(shoe);
      const share = Math.min(100, (km / 700) * 100);
      return `<div class="shoe ${km >= 600 ? 'is-old' : ''}">
        <div><b>${escapeHtml(shoe.name)}</b><span class="numeric">${formatKm(km, 0)} km</span></div>
        <div class="meter"><i style="width:${share}%"></i></div>
        ${km >= 600 ? '<p class="hint">Oltre 600 km: controlla suola e ammortizzazione, e affianca un paio nuovo prima della gara.</p>' : ''}
      </div>`;
    })
    .join('');
  return `<div class="section-title">Scarpe</div><div class="card">${rows}</div>`;
}

function runList() {
  const runs = [...state.runs].reverse();
  const shown = showAll ? runs : runs.slice(0, 8);
  return `<div class="section-title">Tutte le corse</div>
    <div class="card run-list">${shown.map(runRow).join('')}</div>
    ${runs.length > shown.length ? `<button class="button" data-all>Mostra tutte (${runs.length})</button>` : ''}`;
}

export const statisticsView = {
  reset() {
    showAll = false;
  },

  render() {
    const now = today();
    const empty = !state.runs.length;
    showPage(`<div class="view statistics">
      ${pageHeader('Statistiche', empty ? 'Si riempiono correndo' : `Uscita più lunga recente: ${formatKm(longestKm(state.runs, addDays(now, -42)))} km`)}
      ${
        empty
          ? `${emptyState('Ancora nessuna corsa', 'Aggiungine una dalla prima pagina: anche una vecchia, presa dal file di Garmin.')}${predictionCard()}`
          : `${hero(now)}${recapSection(now)}${weekly(now)}${predictionCard()}${recordsCard()}${easyCard(now)}${shoesCard()}${runList()}`
      }
    </div>`);
    const view = $('#app .view');
    bindCharts(view);
    onClick('[data-run]', ({ dataset }) => openRun(dataset.run), view);
    onClick(
      '[data-all]',
      () => {
        showAll = true;
        statisticsView.render();
      },
      view,
    );
  },
};
