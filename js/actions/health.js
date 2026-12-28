/** Azioni su come stai: risposte del giorno, dolori, malattie. */
import { findSession, paceContext, refresh } from '../app.js';
import { changeToday, restoreFull } from '../domain/adapt.js';
import { applyDay } from '../domain/checkin.js';
import { makeIllness, recover } from '../domain/illness.js';
import { addCheck, makeEpisode } from '../domain/pain.js';
import { openEpisodes } from '../domain/restrictions.js';
import { save, state } from '../state.js';
import { today } from '../utils/dates.js';

let counter = 0;
const newId = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Quante giornate di risposte tenere: bastano per le tendenze. */
const KEEP_CHECKINS = 90;

export function saveCheckin(answers) {
  state.checkins[today()] = answers;
  for (const date of Object.keys(state.checkins).sort().slice(0, -KEEP_CHECKINS)) {
    delete state.checkins[date];
  }
  save();
}

export const todayCheckin = () => state.checkins[today()] || null;

/**
 * Applica alla seduta di oggi la scelta fatta dopo "Come stai?".
 * Parte sempre dalla seduta intera, così rispondere due volte non taglia due volte.
 */
export function applyDecision(id, change) {
  const session = findSession(id);
  if (!session) return;
  const ctx = paceContext();
  restoreFull(session, ctx);
  const next = applyDay(session, change, ctx);
  const shorter = change.tired || change.easyOnly || change.minutes || change.factor < 1;
  changeToday(session, next, ctx, {
    note: shorter
      ? 'Versione di oggi, adattata a come stai.'
      : 'Ritmi di oggi adattati alle condizioni.',
    adjust: { shift: change.shift || 0, effort: Boolean(change.effort) },
  });
  refresh();
}

export const openPain = () =>
  openEpisodes(state.episodes, today()).filter((episode) => episode.kind === 'pain');

export const openSickness = () =>
  openEpisodes(state.episodes, today()).find(
    (episode) => episode.kind === 'illness' && !episode.closed,
  ) || null;

export const findEpisode = (id) => state.episodes.find((episode) => episode.id === id) || null;

const painIn = (area) => openPain().find((episode) => episode.area === area && !episode.closed);

/**
 * Segnala un dolore. Se per la stessa zona c'è già un episodio aperto, è un aggiornamento.
 * @returns {{episode: object, up?: boolean, down?: boolean, closed?: boolean}}
 */
export function reportPain(report) {
  const open = painIn(report.area);
  if (open) return checkPain(open.id, report);
  const episode = makeEpisode(report, today(), newId('p'));
  state.episodes.push(episode);
  refresh();
  return { episode };
}

export function checkPain(id, report) {
  const episode = findEpisode(id);
  if (!episode) return { episode: null };
  const outcome = addCheck(episode, report, today());
  refresh();
  return { episode, ...outcome };
}

export function startIllness(type) {
  const current = openSickness();
  if (current && !current.recovered) {
    current.type = type;
  } else {
    if (current) current.closed = today();
    state.episodes.push(makeIllness(type, today(), newId('i')));
  }
  refresh();
  return openSickness();
}

export function recoverIllness(id) {
  const episode = findEpisode(id);
  if (!episode) return;
  recover(episode, today());
  refresh();
}

/** Segnalato per sbaglio, o passato del tutto. */
export function removeEpisode(id) {
  state.episodes = state.episodes.filter((episode) => episode.id !== id);
  refresh();
}
