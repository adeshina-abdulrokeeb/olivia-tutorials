// Works offline: the app shell is saved on first visit, lessons and figures as they are opened.
const V = 'olivia-10', SHELL = ['./', 'css/app.css', 'vendor/katex.min.css', 'vendor/fonts/Unbounded.woff', 'vendor/fonts/Onest.woff', 'data/index.json', 'data/resources.json', 'vendor/three.js', ...['katex.min', 'mhchem.min', 'auto-render.min', 'marked.umd', 'purify.min'].map(f => `vendor/${f}.js`), ...['core', 'net', 'brain', 'nova', 'studio', 'practice', 'views', 'classroom', 'app', 'ai', 'world', 'labs3d'].map(f => `js/${f}.js`), 'js/llm.mjs', 'icons/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // network first, so an update is never mixed with old files; the saved copy is the fallback
  e.respondWith(fetch(e.request).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
