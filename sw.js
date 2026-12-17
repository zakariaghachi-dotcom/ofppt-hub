const CACHE = 'ofppt-hub-v3.6.0';
const SHELL = ['./', 'index.html', 'ops.js', 'native.js', 'core.js', 'classeur.js', 'topics.js', 'tests.js', 'features.js', 'omr.js', 'exams.js', 'analysis.js', 'homework.js', 'classroom.js', 'office.js', 'module.js', 'growth.js', 'ui.js', 'official.js', 'online.js', 'sheet.js', 'listen.js', 'teams.js', 'share.html', 'icons/ofppt.png', 'student.html', 'views.js', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-192-maskable.png', 'icons/icon-512-maskable.png', 'icons/mark.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Drive script calls go straight to the network
  // network first, revalidated with the server (no stale HTTP cache after a release), cache fallback (works offline)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
