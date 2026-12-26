// Works offline: the app shell is saved on first visit, lessons and figures as they are opened.
const V = 'olivia-13', SHELL = ['./', 'css/app.css', 'vendor/katex.min.css', 'vendor/fonts/Unbounded.woff', 'vendor/fonts/Onest.woff', 'data/index.json', 'data/resources.json', 'vendor/three.js', ...['katex.min', 'mhchem.min', 'auto-render.min', 'marked.umd', 'purify.min'].map(f => `vendor/${f}.js`), ...['core', 'net', 'brain', 'nova', 'studio', 'practice', 'views', 'classroom', 'app', 'ai', 'world', 'labs3d'].map(f => `js/${f}.js`), 'js/llm.mjs', 'icons/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
let slow = 0; // while the host is not answering, do not wait for it on every file
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // Network first, so an update is never mixed with old files. If the host does not answer within a few seconds (some networks
  // block it at times), the saved copy opens instead. Classes do not need the host, so they carry on.
  const v = u.searchParams.get('v'); // never hand an older file to a newer page
  const saved = async () => (await caches.match(e.request)) || (!v || 'olivia-' + v === V ? await caches.match(e.request, { ignoreSearch: true }) : undefined) || (e.request.mode === 'navigate' ? caches.match('./') : undefined);
  const net = fetch(e.request).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; });
  e.respondWith((async () => {
    const wait = Date.now() < slow ? 250 : 4000, r = await Promise.race([net.catch(() => null), new Promise(f => setTimeout(f, wait, 'slow'))]);
    if (r && r !== 'slow') { slow = 0; return r; }
    const c = await saved(); if (c) { slow = Date.now() + 60000; return c; }
    return net.catch(() => Response.error());
  })());
});
