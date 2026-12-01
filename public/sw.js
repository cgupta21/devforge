/**
 * DevForge Production Service Worker
 * Implements Stale-While-Revalidate caching for core application shell and assets.
 * On-demand caching for lazy tool modules.
 * Strictly NEVER caches user inputs, cryptographic keys, outputs, or form data.
 */

const CACHE_PREFIX = 'devforge-cache-';
// Semantic app version (kept in sync with package.json).
const APP_VERSION = 'v1.1.1';
// Deterministic build identifier injected by the SEO/build step from the
// generated asset manifest (same inputs -> same id; different assets -> new id).
// This prevents same-version redeploys from reusing incompatible caches while
// avoiding random/timestamp-only invalidation. The placeholder is replaced in
// the built dist/sw.js only; the source keeps the placeholder.
const BUILD_ID = '__BUILD_ID__';
const CACHE_NAME = `${CACHE_PREFIX}${APP_VERSION}-${BUILD_ID}`;

// App shell assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/brand/icon.svg',
  '/brand/favicon.ico',
  '/brand/apple-touch-icon.png',
  '/brand/android-192.png',
  '/brand/android-512.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[ServiceWorker] Pre-cache warning:', err);
        throw err;
      });
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
              return caches.delete(key);
            }
          }),
        );
      })
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle HTTP/HTTPS GET requests from same origin
  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Never cache POST, PUT, or requests with sensitive headers/data
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      // Fetch from network to update cache in background
      const fetchPromise = fetch(req)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(req, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          // If offline and navigating to a page, return cached index.html shell
          if (req.mode === 'navigate') {
            const fallback =
              (await caches.match('/index.html')) || (await caches.match('/'));
            return fallback || Response.error();
          }
          return Response.error();
        });

      return cachedResponse || fetchPromise;
    }),
  );
});
