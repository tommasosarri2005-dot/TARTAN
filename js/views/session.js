/** La scheda completa di un allenamento. */
import { allSessions, findSession, restoreSession, sessionContext, skipSession } from '../app.js';
import { heartZones, ZONES } from '../domain/fitness.js';
import { isLong, isQuality } from '../domain/sizing.js';
import { buildWorkout, STOP_RULE, WORKOUTS } from '../domain/workouts.js';
import { briefing, needsBriefing } from '../domain/briefing.js';
import { planContext } from '../domain/context.js';
import { isRaceDay } from '../domain/reschedule.js';
import { OUTCOMES } from '../data/outcomes.js';
import { situationsFor } from '../data/situations.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { today } from '../utils/dates.js';
import { escapeHtml, formatKm, formatLongDay, formatPaceRange } from '../utils/format.js';
import { openMove } from './agenda.js';
import { openCheckin } from './checkin.js';
import { openCoach } from './coach-hub.js';
import { kindOf, STATUS } from './common.js';
import { openGarminGuide, watchDetails } from './garmin.js';
import { openLogRun } from './log-run.js';
import { openRacePlan } from './raceplan.js';
import { situationList } from './situations.js';
import { openRun } from './run.js';
import { testPreset } from './test-preset.js';
import { openTestResult } from './test-result.js';

const sheet = () => $('#sheet');

const howToBlock = (items) =>
  `<details class="help"><summary>Come si fanno</summary><ul class="bullets">${items
    .map(([name, how]) => `<li><b>${name}</b>: ${how}</li>`)
    .join('')}</ul></details>`;

function stepList(workout, { zones }) {
  const heart = heartZones(state.profile);
  return workout.steps
    .map((step) => {
      const zone = ZONES[step.zone];
      const pace = zones?.[step.zone]?.map((value) => value + (step.shift || 0));
      const beats = heart?.zones[step.zone];
      const targets = [];
      if (zone) targets.push(`<b>${zone.name}</b>`);
      if (pace) targets.push(`<span class="numeric">${formatPaceRange(pace)} /km</span>`);
      if (zone) targets.push(`<span>fatica ${zone.rpe}</span>`);
      if (beats && ['facile', 'soglia', 'mezza'].includes(step.zone)) {
        targets.push(`<span>cuore ${beats[0]}–${beats[1]}${heart.estimated ? '*' : ''}</span>`);
      }
      return `<li class="step step-${step.kind}">
        <div class="step-head"><span>${step.label}</span><b class="numeric">${step.main}</b></div>
        ${targets.length ? `<div class="step-targets">${targets.join('')}</div>` : ''}
        ${step.rest ? `<p class="step-rest">${step.rest}</p>` : ''}
        ${step.note ? `<p>${step.note}</p>` : ''}
        ${step.howTo ? howToBlock(step.howTo) : ''}
        ${zone && !step.note && ['work', 'run'].includes(step.kind) ? `<p>${zone.talk}</p>` : ''}
      </li>`;
    })
    .join('');
}

const list = (items) =>
  `<ul class="bullets">${items.map((text) => `<li>${text}</li>`).join('')}</ul>`;

/** Il consiglio da orologio per questo tipo di seduta. */
function watchTip(type) {
  if (isQuality(type) || type === 'test_cooper') {
    return 'Con l’allenamento sull’orologio i giri si segnano da soli a ogni passo. Senza, premi il tasto giro (lap) a ogni inizio e fine: senza i giri non posso valutare le ripetizioni.';
  }
  if (type === 'runwalk') return 'Con l’allenamento a passi l’orologio vibra quando devi cambiare.';
  if (isLong(type) || type === 'easy' || type === 'strides') {
    return 'Un avviso di ritmo o di frequenza per il limite veloce ti frena quando ti lasci andare.';
  }
  return null;
}

const button = (attribute, label, style = '') =>
  `<button class="button ${style}" ${attribute}>${label}</button>`;

/** La gara di prova già corsa, il cui tempo non è ancora servito per i ritmi. */
const unusedTune = (session) =>
  session.type === 'tune_race' && session.runId && state.tests.race?.date !== session.date;

function doneActions(session) {
  const out = [];
  if (session.type.startsWith('test_') && !session.tested) {
    out.push(button('data-test', 'Inserisci il risultato', 'is-primary'));
  }
  if (unusedTune(session)) {
    out.push(button('data-tune-result', 'Usa il tempo per i ritmi', 'is-primary'));
  }
  if (session.runId) out.push(button(`data-open-run="${session.runId}"`, 'Vedi com’è andata'));
  return out;
}

function testActions() {
  return [
    button('data-test', 'Inserisci il risultato', 'is-primary'),
    button('data-move', 'Sposta il test'),
  ];
}

function plannedActions(session, now, status) {
  const out = [];
  if (status === 'paused') out.push(button('data-coach', 'Aggiorna come stai', 'is-primary'));
  if (session.date <= now) {
    out.push(button('data-log', 'Registra la corsa', status === 'paused' ? '' : 'is-primary'));
  }
  if (session.light && session.full) out.push(button('data-full', 'Torna alla scheda intera'));
  if (status !== 'skipped' && !isRaceDay(session)) {
    out.push(button('data-move', 'Sposta'));
  }
  if (status !== 'skipped') out.push(button('data-skip', 'Questa la salto', 'is-danger'));
  else if (!session.blocked) out.push(button('data-restore', 'Rimetti in programma'));
  return out;
}

/** I bottoni in fondo alla scheda, secondo lo stato della seduta. */
function actions(session, now) {
  const status = session.status || 'todo';
  const out = [];
  if (session.type === 'race') out.push(button('data-race', 'Piano gara', 'is-primary'));
  if (status === 'done') out.push(...doneActions(session));
  else if (session.type.startsWith('test_')) out.push(...testActions());
  else out.push(...plannedActions(session, now, status));
  return out.length ? `<div class="sheet-actions">${out.join('')}</div>` : '';
}

/** "Prima di uscire", solo per oggi e domani. */
function beforeYouGo(session, workout) {
  if (!needsBriefing(session, today())) return '';
  const items = briefing({
    session,
    workout,
    profile: state.profile,
    runs: state.runs,
    shoes: state.shoes,
    history: allSessions(),
    raceDate: state.plan?.raceDate,
    sweatRate: state.sweatRate,
    today: today(),
  });
  if (!items.length) return '';
  return `<h4>Prima di uscire</h4>
    <div class="briefing">${items.map(({ title, text }) => `<div class="card"><b>${escapeHtml(title)}</b><p>${escapeHtml(text)}</p></div>`).join('')}</div>`;
}

function whereInPlan(session, ctx) {
  const lines = planContext(state.plan, session, ctx);
  if (!lines.length) return '';
  return `<h4>Dove sei nel piano</h4>
    ${lines.map((line) => `<p class="prose">${escapeHtml(line)}</p>`).join('')}`;
}

/** Gli avvisi in cima alla scheda: la nota del coach e la correzione di oggi. */
function notes(session) {
  const out = [];
  if (session.note) out.push(escapeHtml(session.note));
  if (session.adjust?.shift) {
    out.push(`Ritmi di oggi più lenti di ${session.adjust.shift}″ al km per le condizioni.`);
  }
  if (session.adjust?.effort) out.push('Oggi comanda la fatica: il ritmo è solo indicativo.');
  return out.map((text) => `<div class="warning is-note">${text}</div>`).join('');
}

function content(session) {
  const ctx = sessionContext(session);
  const workout = buildWorkout(session, ctx);
  const info = WORKOUTS[session.type];
  const now = today();
  const status = session.status || 'todo';
  const heart = heartZones(state.profile);
  const tip = watchTip(session.type);
  return `<div class="session-sheet kind-${kindOf(session.type)}">
    <div class="sheet-date">${formatLongDay(session.date)}${STATUS[status] ? ` · ${STATUS[status]}` : ''}</div>
    <h3>${info.name}</h3>
    <div class="sheet-subtitle">${escapeHtml(workout.subtitle)}</div>
    <div class="facts">
      <div><b class="numeric">${formatKm(workout.km)}</b><span>km circa</span></div>
      <div><b class="numeric">${workout.minutes}</b><span>minuti</span></div>
      <div><b>${info.hard ? 'Dura' : 'Leggera'}</b><span>giornata</span></div>
    </div>
    ${notes(session)}
    ${session.date === now && status === 'todo' ? '<button class="link-row" data-ready>Come stai oggi?<span>30 secondi</span></button>' : ''}
    ${beforeYouGo(session, workout)}
    <h4>A cosa serve</h4>
    <p class="prose">${info.purpose}</p>
    ${whereInPlan(session, ctx)}
    <h4>La scheda</h4>
    <ol class="steps">${stepList(workout, ctx)}</ol>
    ${heart?.estimated && workout.steps.some((s) => ['facile', 'soglia', 'mezza'].includes(s.zone)) ? '<p class="footnote">* Battiti stimati dall’età: possono sbagliare di 10 o più. Comandano il respiro e la fatica.</p>' : ''}
    <h4>Come farla bene</h4>
    ${list(info.how)}
    <h4>Errori da evitare</h4>
    ${list(info.mistakes)}
    <h4>È andata bene se</h4>
    ${list(OUTCOMES[session.type].good)}
    <h4>Dopo</h4>
    ${list(OUTCOMES[session.type].after)}
    <h4>Se oggi non è giornata</h4>
    <p class="prose">${info.reduced}</p>
    ${status === 'done' ? '' : situationList(situationsFor(session.type))}
    <h4>Sull’orologio</h4>
    ${tip ? `<p class="prose">${tip}</p>` : ''}
    ${session.type === 'race' ? '' : watchDetails(workout, ctx.zones)}
    <div class="warning">${STOP_RULE}</div>
    ${actions(session, now)}
  </div>`;
}

export function openSession(id) {
  const session = findSession(id);
  if (!session) return;
  openSheet(content(session));
  scrollSheetToTop();
  const root = sheet();
  onClick('[data-ready]', () => openCheckin(id), root);
  onClick('[data-coach]', openCoach, root);
  onClick(
    '[data-tune-result]',
    () => {
      const run = state.runs.find((r) => r.id === session.runId);
      if (!run) return;
      openTestResult('race', { preset: testPreset('race', run), date: run.date, runId: run.id });
    },
    root,
  );
  onClick('[data-race]', openRacePlan, root);
  onClick('[data-garmin]', openGarminGuide, root);
  onClick(
    '[data-full]',
    () => {
      restoreSession(id);
      render();
      openSession(id);
      toast('Scheda intera');
    },
    root,
  );
  onClick('[data-log]', () => openLogRun({ session }), root);
  onClick('[data-test]', () => openTestResult(session.type.replace('test_', '')), root);
  onClick('[data-move]', () => openMove(id), root);
  onClick('[data-open-run]', ({ dataset }) => openRun(dataset.openRun), root);
  const toggle = (skipped) => () => {
    skipSession(id, skipped);
    render();
    openSession(id);
  };
  onClick('[data-skip]', toggle(true), root);
  onClick('[data-restore]', toggle(false), root);
}
