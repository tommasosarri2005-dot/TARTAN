/** Raffreddore, febbre e il resto: fermarsi e rientrare. */
import { openSickness, recoverIllness, removeEpisode, startIllness } from '../actions/health.js';
import { HEART_WARNING, ILLNESSES, illnessById, returnEnd } from '../domain/illness.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { formatLongDay } from '../utils/format.js';

const sheet = () => $('#sheet');

function choose() {
  const rows = ILLNESSES.map(
    (i) =>
      `<button class="link-row is-stacked" data-illness="${i.id}"><span>${i.name}<small>${i.detail}</small></span></button>`,
  ).join('');
  openSheet(`<h3>Non sto bene</h3>
    <div class="sheet-subtitle">Scegli quello che ti somiglia di più.</div>
    <div class="settings-list">${rows}</div>
    <div class="warning">${HEART_WARNING}</div>`);
  scrollSheetToTop();
  onClick(
    '[data-illness]',
    ({ dataset }) => {
      startIllness(dataset.illness);
      render();
      openIllness();
    },
    sheet(),
  );
}

function situation(episode, info) {
  if (!info.stop) {
    return 'Se i sintomi restano solo sopra il collo puoi correre piano e poco: le sedute sono già alleggerite.';
  }
  if (!episode.recovered) {
    return 'La corsa è sospesa. Quando stai bene da un giorno intero, senza medicine, tocca il bottone qui sotto.';
  }
  return `Stai rientrando: piano più leggero fino a ${formatLongDay(returnEnd(episode))}. Prima brevi corse facili, poi il resto.`;
}

function status(episode) {
  const info = illnessById(episode.type);
  openSheet(`<h3>${info.name}</h3>
    <div class="sheet-subtitle">Segnato ${formatLongDay(episode.opened)}</div>
    <div class="verdict tone-${episode.recovered || !info.stop ? 'warn' : 'bad'}"><b>${info.stop && !episode.recovered ? 'Niente corsa' : 'Con calma'}</b>
      <p>${situation(episode, info)}</p></div>
    <div class="warning">${HEART_WARNING}</div>
    <div class="sheet-actions">
      ${episode.recovered ? '' : `<button class="button is-primary" data-well>${info.stop ? 'Sto bene da un giorno intero' : 'Mi è passato'}</button>`}
      <button class="button" data-other>${episode.recovered ? 'Sono di nuovo ammalato' : 'È un’altra cosa'}</button>
      <button class="button" data-wrong>Segnato per errore: cancella</button>
    </div>`);
  scrollSheetToTop();
  onClick(
    '[data-well]',
    () => {
      recoverIllness(episode.id);
      render();
      if (info.stop) status(episode);
      else closeSheet();
      toast(info.stop ? 'Bene. Rientro preparato' : 'Bene. Piano normale');
    },
    sheet(),
  );
  onClick('[data-other]', choose, sheet());
  onClick(
    '[data-wrong]',
    () => {
      removeEpisode(episode.id);
      render();
      closeSheet();
      toast('Cancellato');
    },
    sheet(),
  );
}

export function openIllness() {
  const episode = openSickness();
  if (episode) status(episode);
  else choose();
}
