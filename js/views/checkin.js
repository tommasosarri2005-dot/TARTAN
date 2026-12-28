/** "Come stai oggi?": poche domande, poi che cosa fare della seduta e perché. */
import { applyDecision, saveCheckin, todayCheckin } from '../actions/health.js';
import { findSession, skipSession, sessionContext } from '../app.js';
import { CHECKIN_QUESTIONS, defaultAnswers } from '../data/checkin.js';
import { contextFor } from '../domain/adjust.js';
import { applyDay, assessDay } from '../domain/checkin.js';
import { buildWorkout } from '../domain/workouts.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { escapeHtml, formatKm } from '../utils/format.js';
import { openMove } from './agenda.js';
import { bindChips, chips } from './chips.js';
import { field } from './forms.js';
import { openIllness } from './illness.js';
import { openPain } from './pain.js';

const sheet = () => $('#sheet');

const TONES = {
  go: 'good',
  care: 'good',
  ease: 'warn',
  move: 'warn',
  pain: 'warn',
  rest: 'bad',
  illness: 'bad',
};

/** Senza seduta in programma si ragiona come per una corsetta facile. */
const NO_SESSION = { type: 'easy', params: { min: 30 }, min: 30 };

const list = (items) =>
  items.length ? `<ul class="bullets">${items.map((t) => `<li>${t}</li>`).join('')}</ul>` : '';

/** La seduta proposta, accanto a quella che era scritta. */
function preview(session, change) {
  const next = applyDay(session, change, sessionContext(session));
  const built = buildWorkout(next, contextFor({ adjust: change }, sessionContext(session)));
  const notes = [];
  if (change.shift) notes.push(`ritmi più lenti di ${change.shift}″ al km`);
  if (change.effort) notes.push('guarda la fatica, non il ritmo');
  return `<div class="card proposal">
    <b>${built.name}</b>
    <p>${escapeHtml(built.subtitle)}</p>
    <p class="hint">${formatKm(built.km)} km · ${built.minutes} min${notes.length ? ` · ${notes.join(' · ')}` : ''}</p>
  </div>`;
}

const primary = (action, label) =>
  `<button class="button is-primary" data-do="${action}">${label}</button>`;
const plain = (action, label) => `<button class="button" data-do="${action}">${label}</button>`;

/** I bottoni che servono per quel verdetto. */
function buttons(result, session) {
  if (result.action === 'pain') return primary('pain', 'Dimmi dove fa male');
  if (result.action === 'illness') return primary('illness', 'Dimmi che cos’hai');
  if (!session) return primary('close', 'Va bene');
  const keep = plain('close', 'Tengo quella scritta');
  if (result.action === 'ease') return primary('apply', 'Usa questa versione') + keep;
  if (result.action === 'rest') return primary('skip', 'Oggi riposo') + keep;
  if (result.action === 'move') return primary('move', 'Scegli un altro giorno') + keep;
  return primary('close', 'Va bene, vado');
}

function showVerdict(session, answers) {
  const result = assessDay(answers, session || NO_SESSION);
  const free = !session && !['pain', 'illness'].includes(result.action);
  const title = free ? 'Segnato' : result.title;
  const text = free
    ? 'Oggi non hai sedute in programma. Tengo conto di come stai per i prossimi giorni.'
    : result.text;
  openSheet(`<h3>Come stai oggi?</h3>
    <div class="verdict tone-${TONES[result.action]}"><b>${title}</b><p>${text}</p></div>
    ${result.reasons.length ? `<h4>Perché</h4>${list(result.reasons)}` : ''}
    ${session && result.change ? `<h4>Oggi ti propongo</h4>${preview(session, result.change)}` : ''}
    ${result.tips.length ? `<h4>Consigli per oggi</h4>${list(result.tips)}` : ''}
    <div class="sheet-actions">${buttons(result, session)}${plain('back', 'Cambia le risposte')}</div>`);
  scrollSheetToTop();
  const done = (message) => {
    render();
    closeSheet();
    if (message) toast(message);
  };
  const actions = {
    close: () => done(),
    back: () => openCheckin(session?.id),
    apply: () => {
      applyDecision(session.id, result.change);
      done('Seduta di oggi aggiornata');
    },
    skip: () => {
      skipSession(session.id);
      done('Riposo segnato');
    },
    move: () => openMove(session.id),
    pain: () => openPain(),
    illness: () => openIllness(),
  };
  onClick('[data-do]', ({ dataset }) => actions[dataset.do](), sheet());
}

export function openCheckin(sessionId = null) {
  const session = sessionId ? findSession(sessionId) : null;
  const answers = { ...defaultAnswers(), ...structuredClone(todayCheckin() || {}) };
  const questions = CHECKIN_QUESTIONS.map((q) =>
    field(q.label, chips(q.key, q.options, answers[q.key])),
  ).join('');
  openSheet(`<h3>Come stai oggi?</h3>
    <div class="sheet-subtitle">È già tutto su “normale”: tocca solo quello che cambia.</div>
    ${questions}
    <div class="sheet-actions"><button class="button is-primary" data-answer>Cosa faccio oggi?</button></div>`);
  scrollSheetToTop();
  bindChips(sheet(), answers);
  onClick(
    '[data-answer]',
    () => {
      saveCheckin(answers);
      render();
      // La versione ridotta si ricalcola sempre dalla seduta intera.
      showVerdict(session && originalOf(session), answers);
    },
    sheet(),
  );
}

/** La seduta com'era scritta, anche se oggi è già stata alleggerita. */
function originalOf(session) {
  if (!session.light || !session.full) return session;
  const built = buildWorkout(session.full, sessionContext(null));
  return { ...session, ...session.full, km: built.km, min: built.minutes, adjust: null };
}
