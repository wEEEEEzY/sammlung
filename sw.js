// Offline-Unterstützung: App-Dateien und angesehene Kartenbilder bleiben gespeichert.
const APP = 'sammlung-app-v12';
const IMG = 'sammlung-bilder-v1';
const API = 'sammlung-daten-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![APP, IMG, API].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // App selbst: erst Netz (damit Updates ankommen), sonst Speicher
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(APP).then(c => c.put(req, copy)); return r; })
      .catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Kartenbilder: erst Speicher, sonst Netz und merken
  if (/assets\.tcgdex\.net|images\.pokemontcg\.io/.test(url.host)) {
    e.respondWith(caches.open(IMG).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  // Kartendaten und Preise: erst Netz, ohne Netz die zuletzt geladene Antwort
  if (/api\.tcgdex\.net|api\.pokemontcg\.io/.test(url.host)) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(API).then(c => c.put(req, copy)); } return r; })
      .catch(() => caches.open(API).then(c => c.match(req)).then(r => r || Response.error())));
  }
});
