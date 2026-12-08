
/* RAPOR ONLINE SPENDA — Service Worker */
'use strict';

const CACHE_NAME = 'rapor-online-spenda-shell-v2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json'
];

const APP_URL = new URL('./', self.registration.scope).href;
const INDEX_URL = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(APP_SHELL);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(
          names
            .filter(function (name) {
              return (
                name.startsWith('rapor-online-spenda-') &&
                name !== CACHE_NAME
              );
            })
            .map(function (name) {
              return caches.delete(name);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  // HALAMAN UTAMA: NETWORK FIRST, CACHE FALLBACK
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            const cacheCopy = response.clone();

            event.waitUntil(
              caches.open(CACHE_NAME)
                .then(function (cache) {
                  return cache.put(INDEX_URL, cacheCopy);
                })
            );
          }

          return response;
        })
        .catch(function () {
          return caches.open(CACHE_NAME)
            .then(function (cache) {
              return cache.match(request)
                .then(function (cached) {
                  if (cached) return cached;

                  return cache.match(INDEX_URL)
                    .then(function (indexCached) {
                      if (indexCached) return indexCached;

                      return cache.match(APP_URL);
                    });
                });
            });
        })
    );

    return;
  }

  // FILE STATIS: CACHE FIRST, NETWORK FALLBACK
  event.respondWith(
    caches.match(request)
      .then(function (cached) {
        if (cached) {
          return cached;
        }

        return fetch(request)
          .then(function (response) {
            if (response && response.ok) {
              const cacheCopy = response.clone();

              event.waitUntil(
                caches.open(CACHE_NAME)
                  .then(function (cache) {
                    return cache.put(request, cacheCopy);
                  })
              );
            }

            return response;
          });
      })
  );
});
