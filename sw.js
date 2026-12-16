const APP = "sammlung-app-v21";
const IMG = "sammlung-bilder-v1";
const API = "sammlung-daten-v1";
const SHARE = "sammlung-geteilt";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./peerjs.min.js"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => ![APP, IMG, API, SHARE].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "POST" && new URL(req.url).pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData(), f = fd.get("backup");
        if (f && typeof f.text === "function") {
          const c = await caches.open(SHARE);
          await c.put("shared-backup", new Response(await f.text(), { headers: { "X-Name": encodeURIComponent(f.name || "Backup") } }));
        }
      } catch (err) {
      }
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then((r) => {
      const copy = r.clone();
      caches.open(APP).then((c) => c.put(req, copy));
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("./index.html"))));
    return;
  }
  if (/assets\.tcgdex\.net|images\.pokemontcg\.io/.test(url.host)) {
    e.respondWith(caches.open(IMG).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok || r.type === "opaque") c.put(req, r.clone());
      return r;
    }))));
    return;
  }
  if (/api\.tcgdex\.net|api\.pokemontcg\.io/.test(url.host)) {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) {
        const copy = r.clone();
        caches.open(API).then((c) => c.put(req, copy));
      }
      return r;
    }).catch(() => caches.open(API).then((c) => c.match(req)).then((r) => r || Response.error())));
  }
});
