/* Newest version when online, last saved copy when offline. Never touches his progress. */
const NAME = 'crux-files';
/* Hosts let browsers reuse files for a while. Mark ours as always-check, so updates show up straight away. */
const fresh = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) return r; const h = new Headers(r.headers); h.set('Cache-Control', 'no-cache'); return new Response(await r.blob(), { status: r.status, headers: h }); };
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(NAME), r = await fresh('./index.html'), t = await r.clone().text(); await c.put('./', r.clone()); await c.put('./index.html', r);
  const files = [...t.matchAll(/(?:src|href)="([^":]+\.(?:js|css|png))"/g)].map(m => m[1]).concat('manifest.webmanifest', 'icons/192.png', 'icons/512.png');
  await Promise.all(files.map(async f => c.put(f, await fresh(f))));
})()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(NAME); try { const r = await fresh(e.request.url); if (r.ok) await c.put(e.request.url, r.clone()); return r; } catch (x) { return (await c.match(e.request.url, { ignoreSearch: true })) || Response.error(); } })());
});
