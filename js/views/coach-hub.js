/** La stanza del coach: come ti vede in questo periodo e tutto quello che puoi dirgli. */
import { openSickness, openPain as openPains } from '../actions/health.js';
import { paceContext, todaySession } from '../app.js';
import { areaById } from '../data/body.js';
import { coachStatus } from '../domain/status.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { today } from '../utils/dates.js';
import { escapeHtml, formatDay } from '../utils/format.js';
import { openBlocks, openTune } from './agenda.js';
import { openAsk } from './ask.js';
import { openCheckin } from './checkin.js';
import { toneIcon } from './common.js';
import { openIllness } from './illness.js';
import { openPain } from './pain.js';

const sheet = () => $('#sheet');

export const currentStatus = () =>
  coachStatus({
    plan: state.plan,
    runs: state.runs,
    shoes: state.shoes,
    checkins: state.checkins,
    episodes: state.episodes,
    today: today(),
    zones: paceContext().zones,
    tests: state.tests,
    hrMeds: Boolean(state.profile?.hrMeds),
  });

function statusBox(status) {
  if (!status) {
    return '<div class="card muted">Con qualche corsa registrata ti dico come sta andando: carico, ritmi, costanza.</div>';
  }
  const items = status.items
    .map(
      (i) => `<li class="tone-${i.tone}"><span class="point-icon">${toneIcon(i.tone)}</span>
        <div><b>${escapeHtml(i.title)}</b><p>${escapeHtml(i.text)}</p></div></li>`,
    )
    .join('');
  return `<section class="coach tone-${status.tone}"><h4>${status.title}</h4><ul>${items}</ul></section>`;
}

/** Le ultime correzioni al piano, dalla più recente: così si capisce perché è cambiato. */
function diary() {
  const entries = (state.plan?.log || []).slice(-8).reverse();
  if (!entries.length) return '';
  const rows = entries
    .map((e) => `<li><b>${formatDay(e.date)}</b> ${escapeHtml(e.text)}</li>`)
    .join('');
  return `<details class="help"><summary>Cosa ho cambiato nel piano</summary>
    <ul class="bullets">${rows}</ul></details>`;
}

const row = (action, label, hint) =>
  `<button class="link-row is-stacked" data-go="${action}"><span>${label}<small>${hint}</small></span></button>`;

export function openCoach() {
  const pains = openPains()
    .map((e) => row(`pain:${e.id}`, `Come va: ${areaById(e.area).short}`, 'aggiorna il dolore'))
    .join('');
  const sick = openSickness();
  openSheet(`<h3>Il coach</h3>
    ${statusBox(currentStatus())}
    <h4>Dimmi cosa succede</h4>
    <div class="settings-list">
      ${pains}
      ${row('checkin', 'Come stai oggi?', 'sonno, gambe, meteo, tempo: adatto la seduta')}
      ${row('pain', 'Ho un dolore', 'ti dico se fermarti e come rientrare')}
      ${row('illness', sick ? 'Come sto adesso' : 'Non sto bene', 'raffreddore, febbre, stomaco')}
      ${row('blocks', 'Certi giorni non posso correre', 'sposto le sedute che contano')}
      ${row('tune', 'Voglio fare una gara di prova', '5, 10 o 15 km prima della mezza')}
      ${row('ask', 'Chiedi al coach', 'crampi, caldo, cibo, scarpe, gara e molto altro')}
    </div>
    ${diary()}`);
  scrollSheetToTop();
  const actions = {
    checkin: () => openCheckin(todaySession()?.id),
    pain: (id) => openPain({ episodeId: id }),
    illness: openIllness,
    blocks: openBlocks,
    tune: openTune,
    ask: () => openAsk(),
  };
  onClick(
    '[data-go]',
    ({ dataset }) => {
      const [name, id] = dataset.go.split(':');
      actions[name](id || null);
    },
    sheet(),
  );
}
