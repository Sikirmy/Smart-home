// Hält die App-Dateien vor. Gerätedaten und Kamerabilder werden nie gespeichert.
const CACHE = 'smarthome';
const SCOPE = new URL('./', location).pathname;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  const key = url.origin + url.pathname; // ohne ?code=… der Anmeldung
  // Erst das Netz fragen (Home Assistant erlaubt sonst 31 Tage alte Dateien), offline aus dem Speicher.
  e.respondWith(fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) (await caches.open(CACHE)).put(key, r.clone());
    return r;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
