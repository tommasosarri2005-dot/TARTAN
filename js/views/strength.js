/** La seduta di forza: riga nella settimana e scheda con gli esercizi. */
import { openPain } from '../actions/health.js';
import { findStrengthDay, health, toggleStrength } from '../app.js';
import { ICONS } from '../data/icons.js';
import { STRENGTH_SITUATIONS } from '../data/situations.js';
import { STRENGTH_RULES, strengthSession } from '../domain/strength.js';
import { save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { situationList } from './situations.js';
import { formatDay, formatLongDay } from '../utils/format.js';

const sheet = () => $('#sheet');

const options = () => ({
  place: state.set.strengthPlace === 'home' ? 'home' : 'gym',
  gentle: health().blockHard,
  noJumps: openPain().some((episode) => !episode.closed),
});

export function strengthRow(day, { dateLabel = formatDay(day.date) } = {}) {
  const session = strengthSession(day, options());
  const done = Boolean(state.strength[day.date]);
  return `<button class="session-row kind-strength ${done ? 'is-done' : ''}" data-strength="${day.date}">
    <span class="session-mark">${done ? ICONS.check : ICONS.strength}</span>
    <span class="session-text"><b>${session.name}</b><span>${session.minutes} minuti</span></span>
    <span class="session-side"><b>${dateLabel}</b><span>${done ? 'Fatta' : ''}</span></span>
  </button>`;
}

export function openStrength(date) {
  const day = findStrengthDay(date);
  if (!day) return;
  const current = options();
  const session = strengthSession(day, current);
  const done = Boolean(state.strength[date]);
  const places =
    current.gentle || day.addon
      ? ''
      : `<div class="segmented">${[
          ['gym', 'In palestra'],
          ['home', 'A casa'],
        ]
          .map(
            ([key, label]) =>
              `<button data-place="${key}" class="${current.place === key ? 'is-active' : ''}">${label}</button>`,
          )
          .join('')}</div>`;
  openSheet(`<div class="session-sheet">
    <div class="sheet-date">${formatLongDay(date)}${done ? ' · Fatta' : ''}</div>
    <h3>${session.name}</h3>
    <div class="sheet-subtitle">Circa ${session.minutes} minuti</div>
    ${session.notes.map((text) => `<div class="warning is-note">${text}</div>`).join('')}
    <p class="prose">${session.goal}</p>
    ${places}
    <ul class="sets">${session.exercises
      .map(
        (e) =>
          `<li><span>${e.name}${e.note ? `<small>${e.note}</small>` : ''}</span><b class="numeric">${e.sets}</b></li>`,
      )
      .join('')}</ul>
    <ul class="bullets">${STRENGTH_RULES.map((rule) => `<li>${rule}</li>`).join('')}</ul>
    ${situationList(STRENGTH_SITUATIONS)}
    ${current.place === 'home' && !current.gentle && !day.addon ? '<p class="footnote">A casa è molto meglio di niente, ma il guadagno sulla corsa si vede soprattutto con carichi veri.</p>' : ''}
    <div class="sheet-actions">
      <button class="button ${done ? '' : 'is-primary'}" data-done>${done ? 'Segna come non fatta' : 'Fatta'}</button>
    </div>
  </div>`);
  scrollSheetToTop();
  onClick(
    '[data-place]',
    ({ dataset }) => {
      state.set.strengthPlace = dataset.place;
      save();
      render();
      openStrength(date);
    },
    sheet(),
  );
  onClick(
    '[data-done]',
    () => {
      toggleStrength(date);
      render();
      openStrength(date);
      if (state.strength[date]) toast('Forza segnata');
    },
    sheet(),
  );
}
