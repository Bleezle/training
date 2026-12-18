/*
 * Service Worker: speichert alle App-Dateien, damit die App offline läuft.
 * WICHTIG bei jedem Update: CACHE-Version unten hochzählen (z. B. v2 → v3),
 * sonst sieht das iPhone die neuen Dateien nicht.
 */

const CACHE = 'trainingsapp-v5';

const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/plan.js',
  './js/store.js',
  './js/foods.js',
  './js/nutrition.js',
  './js/report.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Erst aus dem Speicher (schnell, offline), sonst aus dem Netz
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(hit => hit || fetch(event.request))
  );
});
