// Service worker Tek3D : rend le site installable, l'ouvre sans réseau et affiche les notifications push.
// - Pages, icônes et manifeste : réseau d'abord, copie en cache en secours
//   (un logo ou un manifeste mis à jour apparaît tout de suite).
// - /assets/* (fichiers versionnés par Vite) : cache d'abord.
// - Supabase et autres domaines : jamais interceptés (données toujours en direct).
// Changer CACHE vide l'ancien cache à l'activation.
const CACHE = 'tek3d-v3';
const SHELL = ['/', '/camera/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(request, fallback) {
  return fetch(request)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy));
      }
      return res;
    })
    .catch(async () => (await caches.match(request)) || (fallback ? caches.match(fallback) : Response.error()));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, url.pathname.startsWith('/camera') ? '/camera/' : '/'));
    return;
  }

  if (/\.(png|svg|webmanifest)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      }))
    );
  }
});

// ── Notifications push (envoyées par le bridge) ─────────────────────────────
// Charge utile : { title, body, tag?, url? }

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || 'Tek3D';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    tag: data.tag,
    renotify: !!data.tag,
    data: { url: data.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = wins.find((w) => new URL(w.url).origin === self.location.origin);
    if (same) {
      await same.focus();
      if (same.url !== target && 'navigate' in same) await same.navigate(target);
      return;
    }
    await self.clients.openWindow(target);
  })());
});
