/** Il piano gara: ritmi, passaggi, gel, colazione, borraccia e cose da non dimenticare. */
import { paceContext, prediction } from '../app.js';
import { ICONS } from '../data/icons.js';
import {
  breakfastCarbs,
  CHECKLIST,
  gels,
  pacing,
  passages,
  sweatRate,
  targetTime,
  WEATHER,
} from '../domain/race.js';
import { save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { formatDate, formatDuration, formatKm, formatPace, parseDecimal } from '../utils/format.js';
import { field, textInput } from './forms.js';
import { openAsk } from './ask.js';

const sheet = () => $('#sheet');

let weather = 'cool';

function paceRows(plan) {
  return plan.segments
    .map(
      (s) =>
        `<li><span>${s.label}<small>${s.how}</small></span><b class="numeric">${formatPace(s.pace)} /km</b></li>`,
    )
    .join('');
}

const passageRows = (plan) =>
  passages(plan.segments)
    .map(
      (p) =>
        `<div><dt>${p.km > 21 ? 'Arrivo' : `${p.km} km`}</dt><dd class="numeric">${formatDuration(p.seconds)}</dd></div>`,
    )
    .join('');

function fuelBlock(plan) {
  const times = gels(plan.segments, plan.total);
  if (!times.length) {
    return '<p class="prose">Sotto i 75 minuti non serve mangiare: qualche sorso se hai sete.</p>';
  }
  const rows = times
    .map(
      (g, i) =>
        `<li><span>Gel ${i + 1}</span><b class="numeric">minuto ${g.min}, circa km ${formatKm(g.km)}</b></li>`,
    )
    .join('');
  return `<ul class="sets">${rows}</ul>
    <p class="hint">Un gel ha di solito 20–25 g di carboidrati. Usa solo quelli provati nei lunghi, con un sorso d’acqua.</p>`;
}

function breakfastBlock() {
  const carbs = breakfastCarbs(state.profile.weight);
  if (!carbs) {
    return '<p class="prose">Tre ore prima, carboidrati facili che hai già provato. Se scrivi il peso nel profilo ti do una quantità indicativa.</p>';
  }
  return `<p class="prose">Tre ore prima, <b>circa ${carbs} g di carboidrati</b>. Per orientarti: una fetta di pane con miele o marmellata ne ha circa 25, una banana 25, un bicchiere di succo 20, 50 g di fiocchi d’avena 30.</p>
    <p class="hint">Se nei lunghi mangi meno e ti trovi bene, non raddoppiare proprio il giorno della gara.</p>`;
}

function drinkBlock() {
  const rate = state.sweatRate;
  const known = rate
    ? `<p class="prose">Sudi circa <b>${formatKm(rate)} litri l’ora</b>: in gara bevi secondo la sete e non oltre quella quantità.</p>`
    : '<p class="prose">A ogni ristoro pochi sorsi se hai sete. Bere molto più di quanto sudi è pericoloso quanto bere poco.</p>';
  return `${known}
    <details class="help"><summary>Misura quanto sudi</summary>
      <p>Pesati senza vestiti prima e dopo una corsa di almeno mezz’ora, con un clima simile alla gara.</p>
      <div class="form-grid is-two">
        ${field('Peso prima (kg)', textInput('sweat-before', { mode: 'decimal', placeholder: '70,0' }), 'sweat-before')}
        ${field('Peso dopo (kg)', textInput('sweat-after', { mode: 'decimal', placeholder: '69,2' }), 'sweat-after')}
        ${field('Bevuto (litri)', textInput('sweat-drunk', { mode: 'decimal', placeholder: '0,3' }), 'sweat-drunk')}
        ${field('Minuti di corsa', textInput('sweat-min', { mode: 'numeric', placeholder: '60' }), 'sweat-min')}
      </div>
      <p class="form-error" id="sweat-error" role="alert" hidden>Controlla i numeri: pesi in kg, corsa da 30 a 240 minuti.</p>
      <button class="small-button" data-sweat>Calcola</button>
    </details>`;
}

const checklist = (date) =>
  CHECKLIST.map(
    (group) =>
      `<h4>${group.when}</h4><div class="check-list">${group.items
        .map(
          (i) =>
            `<button class="check-row" data-check="${i.id}" aria-pressed="${Boolean(state.raceChecks[`${date}:${i.id}`])}"><span>${i.text}</span><i>${ICONS.check}</i></button>`,
        )
        .join('')}</div>`,
  ).join('');

/** Quando l'obiettivo è molto oltre le prove si può scegliere, sapendo cosa si sta scegliendo. */
function goalChoice(target) {
  if (!target.tooFast || !target.realistic) return '';
  const chips = [
    ['', `Realistico ${formatDuration(target.realistic)}`, !target.fromGoal],
    ['1', `Obiettivo ${formatDuration(target.goalSeconds)}`, target.fromGoal],
  ]
    .map(
      ([value, label, active]) =>
        `<button data-use-goal="${value}" class="${active ? 'is-active' : ''}">${label}</button>`,
    )
    .join('');
  return `<div class="warning is-note">Il tuo obiettivo è circa ${target.tooFast} minuti più veloce di quello che dicono le tue prove. Partire a quel ritmo è il modo più comune di crollare negli ultimi chilometri.</div>
    <div class="segmented">${chips}</div>`;
}

/** Gli avvisi che contano più dei ritmi. */
const raceWarnings = () =>
  state.plan?.raceRisk
    ? '<div class="warning is-note">Sei fermo da più di tre settimane (secondo le corse nell’app): non inseguire un tempo. Alterna corsa e cammino, o rimanda.</div>'
    : '';

function paceSection(target) {
  const plan = pacing(target.seconds, weather);
  const chips = WEATHER.map(
    (w) =>
      `<button data-weather="${w.key}" class="${weather === w.key ? 'is-active' : ''}">${w.label}</button>`,
  ).join('');
  const chosen = WEATHER.find((w) => w.key === weather);
  return `<p class="prose">${target.fromGoal ? 'Il tuo obiettivo' : 'Il ritmo per cui ti alleni'}: <b class="numeric">${formatDuration(target.seconds)}</b>${chosen.slow ? `, con ${chosen.label.toLowerCase()} diventa <b class="numeric">${formatDuration(plan.total)}</b>` : ''}.</p>
    ${goalChoice(target)}
    <h4>Che tempo farà</h4>
    <div class="segmented">${chips}</div>
    <p class="hint">${chosen.label}: ${chosen.range}. La correzione è indicativa.</p>
    <h4>I ritmi</h4>
    <ul class="sets">${paceRows(plan)}</ul>
    <h4>I passaggi</h4>
    <dl class="summary">${passageRows(plan)}</dl>
    <h4>Gel</h4>
    ${fuelBlock(plan)}`;
}

function content() {
  const date = state.plan?.raceDate || state.profile.goal?.date;
  const target = targetTime({
    goal: state.profile.goal,
    prediction: prediction(),
    zone: paceContext().zones?.mezza,
    useGoal: Boolean(state.set.raceUseGoal),
  });
  return `<div class="session-sheet kind-race">
    ${date ? `<div class="sheet-date">${formatDate(date)}</div>` : ''}
    <h3>Piano gara</h3>
    <div class="sheet-subtitle">Mezza maratona, 21,097 km.</div>
    ${raceWarnings()}
    ${target ? paceSection(target) : '<div class="warning is-note">Per calcolare i ritmi mi serve un test al massimo, un tempo recente oppure un tempo obiettivo.</div>'}
    <h4>Colazione</h4>
    ${breakfastBlock()}
    <h4>Bere</h4>
    ${drinkBlock()}
    <h4>Prima del via</h4>
    <p class="prose">10 minuti di corsetta e 2–3 allunghi. Se conti di metterci più di due ore ne bastano 5: i primi chilometri fanno da riscaldamento.</p>
    ${checklist(date)}
    <h4>Se qualcosa va storto</h4>
    <button class="link-row" data-ask>Muro, partenza forte, ritiro<span>chiedi al coach</span></button>
    <p class="footnote">Sono indicazioni generali. Se quel giorno hai febbre, dolore o non ti senti bene, non partire.</p>
  </div>`;
}

/** Ridisegna senza perdere il punto in cui si stava leggendo. */
function redraw() {
  const top = sheet().scrollTop;
  show();
  sheet().scrollTop = top;
}

function computeSweat() {
  const value = (id) => parseDecimal($(id, sheet()).value.trim());
  const rate = sweatRate({
    before: value('#sweat-before'),
    after: value('#sweat-after'),
    drunk: value('#sweat-drunk') || 0,
    minutes: value('#sweat-min'),
  });
  if (rate == null) {
    $('#sweat-error', sheet()).hidden = false;
    return;
  }
  state.sweatRate = rate;
  save();
  redraw();
}

function show() {
  openSheet(content());
  onClick(
    '[data-weather]',
    ({ dataset }) => {
      weather = dataset.weather;
      redraw();
    },
    sheet(),
  );
  onClick(
    '[data-check]',
    (button) => {
      const key = `${state.plan?.raceDate || state.profile.goal?.date}:${button.dataset.check}`;
      if (state.raceChecks[key]) delete state.raceChecks[key];
      else state.raceChecks[key] = true;
      button.setAttribute('aria-pressed', String(Boolean(state.raceChecks[key])));
      save();
    },
    sheet(),
  );
  onClick('[data-sweat]', computeSweat, sheet());
  onClick('[data-ask]', () => openAsk({ category: 'race' }), sheet());
  onClick(
    '[data-use-goal]',
    ({ dataset }) => {
      state.set.raceUseGoal = Boolean(dataset.useGoal);
      save();
      redraw();
    },
    sheet(),
  );
}

export function openRacePlan() {
  show();
  scrollSheetToTop();
}
