/** Avvio dell'app. */
import { refresh } from './app.js';
import { onSaveError, state } from './state.js';
import { playIntro } from './ui/intro.js';
import { registerViews, render } from './ui/router.js';
import { toast } from './ui/toast.js';
import { watchViewport } from './ui/viewport.js';
import { today } from './utils/dates.js';
import { calendarView } from './views/calendar.js';
import { homeView } from './views/home.js';
import { onboardingView } from './views/onboarding.js';
import { plansView } from './views/plans.js';
import { statisticsView } from './views/statistics.js';

onSaveError(() =>
  toast('Non riesco a salvare: memoria piena o bloccata. Fai un backup dalle impostazioni'),
);
watchViewport();
playIntro();
registerViews(
  { home: homeView, calendar: calendarView, stats: statisticsView, plans: plansView },
  onboardingView,
);
if (state.profile) refresh();
render();

// L'app resta aperta per giorni: quando torni, la data e il piano vanno aggiornati.
let day = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || today() === day) return;
  day = today();
  if (!state.profile || onboardingView.editing) return;
  refresh();
  render();
});

// Chiede al browser di non cancellare i dati quando lo spazio scarseggia.
if (!globalThis.claude) navigator.storage?.persist?.().catch(() => {});

// Solo nella versione installabile: fa aprire l'app anche senza rete.
if ('serviceWorker' in navigator && !globalThis.claude && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
