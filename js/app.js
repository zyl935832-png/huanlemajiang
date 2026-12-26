/* =====================================================================
   欢乐麻将 · js/app.js —— 状态机 + 回合主循环 + 结算 + 事件绑定（v20 模块化）
   ---------------------------------------------------------------------
   依赖 MJ.rules / MJ.audio / MJ.render（均已在前置 <script> 加载）。
   状态 G 挂到 window.MJ.G，SET 挂到 window.MJ.app.SET。
   导出调试接口 window.__MJ_DEBUG__。

   包含：状态 G / 设置 SET / 战绩 / 交互 / 出牌副露 / 鸣牌 / 结算 / 主循环 / 事件
   ===================================================================== */
(function () {
  'use strict';

  var MJ = window.MJ = window.MJ || {};
  var R = MJ.rules;
  var A = MJ.audio;
  var RD = MJ.render;
  var SFX = A.SFX, VOICE = A.VOICE, AUDIO = A.AUDIO;

  /* 短别名（本文件内高频使用） */
  var face = R.face, nameOf = R.nameOf, sortHand = R.sortHand, countOf = R.countOf,
      removeOne = R.removeOne, removeN = R.removeN, sleep = R.sleep, isLai = R.isLai,
      nameOfSeat = R.nameOfSeat, actorOf = R.actorOf, MODES = R.MODES, modeOf = R.modeOf,
      fanOf = R.fanOf, canHu = R.canHu, tingTiles = R.tingTiles, countMen = R.countMen,
      WIND_HONORS = R.WIND_HONORS;

  var renderAll = RD.renderAll, renderSeats = RD.renderSeats, renderHand = RD.renderHand,
      renderHint = RD.renderHint, renderDock = RD.renderDock, renderMeInfo = RD.renderMeInfo,
      renderWind = RD.renderWind, renderWalls = RD.renderWalls, renderMenProgress = RD.renderMenProgress,
      faceTag = RD.faceTag, CLAIM_POP = RD.CLAIM_POP, MELD_FLASH = RD.MELD_FLASH, flashMeld = RD.flashMeld,
      FX = RD.FX, dealTiles = RD.dealTiles, showCountdown = RD.showCountdown, rollDice = RD.rollDice,
      highlightDiceSeat = RD.highlightDiceSeat, paintRulesModal = RD.paintRulesModal;

  /* =====================================================================
     三、状态
     ===================================================================== */
  var G = {
    gen: 0,
    mode: 'tuidaohu',
    rule: MODES.tuidaohu,
    players: [],
    wall: [],
    dealer: 0,
    activeSeat: 0,
    drawn: null,
    sel: null,
    lastDiscard: null,
    pending: null,
    over: true,
    ting: [],
    tingSpoken: false,
    selAt: 0,
    names: [],
    cast: [],
    meVoice: null,
    intro: false,
    introText: '',
    dealing: false,
    waitFlower: false,
    roundNo: 0,
    roundStartAt: 0,
    auto: false,
    suggest: null,
    turnDeadline: 0,
    turnTotal: 20000
  };
  MJ.G = G;

  /* ---------------- 牌局设置 ---------------- */
  var PACE = { slow: 1200, normal: 600, fast: 300 };
  var SET = { speed: 'normal', base: 1, ting: true, pace: 600 };

  function loadSet() {
    var sp = localStorage.getItem('mj_speed') || 'normal';
    SET.speed = PACE[sp] ? sp : 'normal';
    SET.pace = PACE[SET.speed];
    var b = parseInt(localStorage.getItem('mj_base') || '1', 10);
    SET.base = (b === 2 || b === 5) ? b : 1;
    SET.ting = localStorage.getItem('mj_ting') !== '0';
    var md = localStorage.getItem('mj_mode') || 'tuidaohu';
    G.mode = MODES[md] ? md : 'tuidaohu';
    G.rule = modeOf(G.mode);
    G.pace = SET.pace;
  }
  loadSet();

  /* 战绩 */
  function bumpStats(myDelta, won, fan) {
    var o = {};
    try { o = JSON.parse(localStorage.getItem('mj_stats') || '{}') || {}; } catch (e) { o = {}; }
    var g = Math.max(0, parseInt(o.games, 10) || 0) + 1;
    var w = Math.max(0, parseInt(o.wins, 10) || 0) + (won ? 1 : 0);
    var sc = (parseInt(o.score, 10) || 0) + (myDelta || 0);
    var best = Math.max(0, parseInt(o.best, 10) || 0);
    var streak = Math.max(0, parseInt(o.streak, 10) || 0);
    if (won) {
      best = Math.max(best, parseInt(fan, 10) || 0);
      streak += 1;
    } else {
      streak = 0;
    }
    try {
      localStorage.setItem('mj_stats', JSON.stringify({ games: g, wins: w, score: sc, best: best, streak: streak }));
    } catch (e) {}
    return streak;
  }

  function blankPlayers(prev) {
    return [0, 1, 2, 3].map(function (i) {
      return { id: i, hand: [], melds: [], discards: [], score: prev && prev[i] ? prev[i].score : 0 };
    });
  }

  function buildWall() {
    var w = [];
    R.codes.forEach(function (c) { for (var i = 0; i < 4; i++) w.push(c); });
    for (var i = w.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = w[i]; w[i] = w[j]; w[j] = t;
    }
    return w;
  }

  function speakTile(code, pi) { VOICE.sayTile(code, pi == null ? 0 : pi); }
  function speakCue(cue, text) { VOICE.sayCue(cue, text); }

  /* 历史战绩 */
  var HIST_KEY = 'mj_history';
  var HIST_MAX = 100;
  function readHistory() {
    try {
      var a = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
      return Object.prototype.toString.call(a) === '[object Array]' ? a : [];
    } catch (e) { return []; }
  }
  function recordHistory(rec) {
    var list = readHistory();
    list.unshift(rec);
    if (list.length > HIST_MAX) list = list.slice(0, HIST_MAX);
    try { localStorage.setItem(HIST_KEY, JSON.stringify(list)); } catch (e) {}
    return list;
  }

  /* 轻提示 */
  var tipTimeout = null;
  function tipToast(text) {
    var el = document.getElementById('tipToast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(tipTimeout);
    tipTimeout = setTimeout(function () { el.classList.remove('show'); }, 1300);
  }

  /* =====================================================================
     五、玩家交互
     ===================================================================== */
  var TURN = { iv: null, autoTm: null };

  function clearTurn() {
    if (TURN.iv) { clearInterval(TURN.iv); TURN.iv = null; }
    if (TURN.autoTm) { clearTimeout(TURN.autoTm); TURN.autoTm = null; }
    var tt = document.getElementById('turnTimer');
    if (tt) tt.classList.remove('on', 'warn');
  }

  function paintTimer(left, total) {
    var tt = document.getElementById('turnTimer');
    if (!tt) return;
    var sec = Math.max(0, Math.ceil(left / 1000));
    var sn = document.getElementById('turnSec');
    if (sn) sn.textContent = sec;
    var bar = document.getElementById('turnBar');
    if (bar) bar.style.width = Math.max(0, Math.min(100, (left / total) * 100)) + '%';
    tt.classList.toggle('warn', left <= 6000);
  }

  function paintAuto() {
    var bar = document.getElementById('autoBar');
    if (bar) bar.classList.toggle('on', !!G.auto);
  }

  function autoAct() {
    if (!G.auto || !G.pending) return;
    var pend = G.pending;
    if (pend.kind === 'discard') {
      if (pend.resolve) pend.resolve(R.recommendDiscard());
    } else if (pend.kind === 'claim' || pend.kind === 'self') {
      var opts = pend.options || [];
      if (opts.indexOf('hu') >= 0) { if (pend.resolve) pend.resolve('hu'); }
      else if (pend.resolve) pend.resolve('pass');
    }
  }

  function setAuto(v) {
    G.auto = !!v;
    G.suggest = null;
    paintAuto();
    if (G.auto) {
      if (G.pending) {
        clearTurn();
        TURN.autoTm = setTimeout(function () { if (G.auto && G.pending) autoAct(); }, 380);
      }
    } else if (G.pending) {
      beginTurn(G.pending.kind === 'discard' ? 20000 : 15000);
    }
    if (G.players && G.players.length) { renderHand(); renderHint(); }
  }

  function beginTurn(total) {
    clearTurn();
    G.waitFlower = false;
    G.turnTotal = total;
    G.turnDeadline = Date.now() + total;
    if (G.auto) {
      TURN.autoTm = setTimeout(function () { if (G.auto && G.pending) autoAct(); }, 420);
      return;
    }
    var tt = document.getElementById('turnTimer');
    if (tt) tt.classList.add('on');
    paintTimer(total, total);
    TURN.iv = setInterval(function () {
      if (!G.pending) { clearTurn(); return; }
      if (G.auto) { clearTurn(); return; }
      var left = G.turnDeadline - Date.now();
      if (G.pending.kind === 'discard' && left <= total - 8000 && !G.suggest && !G.sel) {
        G.suggest = R.recommendDiscard();
        renderHand();
        renderHint();
      }
      if (G.pending.kind === 'discard' && !G.waitFlower && left <= total - 10000) {
        G.waitFlower = true;
        AUDIO.waitFlower();
      }
      if (left <= 0) {
        clearTurn();
        setAuto(true);
        autoAct();
        return;
      }
      paintTimer(left, total);
    }, 200);
  }

  function askSelf(opts) {
    return new Promise(function (resolve) {
      G.pending = {
        kind: 'self',
        options: opts,
        resolve: function (v) {
          clearTurn();
          G.pending = null;
          renderAll();
          resolve(v === 'pass' ? null : v);
        }
      };
      renderAll();
      SFX.alert();
      VOICE.word(opts.indexOf('hu') >= 0 ? '可胡' : '可杠');
      beginTurn(15000);
    });
  }

  function askAction(opts, tile, from) {
    return new Promise(function (resolve) {
      G.pending = {
        kind: 'claim',
        options: opts,
        tile: tile,
        from: from,
        resolve: function (v) {
          clearTurn();
          G.pending = null;
          renderAll();
          resolve(v || 'pass');
        }
      };
      renderAll();
      SFX.alert();
      VOICE.word(opts.indexOf('hu') >= 0 ? '可胡' : (opts.indexOf('gang') >= 0 ? '可杠' : '可碰'));
      beginTurn(15000);
    });
  }

  function waitDiscard() {
    return new Promise(function (resolve) {
      G.pending = {
        kind: 'discard',
        resolve: function (v) {
          clearTurn();
          G.pending = null;
          G.sel = null;
          G.suggest = null;
          renderAll();
          resolve(v);
        }
      };
      G.sel = null;
      G.suggest = null;
      renderAll();
      SFX.ding();
      beginTurn(20000);
    });
  }

  function confirmDiscard() {
    if (!G.pending || G.pending.kind !== 'discard' || !G.sel) return;
    if (isLai(G.sel.tile)) {
      G.sel = null; renderHand(); renderHint(); renderDock();
      tipToast('红中是癞子，不能打出');
      return;
    }
    G.pending.resolve({ tile: G.sel.tile, fromDrawn: !!G.sel.fromDrawn });
  }

  /* ---------------- 出牌 / 副露 ---------------- */
  function takeForDiscard(pi, sel) {
    var p = G.players[pi];
    if (pi === 0) {
      if (sel.fromDrawn) {
        G.drawn = null;
      } else {
        removeOne(p.hand, sel.tile);
        if (G.drawn) { p.hand.push(G.drawn); G.drawn = null; }
      }
    } else {
      removeOne(p.hand, sel.tile);
    }
    sortHand(p.hand);
  }

  function applyClaimMeld(pi, tile, from, n, type) {
    var p = G.players[pi];
    removeN(p.hand, tile, n);
    sortHand(p.hand);
    p.melds.push({ type: type, tiles: type === 'peng' ? [tile, tile, tile] : [tile, tile, tile, tile] });
    var src = G.players[from];
    if (src.discards.length) src.discards.pop();
    G.lastDiscard = null;
    G.ting = [];
  }

  function selfGang(pi, tile) {
    var p = G.players[pi];
    var need = 4;
    while (need > 0 && p.hand.indexOf(tile) >= 0) { removeOne(p.hand, tile); need--; }
    if (need > 0 && pi === 0 && G.drawn === tile) { G.drawn = null; need--; }
    if (need > 0) {
      for (var i = 0; i < need; i++) p.hand.push(tile);
      return false;
    }
    sortHand(p.hand);
    p.melds.push({ type: 'angang', tiles: [tile, tile, tile, tile] });
    return true;
  }

  function selfOptions(pi) {
    var p = G.players[pi];
    var opts = [];
    var counts = {}, i;
    if (pi === 0) {
      if (G.drawn && canHu(p.hand, p.melds.length, G.drawn, p.melds)) opts.push('hu');
      for (i = 0; i < p.hand.length; i++) counts[p.hand[i]] = (counts[p.hand[i]] || 0) + 1;
      if (G.drawn) counts[G.drawn] = (counts[G.drawn] || 0) + 1;
    } else {
      if (canHu(p.hand, p.melds.length, null, p.melds)) opts.push('hu');
      for (i = 0; i < p.hand.length; i++) counts[p.hand[i]] = (counts[p.hand[i]] || 0) + 1;
    }
    if (p.melds.length < G.rule.sets) {
      R.codes.forEach(function (t) {
        if (isLai(t)) return;
        if (counts[t] === 4) opts.push('gang:' + t);
      });
    }
    return opts;
  }

  function botSelfChoice(pi, opts) {
    if (opts.indexOf('hu') >= 0) return 'hu';
    var gangs = opts.filter(function (o) { return o.indexOf('gang:') === 0; });
    if (gangs.length && Math.random() < 0.65) return gangs[0];
    return null;
  }

  /* ---------------- 鸣牌流程 ---------------- */
  async function resolveClaims(tile, from) {
    if (isLai(tile)) return null;
    var order = [1, 2, 3].map(function (k) { return { pi: (from + k) % 4, k: k }; });
    var passed = {};
    var ranks = ['hu', 'gang', 'peng'];

    for (var r = 0; r < ranks.length; r++) {
      var rank = ranks[r];
      for (var oi = 0; oi < order.length; oi++) {
        var pi = order[oi].pi;
        if (passed[pi]) continue;
        var p = G.players[pi];
        if ((rank === 'gang' || rank === 'peng') && p.melds.length >= G.rule.sets) continue;
        var c = countOf(p.hand, tile);
        var ok = false;
        if (rank === 'hu') ok = canHu(p.hand, p.melds.length, tile, p.melds);
        else if (rank === 'gang') ok = c >= 3;
        else if (rank === 'peng') ok = c >= 2;
        if (!ok) continue;

        if (pi === 0) {
          var opts = [];
          if (canHu(p.hand, p.melds.length, tile, p.melds)) opts.push('hu');
          if (c >= 3) opts.push('gang');
          if (c >= 2) opts.push('peng');
          var choice = await askAction(opts, tile, from);
          if (choice === 'pass') { passed[0] = true; continue; }
          return { pi: 0, type: choice };
        }

        await sleep(140);
        if (rank === 'hu') return { pi: pi, type: 'hu' };
        if (rank === 'gang') return { pi: pi, type: 'gang' };
        if (rank === 'peng' && Math.random() < 0.82) return { pi: pi, type: 'peng' };
      }
    }
    return null;
  }

  /* =====================================================================
     结算
     ===================================================================== */
  function tileMini(code) {
    return '<i class="mtile">' + faceTag(code) + '</i>';
  }

  function showOverlay(title, sub, handHTML, fanText, deltas, mood, streak) {
    mood = mood || 'win';
    var panel = document.getElementById('ovPanel');
    if (panel) panel.className = 'panel mood-' + mood;
    document.getElementById('ovTitle').textContent = title;
    document.getElementById('ovSub').textContent = sub || '';
    document.getElementById('ovHand').innerHTML = handHTML || '';
    document.getElementById('ovFan').textContent = fanText || '';
    document.getElementById('ovFan').style.display = fanText ? 'inline-block' : 'none';

    var streakEl = document.getElementById('ovStreak');
    if (streakEl) {
      if (mood === 'win' && streak >= 2) {
        streakEl.textContent = '连胜 ' + streak + ' 局';
        streakEl.hidden = false;
      } else {
        streakEl.hidden = true;
      }
    }

    var names = [0, 1, 2, 3].map(nameOfSeat);
    document.getElementById('ovScores').innerHTML = G.players.map(function (p, i) {
      var d = deltas ? deltas[i] : 0;
      var cls = d > 0 ? 'plus' : (d < 0 ? 'minus' : '');
      return '<div class="ov-score"><span>' + names[i] + '</span>' +
        '<b class="' + cls + '"' + (i === 0 ? ' data-jump="delta" data-d="' + d + '"' : '') + '>' + (d > 0 ? '+' : '') + d + '</b>' +
        '<span' + (i === 0 ? ' data-jump="total" data-t="' + p.score + '"' : '') + '>总分 ' + p.score + '</span></div>';
    }).join('');

    var ag = document.getElementById('againBtn');
    if (ag) ag.textContent = '继续（第 ' + ((G.roundNo || 0) + 1) + ' 局）';
    document.getElementById('overlay').hidden = false;

    jumpScores(mood);
  }

  var JUMP_RAFS = [];
  function jumpScores(mood) {
    JUMP_RAFS.forEach(function (id) { cancelAnimationFrame(id); });
    JUMP_RAFS = [];

    var deltaEl = document.querySelector('#ovScores [data-jump="delta"]');
    var totalEl = document.querySelector('#ovScores [data-jump="total"]');
    if (!deltaEl || !totalEl) return;

    var d = parseInt(deltaEl.getAttribute('data-d'), 10) || 0;
    var total = parseInt(totalEl.getAttribute('data-t'), 10) || 0;
    var prevTotal = total - d;
    var dur = mood === 'win' ? 900 : 600;
    var t0 = null;

    function fmt(v) { return (v > 0 ? '+' : '') + v; }

    function step(ts) {
      if (t0 == null) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      var curDelta = Math.round(d * e);
      var curTotal = Math.round(prevTotal + d * e);
      deltaEl.textContent = fmt(curDelta);
      totalEl.textContent = '总分 ' + curTotal;
      if (k < 1) {
        JUMP_RAFS.push(requestAnimationFrame(step));
      } else {
        deltaEl.textContent = fmt(d);
        totalEl.textContent = '总分 ' + total;
      }
    }
    JUMP_RAFS.push(requestAnimationFrame(step));
  }

  function hideOverlay() {
    document.getElementById('overlay').hidden = true;
  }

  async function settleWin(pi, fromPi, zimo, tile) {
    if (G.over) return;
    G.over = true;
    G.pending = null;

    var p = G.players[pi];
    var hand = p.hand.slice();
    if (zimo && pi === 0 && G.drawn) hand.push(G.drawn);
    if (!zimo && tile) hand.push(tile);
    sortHand(hand);

    var info = fanOf(hand, p.melds, zimo);
    var fan = info.fan;
    var pts = (info.fan + info.gang) * SET.base;
    var deltas = [0, 0, 0, 0];
    var i;
    if (zimo) {
      for (i = 0; i < 4; i++) if (i !== pi) { deltas[i] -= pts; deltas[pi] += pts; }
    } else {
      deltas[fromPi] -= pts;
      deltas[pi] += pts;
    }
    for (i = 0; i < 4; i++) G.players[i].score += deltas[i];
    var iWon = pi === 0;
    var streak = bumpStats(deltas[0], iWon, iWon ? fan : 0);

    var fanStr = info.labels.join(' · ');
    recordHistory({
      t: Date.now(),
      mode: G.mode,
      modeName: G.rule.name,
      round: G.roundNo,
      result: iWon ? 'win' : 'lose',
      how: zimo ? 'zimo' : 'dianpao',
      winner: nameOfSeat(pi),
      fan: fanStr,
      fanNo: fan,
      delta: deltas[0],
      total: G.players[0].score
    });

    G.activeSeat = pi;
    renderAll();
    FX.play(zimo ? 'zimo' : 'hu', { pi: pi });
    await sleep(1250);

    var handHTML = hand.map(tileMini).join('');
    if (p.melds.length) {
      handHTML += '<span class="sep"></span>';
      p.melds.forEach(function (m) { handHTML += m.tiles.map(tileMini).join(''); });
    }

    if (iWon) AUDIO.fx('hu_win_chime', function () { SFX.win(); });

    var fanText = (iWon ? '' : '对手牌型：') + fanStr +
      '（' + info.fan + ' 番' + (info.gang ? ' + 杠 ' + info.gang + ' 分' : '') + ' · 每番底分 ' + SET.base + ' 分）';
    var title, sub;
    if (iWon) {
      title = zimo ? '自摸 · 胡了！' : '点炮 · 胡了！';
      sub = zimo ? '我 · 东 自摸，三家都给你分' : nameOfSeat(fromPi) + ' 点炮 · 我 · 东 胡牌';
    } else {
      title = '再接再厉';
      sub = (zimo ? nameOfSeat(pi) + ' 自摸' : nameOfSeat(fromPi) + ' 点炮 · ' + nameOfSeat(pi) + ' 胡牌') +
        ' · 下一局再战，手气会更好';
    }
    showOverlay(title, sub, handHTML, fanText, deltas, iWon ? 'win' : 'lose', iWon ? streak : 0);
  }

  async function settleDraw() {
    if (G.over) return;
    G.over = true;
    G.pending = null;
    renderAll();
    SFX.draw();
    bumpStats(0, false, 0);
    recordHistory({
      t: Date.now(),
      mode: G.mode,
      modeName: G.rule.name,
      round: G.roundNo,
      result: 'draw',
      how: 'draw',
      winner: '',
      fan: '',
      fanNo: 0,
      delta: 0,
      total: G.players[0].score
    });
    await sleep(450);
    showOverlay('流局 · 再接再厉', '牌墙已空，本局无人胡牌 · 下一局再战', '', '', [0, 0, 0, 0], 'draw', 0);
  }

  /* =====================================================================
     六、主循环
     ===================================================================== */
  async function runGame(gen) {
    var cur = G.dealer;
    var mode = 'first';

    while (!G.over) {
      if (gen !== G.gen) return;

      var drew = false;
      if (mode === 'draw') {
        if (!G.wall.length) { await settleDraw(); return; }
        var t = G.wall.pop();
        if (cur === 0) { G.drawn = t; G.ting = []; }
        else G.players[cur].hand.push(t);
        sortHand(G.players[cur].hand);
        drew = true;
        if (cur === 0) G.tingSpoken = false;
        G.activeSeat = cur;
        renderAll();
        if (cur !== 0) await sleep(Math.round(G.pace * 0.68));
        if (gen !== G.gen) return;
      } else if (mode === 'first') {
        drew = true;
      }
      mode = 'draw';

      G.activeSeat = cur;
      renderAll();

      if (drew) {
        var againSelf = true;
        while (againSelf) {
          if (gen !== G.gen) return;
          againSelf = false;
          var opts = selfOptions(cur);
          if (!opts.length) break;

          var act = cur === 0 ? await askSelf(opts) : botSelfChoice(cur, opts);
          if (gen !== G.gen) return;
          if (!act) break;

          if (act === 'hu') { await settleWin(cur, -1, true, null); return; }

          var gangTile;
          if (act.indexOf('gang:') === 0) gangTile = act.split(':')[1];
          else {
            var gangOpt = opts.filter(function (o) { return o.indexOf('gang:') === 0; })[0];
            gangTile = gangOpt ? gangOpt.split(':')[1] : null;
          }
          if (!gangTile || !selfGang(cur, gangTile)) break;
          G.activeSeat = cur;
          renderAll();
          FX.play('angang', { pi: cur });
          await sleep(G.pace);
          if (gen !== G.gen) return;

          if (!G.wall.length) { await settleDraw(); return; }
          if (cur === 0 && G.drawn) {
            G.players[0].hand.push(G.drawn);
            G.drawn = null;
            sortHand(G.players[0].hand);
          }
          var rt = G.wall.pop();
          if (cur === 0) G.drawn = rt;
          else { G.players[cur].hand.push(rt); sortHand(G.players[cur].hand); }
          drew = true;
          renderAll();
          againSelf = true;
        }
      }

      var sel;
      if (cur === 0) {
        sel = await waitDiscard();
        if (gen !== G.gen) return;
        if (!sel) return;
      } else {
        await sleep(G.pace);
        if (gen !== G.gen) return;
        sel = { tile: R.botDiscard(cur), fromDrawn: false };
      }

      takeForDiscard(cur, sel);
      var discardTile = sel.tile;
      G.players[cur].discards.push(discardTile);
      G.lastDiscard = { tile: discardTile, from: cur };
      G.sel = null;

      if (cur === 0) {
        G.ting = tingTiles(G.players[0].hand, G.players[0].melds.length, G.players[0].melds);
        if (G.ting.length && !G.tingSpoken) G.tingSpoken = true;
      }

      renderAll();
      AUDIO.fx('tile_clack', function () { SFX.slap(); });
      (function (t) {
        setTimeout(function () { speakTile(t, cur); }, 130);
      })(discardTile);
      await sleep(Math.round(G.pace * 0.57));
      if (gen !== G.gen) return;

      var claim = await resolveClaims(discardTile, cur);
      if (gen !== G.gen) return;

      if (!claim) {
        cur = (cur + 1) % 4;
        continue;
      }

      if (claim.type === 'hu') {
        await settleWin(claim.pi, cur, false, discardTile);
        return;
      }

      if (claim.type === 'peng') {
        applyClaimMeld(claim.pi, discardTile, cur, 2, 'peng');
        cur = claim.pi;
        G.activeSeat = cur;
        renderAll();
        FX.play('peng', { pi: claim.pi });
        await sleep(Math.round(G.pace * 0.93));
        mode = 'nodraw';
        continue;
      }

      if (claim.type === 'gang') {
        applyClaimMeld(claim.pi, discardTile, cur, 3, 'minggang');
        cur = claim.pi;
        G.activeSeat = cur;
        renderAll();
        FX.play('minggang', { pi: claim.pi });
        await sleep(Math.round(G.pace * 0.93));
        mode = 'draw';
        continue;
      }
    }
  }

  function paintClock() {
    var el = document.getElementById('clock');
    if (!el) return;
    var base = G.roundStartAt || Date.now();
    var sec = Math.max(0, Math.floor((Date.now() - base) / 1000));
    var mm = Math.floor(sec / 60), ss = sec % 60;
    el.textContent = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function startRound() {
    if (G.pending) {
      try { G.pending.resolve(null); } catch (e) {}
      G.pending = null;
    }
    clearTurn();
    G.gen++;
    var gen = G.gen;
    G.roundNo = (G.roundNo || 0) + 1;
    var cast = R.pickCast();
    G.cast = cast.cast;
    G.names = cast.names;
    G.meVoice = cast.meVoice;
    G.auto = false;
    G.suggest = null;
    paintAuto();
    var prev = G.players;
    G.players = blankPlayers(prev);
    G.wall = buildWall();
    G.drawn = null;
    G.lastDiscard = null;
    G.sel = null;
    G.ting = [];
    G.tingSpoken = false;
    G.selAt = 0;
    G.over = false;
    G.intro = true;
    G.introText = '准备开局';
    G.dealing = false;
    G.activeSeat = 0;
    G.dealer = 0;
    G.roundStartAt = Date.now();
    hideOverlay();
    paintRulesModal();
    var cl = document.getElementById('claimLayer');
    if (cl) cl.innerHTML = '';
    if (MELD_FLASH.timer) { clearTimeout(MELD_FLASH.timer); MELD_FLASH.timer = null; }
    MELD_FLASH.pi = -1; MELD_FLASH.idx = -1; MELD_FLASH.until = 0;
    FX.clear();
    document.getElementById('roundNo').textContent = G.roundNo;
    document.getElementById('clock').textContent = '00:00';
    renderAll();
    paintClock();
    SFX.unlock();
    AUDIO.fx('shuffle', function () { SFX.shuffle(); });

    (async function () {
      var ok = await showCountdown(gen);
      if (!ok || gen !== G.gen) { if (gen === G.gen) G.intro = false; return; }
      G.introText = '摇骰子…';
      renderWind();
      var d = await rollDice(gen);
      if (!d || gen !== G.gen) { if (gen === G.gen) G.intro = false; return; }
      G.dealer = d.seat;
      G.activeSeat = d.seat;
      G.introText = '发牌中…';
      renderWind();
      G.dealing = true;
      var dealt = await dealTiles(gen, d.seat);
      G.dealing = false;
      highlightDiceSeat(d.seat, false);
      if (!dealt || gen !== G.gen) { if (gen === G.gen) G.intro = false; return; }
      G.intro = false;
      G.roundStartAt = Date.now();
      renderAll();
      paintClock();
      runGame(gen);
    })();
  }

  /* =====================================================================
     七、事件绑定
     ===================================================================== */
  document.getElementById('hand').addEventListener('click', function (e) {
    var btn = e.target.closest('.htile');
    if (!btn) return;
    if (!G.pending || G.pending.kind !== 'discard') return;
    if (btn.classList.contains('slot') || btn.classList.contains('drawn-empty')) return;
    if (btn.disabled) return;

    if (G.auto) { setAuto(false); SFX.tap(); return; }

    var fromDrawn = btn.getAttribute('data-drawn') === '1';
    var tile = btn.getAttribute('data-tile');
    var idx = fromDrawn ? -1 : parseInt(btn.getAttribute('data-idx'), 10);

    if (isLai(tile)) { tipToast('红中是癞子，不能打出'); return; }

    if (G.sel && ((fromDrawn && G.sel.fromDrawn) || (!fromDrawn && G.sel.idx === idx))) {
      if (Date.now() - (G.selAt || 0) < 260) return;
      confirmDiscard();
      return;
    }
    G.sel = { tile: tile, idx: idx, fromDrawn: fromDrawn };
    G.suggest = null;
    G.selAt = Date.now();
    renderHand();
    renderHint();
    renderDock();
    if (SFX.isSfxOn()) SFX.tap();
  });

  document.getElementById('dock').addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id === 'playBtn') { confirmDiscard(); return; }
    var act = btn.getAttribute('data-act');
    if (!act || !G.pending || !G.pending.resolve) return;
    if (G.auto) { G.auto = false; paintAuto(); }
    if (act === 'hu') SFX.chime(true);
    G.pending.resolve(act);
  });

  document.getElementById('againBtn').addEventListener('click', startRound);
  document.getElementById('settleExitBtn').addEventListener('click', function () {
    location.href = 'index.html';
  });

  document.querySelector('.nav-back').addEventListener('click', function (e) {
    e.preventDefault();
    document.getElementById('exitDlg').hidden = false;
  });
  document.getElementById('exitStay').addEventListener('click', function () {
    document.getElementById('exitDlg').hidden = true;
  });

  /* 声音面板 */
  var soundBtn = document.getElementById('soundBtn');
  var soundPop = document.getElementById('soundPop');

  function paintSound() {
    var any = SFX.isMusicOn() || SFX.isSfxOn() || SFX.isVoiceOn();
    soundBtn.textContent = any ? '🔊' : '🔇';
    soundBtn.classList.toggle('off', !any);
    [].forEach.call(soundPop.querySelectorAll('.sp-row'), function (row) {
      var k = row.getAttribute('data-k');
      var on = k === 'music' ? SFX.isMusicOn()
             : (k === 'voice' ? SFX.isVoiceOn() : SFX.isSfxOn());
      row.classList.toggle('on', on);
      row.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var note = document.getElementById('voiceNote');
    if (note) note.textContent = '当前音色：' + VOICE.name();
  }

  soundBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    SFX.unlock();
    soundPop.hidden = !soundPop.hidden;
  });

  soundPop.addEventListener('click', function (e) {
    e.stopPropagation();
    var row = e.target.closest('.sp-row');
    if (!row) return;
    SFX.unlock();
    var k = row.getAttribute('data-k');
    if (k === 'music') SFX.setMusic(!SFX.isMusicOn());
    else if (k === 'voice') SFX.setVoice(!SFX.isVoiceOn());
    else SFX.setSfx(!SFX.isSfxOn());
    paintSound();
    if (k === 'sfx' && SFX.isSfxOn()) SFX.ding();
    if (k === 'voice' && SFX.isVoiceOn()) VOICE.tts('碰');
  });

  document.addEventListener('click', function () {
    if (!soundPop.hidden) soundPop.hidden = true;
  });

  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', function () {
      VOICE.reset();
      paintSound();
    });
  }

  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function once() {
      SFX.unlock();
      document.removeEventListener(ev, once);
    }, { passive: true });
  });

  /* ---------------- 启动 ---------------- */
  window.__MJ_DEBUG__ = {
    tingTiles: tingTiles, canHu: canHu, fanOf: fanOf, isWin: R.isWin, isWinWild: R.isWinWild,
    canFormSetsWild: R.canFormSetsWild, isSevenPairsWild: R.isSevenPairsWild, canAllTripletsWild: R.canAllTripletsWild,
    isLai: isLai, readHistory: readHistory, recordHistory: recordHistory, MODES: MODES, modeOf: modeOf,
    checkWinConstraint: R.checkWinConstraint, countMen: countMen, maxMen: R.maxMen, menProgress: R.menProgress,
    checkMenConstraint: R.checkMenConstraint, showOverlay: showOverlay, hideOverlay: hideOverlay,
    settleWin: settleWin, settleDraw: settleDraw, bumpStats: bumpStats, jumpScores: jumpScores,
    FX: FX, SFX: SFX, VOICE: VOICE, AUDIO: AUDIO, CAST: R.CAST, SET: SET, loadSet: loadSet,
    recommendDiscard: R.recommendDiscard, setAuto: setAuto, pickCast: R.pickCast, actorOf: actorOf,
    makeAvatar: R.makeAvatar, fallbackStyle: R.fallbackStyle, meAvatarSvg: RD.meAvatarSvg,
    renderAll: renderAll, renderWalls: renderWalls, beginTurn: beginTurn, startRound: startRound,
    applyClaimMeld: applyClaimMeld, selfGang: selfGang, flashMeld: flashMeld, CLAIM_POP: CLAIM_POP,
    tipToast: tipToast, runGame: runGame, dealTiles: dealTiles, sortHand: sortHand,
    renderMenProgress: renderMenProgress
  };

  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    loadSet();
    SFX.syncStore();
    paintSound();
    renderAll();
  });

  var rulesModal = document.getElementById('rulesModal');
  document.getElementById('ruleOk').addEventListener('click', function () {
    var noTip = document.getElementById('ruleNoTip');
    if (noTip && noTip.checked) localStorage.setItem('mj_noRuleTip', '1');
    if (rulesModal) rulesModal.hidden = true;
    SFX.unlock();
    startRound();
  });
  document.getElementById('autoCancel').addEventListener('click', function () {
    SFX.tap();
    setAuto(false);
  });
  setInterval(paintClock, 500);

  paintSound();
  paintClock();
  paintRulesModal();
  if (localStorage.getItem('mj_noRuleTip') === '1') {
    startRound();
  } else {
    rulesModal.hidden = false;
  }

  /* 导出 app 命名空间 */
  MJ.app = MJ.app || {};
  MJ.app.SET = SET;
  MJ.app.G = G;
  MJ.app.startRound = startRound;
  MJ.app.loadSet = loadSet;
  MJ.app.bumpStats = bumpStats;
  MJ.app.settleWin = settleWin;
  MJ.app.settleDraw = settleDraw;
  MJ.app.showOverlay = showOverlay;
})();
