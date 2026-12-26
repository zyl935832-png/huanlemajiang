/* 欢乐麻将 · Service Worker（huanle-mahjong-v21）
   策略：
   1) 安装期只预缓存：核心页面 + 图标 + 6 张角色头像 + 12 个常用 audio/fx 音效/背景乐
      + 模块化 js/css + 实木桌面 table-bg.jpg；
      （未使用的重复文件 audio/fx/bgm.mp3 已删除，不再打包）；
      可选头像 avatars/me.png 不写进安装清单（文件不存在时不会导致 addAll 失败），
      存在时首次请求走运行时缓存；
   2) 204 个角色报牌 audio/voice/<角色>/<牌码>.mp3 不进安装清单，首次播放时按需运行时缓存，
      避免手机网页第一次打开就下载 204 个音频拖慢启动；
   3) 其余同源 GET：联网优先，成功回写缓存；断网回退缓存。 */
var CACHE = 'huanle-mahjong-v21';
var SHELL = [
  './',
  './index.html',
  './table.html',
  './rules.html',
  './settings.html',
  './mj-face.js',
  './js/rules.js',
  './js/audio.js',
  './js/render.js',
  './js/app.js',
  './css/teahouse.css',
  './table-bg.jpg',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-foreground-512.png',
  './avatars/zhangshu.png',
  './avatars/er_niu.png',
  './avatars/li_ayi.png',
  './avatars/zhao_nainai.png',
  './avatars/wang_daye.png',
  './avatars/daliu.png',
  './audio/fx/peng.mp3',
  './audio/fx/minggang.mp3',
  './audio/fx/angang.mp3',
  './audio/fx/hu.mp3',
  './audio/fx/zimo.mp3',
  './audio/fx/dice.mp3',
  './audio/fx/firework.mp3',
  './audio/fx/wait_flower.mp3',
  './audio/fx/shuffle.mp3',
  './audio/fx/tile_clack.mp3',
  './audio/fx/hu_win_chime.mp3',
  './audio/fx/bgm_loop.mp3'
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

function isVoiceAudio(url) {
  return /\/audio\/voice\/[^/]+\/[^/]+\.mp3$/i.test(url.pathname);
}

/* 只缓存完整的 200 响应：206 分段响应（Range 请求）不能写入 Cache，避免未捕获的拒绝 */
function putInCache(req, res) {
  if (!res || res.status !== 200) return;
  var copy = res.clone();
  caches.open(CACHE)
    .then(function (c) { return c.put(req, copy); })
    .catch(function () {});
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 角色报牌（204 个文件）运行时按需缓存：
     音频元素往往带 Range 头，服务端会回 206，Cache.put 会拒绝；
     所以这里用不带 Range 的完整 GET 去取，写入缓存后返回；离线直接读缓存。 */
  if (isVoiceAudio(url)) {
    var fullReq = new Request(url.href, { method: 'GET', credentials: 'same-origin' });
    e.respondWith(
      fetch(fullReq).then(function (res) {
        putInCache(fullReq, res);
        return res;
      }).catch(function () {
        return caches.match(fullReq).then(function (hit) {
          return hit || new Response('', { status: 404, statusText: 'voice not cached' });
        });
      })
    );
    return;
  }

  e.respondWith(
    fetch(req)
      .then(function (res) {
        putInCache(req, res);
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
  );
});
