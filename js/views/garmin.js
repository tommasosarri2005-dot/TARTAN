/** Collegare il Garmin: come portare le corse in Tartan e gli allenamenti sull'orologio. */
import { watchSteps } from '../domain/watch.js';
import { save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { closeSheet, openSheet, scrollSheetToTop } from '../ui/sheet.js';

const numbered = (items) =>
  `<ol class="howto">${items.map((text) => `<li>${text}</li>`).join('')}</ol>`;

const block = (title, body, open = false) =>
  `<details class="help howto-block" ${open ? 'open' : ''}><summary>${title}</summary>${body}</details>`;

const DOWNLOAD = numbered([
  'Finita la corsa, sincronizza l’orologio con l’app Garmin Connect come fai sempre.',
  'Sul telefono apri <b>Safari</b> (non l’app Garmin: dall’app il file non si può scaricare) e vai su <b>connect.garmin.com</b>. Entra con il tuo account.',
  'Apri l’attività dalla lista delle attività.',
  'Tocca l’<b>ingranaggio</b> in alto e scegli <b>Esporta originale</b>. Si scarica un file .ZIP.',
  'Torna in Tartan, tocca <b>Aggiungi una corsa</b> → <b>Scegli il file Garmin</b> e cercalo nella cartella <b>Download</b>. Non serve aprire lo ZIP.',
]);

const HISTORY = `${numbered([
  'Su connect.garmin.com apri <b>Attività</b> → <b>Tutte le attività</b>.',
  'Scorri fino in fondo: vengono esportate solo le righe già caricate.',
  'Tocca <b>Esporta CSV</b> e scegli quel file in Tartan.',
])}<p>Il CSV ha distanze, tempi e battiti, non il percorso né i giri. Serve a partire con lo storico.</p>`;

const WATCH = `${numbered([
  'Apri una seduta in Tartan e tocca <b>Crealo sull’orologio</b>: trovi i passi già pronti.',
  'Nell’app Garmin Connect: <b>Menu</b> → <b>Allenamento e pianificazione</b> → <b>Allenamenti</b> → <b>Crea allenamento</b> → <b>Corsa</b>.',
  'Aggiungi i passi come li vedi in Tartan (per le ripetizioni usa <b>Ripeti</b>), poi <b>Salva</b>.',
  'Tocca l’icona per <b>inviarlo al dispositivo</b> e sincronizza. Sull’orologio lo trovi negli allenamenti della corsa.',
])}<p>Con un allenamento a passi l’orologio segna un giro a ogni passo: così Tartan legge le ripetizioni da sola. Se compaiono anche giri ogni chilometro, spegni <b>Auto Lap</b> per quell’uscita.</p>`;

const TROUBLE = `<ul class="bullets">
  <li><b>Non vedo l’ingranaggio o il sito apre l’app.</b> In Safari tieni premuto il tasto per ricaricare e chiedi il <b>sito desktop</b>.</li>
  <li><b>“Nessuna corsa nel file”.</b> Il file non è un’attività di corsa o camminata (per esempio è un allenamento salvato o le impostazioni).</li>
  <li><b>“Data nel futuro”.</b> Controlla data e ora dell’orologio.</li>
  <li><b>Corsa doppia.</b> Non succede: se l’avevi già scritta a mano, il file la completa e tiene fatica, dolore e scarpe.</li>
</ul>`;

const AUTOMATIC = `<p>Per ora il passaggio è a mano: circa un minuto per corsa. La sincronizzazione automatica richiede un piccolo server che custodisca l’accesso al tuo account Garmin: è il passo successivo, non ancora attivo.</p>
  <p>Non scrivere mai password o chiavi di Garmin dentro Tartan: oggi non le chiede e non le usa.</p>`;

export function openGarminGuide() {
  state.set.garminSeen = true;
  save();
  openSheet(`<h3>Collega il tuo Garmin</h3>
    <div class="sheet-subtitle">Le corse passano dall’orologio a Tartan con un file. Gli allenamenti vanno sull’orologio da Garmin Connect.</div>
    ${block('Portare una corsa in Tartan', DOWNLOAD, true)}
    ${block('Portare tutto lo storico', HISTORY)}
    ${block('Mandare un allenamento all’orologio', WATCH)}
    ${block('Se qualcosa non va', TROUBLE)}
    ${block('E la sincronizzazione automatica?', AUTOMATIC)}
    <div class="warning is-note">Su iPhone aggiungi prima Tartan alla schermata Home e <b>poi</b> inserisci i tuoi dati: Safari e l’icona sulla Home tengono memorie separate.</div>
    <div class="sheet-actions"><button class="button is-primary" data-close>Ho capito</button></div>`);
  scrollSheetToTop();
  onClick('[data-close]', closeSheet, $('#sheet'));
}

const stepLine = (step) =>
  `<li><b>${step.name}</b><span>${[step.length, step.goal].filter(Boolean).join(', ')}</span></li>`;

/** I passi di una seduta, pronti da ricopiare in Garmin Connect. */
export function watchDetails(workout, zones) {
  const items = watchSteps(workout, zones)
    .map((step) =>
      step.repeat
        ? `<li class="is-repeat"><b>Ripeti ${step.repeat} volte</b><ul>${step.steps.map(stepLine).join('')}</ul></li>`
        : stepLine(step),
    )
    .join('');
  return `<details class="help howto-block"><summary>Crealo sull’orologio, passo per passo</summary>
    <ol class="watch-steps">${items}</ol>
    <p>In Garmin Connect: Allenamenti → Crea allenamento → Corsa. Poi salva e invia all’orologio.</p>
    <button class="small-button" data-garmin>Guida completa</button>
  </details>`;
}
