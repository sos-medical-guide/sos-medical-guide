'use strict';

/*
 * Offline shell cache. Versioned name upgrade drops the previous shell.
 * All paths are relative so the app can live under a site subpath.
 * data/*.json files (including data/symptoms/*.json and
 * data/symptoms-i18n/<lang>/*.json) are not pre-cached:
 * a 404 during install must not break the shell. The whole data/ path is
 * fetched network-first and successful responses are stored in a separate
 * runtime cache, so all data read once stays readable offline.
 */
var CACHE_NAME = 'sosmg-shell-v10';
var DATA_CACHE = 'sosmg-data-v10';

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
  './js/hospital.js',
  './vendor/leaflet/leaflet.js',
  './vendor/leaflet/leaflet.css',
  './vendor/leaflet/images/marker-icon.png',
  './vendor/leaflet/images/marker-icon-2x.png',
  './vendor/leaflet/images/marker-shadow.png',
  './vendor/leaflet/images/layers.png',
  './vendor/leaflet/images/layers-2x.png',
  './icons/hospital/pti.svg',
  './icons/hospital/grade-3a.svg',
  './icons/hospital/grade-2a.svg',
  './icons/hospital/public.svg',
  './icons/hospital/private.svg',
  './icons/hospital/emergency.svg',
  './icons/hospital/night-holiday.svg',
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

  var requestUrl = null;
  try {
    requestUrl = new URL(event.request.url);
  } catch (err) {
    return;
  }
  // Cross-origin requests (including map tiles) bypass the SW entirely:
  // never respondWith them and never write them into a cache.
  if (requestUrl.origin !== self.location.origin) {
    return;
  }
  var pathname = requestUrl.pathname;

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
