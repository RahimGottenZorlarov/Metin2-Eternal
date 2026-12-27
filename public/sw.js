// Metin2 Eternal — Persistent Asset Cache Service Worker
// Heavy 3D models, animations, textures, audio, and Three.js CDN are saved in the browser permanently.
// Code files (.js, .css, .html) always check the server so F5 only downloads updates!
const ASSET_CACHE = 'm2e-assets-v1';
const HEAVY_RE = /\.(glb|fbx|png|jpe?g|webp|mp3|wav|ogg|woff2?)(\?|$)/i;

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== ASSET_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept API or WebSocket endpoints
  if (url.pathname.startsWith('/api/') || url.pathname === '/ws') return;

  const isHeavyLocal = url.origin === self.location.origin && (
    HEAVY_RE.test(url.pathname) ||
    url.pathname.startsWith('/models/') ||
    url.pathname.startsWith('/textures/')
  );
  const isThreeCdn = url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/three@');

  if (isHeavyLocal || isThreeCdn) {
    // Cache-First: serve directly from browser storage (0ms, 0KB network on F5!)
    e.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((resp) => {
            if (resp && resp.ok) cache.put(req, resp.clone());
            return resp;
          });
        })
      )
    );
  }
  // All .js / .css / .html go straight to network (with server ETag/304) so F5 gets only changes!
});
