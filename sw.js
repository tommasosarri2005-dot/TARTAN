/**
 * Fa funzionare l'app senza rete e la tiene aggiornata. A ogni pubblicazione va aumentato
 * VERSION, qui e in js/config.js; un file nuovo va aggiunto all'elenco (lo controlla `npm test`).
 */
const VERSION = 3;
const CACHE_NAME = `tartan-v${VERSION}`;
const PAGE = './index.html';

const FILES = [
  './index.html',
  './manifest.webmanifest',
  './barlow-700.woff2',
  './barlow-800.woff2',
  './css/app.css',
  './css/base.css',
  './css/components.css',
  './css/layout.css',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/config.js',
  './js/data/group.js',
  './js/data/guide.js',
  './js/data/icons.js',
  './js/db.js',
  './js/domain/adapt.js',
  './js/domain/coach.js',
  './js/domain/demo.js',
  './js/domain/fitness.js',
  './js/domain/plan.js',
  './js/domain/race.js',
  './js/domain/recap.js',
  './js/domain/runs.js',
  './js/domain/screening.js',
  './js/domain/sizing.js',
  './js/domain/stats.js',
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
  './js/state.js',
  './js/ui/charts.js',
  './js/ui/dom.js',
  './js/ui/graphics.js',
  './js/ui/router.js',
  './js/ui/sheet.js',
  './js/ui/toast.js',
  './js/ui/viewport.js',
  './js/utils/dates.js',
  './js/utils/format.js',
  './js/views/backup.js',
  './js/views/calendar.js',
  './js/views/common.js',
  './js/views/forms.js',
  './js/views/garmin.js',
  './js/views/home.js',
  './js/views/log-run.js',
  './js/views/onboarding.js',
  './js/views/plans.js',
  './js/views/raceplan.js',
  './js/views/run.js',
  './js/views/session.js',
  './js/views/settings.js',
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

async function respond(event) {
  const { request } = event;
  const cache = await caches.open(CACHE_NAME);
  const isPage = request.mode === 'navigate';
  const saved = await cache.match(isPage ? PAGE : request, { ignoreSearch: true });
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
