/** Le domande iniziali: servono al coach per non andare a caso. Si possono rifare dalle impostazioni. */
import { buildPlan, planTests, recordResult, refresh, startJourney } from '../app.js';
import { GROUP_MARK } from '../data/group.js';
import { ICONS } from '../data/icons.js';
import { loadDemo } from '../domain/demo.js';
import { weeksNeeded } from '../domain/plan.js';
import { bodyCare, evaluateHealth, HEALTH_QUESTIONS, MIN_AGE } from '../domain/screening.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render, showPage, scrollToTop } from '../ui/router.js';
import { toast } from '../ui/toast.js';
import { HALF_KM } from '../config.js';
import { addDays, daysBetween, today } from '../utils/dates.js';
import {
  escapeHtml,
  formatDate,
  formatDuration,
  formatKm,
  fromDate,
  parseDecimal,
  parseRaceTime,
  WEEKDAYS,
} from '../utils/format.js';
import { pickBackup } from './backup.js';
import { field, textInput } from './forms.js';

const STEPS = ['welcome', 'you', 'health', 'running', 'goal', 'week', 'summary'];
let step = 0;
let draft = null;
let editing = false;

function blankDraft() {
  return {
    name: '',
    age: '',
    hrMax: '',
    height: '',
    weight: '',
    answers: {},
    weeklyRuns: null,
    weeklyKm: '',
    longestKm: '',
    canRun30: null,
    raceKm: '',
    raceTime: '',
    goalDate: '',
    aim: 'finish',
    targetTime: '',
    runDays: [1, 3, 6],
    longDay: 6,
    legDays: [],
    matchDays: [],
    hrMeds: false,
  };
}

function draftFromState() {
  const p = state.profile;
  const d = blankDraft();
  if (!p) return d;
  return {
    ...d,
    name: p.name,
    age: String(p.age),
    hrMax: p.hrMax ? String(p.hrMax) : '',
    height: p.height ? String(p.height) : '',
    weight: p.weight ? String(p.weight).replace('.', ',') : '',
    answers: { ...state.health.answers },
    weeklyRuns: p.weeklyRuns,
    weeklyKm: String(p.weeklyKm).replace('.', ','),
    longestKm: String(p.longestKm).replace('.', ','),
    canRun30: p.canRun30,
    goalDate: p.goal?.date > today() ? p.goal.date : '',
    aim: p.goal?.aim || 'finish',
    targetTime: p.goal?.targetSeconds ? formatDuration(p.goal.targetSeconds) : '',
    runDays: [...p.runDays],
    longDay: p.longDay,
    legDays: [...p.legDays],
    matchDays: [...(p.matchDays || [])],
    hrMeds: Boolean(p.hrMeds),
  };
}

/** Da dove si è entrati nella modifica: lì il tasto "indietro" diventa "annulla". */
let entry = 1;

/** Rifà le domande partendo dalle risposte salvate, dal passo chiesto. */
export function editProfile(from = 'you') {
  editing = true;
  draft = draftFromState();
  entry = Math.max(1, STEPS.indexOf(from));
  step = entry;
  onboardingView.render();
}

const choice = (group, value, label, active) =>
  `<button type="button" class="chip ${active ? 'is-active' : ''}" data-${group}="${value}" aria-pressed="${active}">${label}</button>`;

/* ---------- Schermate ---------- */

const SCREENS = {
  welcome: () => `<div class="welcome">
      <div class="welcome-logo"><img src="icons/icon-192.png" alt="" width="112" height="112"></div>
      <h1>TARTAN</h1>
      ${GROUP_MARK}
      <p>Ti porta alla mezza maratona: parte da quello che sai fare oggi, scrive le schede settimana per settimana e legge le corse del tuo orologio.</p>
      <div class="welcome-actions">
        <button class="button is-primary" data-next>Inizia</button>
        <button class="button" data-demo>Prova con dati d’esempio</button>
        <button class="small-button" data-restore>Ripristina un backup</button>
      </div>
      <p class="footnote">I dati restano su questo telefono. Tartan non è un medico.</p>
    </div>`,

  you: () => `<h2>Chi sei</h2>
    <p class="lead">Il nome serve solo a te. L’età decide quanto essere prudenti.</p>
    ${field('Nome', textInput('name', { value: draft.name, placeholder: 'Come ti chiami' }), 'name')}
    <div class="form-grid is-two">
      ${field('Età', textInput('age', { value: draft.age, mode: 'numeric', placeholder: '25' }), 'age')}
      ${field('Frequenza massima', textInput('hrMax', { value: draft.hrMax, mode: 'numeric', placeholder: 'se la sai' }), 'hrMax')}
    </div>
    <p class="hint">La frequenza massima lasciala vuota se non l’hai misurata: la stimo dall’età.</p>
    <button type="button" class="check-row" data-meds aria-pressed="${draft.hrMeds}"><span>Prendo farmaci che cambiano il battito (per esempio betabloccanti)</span><i>${ICONS.check}</i></button>
    <div class="form-grid is-two">
      ${field('Altezza (cm)', textInput('height', { value: draft.height, mode: 'numeric', placeholder: 'facoltativa' }), 'height')}
      ${field('Peso (kg)', textInput('weight', { value: draft.weight, mode: 'decimal', placeholder: 'facoltativo' }), 'weight')}
    </div>
    <p class="hint">Non cambiano i ritmi. Servono a regolare la prudenza con salite e impatti e a calcolare colazione di gara e sete. Restano su questo telefono.</p>`,

  health: () => `<h2>Salute</h2>
    <p class="lead">Tocca solo quello che è vero per te. Se non c’è niente, vai avanti.</p>
    <div class="check-list">
      ${HEALTH_QUESTIONS.map(
        (q) =>
          `<button type="button" class="check-row" data-health="${q.key}" aria-pressed="${Boolean(draft.answers[q.key])}"><span>${q.text}</span><i>${ICONS.check}</i></button>`,
      ).join('')}
    </div>`,

  running: () => `<h2>Quanto corri oggi</h2>
    <p class="lead">Media dell’ultimo mese. Meglio stimare per difetto che per eccesso.</p>
    ${field('Riesci a correre 30 minuti di fila, anche lentissimo?', `<div class="chips">${choice('can', 'yes', 'Sì', draft.canRun30 === true)}${choice('can', 'no', 'Non ancora', draft.canRun30 === false)}</div>`)}
    ${field('Uscite a settimana', `<div class="chips">${[0, 1, 2, 3, 4, 5].map((n) => choice('runs', n, n === 5 ? '5+' : n, draft.weeklyRuns === n)).join('')}</div>`)}
    <div class="form-grid is-two">
      ${field('Km a settimana', textInput('weeklyKm', { value: draft.weeklyKm, mode: 'decimal', placeholder: '15' }), 'weeklyKm')}
      ${field('Uscita più lunga (km)', textInput('longestKm', { value: draft.longestKm, mode: 'decimal', placeholder: '7' }), 'longestKm')}
    </div>
    <details class="help" ${draft.raceTime ? 'open' : ''}><summary>Hai un tempo recente? (facoltativo)</summary>
      <p>Vale solo se fatto al massimo nelle ultime 8 settimane. Se lo metti salti i test.</p>
      <div class="form-grid is-two">
        ${field('Distanza (km)', textInput('raceKm', { value: draft.raceKm, mode: 'decimal', placeholder: '10' }), 'raceKm')}
        ${field('Tempo', textInput('raceTime', { value: draft.raceTime, placeholder: '52:10' }), 'raceTime')}
      </div>
    </details>`,

  goal: () => {
    const longest = Math.max(3, parseDecimal(draft.longestKm) || 3);
    const needed = weeksNeeded(longest);
    return `<h2>La tua gara</h2>
    <div class="distance-choice">
      <button type="button" class="chip is-active" aria-pressed="true">Mezza maratona</button>
      <button type="button" class="chip" disabled>Maratona<small>Work in progress</small></button>
    </div>
    <p class="lead">Se non hai ancora scelto la gara, metti una data ragionevole: si cambia quando vuoi.</p>
    ${field('Data della gara', `<input type="date" id="goalDate" min="${addDays(today(), 14)}" value="${draft.goalDate}">`, 'goalDate')}
    <p class="hint">${draft.canRun30 === false ? 'Prima arriviamo a 30 minuti di corsa (9 settimane), poi parte la preparazione: conta almeno 7–8 mesi.' : `Con un’uscita più lunga di ${formatKm(longest)} km, per arrivare preparato servono circa <b>${needed} settimane</b>: ${fromDate(addDays(today(), needed * 7))} in poi.`}</p>
    ${field('Cosa vuoi fare', `<div class="chips">${choice('aim', 'finish', 'Arrivare bene in fondo', draft.aim === 'finish')}${choice('aim', 'time', 'Un tempo preciso', draft.aim === 'time')}</div>`)}
    <div ${draft.aim === 'time' ? '' : 'hidden'}>
      ${field('Tempo obiettivo', textInput('targetTime', { value: draft.targetTime, placeholder: '1:45:00' }), 'targetTime')}
    </div>`;
  },

  week: () => `<h2>La tua settimana</h2>
    <p class="lead">Scegli da 2 a 5 giorni in cui puoi davvero correre. Tre è un ottimo numero.</p>
    ${field('Giorni di corsa', `<div class="chips is-days">${WEEKDAYS.map((d, i) => choice('day', i, d, draft.runDays.includes(i))).join('')}</div>`)}
    ${field('Giorno del lungo', `<div class="chips is-days">${WEEKDAYS.map((d, i) => (draft.runDays.includes(i) ? choice('long', i, d, draft.longDay === i) : '')).join('')}</div>`)}
    ${field('Giorni di gambe in palestra (se li fai)', `<div class="chips is-days">${WEEKDAYS.map((d, i) => choice('leg', i, d, draft.legDays.includes(i))).join('')}</div>`)}
    ${field('Partite o altri sport di corsa (calcio, padel, tennis, basket…)', `<div class="chips is-days">${WEEKDAYS.map((d, i) => choice('match', i, d, draft.matchDays.includes(i))).join('')}</div>`)}
    <p class="hint">Il giorno dopo palestra o partita evito il lungo e i lavori veloci.</p>`,

  summary: () => {
    const health = evaluateHealth({ answers: draft.answers, cleared: state.health.cleared });
    const next =
      draft.canRun30 === false
        ? 'Partiamo con nove settimane di corsa e cammino, tre volte a settimana.'
        : draft.raceTime
          ? 'Con il tuo tempo recente costruisco subito il piano.'
          : health.blockHard
            ? 'Ti propongo un test di corsa facile: con quello costruisco un piano senza lavori intensi.'
            : 'Ti propongo due test, a qualche giorno di distanza: 30 minuti facili e 12 minuti al massimo. Con i risultati costruisco il piano.';
    const rows = [
      ['Gara', draft.goalDate ? formatDate(draft.goalDate) : '–'],
      ['Obiettivo', draft.aim === 'time' ? `in ${draft.targetTime}` : 'arrivare bene'],
      ['Giorni', draft.runDays.map((d) => WEEKDAYS[d].toLowerCase()).join(', ')],
      ['Lungo', WEEKDAYS[draft.longDay].toLowerCase()],
      ['Oggi', `${formatKm(parseDecimal(draft.weeklyKm) || 0, 0)} km a settimana`],
    ];
    return `<h2>${escapeHtml(draft.name) || 'Ci siamo'}, ecco come parto</h2>
      <dl class="summary card">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
      ${health.message ? `<div class="warning">${health.message}</div>` : ''}
      <p class="lead">${next}</p>
      <p class="footnote">Le indicazioni di Tartan sono generali e non sostituiscono un medico. Prima di preparare una gara fai comunque una visita.</p>`;
  },
};

/* ---------- Lettura e controlli ---------- */

const TEXT_FIELDS = [
  'name',
  'age',
  'hrMax',
  'height',
  'weight',
  'weeklyKm',
  'longestKm',
  'raceKm',
  'raceTime',
  'goalDate',
  'targetTime',
];

function collect() {
  for (const key of TEXT_FIELDS) {
    const input = $(`#${key}`);
    if (input) draft[key] = input.value.trim();
  }
}

const inRange = (text, min, max) => {
  if (!text) return true;
  const value = parseDecimal(text);
  return value != null && value >= min && value <= max;
};

const targetSeconds = () => parseRaceTime(draft.targetTime, HALF_KM);
const recentSeconds = () => parseRaceTime(draft.raceTime, parseDecimal(draft.raceKm));

/** I controlli di ogni passo: restituiscono il messaggio da mostrare, o `null`. */
const CHECKS = {
  you() {
    const age = Number(draft.age);
    if (!draft.name) return 'Scrivi un nome';
    if (!Number.isInteger(age) || age < 6 || age > 99) return 'Scrivi la tua età';
    if (age < MIN_AGE) {
      return `I programmi di Tartan sono pensati per chi ha almeno ${MIN_AGE} anni. Prima, fatti seguire da un allenatore e dal medico.`;
    }
    const hr = Number(draft.hrMax);
    if (draft.hrMax && !(hr >= 140 && hr <= 220)) return 'La frequenza massima sta tra 140 e 220';
    if (!inRange(draft.height, 130, 220)) return 'L’altezza va in centimetri, per esempio 175';
    if (!inRange(draft.weight, 35, 200)) return 'Il peso va in chili, per esempio 70';
    return null;
  },

  running() {
    if (draft.canRun30 === null) return 'Rispondi alla prima domanda';
    if (draft.weeklyRuns === null) return 'Quante volte esci a settimana?';
    if (!inRange(draft.weeklyKm, 0, 200)) return 'Controlla i chilometri a settimana';
    if (!inRange(draft.longestKm, 0, 60)) return 'Controlla l’uscita più lunga';
    const km = parseDecimal(draft.weeklyKm || '0');
    if (draft.weeklyRuns > 0 && !km) return 'Se corri, scrivi quanti chilometri fai a settimana';
    if (!draft.raceKm && !draft.raceTime) return null;
    const distance = parseDecimal(draft.raceKm);
    const seconds = recentSeconds();
    if (!distance || !seconds || distance < 3 || distance > 45) {
      return 'Il tempo recente vuole distanza (da 3 km) e tempo, o lascia tutto vuoto';
    }
    if (seconds / distance < 160 || seconds / distance > 900) {
      return 'Distanza e tempo recente non tornano';
    }
    return null;
  },

  goal() {
    if (!draft.goalDate) return 'Scegli una data';
    if (daysBetween(today(), draft.goalDate) < 14) {
      return 'Serve almeno un paio di settimane di anticipo';
    }
    if (draft.aim !== 'time') return null;
    const seconds = targetSeconds();
    return seconds && seconds >= 58 * 60 && seconds <= 4 * 3600
      ? null
      : 'Scrivi il tempo così: 1:45:00';
  },

  week() {
    if (draft.runDays.length < 2) return 'Servono almeno 2 giorni';
    if (draft.runDays.length > 5) return 'Al massimo 5 giorni: il riposo fa parte del piano';
    return null;
  },
};

const validate = (name) => CHECKS[name]?.() ?? null;

const optionalNumber = (text) => (text ? parseDecimal(text) : null);

function profileFromDraft() {
  return {
    name: draft.name,
    age: Number(draft.age),
    hrMax: draft.hrMax ? Number(draft.hrMax) : null,
    height: optionalNumber(draft.height),
    weight: optionalNumber(draft.weight),
    weeklyRuns: draft.weeklyRuns,
    weeklyKm: parseDecimal(draft.weeklyKm || '0'),
    longestKm: parseDecimal(draft.longestKm || '0'),
    canRun30: draft.canRun30,
    days: draft.runDays.length,
    runDays: [...draft.runDays].sort((a, b) => a - b),
    longDay: draft.longDay,
    legDays: [...draft.legDays].sort((a, b) => a - b),
    matchDays: [...draft.matchDays].sort((a, b) => a - b),
    hrMeds: draft.hrMeds,
    goal: {
      date: draft.goalDate,
      aim: draft.aim,
      targetSeconds: draft.aim === 'time' ? targetSeconds() : null,
    },
  };
}

function recentRace() {
  const distance = parseDecimal(draft.raceKm);
  const seconds = recentSeconds();
  if (!distance || !seconds) return null;
  return { date: today(), meters: Math.round(distance * 1000), sec: seconds };
}

/** Il profilo ridotto a quello che conta per il piano, sempre nello stesso ordine. */
const PLAN_FIELDS = [
  'age',
  'weeklyRuns',
  'weeklyKm',
  'longestKm',
  'canRun30',
  'days',
  'runDays',
  'longDay',
  'legDays',
  'goal',
];

/** Le risposte che, se cambiano, obbligano a riscrivere il piano. */
const planKey = (profile, answers) =>
  JSON.stringify([
    PLAN_FIELDS.map((key) => profile[key] ?? null),
    // Un profilo salvato prima non aveva le partite: non è un cambiamento.
    profile.matchDays || [],
    bodyCare(profile),
    Object.keys(answers)
      .filter((key) => answers[key])
      .sort(),
  ]);

function finish() {
  const profile = profileFromDraft();
  const before = editing ? planKey(state.profile, state.health.answers) : null;
  const wasRunWalk = state.profile?.canRun30 === false;
  // Una risposta nuova sulla salute annulla il vecchio via libera del medico.
  const newSymptom = Object.keys(draft.answers).some(
    (key) => draft.answers[key] && !state.health.answers[key],
  );
  state.profile = profile;
  state.health = { answers: { ...draft.answers }, cleared: state.health.cleared && !newSymptom };
  const race = recentRace();
  const changed = before !== planKey(profile, draft.answers);
  if (!editing || wasRunWalk || profile.canRun30 === false) {
    if (!editing) startJourney({ recentRace: race });
    else if (changed) restartKeepingTests(race);
  } else {
    update(race, changed);
  }
  refresh();
  editing = false;
  draft = null;
  step = 0;
  render();
  scrollToTop();
}

/** Passaggio da o verso corsa e cammino: il percorso riparte, le prove fatte restano. */
function restartKeepingTests(race) {
  const { tests } = state;
  startJourney({ recentRace: race || tests.race });
  state.tests = { ...tests, race: race || tests.race };
}

/** Risposte nuove sul piano per la mezza: si riscrive da oggi senza perdere prove e storico. */
function update(race, changed) {
  const tested = state.tests.easy || state.tests.cooper || state.tests.race;
  if (race) {
    const same = state.tests.race?.meters === race.meters && state.tests.race?.sec === race.sec;
    if (!same) recordResult('race', race);
  }
  if (!changed) return;
  if (!tested && !race && !state.plan) {
    planTests();
  } else if (buildPlan()) {
    toast('Con questa data non riesco a riscrivere il piano: resta quello di prima');
  }
}

/* ---------- Comandi ---------- */

function go(delta) {
  step += delta;
  onboardingView.render();
  scrollToTop();
}

const toggled = (list, value) =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

/** Le scelte a pastiglia: ogni tocco aggiorna la bozza e ridisegna senza perdere il punto. */
const CHOICES = {
  can: (d) => {
    draft.canRun30 = d.can === 'yes';
  },
  runs: (d) => {
    draft.weeklyRuns = Number(d.runs);
  },
  aim: (d) => {
    draft.aim = d.aim;
  },
  day: (d) => {
    const day = Number(d.day);
    draft.runDays = draft.runDays.includes(day)
      ? draft.runDays.filter((x) => x !== day)
      : [...draft.runDays, day].sort((a, b) => a - b);
    if (!draft.runDays.includes(draft.longDay) && draft.runDays.length) {
      draft.longDay = draft.runDays.at(-1);
    }
  },
  long: (d) => {
    draft.longDay = Number(d.long);
  },
  leg: (d) => {
    draft.legDays = toggled(draft.legDays, Number(d.leg));
  },
  match: (d) => {
    draft.matchDays = toggled(draft.matchDays, Number(d.match));
  },
};

function redraw() {
  const top = $('#app').scrollTop;
  onboardingView.render();
  $('#app').scrollTop = top;
}

function forward(name) {
  collect();
  const problem = validate(name);
  if (problem) {
    const box = $('#form-error');
    box.textContent = problem;
    box.hidden = false;
    box.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (name === 'summary') finish();
  else go(1);
}

function back() {
  collect();
  if (editing && step === entry) {
    editing = false;
    draft = null;
    step = 0;
    render();
    return;
  }
  go(-1);
}

function bind(name, view) {
  onClick('[data-next]', () => forward(name), view);
  onClick('[data-prev]', back, view);
  onClick(
    '[data-demo]',
    async () => {
      await loadDemo();
      render();
    },
    view,
  );
  onClick('[data-restore]', pickBackup, view);
  onClick(
    '[data-meds]',
    (button) => {
      draft.hrMeds = !draft.hrMeds;
      button.setAttribute('aria-pressed', String(draft.hrMeds));
    },
    view,
  );
  onClick(
    '[data-health]',
    (button) => {
      const key = button.dataset.health;
      draft.answers[key] = !draft.answers[key];
      button.setAttribute('aria-pressed', String(draft.answers[key]));
    },
    view,
  );
  for (const [key, apply] of Object.entries(CHOICES)) {
    onClick(
      `[data-${key}]`,
      (button) => {
        collect();
        apply(button.dataset);
        redraw();
      },
      view,
    );
  }
}

function wizardActions(name) {
  const primary = editing ? 'Aggiorna il piano' : 'Cominciamo';
  return `<p class="form-error" id="form-error" role="alert" hidden></p>
    <div class="wizard-actions">
      <button class="button" data-prev>${editing && step === entry ? 'Annulla' : 'Indietro'}</button>
      <button class="button is-primary" data-next>${name === 'summary' ? primary : 'Avanti'}</button>
    </div>`;
}

export const onboardingView = {
  get editing() {
    return editing;
  },

  render() {
    // Anche quando si modifica il profilo il menu sta nascosto: coprirebbe "Avanti".
    $('#tabs').style.display = 'none';
    draft ||= blankDraft();
    const name = STEPS[step];
    const isWelcome = name === 'welcome';
    const progress = isWelcome
      ? ''
      : `<div class="progress" aria-label="Passo ${step} di ${STEPS.length - 1}"><i style="width:${(step / (STEPS.length - 1)) * 100}%"></i></div>`;
    const actions = isWelcome ? '' : wizardActions(name);
    showPage(
      `<div class="view onboarding step-${name}">${progress}${SCREENS[name]()}${actions}</div>`,
    );
    bind(name, $('#app .view'));
  },
};
