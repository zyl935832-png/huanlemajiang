/* 欢乐麻将 · 极简 Service Worker
   策略：联网优先，断网回退缓存。第一次打开后即可离线游玩，更新也会即时生效。 */
var CACHE = 'huanle-mahjong-v3';
var SHELL = [
  './',
  './index.html',
  './table.html',
  './rules.html',
  './settings.html',
  './mj-face.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-foreground-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(req)
      .then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
  );
});
