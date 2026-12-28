/** Schede: il piano settimana per settimana, i ritmi, il catalogo degli allenamenti, la guida. */
import {
  buildPlan,
  currentProfile,
  finishRunWalk,
  fitness,
  paceContext,
  prediction,
} from '../app.js';
import { GUIDE } from '../data/guide.js';
import { ICONS } from '../data/icons.js';
import { heartZones, ZONES } from '../domain/fitness.js';
import { weekFocus } from '../domain/focus.js';
import { PHASES, weekKm } from '../domain/plan.js';
import { STRENGTH_RULES, STRENGTH_STAGES } from '../domain/strength.js';
import { buildWorkout, STOP_RULE, WORKOUTS } from '../domain/workouts.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render, showPage } from '../ui/router.js';
import { askSheet, closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { addDays, daysBetween, today, weekStart } from '../utils/dates.js';
import {
  escapeHtml,
  formatDate,
  formatDay,
  formatDuration,
  formatHours,
  formatKm,
  formatPace,
  formatPaceRange,
  formatShort,
} from '../utils/format.js';
import { emptyState, iconFor, kindOf, pageHeader, sessionRow } from './common.js';
import { editProfile } from './onboarding.js';
import { openRacePlan } from './raceplan.js';
import { openSession } from './session.js';
import { openTestResult } from './test-result.js';

const SECTIONS = [
  { key: 'plan', label: 'Piano' },
  { key: 'paces', label: 'Ritmi' },
  { key: 'library', label: 'Allenamenti' },
  { key: 'guide', label: 'Guida' },
];

let section = 'plan';
let openWeek = null;

/* ---------- Piano ---------- */

function goalSummary(plan) {
  const goal = state.profile.goal;
  const range = prediction();
  const aim =
    goal?.aim === 'time' ? `in ${formatDuration(goal.targetSeconds)}` : 'arrivare bene in fondo';
  return `<div class="card goal-summary">
    <div class="goal-title"><b>Mezza maratona</b><span>${goal?.date ? formatDate(goal.date) : 'data da scegliere'}</span></div>
    <dl>
      <div><dt>Obiettivo</dt><dd>${aim}</dd></div>
      ${range ? `<div><dt>${range.needsEndurance ? 'Stima a preparazione fatta' : 'Stima di oggi'}</dt><dd class="numeric">${formatHours(range.low)} – ${formatHours(range.high)}</dd></div>` : ''}
      ${plan?.peakKm ? `<div><dt>Lungo massimo</dt><dd class="numeric">${formatKm(plan.peakKm)} km</dd></div>` : ''}
    </dl>
    <button class="small-button" data-goal>Cambia obiettivo</button>
  </div>`;
}

function weekCard(week, now, total) {
  const start = week.start;
  const current = start === weekStart(now);
  const past = addDays(start, 6) < now;
  const isOpen = openWeek === start;
  const done = week.sessions.filter((s) => s.status === 'done').length;
  const long = week.sessions.reduce(
    (max, s) =>
      ['long', 'long_prog', 'long_race', 'race'].includes(s.type) ? Math.max(max, s.km) : max,
    0,
  );
  const dots = week.sessions
    .map((s) => `<i class="kind-${kindOf(s.type)} is-${s.status || 'todo'}"></i>`)
    .join('');
  let title = 'Settimana di avvio';
  if (week.number) title = `Settimana ${week.number}${total ? ` di ${total}` : ''}`;
  else if (week.recovery) title = `Recupero, settimana ${week.recovery}`;
  const meta = [
    `${formatKm(weekKm(week), 0)} km`,
    long ? `lungo ${formatKm(long)}` : null,
    week.deload ? 'leggera' : null,
    past || current ? `${done}/${week.sessions.length} fatte` : null,
  ]
    .filter(Boolean)
    .join(', ');
  return `<div class="week ${current ? 'is-current' : ''} ${past ? 'is-past' : ''} ${isOpen ? 'is-open' : ''}">
    <button class="week-head" data-week="${start}" aria-expanded="${isOpen}">
      <span class="week-text"><b>${title}</b><span>${formatDay(start)} · ${meta}</span></span>
      <span class="week-dots">${dots}</span>
      <span class="week-chevron">${ICONS.chevron}</span>
    </button>
    ${isOpen ? `${past ? '' : weekTips(week, now)}<div class="session-list">${week.sessions.map((s) => sessionRow(s)).join('')}</div>` : ''}
  </div>`;
}

/** Che cosa conta in quella settimana. */
function weekTips(week, now) {
  const from = week.start > now ? week.start : now;
  const tips = weekFocus({ week, raceDate: state.plan.raceDate, today: from });
  if (!tips.length) return '';
  return `<ul class="bullets week-tips">${tips.map((tip) => `<li>${tip}</li>`).join('')}</ul>`;
}

function planSection(now) {
  const plan = state.plan;
  if (!plan) {
    const tests = state.testSessions;
    return `${goalSummary(null)}
      ${
        tests.length
          ? `<div class="section-title">Prima i test</div>
             <div class="session-list">${tests.map((s) => sessionRow(s)).join('')}</div>
             <p class="hint">Quando li hai fatti, il piano nasce da solo. Hai già un tempo recente su 5 o 10 km? Inseriscilo in Ritmi.</p>`
          : `${emptyState('Nessun piano', 'Fai i test o inserisci un tempo recente e costruisco le settimane fino alla gara.')}
             <button class="button is-primary" data-build>Costruisci il piano</button>
             <button class="button" data-tests>Programma i test</button>`
      }`;
  }
  const groups = [];
  for (const week of plan.weeks) {
    const last = groups.at(-1);
    if (last && last.phase === week.phase) last.weeks.push(week);
    else groups.push({ phase: week.phase, weeks: [week] });
  }
  const total = plan.kind === 'half' ? plan.totalWeeks : null;
  const timeline = groups
    .map(
      (group) => `<section class="phase phase-${group.phase}">
        <div class="phase-head"><h2>${PHASES[group.phase].name}</h2><p>${PHASES[group.phase].text}</p></div>
        ${group.weeks.map((week) => weekCard(week, now, total)).join('')}
      </section>`,
    )
    .join('');
  const warnings = (plan.warnings || [])
    .map((text) => `<div class="warning">${escapeHtml(text)}</div>`)
    .join('');
  const runwalk =
    plan.kind === 'runwalk'
      ? `<div class="warning is-note">Quando corri 30 minuti di seguito, da qui passi ai test e al piano per la mezza.</div>
         <button class="button" data-tests>Sono pronto: programma il test</button>`
      : '';
  return `${goalSummary(plan)}
    ${warnings}
    ${raceButtons(plan, now)}
    ${timeline}
    ${runwalk}
    ${plan.kind === 'half' ? '<button class="button" data-rebuild>Ricostruisci il piano da oggi</button>' : ''}
    ${MARATHON_CARD}`;
}

function raceButtons(plan, now) {
  if (plan.kind !== 'half') return '';
  const race = state.profile.goal?.date;
  if (race && daysBetween(now, race) < 0) {
    const resting = daysBetween(race, now) <= 14;
    return `<div class="warning is-note">La gara è passata${resting ? ': ora due settimane di recupero. Poi scegli' : ': scegli'} il prossimo obiettivo con “Cambia obiettivo”.</div>`;
  }
  return '<button class="link-row" data-race>Piano gara<span>ritmi, gel, cose da portare</span></button>';
}

const MARATHON_CARD = `<div class="card marathon-card">
    <div class="goal-title"><b>Maratona</b><span class="badge">Work in progress</span></div>
    <p class="hint">La preparazione ai 42 km arriverà con un prossimo aggiornamento. Prima la mezza.</p>
  </div>`;

/* ---------- Ritmi ---------- */

function testRow(kind, label, value, date) {
  return `<button class="link-row" data-test="${kind}"><span class="link-text"><b>${label}</b><small>${value ? `${value} · ${formatDate(date)}` : 'non ancora fatto'}</small></span><span>${value ? 'rifai' : 'inserisci'}</span></button>`;
}

function pacesSection() {
  const { zones, notes, index, date } = fitness();
  const heart = heartZones(state.profile);
  const { easy, cooper, race } = state.tests;
  const stale = date && daysBetween(date, today()) > 42;
  let table =
    '<div class="card muted">I ritmi compaiono dopo il primo test. Intanto corri a fatica: facile vuol dire che riesci a parlare.</div>';
  if (zones) {
    const rows = Object.entries(ZONES)
      .filter(([key]) => zones[key])
      .map(([key, zone]) => {
        const beats = heart?.zones[key];
        return `<div class="zone zone-${key}">
          <div class="zone-head"><b>${zone.name}</b><span class="numeric">${formatPaceRange(zones[key])} <small>/km</small></span></div>
          <p>${zone.talk}</p>
          <div class="zone-meta"><span>fatica ${zone.rpe}</span>${beats ? `<span>cuore ${beats[0]}–${beats[1]}${heart.estimated ? '*' : ''}</span>` : ''}</div>
        </div>`;
      })
      .join('');
    table = `<div class="card zones">${rows}</div>`;
  }
  return `${table}
    ${(notes || []).map((text) => `<p class="hint">${text}</p>`).join('')}
    ${heart?.estimated ? '<p class="footnote">* Battiti stimati dall’età: l’errore può essere di 10 o più. Se conosci la tua frequenza massima, scrivila nelle impostazioni.</p>' : ''}
    <div class="section-title">Da dove vengono</div>
    <div class="card list">
      ${testRow('easy', 'Corsa facile di prova', easy && `${formatKm(easy.meters / 1000, 2)} km in ${formatShort(easy.sec)}, ${formatPace(easy.sec / (easy.meters / 1000))} /km`, easy?.date)}
      ${testRow('cooper', 'Test dei 12 minuti', cooper && `${cooper.meters} m`, cooper?.date)}
      ${testRow('race', 'Gara o tempo recente', race && `${formatKm(race.meters / 1000, 2)} km in ${formatDuration(race.sec)}`, race?.date)}
    </div>
    ${index ? `<p class="hint">Indice di forma: <b>${formatKm(index)}</b>. Più è alto, più vai forte; serve a confrontare un test con l’altro.</p>` : ''}
    <p class="${stale ? 'warning' : 'hint'}">${stale ? 'L’ultima prova al massimo ha più di 6 settimane: rifai il test dei 12 minuti, i ritmi potrebbero essere cambiati.' : 'Ripeti il test dei 12 minuti ogni 4–6 settimane, in una settimana leggera.'}</p>`;
}

/* ---------- Catalogo ---------- */

const SAMPLES = {
  easy: { min: 40 },
  strides: { min: 30, n: 5 },
  long: { km: 14 },
  long_prog: { km: 15, fastKm: 4 },
  long_race: { km: 16, reps: 2, blockKm: 4 },
  fartlek: { reps: 8, on: 60, off: 60 },
  hills: { reps: 8, s: 30 },
  threshold: { reps: 3, min: 8, rest: 120 },
  intervals: { reps: 5, m: 1000, rest: 180 },
  race_pace: { reps: 3, km: 2, rest: 120 },
  shakeout: { min: 20, n: 3 },
  runwalk: { reps: 6, run: 120, walk: 90 },
};

const LIBRARY = [
  { title: 'Per costruire il fondo', types: ['easy', 'strides', 'runwalk'] },
  { title: 'I lunghi', types: ['long', 'long_prog', 'long_race'] },
  { title: 'I lavori veloci', types: ['fartlek', 'hills', 'threshold', 'intervals', 'race_pace'] },
  { title: 'Gara', types: ['shakeout', 'race'] },
  { title: 'I test', types: ['test_easy', 'test_cooper'] },
];

function librarySection() {
  const groups = LIBRARY.map(
    (group) => `<div class="section-title">${group.title}</div>
      <div class="session-list">${group.types
        .map(
          (type) => `<button class="session-row kind-${kindOf(type)}" data-type="${type}">
            <span class="session-mark">${iconFor(type)}</span>
            <span class="session-text"><b>${WORKOUTS[type].name}</b><span>${WORKOUTS[type].purpose.split(/[.:]/)[0]}</span></span>
            <span class="chevron">${ICONS.chevron}</span>
          </button>`,
        )
        .join('')}</div>`,
  ).join('');
  return `${groups}
    <div class="section-title">Forza per chi corre</div>
    ${strengthSection()}`;
}

function strengthSection() {
  const stages = STRENGTH_STAGES.map(
    (stage) =>
      `<li><span>${stage.name}<small>${stage.goal}</small></span><b class="numeric">${stage.gym.minutes} min</b></li>`,
  ).join('');
  return `<div class="card">
      <p class="prose">Carichi veri e un po’ di salti fanno spendere meno energia allo stesso ritmo. Le sedute compaiono nella tua settimana e cambiano con le fasi del piano.</p>
      <ul class="sets">${stages}</ul>
      <ul class="bullets">${STRENGTH_RULES.map((rule) => `<li>${rule}</li>`).join('')}</ul>
    </div>`;
}

function openType(type) {
  const info = WORKOUTS[type];
  const workout = buildWorkout({ type, params: SAMPLES[type] || {} }, paceContext());
  const steps = workout.steps
    .map((step) => {
      const zone = ZONES[step.zone];
      return `<li class="step step-${step.kind}">
        <div class="step-head"><span>${step.label}</span><b class="numeric">${step.main}</b></div>
        ${zone ? `<div class="step-targets"><b>${zone.name}</b><span>fatica ${zone.rpe}</span></div>` : ''}
        ${step.rest ? `<p class="step-rest">${step.rest}</p>` : ''}
        ${step.note ? `<p>${step.note}</p>` : ''}
      </li>`;
    })
    .join('');
  const list = (items) => `<ul class="bullets">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  openSheet(`<div class="session-sheet kind-${kindOf(type)}">
    <h3>${info.name}</h3>
    <div class="sheet-subtitle">Un esempio: nel piano dosi e ritmi sono i tuoi.</div>
    <h4>A cosa serve</h4><p class="prose">${info.purpose}</p>
    <h4>Esempio: ${escapeHtml(workout.subtitle)}</h4><ol class="steps">${steps}</ol>
    <h4>Come farla bene</h4>${list(info.how)}
    <h4>Errori da evitare</h4>${list(info.mistakes)}
    <h4>Se oggi non è giornata</h4><p class="prose">${info.reduced}</p>
    <div class="warning">${STOP_RULE}</div>
  </div>`);
  scrollSheetToTop();
}

/* ---------- Guida ---------- */

const guideSection = () => `<div class="guide">${GUIDE.map(
  (entry) =>
    `<details class="card"><summary>${entry.title}</summary><div class="guide-body">${entry.html}</div></details>`,
).join('')}</div>
  <p class="footnote">Indicazioni generali per adulti sani. Non sostituiscono il parere di un medico.</p>`;

/* ---------- Pagina ---------- */

function confirmRebuild() {
  askSheet({
    title: 'Ricostruisco il piano?',
    text: 'Riscrivo da oggi in poi, con i ritmi e i chilometri che hai adesso. Le corse e le settimane già fatte restano.',
    actions: [
      {
        label: 'Ricostruisci',
        style: 'is-primary',
        onClick: () => {
          closeSheet();
          rebuild();
        },
      },
      { label: 'Annulla' },
    ],
  });
}

function rebuild() {
  const error = buildPlan();
  if (error) {
    toast(
      error === 'too-close'
        ? 'La gara è troppo vicina per un nuovo piano'
        : 'Non riesco a costruire il piano',
    );
    return;
  }
  openWeek = null;
  render();
  toast('Piano ricostruito');
}

export const plansView = {
  reset() {
    openWeek = null;
  },

  render() {
    const now = today();
    const profile = currentProfile();
    openWeek ??= weekStart(now);
    const tabs = SECTIONS.map(
      (s) =>
        `<button data-section="${s.key}" class="${section === s.key ? 'is-active' : ''}">${s.label}</button>`,
    ).join('');
    const body = {
      plan: () => planSection(now),
      paces: pacesSection,
      library: librarySection,
      guide: guideSection,
    }[section]();
    showPage(`<div class="view plans">
      ${pageHeader('Schede', profile?.name ? `Il programma di ${escapeHtml(profile.name)}` : 'Il tuo programma')}
      <div class="segmented section-switch">${tabs}</div>
      ${body}
    </div>`);

    const view = $('#app .view');
    onClick(
      '[data-section]',
      ({ dataset }) => {
        section = dataset.section;
        plansView.render();
      },
      view,
    );
    onClick(
      '[data-week]',
      ({ dataset }) => {
        openWeek = openWeek === dataset.week ? '' : dataset.week;
        const top = $('#app').scrollTop;
        plansView.render();
        $('#app').scrollTop = top;
      },
      view,
    );
    onClick('[data-session]', ({ dataset }) => openSession(dataset.session), view);
    onClick('[data-type]', ({ dataset }) => openType(dataset.type), view);
    onClick('[data-test]', ({ dataset }) => openTestResult(dataset.test), view);
    onClick('[data-goal]', () => editProfile('goal'), view);
    onClick('[data-rebuild]', confirmRebuild, view);
    onClick('[data-build]', rebuild, view);
    onClick('[data-race]', openRacePlan, view);
    onClick(
      '[data-tests]',
      () => {
        finishRunWalk();
        render();
      },
      view,
    );
  },
};
