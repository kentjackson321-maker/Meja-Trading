/* Meja Trading — service worker: aplikasi tetap terbuka saat offline.
 * Jaringan dulu (maks. 4 dtk) lalu cache, supaya rilis baru langsung terpakai. /api/* dan ping.txt TIDAK pernah di-cache. */
const V = 'meja-trading-v10';
const SHELL = ['./', 'index.html', 'tentang.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== self.location.origin) return;
  if (/\/api(\/|$)/.test(u.pathname) || /ping\.txt$/.test(u.pathname) || /sw\.js$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(V);
    try {
      const res = await Promise.race([fetch(r), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
      if (res && res.ok && res.type === 'basic' && !res.redirected) { try { await cache.put(r, res.clone()); } catch (err) { /* abaikan */ } }
      return res;
    } catch (err) {
      const hit = (await cache.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? await cache.match('index.html') : null);
      if (hit) return hit; throw err;
    }
  })());
});
