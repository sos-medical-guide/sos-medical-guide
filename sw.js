'use strict';

/*
 * Offline shell cache. Versioned name upgrade drops the previous shell.
 * All paths are relative so the app can live under a site subpath.
 * data/*.json files (including data/symptoms/*.json) are not pre-cached:
 * a 404 during install must not break the shell. The whole data/ path is
 * fetched network-first and successful responses are stored in a separate
 * runtime cache, so all data read once stays readable offline.
 */
var CACHE_NAME = 'sosmg-shell-v4';
var DATA_CACHE = 'sosmg-data-v4';

var SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/card.js',
  './js/config.js',
  './js/data.js',
  './js/dial.js',
  './js/guard.js',
  './js/i18n.js',
  './js/location.js',
  './js/sw-register.js',
  './js/symptom.js',
  './i18n/zh.json',
  './i18n/en.json',
  './i18n/vi.json',
  './i18n/th.json',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name !== CACHE_NAME && name !== DATA_CACHE) {
          return caches.delete(name);
        }
        return undefined;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }

  var pathname = '';
  try {
    pathname = new URL(event.request.url).pathname;
  } catch (err) {
    pathname = '';
  }

  if (pathname.indexOf('/data/') !== -1) {
    event.respondWith(
      fetch(event.request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(DATA_CACHE).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(event.request).then(function (cached) {
          return cached || new Response('', { status: 503, statusText: 'offline' });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) {
        return cached;
      }
      return fetch(event.request);
    })
  );
});
