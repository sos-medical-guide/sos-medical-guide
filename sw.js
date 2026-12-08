'use strict';

/*
 * 离线外壳缓存。缓存名带版本号，升级后自动清理旧缓存。
 * 所有路径均为相对路径，可部署在站点子路径下。
 */
var CACHE_NAME = 'sosmg-shell-v1';

var SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/card.js',
  './js/config.js',
  './js/data.js',
  './js/guard.js',
  './js/sw-register.js',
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
        if (name !== CACHE_NAME) {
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
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) {
        return cached;
      }
      return fetch(event.request);
    })
  );
});
