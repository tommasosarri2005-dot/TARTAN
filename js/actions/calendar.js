/** Azioni sul calendario: giorni occupati, gare di prova, spostamenti. */
import { findSession, paceContext, refresh, runDates } from '../app.js';
import { restoreFull } from '../domain/adapt.js';
import {
  isBlocked,
  isRaceDay,
  liftBlocks,
  moveInPlan,
  moveOptions,
  tuneClash,
} from '../domain/reschedule.js';
import { state } from '../state.js';
import { addDays, today } from '../utils/dates.js';

let counter = 0;
const newId = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

export const comingBlocks = () =>
  state.blocks.filter((block) => block.to >= today()).sort((a, b) => a.from.localeCompare(b.from));

export function addBlock({ from, to, reason }) {
  const [start, end] = [from, to].sort();
  state.blocks.push({ id: newId('b'), from: start, to: end, reason });
  refresh();
}

export function removeBlock(id) {
  if (state.plan) liftBlocks(state.plan, today());
  state.blocks = state.blocks.filter((block) => block.id !== id);
  refresh();
}

export const comingTunes = () =>
  state.tuneRaces
    .filter((race) => race.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date));

/** @returns {boolean} `false` se c'è un'altra gara di prova troppo vicina */
export function addTune({ date, km }) {
  if (tuneClash(comingTunes(), date)) return false;
  state.tuneRaces = state.tuneRaces.filter((race) => race.date !== date);
  state.tuneRaces.push({ id: newId('g'), date, km });
  refresh();
  return true;
}

export function removeTune(id) {
  state.tuneRaces = state.tuneRaces.filter((race) => race.id !== id);
  refresh();
}

/** Un test di inizio percorso non ha una settimana: bastano i prossimi giorni liberi. */
function testMoves(session) {
  return Array.from({ length: 10 }, (_, i) => addDays(today(), i))
    .filter((date) => date !== session.date && !isBlocked(date, state.blocks))
    .map((date) => ({ date, warning: '' }));
}

/** I giorni dove si può spostare una seduta, con l'eventuale avvertimento. */
export function movesFor(id) {
  const session = findSession(id);
  // Le gare hanno la loro data.
  if (!session || isRaceDay(session)) return [];
  if (state.testSessions.includes(session)) return testMoves(session);
  if (!state.plan) return [];
  const context = { today: today(), blocks: state.blocks, ran: runDates() };
  return moveOptions(state.plan, session, context);
}

export function moveSession(id, date) {
  if (!movesFor(id).some((option) => option.date === date)) return;
  const session = findSession(id);
  restoreFull(session, paceContext());
  if (state.testSessions.includes(session)) session.date = date;
  else moveInPlan(state.plan, id, date);
  refresh();
}
