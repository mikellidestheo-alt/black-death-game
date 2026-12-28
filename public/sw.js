// Keeps a copy of everything the game has loaded, then quietly fetches the rest, so a second visit works with no internet.
// The build writes the file list and a version into the two lines below (see vite.config.ts).
const VERSION = 'dev';
const FILES = [];
const NAME = `black-death-${VERSION}`;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.filter((f) => !f.startsWith('models/') && !f.startsWith('music/')))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('black-death-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// The page asks for the big files once the title is up.
self.addEventListener('message', (e) => {
  if (e.data !== 'rest') return;
  e.waitUntil(caches.open(NAME).then(async (c) => { for (const f of FILES) if (!(await c.match(f))) await c.add(f).catch(() => undefined); }));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  const keep = async (r) => { if (r.ok && r.status === 200) { const c = await caches.open(NAME); await c.put(page ? './' : url.origin + url.pathname, r.clone()); } return r; };
  // Safari asks for sound in pieces, so a saved track has to be cut to size.
  const part = async (r) => {
    const m = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range') ?? ''); if (!m) return r;
    const b = await r.arrayBuffer(), a = Number(m[1]), z = m[2] ? Math.min(Number(m[2]), b.byteLength - 1) : b.byteLength - 1;
    return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') ?? 'audio/mpeg', 'Content-Range': `bytes ${a}-${z}/${b.byteLength}`, 'Content-Length': String(z - a + 1), 'Accept-Ranges': 'bytes' } });
  };
  // The page itself: newest first, saved copy if there is no internet. Everything else: saved copy first.
  e.respondWith(page ? fetch(e.request).then(keep).catch(() => caches.match('./')) : caches.match(url.origin + url.pathname).then((hit) => (hit ? part(hit) : e.request.headers.has('range') ? fetch(e.request) : fetch(e.request).then(keep))));
});
