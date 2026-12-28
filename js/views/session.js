/** La scheda completa di un allenamento. */
import {
  findSession,
  lightenSession,
  moveSession,
  paceContext,
  restoreSession,
  skipSession,
} from '../app.js';
import { ICONS } from '../data/icons.js';
import { readiness, READINESS_QUESTIONS } from '../domain/adapt.js';
import { heartZones, ZONES } from '../domain/fitness.js';
import { isLong, isQuality } from '../domain/sizing.js';
import { buildWorkout, STOP_RULE, WORKOUTS } from '../domain/workouts.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { daysBetween, today } from '../utils/dates.js';
import { escapeHtml, formatKm, formatLongDay, formatPaceRange } from '../utils/format.js';
import { kindOf, STATUS } from './common.js';
import { openGarminGuide, watchDetails } from './garmin.js';
import { openLogRun } from './log-run.js';
import { openRacePlan } from './raceplan.js';
import { openRun } from './run.js';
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

/** I bottoni in fondo alla scheda, secondo lo stato della seduta. */
function actions(session, now) {
  const status = session.status || 'todo';
  const isTest = session.type.startsWith('test_');
  const result = '<button class="button is-primary" data-test>Inserisci il risultato</button>';
  const out = [];
  if (session.type === 'race') {
    out.push('<button class="button is-primary" data-race>Piano gara</button>');
  }
  if (status === 'done') {
    if (isTest && !session.tested) out.push(result);
    if (session.runId) {
      out.push(
        `<button class="button" data-open-run="${session.runId}">Vedi com’è andata</button>`,
      );
    }
  } else if (isTest) {
    out.push(result, '<button class="button" data-move>Sposta il test</button>');
  } else {
    if (session.date <= now) {
      out.push('<button class="button is-primary" data-log>Registra la corsa</button>');
    }
    if (session.light && session.full) {
      out.push('<button class="button" data-full>Torna alla scheda intera</button>');
    }
    out.push(
      status === 'skipped'
        ? '<button class="button" data-restore>Rimetti in programma</button>'
        : '<button class="button is-danger" data-skip>Questa la salto</button>',
    );
  }
  return out.length ? `<div class="sheet-actions">${out.join('')}</div>` : '';
}

function content(session) {
  const ctx = paceContext();
  const workout = buildWorkout(session, ctx);
  const info = WORKOUTS[session.type];
  const now = today();
  const status = session.status || 'todo';
  const isTest = session.type.startsWith('test_');
  const soon = daysBetween(now, session.date) <= 0 && status === 'todo';
  const heart = heartZones(state.profile);
  const tip = watchTip(session.type);
  return `<div class="session-sheet kind-${kindOf(session.type)}">
    <div class="sheet-date">${formatLongDay(session.date)}${STATUS[status] ? ` · ${STATUS[status]}` : ''}</div>
    <h3>${info.name}</h3>
    <div class="sheet-subtitle">${escapeHtml(workout.subtitle)}</div>
    <div class="facts">
      <div><b class="numeric">${formatKm(workout.km)}</b><span>km circa</span></div>
      <div><b class="numeric">${workout.minutes}</b><span>minuti</span></div>
      <div><b>${info.hard ? 'Impegnativa' : 'Leggera'}</b><span>giornata</span></div>
    </div>
    ${session.note ? `<div class="warning is-note">${escapeHtml(session.note)}</div>` : ''}
    ${soon && !isTest ? '<button class="link-row" data-ready>Come stai oggi?<span>30 secondi</span></button>' : ''}
    <h4>A cosa serve</h4>
    <p class="prose">${info.purpose}</p>
    <h4>La scheda</h4>
    <ol class="steps">${stepList(workout, ctx)}</ol>
    ${heart?.estimated && workout.steps.some((s) => ['facile', 'soglia', 'mezza'].includes(s.zone)) ? '<p class="footnote">* Battiti stimati dall’età: possono sbagliare di 10 o più. Comandano il respiro e la fatica.</p>' : ''}
    <h4>Come farla bene</h4>
    ${list(info.how)}
    <h4>Errori da evitare</h4>
    ${list(info.mistakes)}
    <h4>Se oggi non è giornata</h4>
    <p class="prose">${info.reduced}</p>
    <h4>Sull’orologio</h4>
    ${tip ? `<p class="prose">${tip}</p>` : ''}
    ${session.type === 'race' ? '' : watchDetails(workout, ctx.zones)}
    <div class="warning">${STOP_RULE}</div>
    ${actions(session, now)}
  </div>`;
}

function openReadiness(session) {
  const answers = {};
  const questions = READINESS_QUESTIONS.map(
    (q) =>
      `<button class="check-row" data-ready-key="${q.key}" aria-pressed="false"><span>${q.text}</span><i>${ICONS.check}</i></button>`,
  ).join('');
  openSheet(`<h3>Come stai oggi?</h3>
    <div class="sheet-subtitle">Tocca solo quello che è vero.</div>
    <div class="check-list">${questions}</div>
    <div id="ready-result" aria-live="polite"></div>`);
  const show = () => {
    const result = readiness(answers);
    const canLighten = result.action === 'easier' && !session.light;
    $('#ready-result').innerHTML =
      `<div class="verdict tone-${result.action === 'rest' ? 'bad' : result.action === 'easier' ? 'warn' : 'good'}">
        <b>${result.title}</b><p>${result.text}</p></div>
      ${canLighten ? '<button class="button is-primary" data-lighten>Usa la versione ridotta</button>' : ''}
      ${result.action === 'rest' ? '<button class="button is-primary" data-rest>Salto la seduta di oggi</button>' : ''}
      <button class="button" data-back>Torna alla scheda</button>`;
    onClick('[data-back]', () => openSession(session.id), sheet());
    onClick(
      '[data-lighten]',
      () => {
        lightenSession(session.id);
        render();
        openSession(session.id);
        toast('Scheda alleggerita');
      },
      sheet(),
    );
    onClick(
      '[data-rest]',
      () => {
        skipSession(session.id);
        render();
        closeSheet();
        toast('Riposo segnato');
      },
      sheet(),
    );
  };
  onClick(
    '[data-ready-key]',
    (button) => {
      const key = button.dataset.readyKey;
      answers[key] = !answers[key];
      button.setAttribute('aria-pressed', String(answers[key]));
      show();
    },
    sheet(),
  );
  show();
  scrollSheetToTop();
}

function openMoveTest(session) {
  openSheet(`<h3>Sposta il test</h3>
    <div class="sheet-subtitle">Lascia almeno due giorni tra un test e l’altro.</div>
    <input type="date" id="move-date" min="${today()}" value="${session.date}" aria-label="Nuova data">
    <div class="sheet-actions"><button class="button is-primary" data-save>Sposta</button></div>`);
  onClick(
    '[data-save]',
    () => {
      const date = $('#move-date').value;
      if (!date) return;
      moveSession(session.id, date);
      render();
      openSession(session.id);
    },
    sheet(),
  );
}

export function openSession(id) {
  const session = findSession(id);
  if (!session) return;
  openSheet(content(session));
  scrollSheetToTop();
  const root = sheet();
  onClick('[data-ready]', () => openReadiness(session), root);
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
  onClick('[data-move]', () => openMoveTest(session), root);
  onClick('[data-open-run]', ({ dataset }) => openRun(dataset.openRun), root);
  const toggle = (skipped) => () => {
    skipSession(id, skipped);
    render();
    openSession(id);
  };
  onClick('[data-skip]', toggle(true), root);
  onClick('[data-restore]', toggle(false), root);
}
