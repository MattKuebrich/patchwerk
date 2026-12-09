/* Patchwerk's service worker. web/build_page.py writes it beside index.html with the version and the list of files filled in.
 * The page and the firmware: the network first (a new release shows at once), the copy kept here when there is no network
 * (the page opens and the emulator plays offline). The fonts: the copy first. Nothing but GET is touched. */
const CACHE = 'pwdev-v1.0.4-3a7008a1';
const FILES = ["./", "manifest.webmanifest", "brand/icon-192.png", "brand/icon-512.png", "brand/icon-maskable-512.png", "brand/apple-touch-icon.png", "cheatsheet.html", "credits.html", "samples.html", "patchwerk-v1.0.4.fwsc"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => { /* kept when it is first used */ }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('pwdev-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const own = u.origin === self.location.origin;
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!own && !font) return;
  if (font) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(r);
      if (hit) return hit;
      try { const res = await fetch(r); if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }
      catch (_) { return Response.error(); }
    }));
    return;
  }
  e.respondWith(fetch(r).then((res) => {
    if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })
    .then((hit) => hit || (r.mode === 'navigate' ? caches.match('./') : undefined) || Response.error())));
});
