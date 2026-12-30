const CACHE_VERSION = '3.0.0';
const CACHE_NAME = `qg-gcm-2027-v${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './data/edital-data.js',
  './data/flashcards-seed.js',
  './data/questions-seed.js',
  './data/lei13022-data.js',
  './data/roadmap-data.js',
  './js/config.js',
  './js/supabase-client.js',
  './js/icons.js',
  './js/storage.js',
  './js/sync.js',
  './js/turma-service.js',
  './js/state.js',
  './js/srs.js',
  './js/analytics.js',
  './js/audio.js',
  './js/ai-mentor.js',
  './js/ui.js',
  './js/app.js',
  './js/views/auth.js',
  './js/views/onboarding.js',
  './js/views/hubs.js',
  './js/views/mentor.js',
  './js/views/turma.js',
  './js/views/dashboard.js',
  './js/views/edital.js',
  './js/views/rotina-timer.js',
  './js/views/flashcards.js',
  './js/views/simulados.js',
  './js/views/taf.js',
  './js/views/posse.js',
  './js/views/lei-seca.js',
  './js/views/backup-settings.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Network-Only estrito para Supabase API / Auth / Edge Functions e qualquer origem externa
  if (
    url.origin !== self.location.origin ||
    url.hostname.includes('supabase.co') ||
    url.pathname.includes('/auth/v1/') ||
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/functions/v1/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
