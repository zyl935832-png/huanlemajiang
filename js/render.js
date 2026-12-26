/* =====================================================================
   欢乐麻将 · js/render.js —— 2.5D 牌桌渲染 + 特效 + 开局演出（v20 模块化）
   ---------------------------------------------------------------------
   依赖 MJ.rules（face/nameOf/isLai/menProgress/makeAvatar/fallbackStyle/nameOfSeat）
   依赖 MJ.audio（SFX/AUDIO）
   依赖 MJ.G（运行时状态）

   导出到 window.MJ.render。
   包含：faceTag / CLAIM_POP / MELD_FLASH / FX / 渲染函数 / 倒计时 / 骰子 / 发牌
   ===================================================================== */
(function () {
  'use strict';

  var MJ = window.MJ = window.MJ || {};
  var R = MJ.rules;
  var AUDIO = MJ.audio.AUDIO;
  var SFX = MJ.audio.SFX;
  var VOICE = MJ.audio.VOICE;
  var RD = MJ.render = MJ.render || {};

  var face = R.face, nameOf = R.nameOf, isLai = R.isLai, nameOfSeat = R.nameOfSeat,
      makeAvatar = R.makeAvatar, fallbackStyle = R.fallbackStyle, menProgress = R.menProgress;

  /* 牌面 + 红中癞子角标 */
  function faceTag(code) {
    return face(code) + (isLai(code) ? '<b class="lai-badge" aria-hidden="true">癞</b>' : '');
  }

  /* ---- 碰 / 明杠 / 暗杠：谁 + 动作 气泡 ---- */
  var CLAIM_POP = (function () {
    var layer = document.getElementById('claimLayer');
    var ACT = { peng: '碰！', minggang: '明杠！', angang: '暗杠！' };
    function avatarEl(pi) {
      if (pi === 0) return document.querySelector('#meBar .av');
      if (pi === 1) return document.querySelector('#seatRight .av');
      if (pi === 2) return document.querySelector('#seatTop .av');
      if (pi === 3) return document.querySelector('#seatLeft .av');
      return null;
    }
    function show(pi, kind) {
      var txt = ACT[kind];
      if (!layer || !txt) return;
      var av = avatarEl(pi);
      if (!av) return;
      var old = layer.querySelector('.claim-pop[data-pi="' + pi + '"]');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var r = av.getBoundingClientRect();
      var el = document.createElement('div');
      el.className = 'claim-pop cp-' + pi + ' cp-' + kind;
      el.setAttribute('data-pi', pi);
      el.setAttribute('data-kind', kind);
      el.innerHTML = '<span class="cp-who">' + nameOfSeat(pi) + '</span><span class="cp-dot">·</span><span class="cp-act">' + txt + '</span>';
      layer.appendChild(el);
      var x, y, tx, ty;
      if (pi === 0) { x = r.left + r.width / 2; y = r.top - 8; tx = '-50%'; ty = '-100%'; }
      else if (pi === 1) { x = r.left - 6; y = r.top + r.height / 2; tx = '-100%'; ty = '-50%'; }
      else if (pi === 2) { x = r.right + 6; y = r.top + r.height / 2; tx = '0%'; ty = '-50%'; }
      else { x = r.right + 6; y = r.top + r.height / 2; tx = '0%'; ty = '-50%'; }
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.setProperty('--tx', tx);
      el.style.setProperty('--ty', ty);
      var pw = el.offsetWidth, ph = el.offsetHeight, pad = 8;
      var ox = tx === '-50%' ? -pw / 2 : (tx === '-100%' ? -pw : 0);
      var oy = ty === '-50%' ? -ph / 2 : (ty === '-100%' ? -ph : 0);
      var dx = 0, dy = 0;
      if (x + ox < pad) dx = pad - (x + ox);
      else if (x + ox + pw > window.innerWidth - pad) dx = (window.innerWidth - pad) - (x + ox + pw);
      if (y + oy < pad) dy = pad - (y + oy);
      else if (y + oy + ph > window.innerHeight - pad) dy = (window.innerHeight - pad) - (y + oy + ph);
      if (dx || dy) {
        el.style.left = (x + dx) + 'px';
        el.style.top = (y + dy) + 'px';
      }
      setTimeout(function () {
        el.classList.add('out');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
      }, 1500);
    }
    return { show: show };
  })();

  /* ---- 刚碰 / 刚杠落桌的那组牌：高亮闪动 ---- */
  var MELD_FLASH = { pi: -1, idx: -1, start: 0, until: 0, timer: null };
  function flashMeld(pi, idx) {
    var G = MJ.G;
    var now = Date.now();
    MELD_FLASH.pi = pi; MELD_FLASH.idx = idx;
    MELD_FLASH.start = now; MELD_FLASH.until = now + 1500;
    if (MELD_FLASH.timer) clearTimeout(MELD_FLASH.timer);
    MELD_FLASH.timer = setTimeout(function () {
      MELD_FLASH.pi = -1; MELD_FLASH.idx = -1; MELD_FLASH.until = 0; MELD_FLASH.timer = null;
      if (G.players && G.players.length && G.players[0]) { renderSeats(); renderMeInfo(); }
    }, 1560);
  }

  function meldsHTML(pi, cls) {
    var G = MJ.G;
    var p = G.players[pi];
    if (!p || !p.melds.length) return '';
    var now = Date.now();
    return p.melds.map(function (m, idx) {
      var fl = MELD_FLASH.pi === pi && MELD_FLASH.idx === idx && now < MELD_FLASH.until;
      var attrs = fl ? ' style="--fd:-' + Math.max(0, now - MELD_FLASH.start) + 'ms"' : '';
      return '<span class="mmeld' + (cls ? ' ' + cls : '') + (fl ? ' flash' : '') + '"' + attrs + '>' + m.tiles.map(function (t) {
        return '<i class="mtile">' + faceTag(t) + '</i>';
      }).join('') + '</span>';
    }).join('');
  }
  function coinBadge(v) {
    var cls = v > 0 ? 'pos' : (v < 0 ? 'neg' : 'zero');
    var txt = (v > 0 ? '+' : '') + v;
    return '<span class="coin-badge ' + cls + '"><i class="coin"></i><b>' + txt + '</b></span>';
  }

  /* 「我 · 东」头像 SVG */
  var ME_IMG = { state: 'unknown' };
  function meAvatarSvg() {
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="meAvBg" cx=".34" cy=".26" r=".92"><stop offset="0" stop-color="#FFF7DC"/><stop offset=".55" stop-color="#F6D078"/><stop offset="1" stop-color="#D8962E"/></radialGradient>' +
        '<linearGradient id="meAvCoat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35B877"/><stop offset="1" stop-color="#0E5A34"/></linearGradient>' +
      '</defs>' +
      '<circle cx="32" cy="32" r="32" fill="url(#meAvBg)"/>' +
      '<circle cx="32" cy="32" r="29.4" fill="none" stroke="#FFF6DC" stroke-width="1.8" opacity=".8"/>' +
      '<path d="M10.5 59c1.4-11.4 9.4-17.6 21.5-17.6S52.1 47.6 53.5 59z" fill="url(#meAvCoat)"/>' +
      '<path d="M32 41.4l-6.4 5.2 6.4 8.6 6.4-8.6z" fill="#FFF3D2"/>' +
      '<path d="M26.4 33.5h11.2v9.2c0 3.1-2.5 5.2-5.6 5.2s-5.6-2.1-5.6-5.2z" fill="#F2C49C"/>' +
      '<ellipse cx="32" cy="25" rx="13.2" ry="14.2" fill="#FBD9B8"/>' +
      '<circle cx="18.3" cy="26.6" r="2.7" fill="#F2C49C"/><circle cx="45.7" cy="26.6" r="2.7" fill="#F2C49C"/>' +
      '<path d="M17.8 25.4c-.9-9.2 5.6-16 14.2-16s15.1 6.8 14.2 16c-2.2-4.4-6-6.8-8.9-7.4-1.7 2.1-5.3 3.5-9.7 3.5-3.7 0-7.6 1.4-9.8 3.9z" fill="#2E2A2A"/>' +
      '<ellipse cx="26.6" cy="26.2" rx="1.9" ry="2.2" fill="#2A1A10"/><ellipse cx="37.4" cy="26.2" rx="1.9" ry="2.2" fill="#2A1A10"/>' +
      '<circle cx="27.2" cy="25.5" r=".7" fill="#fff"/><circle cx="38" cy="25.5" r=".7" fill="#fff"/>' +
      '<circle cx="22.4" cy="31.2" r="2.5" fill="#F28D7E" opacity=".5"/><circle cx="41.6" cy="31.2" r="2.5" fill="#F28D7E" opacity=".5"/>' +
      '<path d="M27.3 32.4q4.7 4.1 9.4 0" fill="none" stroke="#9A4424" stroke-width="1.9" stroke-linecap="round"/>' +
    '</svg>';
  }
  function myAvatarInner() {
    if (ME_IMG.state === 'fail') return '<span class="av-fb">' + meAvatarSvg() + '</span>';
    return '<img class="av-img" src="avatars/me.png" alt="我" draggable="false" data-me="1">' +
           '<span class="av-fb" hidden>' + meAvatarSvg() + '</span>';
  }
  function avatarInner(pi) {
    if (pi === 0) return myAvatarInner();
    var G = MJ.G;
    var c = G.cast && G.cast[pi];
    if (!c) return '<span class="av-fb">' + makeAvatar(0) + '</span>';
    return '<img class="av-img" src="' + c.avatar + '" alt="' + c.name + '" draggable="false">' +
           '<span class="av-fb" hidden>' + makeAvatar(fallbackStyle(c)) + '</span>';
  }
  function avatarBlock(pi) {
    var G = MJ.G;
    return '<span class="person"><span class="av">' + avatarInner(pi) + '</span>' + coinBadge(G.players[pi].score) + '</span>';
  }

  function bindAvatars(root) {
    var imgs = (root || document).querySelectorAll('img.av-img');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        if (img.getAttribute('data-bound') === '1') return;
        img.setAttribute('data-bound', '1');
        function fail() {
          img.hidden = true;
          var fb = img.nextElementSibling;
          if (fb) fb.hidden = false;
          if (img.getAttribute('data-me') === '1') ME_IMG.state = 'fail';
        }
        img.addEventListener('error', fail);
        if (img.getAttribute('data-me') === '1') {
          img.addEventListener('load', function () { ME_IMG.state = 'ok'; });
        }
        if (img.complete && img.naturalWidth === 0) fail();
      })(imgs[i]);
    }
  }

  function renderSeats() {
    var G = MJ.G;
    var p2 = G.players[2];
    var topEl = document.getElementById('seatTop');
    topEl.className = 'seat-top' + (G.activeSeat === 2 && !G.over ? ' active' : '');
    topEl.innerHTML =
      avatarBlock(2) +
      '<div class="seat-meta"><span class="nick">' + nameOfSeat(2) + '<i>' + R.WINDS[2] + '</i></span>' +
        '<span class="count-pill">剩 <b>' + p2.hand.length + '</b> 张</span></div>' +
      '<div class="melds-row">' + meldsHTML(2) + '</div>';
    bindAvatars(topEl);

    [3, 1].forEach(function (pi) {
      var el = document.getElementById(pi === 3 ? 'seatLeft' : 'seatRight');
      var p = G.players[pi];
      el.className = 'seat-side ' + (pi === 3 ? 'left' : 'right') + (G.activeSeat === pi && !G.over ? ' active' : '');
      el.innerHTML =
        avatarBlock(pi) +
        '<span class="side-name">' + nameOfSeat(pi) + '<i>' + R.WINDS[pi] + '</i></span>' +
        '<span class="count-pill">剩 <b>' + p.hand.length + '</b> 张</span>' +
        '<div class="side-melds">' + meldsHTML(pi) + '</div>';
      bindAvatars(el);
    });
  }

  function fitRiver(el, pi, n, baseW, baseH, windPx) {
    el.classList.remove('wrap2');
    el.style.removeProperty('--cw');
    el.style.removeProperty('--ch');
    if (!n) return;
    var gap = 2;
    var avail = Math.max(40, el.clientWidth - 4);
    var need = n * baseW + (n - 1) * gap;
    if (need <= avail + 0.5) return;
    var w1 = Math.floor((avail - (n - 1) * gap) / n);
    if (pi === 0 || pi === 2) {
      w1 = Math.max(14, w1);
      el.style.setProperty('--cw', w1 + 'px');
      el.style.setProperty('--ch', Math.round(baseH * w1 / baseW) + 'px');
      return;
    }
    if (w1 >= Math.round(baseW * 0.8)) {
      el.style.setProperty('--cw', w1 + 'px');
      el.style.setProperty('--ch', Math.round(baseH * w1 / baseW) + 'px');
      return;
    }
    var cols = Math.ceil(n / 2);
    var maxH = Math.max(18, Math.floor((windPx - 4) / 2));
    var hByW = Math.round(baseH * Math.floor((avail - (cols - 1) * gap) / cols) / baseW);
    var h2 = Math.max(14, Math.min(baseH, maxH, hByW));
    var w2 = Math.max(10, Math.round(h2 * baseW / baseH));
    el.classList.add('wrap2');
    el.style.setProperty('--cw', w2 + 'px');
    el.style.setProperty('--ch', h2 + 'px');
  }

  function riverBaseW(el) {
    var id = el.id;
    if (id === 'river0') return 30;
    if (id === 'river2') return 33;
    return 30;
  }

  function renderRivers() {
    var G = MJ.G;
    var windEl = document.getElementById('wind');
    var windPx = windEl ? windEl.offsetWidth : 60;
    for (var pi = 0; pi < 4; pi++) {
      var el = document.getElementById('river' + pi);
      var list = G.players[pi].discards;
      var html = '';
      for (var i = list.length - 1; i >= 0; i--) {
        var latest = G.lastDiscard && G.lastDiscard.from === pi && i === list.length - 1;
        html += '<span class="throw' + (latest ? ' latest' : '') + '">' + faceTag(list[i]) + '</span>';
      }
      el.innerHTML = html;
      if (pi === 0 || pi === 2) el.classList.toggle('center', list.length <= 10);
      else el.classList.remove('center');
      if (!list.length) {
        el.classList.remove('wrap2');
        el.style.removeProperty('--cw');
        el.style.removeProperty('--ch');
        continue;
      }
      el.classList.remove('wrap2');
      el.style.removeProperty('--cw');
      el.style.removeProperty('--ch');
      var baseW = riverBaseW(el);
      fitRiver(el, pi, list.length, baseW, Math.round(baseW * 1.30), windPx);
    }
  }

  function renderWalls() {
    var G = MJ.G;
    var box = document.getElementById('walls');
    if (!box) return;
    var total = G.wall ? G.wall.length : 0;
    var per = Math.ceil(total / 4);
    var cols = Math.min(17, Math.ceil(per / 2));
    if (cols <= 0) { box.hidden = true; box.innerHTML = ''; return; }
    var show = Math.min(per, cols * 2);
    var tiles = '';
    for (var i = 0; i < show; i++) tiles += '<i class="wb"></i>';
    var st = ' style="width:calc(' + cols + ' * (var(--wbw) + 1px) - 1px)"';
    box.innerHTML =
      '<div class="wall-stack tl"' + st + '>' + tiles + '</div>' +
      '<div class="wall-stack tr"' + st + '>' + tiles + '</div>' +
      '<div class="wall-stack bl"' + st + '>' + tiles + '</div>' +
      '<div class="wall-stack br"' + st + '>' + tiles + '</div>';
    box.hidden = false;
  }

  function updateCounts() {
    var G = MJ.G;
    var top = document.querySelector('#seatTop .count-pill b');
    if (top) top.textContent = G.players[2].hand.length;
    var l = document.querySelector('#seatLeft .count-pill b');
    if (l) l.textContent = G.players[3].hand.length;
    var r = document.querySelector('#seatRight .count-pill b');
    if (r) r.textContent = G.players[1].hand.length;
  }

  function renderWind() {
    var G = MJ.G;
    var w = document.getElementById('wind');
    var idle = G.over || G.intro;
    w.className = 'wind turn-' + G.activeSeat + (idle ? ' over' : ' live');
    var claiming = G.pending && (G.pending.kind === 'claim' || G.pending.kind === 'self');
    document.getElementById('windSeat').textContent = G.intro
      ? (G.introText || '准备中')
      : (G.over ? '本局结束' : (claiming ? '快决定' : (G.activeSeat === 0 ? '轮到你' : nameOfSeat(G.activeSeat))));
    document.getElementById('windLast').innerHTML = G.intro
      ? '马上开局'
      : (G.lastDiscard
          ? '刚打<b>' + nameOf(G.lastDiscard.tile) + '</b>'
          : (G.activeSeat === 0 ? '点牌出牌' : '思考中…'));
    document.getElementById('wallCount').textContent = G.wall ? G.wall.length : 0;
  }

  function handTile(t, idx, sugT, extra) {
    var G = MJ.G;
    var sel = G.sel && !G.sel.fromDrawn && G.sel.idx === idx;
    var lai = isLai(t);
    return '<button class="htile' + (sel ? ' sel' : '') + (sugT === t ? ' suggest' : '') + (lai ? ' lai-lock' : '') + (extra ? ' ' + extra : '') + '" type="button" aria-label="' + nameOf(t) + (lai ? '（癞子，不能打出）' : '') + '"' + (lai ? ' aria-disabled="true"' : '') + ' data-tile="' + t + '" data-idx="' + idx + '">' +
      '<span class="tile-face">' + faceTag(t) + '</span></button>';
  }

  function renderHand() {
    var G = MJ.G;
    var hand = G.players[0].hand;
    if (G.intro && !hand.length && !G.drawn) { document.getElementById('handBottom').innerHTML = ''; return; }
    var html = '', i;
    var sug = (G.suggest && !G.sel) ? G.suggest : null;
    var sugUsed = false;
    for (i = 0; i < hand.length; i++) {
      var flag = '';
      if (sug && !sug.fromDrawn && !sugUsed && hand[i] === sug.tile) { flag = sug.tile; sugUsed = true; }
      html += handTile(hand[i], i, flag, (G.dealing && i === hand.length - 1) ? 'deal-in' : '');
    }
    if (G.drawn) {
      var selDrawn = G.sel && G.sel.fromDrawn;
      var sugDrawn = (sug && sug.fromDrawn && sug.tile === G.drawn);
      html += '<button class="htile drawn-tile' + (selDrawn ? ' sel' : '') + (sugDrawn ? ' suggest' : '') + (G.dealing ? ' deal-in' : ' draw-in') + (isLai(G.drawn) ? ' lai-lock' : '') + '" type="button" aria-label="' + nameOf(G.drawn) + (isLai(G.drawn) ? '（癞子，不能打出）' : '') + '（刚摸的牌）" data-tile="' + G.drawn + '" data-drawn="1">' +
        '<span class="tile-face">' + faceTag(G.drawn) + '</span></button>';
    } else {
      html += '<span class="htile drawn-empty drawn-tile"></span>';
    }
    document.getElementById('handBottom').innerHTML = html;
  }

  function renderMeInfo() {
    var G = MJ.G;
    var p = G.players[0];
    document.getElementById('myName').textContent = '我 · 东';
    document.getElementById('myAv').innerHTML = avatarInner(0);
    bindAvatars(document.getElementById('meBar'));
    var badge = document.getElementById('myBadge');
    badge.className = 'coin-badge ' + (p.score > 0 ? 'pos' : (p.score < 0 ? 'neg' : 'zero'));
    badge.querySelector('b').textContent = (p.score > 0 ? '+' : '') + p.score;
    document.getElementById('myMelds').innerHTML = meldsHTML(0);
    document.getElementById('meBar').classList.toggle('active', G.activeSeat === 0 && !G.over);
    renderMenProgress();
  }

  function renderMenProgress() {
    var G = MJ.G;
    var el = document.getElementById('menProgress');
    if (!el) return;
    var isBaoding = !!(G.rule && G.rule.needMen);
    el.style.display = isBaoding ? '' : 'none';
    if (!isBaoding) return;
    var p = G.players[0];
    var hand = (p && p.hand) ? p.hand.slice() : [];
    if (G.drawn) hand.push(G.drawn);
    var prog = menProgress(hand, (p && p.melds) || []);
    var label = el.querySelector('.mp-label');
    var val = document.getElementById('menProgressVal');
    if (label) label.textContent = prog.name;
    if (val) val.textContent = prog.n + '/' + prog.need;
    el.classList.toggle('done', prog.n >= prog.need);
  }

  function renderHint() {
    var G = MJ.G, SET = MJ.app.SET;
    var el = document.getElementById('hintBar');
    var html = '';
    if (G.over) {
      html = '<span class="tip">本局结束</span>';
    } else if (G.pending && G.pending.kind === 'claim') {
      var co = G.pending.options || [];
      var acts = [];
      if (co.indexOf('hu') >= 0) acts.push('胡');
      if (co.indexOf('gang') >= 0) acts.push('杠');
      if (co.indexOf('peng') >= 0) acts.push('碰');
      html = '<span class="tense">' + nameOfSeat(G.pending.from) + '打出「' + nameOf(G.pending.tile) + '」</span>' +
             '<span class="tip">可 ' + acts.join(' / ') + '</span>';
    } else if (G.pending && G.pending.kind === 'self') {
      var so = G.pending.options || [];
      var sacts = [];
      if (so.indexOf('hu') >= 0) sacts.push('胡');
      if (so.some(function (o) { return o.indexOf('gang') === 0; })) sacts.push('杠');
      html = '<span class="tense">你可以 ' + sacts.join(' / ') + '</span><span class="tip">不想杠就点「过」</span>';
    } else if (G.sel) {
      html = '<span class="sel-name">' + nameOf(G.sel.tile) + '</span><span class="tip">再点一次即可打出</span>';
    } else if (G.suggest) {
      html = '<span class="tense">建议打：</span><span class="mini"><i class="mtile">' + faceTag(G.suggest.tile) + '</i></span>' +
             '<span class="tip">亮着的这张最稳妥（' + nameOf(G.suggest.tile) + '）</span>';
    } else if (SET.ting && G.ting.length) {
      html = '<span class="tense">已听牌，可胡：</span>';
      G.ting.slice(0, 4).forEach(function (t) {
        html += '<span class="mini"><i class="mtile">' + faceTag(t) + '</i></span>';
      });
      if (G.ting.length > 4) html += '<span class="tip">等 ' + G.ting.length + ' 种</span>';
    } else {
      html = '<span class="tip">' + (G.rule.wild ? '点牌选中，再点打出（红中癞子不能打）' : '点牌选中，再点打出') + '</span>';
    }
    el.innerHTML = html;
  }

  function renderDock() {
    var G = MJ.G;
    var dock = document.getElementById('dock');
    var me = document.getElementById('me');
    var html = '';
    var claiming = false;
    if (G.pending && (G.pending.kind === 'claim' || G.pending.kind === 'self')) {
      claiming = true;
      var opts = G.pending.options || [];
      if (opts.indexOf('hu') >= 0) html += '<button class="act hu" type="button" data-act="hu">胡</button>';
      var hasGang = opts.some(function (o) { return o.indexOf('gang') === 0; });
      if (hasGang) html += '<button class="act gang" type="button" data-act="gang">杠</button>';
      if (opts.indexOf('peng') >= 0) html += '<button class="act peng" type="button" data-act="peng">碰</button>';
      html += '<button class="act pass" type="button" data-act="pass">过</button>';
    } else {
      var can = !!(G.pending && G.pending.kind === 'discard' && G.sel);
      html = '<button class="act play" id="playBtn" type="button"' + (can ? '' : ' disabled') + '>出牌</button>';
    }
    dock.innerHTML = html;
    me.classList.toggle('claiming', claiming);
    me.classList.toggle('ready', !claiming && !!(G.pending && G.pending.kind === 'discard' && !G.over));
  }

  function paintModeUI() {
    var G = MJ.G;
    var sc = document.querySelector('.screen');
    if (sc) {
      sc.classList.remove('m-tuidaohu', 'm-bazhang', 'm-laizi');
      sc.classList.add('m-' + G.mode);
    }
    var pill = document.getElementById('modePill');
    if (pill) pill.setAttribute('data-mode', G.mode);
    var nm = document.getElementById('modeName');
    if (nm) nm.textContent = G.rule.short;
    var rn = document.getElementById('roundNo');
    if (rn) rn.textContent = G.roundNo || 1;
  }

  function renderAll() {
    paintModeUI();
    renderSeats();
    renderRivers();
    renderWalls();
    renderWind();
    renderMeInfo();
    renderHand();
    renderHint();
    renderDock();
  }

  /* =====================================================================
     特效 FX（碰/杠/胡/自摸印章 + 粒子 + 烟花 + 震屏）
     ===================================================================== */
  var FX = (function () {
    var layer = document.getElementById('fxLayer');
    var screenEl = document.querySelector('.screen');
    var timer = null;
    var CFG = {
      peng:     { txt: '碰',     cls: 'k-peng',     n: 26, cols: ['#FFD777', '#FF7A62', '#FFF3C4'], r0: 70,  r1: 170 },
      minggang: { txt: '明杠',   cls: 'k-minggang', n: 34, cols: ['#FF8A62', '#FFD777', '#FFF3C4'], r0: 80,  r1: 200 },
      angang:   { txt: '暗杠',   cls: 'k-angang',   n: 34, cols: ['#7CE7A5', '#FFD777', '#FFF3C4'], r0: 80,  r1: 200 },
      hu:       { txt: '胡了！', cls: 'k-hu',       n: 48, cols: ['#FFD777', '#FF7A62', '#FFF3C4', '#FFB199'], r0: 90, r1: 240, fire: true },
      zimo:     { txt: '自摸！', cls: 'k-zimo',     n: 48, cols: ['#FFE08A', '#7CE7A5', '#FFF3C4', '#FFB199'], r0: 90, r1: 240, fire: true }
    };

    function burst(cx, cy, n, cols, rmin, rmax, delay) {
      var h = '';
      for (var i = 0; i < n; i++) {
        var a = (Math.random() * 360).toFixed(1);
        var r = Math.round(rmin + Math.random() * (rmax - rmin));
        var sz = (4 + Math.random() * 7).toFixed(1);
        var c = cols[i % cols.length];
        var d = (delay + Math.random() * 0.12).toFixed(2);
        h += '<i class="fx-p" style="--a:' + a + 'deg;--r:' + r + 'px;--s:' + sz + 'px;--c:' + c + ';--d:' + d + 's"></i>';
      }
      return '<span class="fx-burst" style="left:' + cx + '%;top:' + cy + '%">' + h + '</span>';
    }

    function clear() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (layer) { layer.classList.remove('show'); layer.classList.remove('lose'); layer.innerHTML = ''; }
      if (screenEl) screenEl.classList.remove('shake');
    }

    var SHOUT = { peng: '碰！', minggang: '明杠！', angang: '暗杠！', hu: '胡了！', zimo: '自摸！' };
    var LOSE_COLS = ['#DCE7EF', '#9FB6C6', '#FFE08A', '#FFFFFF'];

    function play(kind, opts) {
      var cfg = CFG[kind];
      if (!cfg || !layer) return;
      opts = opts || {};
      var pi = opts.pi;
      var isHuKind = (kind === 'hu' || kind === 'zimo');
      var myWin = isHuKind && pi === 0;
      var lose = isHuKind && pi !== 0;
      clear();
      var html = '<div class="fx-back"></div>';
      html += '<div class="fx-stamp ' + cfg.cls + (lose ? ' k-lose' : '') + '">' + cfg.txt + '</div>';
      if (lose) {
        html += burst(50, 44, 22, LOSE_COLS, cfg.r0, cfg.r1, 0);
      } else {
        html += burst(50, 44, cfg.n, cfg.cols, cfg.r0, cfg.r1, 0);
        if (myWin) {
          html += burst(20, 30, 22, cfg.cols, 40, 140, 0.18);
          html += burst(80, 60, 22, cfg.cols, 40, 140, 0.26);
          html += '<span class="fx-ring" style="left:50%;top:44%"></span>';
        }
      }
      layer.innerHTML = html;
      layer.classList.add('show');
      layer.classList.toggle('lose', lose);
      if (screenEl && !lose) {
        screenEl.classList.remove('shake');
        void screenEl.offsetWidth;
        screenEl.classList.add('shake');
      }
      var actor = R.actorOf(pi);
      SFX.duck(1250);
      AUDIO.fx(kind, function () { if (SFX.isSfxOn()) SFX.fx(kind); });
      if (myWin) AUDIO.fx('firework', function () { SFX.pop(); });
      VOICE.shout(SHOUT[kind], actor);
      if ((kind === 'peng' || kind === 'minggang' || kind === 'angang') && pi != null) {
        CLAIM_POP.show(pi, kind);
        var mp = MJ.G.players && MJ.G.players[pi];
        if (mp && mp.melds && mp.melds.length) {
          flashMeld(pi, mp.melds.length - 1);
          if (MJ.G.players && MJ.G.players.length === 4) { renderSeats(); renderMeInfo(); }
        }
      }
      timer = setTimeout(clear, 1350);
    }

    return { play: play, clear: clear };
  })();

  /* =====================================================================
     开局演出：倒计时 → 骰子 → 发牌
     ===================================================================== */
  function showCountdown(gen) {
    return new Promise(function (resolve) {
      var box = document.getElementById('startCount');
      var num = document.getElementById('scNum');
      var seq = ['3', '2', '1', '开局！'];
      var i = 0;
      box.hidden = false;
      function step() {
        if (gen !== MJ.G.gen) { box.hidden = true; return resolve(false); }
        if (i >= seq.length) { box.hidden = true; return resolve(true); }
        var txt = seq[i++];
        num.textContent = txt;
        num.className = 'sc-num' + (txt === '开局！' ? ' go' : '');
        num.style.animation = 'none';
        void num.offsetWidth;
        num.style.animation = '';
        SFX.tick(txt === '开局！');
        setTimeout(step, txt === '开局！' ? 560 : 520);
      }
      step();
    });
  }

  function pips(v) {
    var ON = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v] || [4];
    var red = (v === 1 || v === 4) ? ' red' : '';
    var h = '';
    for (var i = 0; i < 9; i++) h += '<i class="pip' + (ON.indexOf(i) >= 0 ? ' on' + red : '') + '"></i>';
    return h;
  }

  function danceDice(box, ms) {
    return new Promise(function (resolve) {
      var dies = box.querySelectorAll('.die');
      var need = Math.max(1, Math.round(ms / 70)), k = 0;
      var iv = setInterval(function () {
        for (var i = 0; i < dies.length; i++) dies[i].innerHTML = pips(1 + Math.floor(Math.random() * 6));
        if (++k >= need) { clearInterval(iv); resolve(); }
      }, 70);
    });
  }

  function highlightDiceSeat(seat, on) {
    var els = [document.getElementById('meBar'), document.getElementById('seatRight'), document.getElementById('seatTop'), document.getElementById('seatLeft')];
    for (var i = 0; i < els.length; i++) if (els[i]) els[i].classList.toggle('dice-pick', !!on && i === seat);
  }

  function rollDice(gen) {
    return new Promise(function (resolve) {
      var box = document.getElementById('diceBox');
      var d1 = 1 + Math.floor(Math.random() * 6);
      var d2 = 1 + Math.floor(Math.random() * 6);
      var sum = d1 + d2;
      var seat = sum % 4;
      box.innerHTML = '<div class="dice-row"><span class="die rolling"></span><span class="die rolling"></span></div><div class="dice-hint">摇骰子…</div>';
      box.hidden = false;
      AUDIO.fx('dice', function () { SFX.dice(); });
      danceDice(box, 620).then(function () {
        if (gen !== MJ.G.gen) { box.hidden = true; return resolve(null); }
        var dies = box.querySelectorAll('.die');
        dies[0].classList.remove('rolling'); dies[1].classList.remove('rolling');
        dies[0].innerHTML = pips(d1); dies[1].innerHTML = pips(d2);
        box.querySelector('.dice-hint').innerHTML =
          d1 + ' + ' + d2 + ' = <b>' + sum + '</b> 点 · <b>' + nameOfSeat(seat) + '</b> 起手';
        SFX.ding();
        highlightDiceSeat(seat, true);
        setTimeout(function () {
          if (gen !== MJ.G.gen) { highlightDiceSeat(seat, false); box.hidden = true; return resolve(null); }
          box.hidden = true;
          resolve({ d1: d1, d2: d2, sum: sum, seat: seat });
        }, 680);
      });
    });
  }

  async function dealTiles(gen, dealer) {
    var G = MJ.G;
    var order = [0, 1, 2, 3];
    var r, i, p, t;
    var handEl = document.getElementById('handBottom');
    for (r = 0; r < G.rule.hand; r++) {
      for (i = 0; i < 4; i++) {
        if (gen !== G.gen) return false;
        p = order[i];
        t = G.wall.pop();
        G.players[p].hand.push(t);
        if (p === 0) {
          if (handEl) {
            handEl.insertAdjacentHTML('beforeend', handTile(t, G.players[0].hand.length - 1, null, 'deal-in'));
          }
        } else {
          updateCounts();
        }
        renderWalls();
        SFX.dealTick();
        await R.sleep(30);
      }
    }
    if (gen !== G.gen) return false;
    var extra = G.wall.pop();
    SFX.dealTick();
    if (dealer === 0) G.drawn = extra;
    else G.players[dealer].hand.push(extra);
    for (i = 0; i < 4; i++) R.sortHand(G.players[i].hand);
    renderSeats();
    renderHand();
    renderWalls();
    renderWind();
    await R.sleep(300);
    return gen === G.gen;
  }

  function paintRulesModal() {
    var G = MJ.G;
    var sub = document.getElementById('ruleSub');
    var grid = document.getElementById('ruleGrid');
    var note = document.getElementById('ruleNote');
    if (!sub || !grid || !note) return;
    var P = function (a, b) { return '<div class="rg"><span>' + a + '</span><b>' + b + '</b></div>'; };
    if (G.mode === 'bazhang') {
      sub.textContent = '保定八张 · 每人 13 张（庄 14）· 4 组面子 + 1 对将 · 一门 ≥ 8 张';
      grid.innerHTML = P('平胡（接炮）', '1 分') + P('自摸', '2 分') + P('碰碰胡', '2 分') +
        P('清一色', '4 分') + P('明杠（每组）', '1 分') + P('暗杠（每组）', '2 分');
      note.innerHTML = '136 张无花牌，不可吃、可碰 / 杠 / 胡，无扣牌无癞子；风头只算东南西北（中发白不计风头）。<br>胡牌须满足 <b>万 / 条 / 筒 / 风头 至少一门 ≥ 8 张</b>（手牌 + 碰算 3 + 杠算 4），且没有七对。<br>胡牌分 =（牌型分 + 杠分）× 每番底分；底分可在「牌局设置」改 1 / 2 / 5 分。';
    } else if (G.mode === 'laizi') {
      sub.textContent = '红中癞子（百搭版）· 4 张红中是万能癞子';
      grid.innerHTML = P('平胡（接炮）', '1 分') + P('自摸', '2 分') + P('碰碰胡', '2 分') +
        P('一条龙', '4 分') + P('清一色', '4 分') + P('七对', '4 分') +
        P('明杠（每组）', '1 分') + P('暗杠（每组）', '2 分');
      note.innerHTML = '红中（牌面带「癞」角标）可替代任意牌凑顺子 / 刻子 / 将，红中不能打出、也不会点炮。<br>胡牌分 =（牌型分 + 杠分）× 每番底分；底分可在「牌局设置」改 1 / 2 / 5 分。';
    } else {
      sub.textContent = '大众推倒胡 · 全部按「底分」相乘';
      grid.innerHTML = P('平胡（接炮）', '1 分') + P('自摸', '2 分') + P('碰碰胡', '2 分') +
        P('一条龙', '4 分') + P('清一色', '4 分') + P('七对', '4 分') +
        P('明杠（每组）', '1 分') + P('暗杠（每组）', '2 分');
      note.innerHTML = '胡牌分数 =（牌型分 + 杠分）× 每番底分；自摸三家都给，接炮由放炮一家给。<br>底分可在「牌局设置」里改成 1 / 2 / 5 分。';
    }
  }

  /* 导出 */
  RD.faceTag = faceTag;
  RD.CLAIM_POP = CLAIM_POP;
  RD.MELD_FLASH = MELD_FLASH;
  RD.flashMeld = flashMeld;
  RD.meldsHTML = meldsHTML;
  RD.coinBadge = coinBadge;
  RD.ME_IMG = ME_IMG;
  RD.meAvatarSvg = meAvatarSvg;
  RD.myAvatarInner = myAvatarInner;
  RD.avatarInner = avatarInner;
  RD.avatarBlock = avatarBlock;
  RD.bindAvatars = bindAvatars;
  RD.renderSeats = renderSeats;
  RD.fitRiver = fitRiver;
  RD.riverBaseW = riverBaseW;
  RD.renderRivers = renderRivers;
  RD.renderWalls = renderWalls;
  RD.updateCounts = updateCounts;
  RD.renderWind = renderWind;
  RD.handTile = handTile;
  RD.renderHand = renderHand;
  RD.renderMeInfo = renderMeInfo;
  RD.renderMenProgress = renderMenProgress;
  RD.renderHint = renderHint;
  RD.renderDock = renderDock;
  RD.paintModeUI = paintModeUI;
  RD.renderAll = renderAll;
  RD.FX = FX;
  RD.showCountdown = showCountdown;
  RD.pips = pips;
  RD.danceDice = danceDice;
  RD.highlightDiceSeat = highlightDiceSeat;
  RD.rollDice = rollDice;
  RD.dealTiles = dealTiles;
  RD.paintRulesModal = paintRulesModal;
})();
