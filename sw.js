/**
 * Fa funzionare l'app senza rete e la tiene aggiornata. A ogni pubblicazione va aumentato
 * VERSION, qui e in js/config.js; un file nuovo va aggiunto all'elenco (lo controlla `npm test`).
 */
const VERSION = 6;
const CACHE_NAME = `tartan-v${VERSION}`;
const PAGE = './index.html';

const FILES = [
  './index.html',
  './manifest.webmanifest',
  './barlow-700.woff2',
  './barlow-800.woff2',
  './css/app.css',
  './css/calendar.css',
  './css/base.css',
  './css/components.css',
  './css/layout.css',
  './css/intro.css',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './intro/intro.mp4',
  './intro/poster.jpg',
  './js/actions/calendar.js',
  './js/actions/health.js',
  './js/app.js',
  './js/config.js',
  './js/data/body.js',
  './js/data/checkin.js',
  './js/data/group.js',
  './js/data/guide.js',
  './js/data/icons.js',
  './js/data/library.js',
  './js/data/library/aches.js',
  './js/data/library/entry.js',
  './js/data/library/food.js',
  './js/data/library/gear.js',
  './js/data/library/health.js',
  './js/data/library/mind.js',
  './js/data/library/places.js',
  './js/data/library/planning.js',
  './js/data/library/racing.js',
  './js/data/library/running.js',
  './js/data/outcomes.js',
  './js/data/situations.js',
  './js/db.js',
  './js/domain/adapt.js',
  './js/domain/adjust.js',
  './js/domain/briefing.js',
  './js/domain/calendar.js',
  './js/domain/checkin.js',
  './js/domain/coach.js',
  './js/domain/context.js',
  './js/domain/demo.js',
  './js/domain/fitness.js',
  './js/domain/focus.js',
  './js/domain/illness.js',
  './js/domain/insights.js',
  './js/domain/pain.js',
  './js/domain/plan.js',
  './js/domain/race.js',
  './js/domain/recap.js',
  './js/domain/reschedule.js',
  './js/domain/restrictions.js',
  './js/domain/runs.js',
  './js/domain/screening.js',
  './js/domain/signals.js',
  './js/domain/sizing.js',
  './js/domain/stats.js',
  './js/domain/status.js',
  './js/domain/strength.js',
  './js/domain/track.js',
  './js/domain/watch.js',
  './js/domain/workouts.js',
  './js/import/csv.js',
  './js/import/fit.js',
  './js/import/index.js',
  './js/import/xml.js',
  './js/import/zip.js',
  './js/main.js',
  './js/opening-check.js',
  './js/state.js',
  './js/ui/charts.js',
  './js/ui/dom.js',
  './js/ui/graphics.js',
  './js/ui/intro.js',
  './js/ui/router.js',
  './js/ui/sheet.js',
  './js/ui/toast.js',
  './js/ui/viewport.js',
  './js/utils/dates.js',
  './js/utils/format.js',
  './js/views/agenda.js',
  './js/views/ask.js',
  './js/views/backup.js',
  './js/views/calendar-grid.js',
  './js/views/calendar.js',
  './js/views/checkin.js',
  './js/views/chips.js',
  './js/views/coach-hub.js',
  './js/views/common.js',
  './js/views/forms.js',
  './js/views/garmin.js',
  './js/views/home.js',
  './js/views/illness.js',
  './js/views/log-run.js',
  './js/views/onboarding.js',
  './js/views/pain.js',
  './js/views/plans.js',
  './js/views/raceplan.js',
  './js/views/run.js',
  './js/views/session.js',
  './js/views/settings.js',
  './js/views/situations.js',
  './js/views/statistics.js',
  './js/views/strength.js',
  './js/views/test-preset.js',
  './js/views/test-result.js',
];

async function fill() {
  const cache = await caches.open(CACHE_NAME);
  // "reload" salta la cache del browser: servono i file appena pubblicati.
  await cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })));
}

async function install() {
  await fill();
  await self.skipWaiting();
}

async function activate() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith('tartan-') && name !== CACHE_NAME);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

/** Safari chiede i video a pezzi ("Range") e vuole indietro proprio quel pezzo. */
async function cutRange(response, range) {
  const file = await response.blob();
  const [, from, to] = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = from ? Number(from) : Math.max(0, file.size - Number(to));
  const end = from && to ? Math.min(Number(to), file.size - 1) : file.size - 1;
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${file.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function respond(event) {
  const { request } = event;
  const cache = await caches.open(CACHE_NAME);
  const isPage = request.mode === 'navigate';
  const saved = await cache.match(isPage ? PAGE : request, { ignoreSearch: true });
  const range = request.headers.get('Range');
  if (saved && range) return cutRange(saved, range);
  if (saved) return saved;
  // IRON vive sullo stesso sito e, aggiornandosi, cancella anche questa memoria: la si ricrea.
  if (isPage) event.waitUntil(fill().catch(() => {}));
  return fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const isOwnFile = new URL(event.request.url).origin === self.location.origin;
  if (event.request.method === 'GET' && isOwnFile) event.respondWith(respond(event));
});
