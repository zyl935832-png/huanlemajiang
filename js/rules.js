/* =====================================================================
   欢乐麻将 · js/rules.js —— 纯规则引擎 + 单一玩法源 + AI 策略（v20 模块化）
   ---------------------------------------------------------------------
   无 DOM 依赖（除 localStorage 读 meVoice / 兜底头像 SVG 字符串）。
   所有导出挂到 window.MJ.rules，供 render / audio / app 共享。
   玩法元数据单一数据源：window.MJFace.MODES（见 mj-face.js）。

   包含：
   - 基础工具：face / nameOf / speechOf / sortIndex / sortHand / countOf / removeOne / removeN / sleep
   - 角色池 CAST + 借声（meVoiceOrder / pickCast / actorOf / fallbackStyle / makeAvatar）
   - 三种玩法 MODES / isLai / modeOf
   - 保定八张：WIND_HONORS / countMen / maxMen / menProgress / checkMenConstraint / checkWinConstraint
   - 胡牌判定：canFormSets / isSevenPairs / isAllTriplets / canFormSetsWild / isSevenPairsWild /
     isWinWild / canFormTripletsWild / canAllTripletsWild / isWin / canHu / tingTiles
   - 番型：fanOf / fanOfWild / cloneCounts
   - AI：usefulness / recommendDiscard / botDiscard
   ===================================================================== */
(function () {
  'use strict';

  var MJFace = window.MJFace;
  var MJ = window.MJ = window.MJ || {};
  var R = MJ.rules = MJ.rules || {};

  var SEATS = ['我', '下家', '对家', '上家'];
  var WINDS = ['东', '南', '西', '北'];

  var ALL = MJFace.codes;
  var FACE_CACHE = {};
  function face(code) {
    if (!FACE_CACHE[code]) FACE_CACHE[code] = MJFace.render(code);
    return FACE_CACHE[code];
  }
  function nameOf(code) { return MJFace.name(code); }
  function speechOf(code) { return MJFace.speechName(code); }
  function sortIndex(code) { return MJFace.sortIndex(code); }
  function sortHand(h) { h.sort(function (a, b) { return sortIndex(a) - sortIndex(b); }); }
  function countOf(h, t) { var c = 0, i; for (i = 0; i < h.length; i++) if (h[i] === t) c++; return c; }
  function removeOne(h, t) { var i = h.indexOf(t); if (i >= 0) h.splice(i, 1); }
  function removeN(h, t, n) { for (var i = 0; i < n; i++) removeOne(h, t); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------------- 固定角色池 ---------------- */
  var CAST = [
    { id: 'zhangshu',    name: '张叔',   gender: 'm', age: 'mid',   avatar: 'avatars/zhangshu.png',    voiceDir: 'zhangshu' },
    { id: 'er_niu',      name: '二妞',   gender: 'f', age: 'young', avatar: 'avatars/er_niu.png',      voiceDir: 'er_niu' },
    { id: 'li_ayi',      name: '李阿姨', gender: 'f', age: 'mid',   avatar: 'avatars/li_ayi.png',      voiceDir: 'li_ayi' },
    { id: 'zhao_nainai', name: '赵奶奶', gender: 'f', age: 'old',   avatar: 'avatars/zhao_nainai.png', voiceDir: 'zhao_nainai' },
    { id: 'wang_daye',   name: '王大爷', gender: 'm', age: 'old',   avatar: 'avatars/wang_daye.png',   voiceDir: 'wang_daye' },
    { id: 'daliu',       name: '大刘',   gender: 'm', age: 'mid',   avatar: 'avatars/daliu.png',       voiceDir: 'daliu' }
  ];

  /* 谁在说话（依赖 G.meVoice / G.cast，运行时从 MJ.G 读） */
  function nameOfSeat(pi) {
    if (pi === 0) return '我';
    var G = MJ.G;
    var c = G.cast && G.cast[pi];
    return c ? c.name : SEATS[pi];
  }
  function actorOf(pi) {
    var G = MJ.G;
    if (pi === 0) return G.meVoice || null;
    return (G.cast && G.cast[pi]) ? G.cast[pi] : null;
  }

  var ME_VOICE_PREF = ['daliu', 'zhangshu', 'wang_daye', 'li_ayi', 'zhao_nainai', 'er_niu'];
  function meVoiceOrder() {
    var order = ME_VOICE_PREF.slice();
    var pref = '';
    try { pref = localStorage.getItem('mj_me_voice') || ''; } catch (e) {}
    if (pref && pref !== 'auto' && order.indexOf(pref) >= 0) {
      order.splice(order.indexOf(pref), 1);
      order.unshift(pref);
    }
    return order;
  }
  function pickCast() {
    var pool = CAST.slice(), i, j, t;
    for (i = pool.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    var picked = pool.slice(0, 3);
    var rest = pool.slice(3);
    var order = meVoiceOrder(), meVoice = null, k;
    for (k = 0; k < order.length && !meVoice; k++) {
      for (j = 0; j < rest.length; j++) {
        if (rest[j].voiceDir === order[k]) { meVoice = rest[j]; break; }
      }
    }
    if (!meVoice) meVoice = rest[0] || null;
    return {
      cast: [null, picked[0], picked[1], picked[2]],
      names: ['我', picked[0].name, picked[1].name, picked[2].name],
      meVoice: meVoice
    };
  }
  function fallbackStyle(c) {
    if (!c) return 0;
    if (c.gender === 'm') return c.age === 'old' ? 0 : (c.age === 'mid' ? 2 : 6);
    return c.age === 'old' ? 5 : (c.age === 'mid' ? 3 : 7);
  }
  /* 8 种卡通头像 SVG */
  function makeAvatar(style) {
    var s = ((style | 0) % 8 + 8) % 8;
    var bg = ['#F6C35A', '#7FC8E8', '#F29B7E', '#9BD48A', '#C7A6E8', '#F2A7C0', '#8FD3C4', '#E8B27A'][s];
    var skin = ['#F8D6B4', '#F4C9A0', '#FBDFC4', '#EFC094'][s % 4];
    var hc = ['#3A3A3A', '#6E6E6E', '#2E2A2A', '#7A4A2A', '#2E2A2A', '#5A3A22', '#4A3728', '#6B4A2A'][s];
    var o = '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
    o += '<circle cx="32" cy="32" r="32" fill="' + bg + '"/>';
    o += '<path d="M26 48h12v8H26z" fill="' + skin + '"/>';
    o += '<ellipse cx="32" cy="35" rx="19" ry="20" fill="' + skin + '"/>';
    o += '<circle cx="25" cy="34" r="2.6" fill="#2A1A10"/><circle cx="39" cy="34" r="2.6" fill="#2A1A10"/>';
    o += '<circle cx="24.2" cy="33.2" r=".9" fill="#fff"/><circle cx="38.2" cy="33.2" r=".9" fill="#fff"/>';
    o += '<circle cx="20" cy="41" r="2.8" fill="#F27D6E" opacity=".5"/><circle cx="44" cy="41" r="2.8" fill="#F27D6E" opacity=".5"/>';
    o += '<path d="M26 43q6 5.5 12 0" fill="none" stroke="#8A3A22" stroke-width="2.2" stroke-linecap="round"/>';
    if (s === 0) {
      o += '<path d="M13 26c0-10 8-17 19-17s19 7 19 17z" fill="#2F5C8A"/>';
      o += '<rect x="11" y="24" width="42" height="6" rx="3" fill="#1E3E60"/>';
      o += '<rect x="28" y="6" width="8" height="6" rx="2" fill="#E8B84E"/>';
    } else if (s === 1) {
      o += '<circle cx="32" cy="10" r="8" fill="' + hc + '"/>';
      o += '<path d="M12 30c0-13 9-21 20-21s20 8 20 21c-5-6-11-9-20-9s-15 3-20 9z" fill="' + hc + '"/>';
      o += '<circle cx="45" cy="27" r="2.2" fill="#E55A4A"/><circle cx="19" cy="27" r="2.2" fill="#E55A4A"/>';
    } else if (s === 2) {
      o += '<path d="M13 30c0-12 8-20 19-20s19 8 19 20c-4-5-10-8-19-8s-15 3-19 8z" fill="' + hc + '"/>';
      o += '<circle cx="25" cy="34" r="6" fill="none" stroke="#2A2A2A" stroke-width="2"/><circle cx="39" cy="34" r="6" fill="none" stroke="#2A2A2A" stroke-width="2"/>';
      o += '<path d="M31 34h2" stroke="#2A2A2A" stroke-width="2"/>';
    } else if (s === 3) {
      o += '<path d="M11 34c-2-15 8-25 21-25s23 10 21 25c-3-2-5-8-7-12-4 4-9 5-14 5s-10-1-14-5c-2 4-4 10-7 12z" fill="' + hc + '"/>';
      o += '<circle cx="12" cy="36" r="7" fill="' + hc + '"/><circle cx="52" cy="36" r="7" fill="' + hc + '"/>';
    } else if (s === 4) {
      o += '<path d="M14 28c2-11 9-18 18-18s16 7 18 18c-5-4-11-6-18-6s-13 2-18 6z" fill="' + hc + '"/>';
      o += '<rect x="12" y="24" width="40" height="6" rx="3" fill="#E5553F"/>';
      o += '<path d="M50 30l7 4-7 4z" fill="#E5553F"/>';
    } else if (s === 5) {
      o += '<path d="M12 32c0-14 9-22 20-22s20 8 20 22c-2-2-4-5-6-8-4 3-9 4-14 4s-10-1-14-4c-2 3-4 6-6 8z" fill="#D9553F"/>';
      o += '<path d="M12 32c-3 4-3 10 2 12 2-4 1-8-2-12zM52 32c3 4 3 10-2 12-2-4-1-8 2-12z" fill="#B93926"/>';
      o += '<circle cx="32" cy="18" r="3" fill="#FFE08A"/>';
    } else if (s === 6) {
      o += '<ellipse cx="32" cy="20" rx="26" ry="7" fill="#E3B85A"/><path d="M17 20c0-9 6-15 15-15s15 6 15 15z" fill="#F0CC78"/>';
      o += '<rect x="17" y="17" width="30" height="4" rx="2" fill="#C4573A"/>';
    } else {
      o += '<path d="M10 40c-2-18 8-30 22-30s24 12 22 30c0 6-3 12-7 15-1-8-3-14-5-18-4 3-8 4-10 4s-6-1-10-4c-2 4-4 10-5 18-4-3-7-9-7-15z" fill="' + hc + '"/>';
      o += '<circle cx="49" cy="22" r="3.2" fill="#FFD777"/>';
    }
    o += '</svg>';
    return o;
  }

  /* ---------------- 三种玩法（单一数据源 MJFace.MODES） ---------------- */
  var MODES = MJFace.MODES;
  var WILD_TILE = 'zhong';
  function isLai(code) {
    var G = MJ.G;
    return !!(G.rule && G.rule.wild && code === WILD_TILE);
  }
  function modeOf(id) { return MODES[id] || MODES.tuidaohu; }

  /* ---------------- 保定八张「一门 ≥ 8」门槛 ---------------- */
  var WIND_HONORS = { dong: 1, nan: 1, xi: 1, bei: 1 };
  function countMen(hand, melds) {
    var men = { wan: 0, tong: 0, tiao: 0, feng: 0 };
    function add(t) {
      var m = /^(wan|tong|tiao)[1-9]$/.exec(t);
      if (m) { men[m[1]]++; return; }
      if (WIND_HONORS[t]) { men.feng++; }
    }
    hand.forEach(add);
    (melds || []).forEach(function (m) {
      var n = (m.type === 'peng') ? 3 : 4;
      for (var i = 0; i < n; i++) add(m.tiles[0]);
    });
    return men;
  }
  function maxMen(hand, melds) {
    var m = countMen(hand, melds);
    return Math.max(m.wan, m.tong, m.tiao, m.feng);
  }
  function menProgress(hand, melds) {
    var m = countMen(hand, melds);
    var names = { wan: '万', tong: '筒', tiao: '条', feng: '风' };
    var best = 'wan', bestN = m.wan;
    ['tong', 'tiao', 'feng'].forEach(function (k) {
      if (m[k] > bestN) { bestN = m[k]; best = k; }
    });
    return { name: names[best], n: bestN, need: (MJ.G.rule.needMen || 8) };
  }
  function checkMenConstraint(hand, melds, rule) {
    if (!rule || !rule.needMen) return true;
    return maxMen(hand, melds) >= rule.needMen;
  }
  function checkWinConstraint(hand, meldCount, rule, extra, melds) {
    var h = extra ? hand.concat([extra]) : hand.slice();
    var setsNeeded = rule.sets - meldCount;
    if (!isWin(h, setsNeeded)) return false;
    if (rule.needMen) {
      if (meldCount === 0 && h.length === 14 && isSevenPairs(h)) return false;
      if (!checkMenConstraint(h, melds || [], rule)) return false;
    }
    return true;
  }

  /* ---------------- 胡牌判定 ---------------- */
  function canFormSets(counts, need) {
    if (need === 0) {
      for (var k in counts) if (counts[k]) return false;
      return true;
    }
    var first = null;
    for (var i = 0; i < ALL.length; i++) {
      if (counts[ALL[i]]) { first = ALL[i]; break; }
    }
    if (!first) return false;

    if (counts[first] >= 3) {
      counts[first] -= 3;
      if (canFormSets(counts, need - 1)) { counts[first] += 3; return true; }
      counts[first] += 3;
    }
    var m = /^(wan|tong|tiao)([1-9])$/.exec(first);
    if (m) {
      var n = +m[2], suit = m[1];
      if (n <= 7) {
        var a = suit + n, b = suit + (n + 1), c = suit + (n + 2);
        if (counts[a] && counts[b] && counts[c]) {
          counts[a]--; counts[b]--; counts[c]--;
          if (canFormSets(counts, need - 1)) { counts[a]++; counts[b]++; counts[c]++; return true; }
          counts[a]++; counts[b]++; counts[c]++;
        }
      }
    }
    return false;
  }

  function isSevenPairs(hand) {
    if (hand.length !== 14) return false;
    var c = {}, pairs = 0;
    hand.forEach(function (t) { c[t] = (c[t] || 0) + 1; });
    for (var k in c) {
      if (c[k] === 2) pairs++;
      else if (c[k] === 4) pairs += 2;
      else return false;
    }
    return pairs === 7;
  }

  function isAllTriplets(hand) {
    var c = {};
    hand.forEach(function (t) { c[t] = (c[t] || 0) + 1; });
    for (var k in c) {
      if (c[k] >= 2) {
        c[k] -= 2;
        var ok = true;
        for (var x in c) { if (c[x] % 3 !== 0) { ok = false; break; } }
        c[k] += 2;
        if (ok) return true;
      }
    }
    return false;
  }

  /* ---- 红中癞子解题器 ---- */
  function sumCounts(counts) { var t = 0; for (var k in counts) t += counts[k]; return t; }
  function firstTile(counts) {
    for (var i = 0; i < ALL.length; i++) if (counts[ALL[i]]) return ALL[i];
    return null;
  }

  function canFormSetsWild(counts, need, jokers) {
    if (jokers < 0 || need < 0) return false;
    if (sumCounts(counts) + jokers !== need * 3) return false;
    if (need === 0) return true;
    var first = firstTile(counts);
    if (!first) return jokers === need * 3;
    var c = counts[first], u, nj;
    for (u = Math.min(c, 3); u >= 1; u--) {
      nj = 3 - u;
      if (nj > jokers) continue;
      counts[first] -= u;
      if (canFormSetsWild(counts, need - 1, jokers - nj)) { counts[first] += u; return true; }
      counts[first] += u;
    }
    var m = /^(wan|tong|tiao)([1-9])$/.exec(first);
    if (m) {
      var suit = m[1], n = +m[2], s, kk;
      for (s = Math.max(1, n - 2); s <= Math.min(7, n); s++) {
        var pos = [suit + s, suit + (s + 1), suit + (s + 2)];
        var others = [];
        for (kk = 0; kk < 3; kk++) if (pos[kk] !== first) others.push(pos[kk]);
        var o0 = others[0], o1 = others[1];
        var opt0 = counts[o0] > 0 ? [1, 0] : [0];
        var opt1 = counts[o1] > 0 ? [1, 0] : [0];
        for (var ia = 0; ia < opt0.length; ia++) {
          for (var ib = 0; ib < opt1.length; ib++) {
            var use0 = opt0[ia], use1 = opt1[ib];
            var nj2 = (1 - use0) + (1 - use1);
            if (nj2 > jokers) continue;
            counts[first]--;
            if (use0) counts[o0]--;
            if (use1) counts[o1]--;
            var ok2 = canFormSetsWild(counts, need - 1, jokers - nj2);
            counts[first]++;
            if (use0) counts[o0]++;
            if (use1) counts[o1]++;
            if (ok2) return true;
          }
        }
      }
    }
    return false;
  }

  function isSevenPairsWild(counts, jokers) {
    var pairs = 0, singles = 0;
    for (var k in counts) { pairs += Math.floor(counts[k] / 2); singles += counts[k] % 2; }
    var use = Math.min(singles, jokers);
    pairs += use; jokers -= use;
    pairs += Math.floor(jokers / 2);
    return pairs >= 7;
  }

  function isWinWild(hand, setsNeeded) {
    if (hand.length !== setsNeeded * 3 + 2) return false;
    var counts = {}, j = 0, i;
    for (i = 0; i < hand.length; i++) {
      if (hand[i] === WILD_TILE) j++;
      else counts[hand[i]] = (counts[hand[i]] || 0) + 1;
    }
    if (setsNeeded === 4 && isSevenPairsWild(counts, j)) return true;
    for (var k in counts) {
      if (counts[k] >= 2) {
        counts[k] -= 2;
        if (canFormSetsWild(counts, setsNeeded, j)) { counts[k] += 2; return true; }
        counts[k] += 2;
      }
    }
    if (j >= 2 && canFormSetsWild(counts, setsNeeded, j - 2)) return true;
    for (var k2 in counts) {
      if (counts[k2] >= 1 && j >= 1) {
        counts[k2] -= 1;
        if (canFormSetsWild(counts, setsNeeded, j - 1)) { counts[k2] += 1; return true; }
        counts[k2] += 1;
      }
    }
    return false;
  }

  function canFormTripletsWild(counts, need, jokers) {
    if (jokers < 0 || need < 0) return false;
    if (sumCounts(counts) + jokers !== need * 3) return false;
    if (need === 0) return true;
    var first = firstTile(counts);
    if (!first) return jokers === need * 3;
    var c = counts[first], u, nj;
    for (u = Math.min(c, 3); u >= 1; u--) {
      nj = 3 - u;
      if (nj > jokers) continue;
      counts[first] -= u;
      if (canFormTripletsWild(counts, need - 1, jokers - nj)) { counts[first] += u; return true; }
      counts[first] += u;
    }
    return false;
  }
  function canAllTripletsWild(counts, setsNeeded, jokers) {
    if (setsNeeded < 0) return false;
    for (var k in counts) {
      if (counts[k] >= 2) {
        counts[k] -= 2;
        if (canFormTripletsWild(counts, setsNeeded, jokers)) { counts[k] += 2; return true; }
        counts[k] += 2;
      }
    }
    if (jokers >= 2 && canFormTripletsWild(counts, setsNeeded, jokers - 2)) return true;
    for (var k2 in counts) {
      if (counts[k2] >= 1 && jokers >= 1) {
        counts[k2] -= 1;
        if (canFormTripletsWild(counts, setsNeeded, jokers - 1)) { counts[k2] += 1; return true; }
        counts[k2] += 1;
      }
    }
    return false;
  }

  function isWin(hand, setsNeeded) {
    if (hand.length !== setsNeeded * 3 + 2) return false;
    if (MJ.G.rule && MJ.G.rule.wild) return isWinWild(hand, setsNeeded);
    if (setsNeeded === 4 && isSevenPairs(hand)) return true;
    var counts = {};
    hand.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    for (var k in counts) {
      if (counts[k] >= 2) {
        counts[k] -= 2;
        if (canFormSets(counts, setsNeeded)) { counts[k] += 2; return true; }
        counts[k] += 2;
      }
    }
    return false;
  }

  function canHu(hand, meldCount, extra, melds) {
    return checkWinConstraint(hand, meldCount, MJ.G.rule, extra, melds);
  }

  function tingTiles(hand, meldCount, melds) {
    var out = [];
    ALL.forEach(function (t) { if (canHu(hand, meldCount, t, melds)) out.push(t); });
    return out;
  }

  /* ---------------- 番型 ---------------- */
  function fanOf(hand, melds, zimo) {
    if (MJ.G.rule && MJ.G.rule.wild) return fanOfWild(hand, melds, zimo);
    var all = hand.slice();
    melds.forEach(function (m) { all = all.concat(m.tiles); });
    var suits = {}, hasHonor = false, counts = {};
    all.forEach(function (t) {
      counts[t] = (counts[t] || 0) + 1;
      if (/^[a-z]+[0-9]$/.test(t)) suits[t.replace(/[0-9]/g, '')] = 1;
      else hasHonor = true;
    });
    var qidui = hand.length === 14 && melds.length === 0 && isSevenPairs(hand) && !(MJ.G.rule && MJ.G.rule.needMen);
    var pengpeng = !qidui && isAllTriplets(hand);
    var qingyise = Object.keys(suits).length === 1 && !hasHonor;
    var yitiaolong = false;
    Object.keys(suits).forEach(function (s) {
      var ok = true;
      for (var k = 1; k <= 9; k++) if (!counts[s + k]) { ok = false; break; }
      if (ok) yitiaolong = true;
    });
    var fan = 1, labels = [];
    if (qidui) { fan = Math.max(fan, 4); labels.push('七对'); }
    else if (pengpeng) { fan = Math.max(fan, 2); labels.push('碰碰胡'); }
    if (yitiaolong) { fan = Math.max(fan, 4); labels.push('一条龙'); }
    if (qingyise) { fan = Math.max(fan, 4); labels.push('清一色'); }
    if (zimo) { fan = Math.max(fan, 2); labels.push('自摸'); }
    if (!labels.length) labels.push('平胡');
    var gang = 0;
    melds.forEach(function (m) {
      if (m.type === 'minggang') gang += 1;
      else if (m.type === 'angang') gang += 2;
    });
    return { fan: fan, gang: gang, labels: labels };
  }

  function fanOfWild(hand, melds, zimo) {
    var all = hand.slice();
    melds.forEach(function (m) { all = all.concat(m.tiles); });
    var j = 0, counts = {}, suits = {}, honor = false, nat = 0;
    all.forEach(function (t) {
      if (t === WILD_TILE) { j++; return; }
      nat++;
      counts[t] = (counts[t] || 0) + 1;
      if (/^(wan|tong|tiao)[1-9]$/.test(t)) suits[t.replace(/[0-9]/g, '')] = 1; else honor = true;
    });
    var suitKeys = Object.keys(suits);
    var qidui = hand.length === 14 && melds.length === 0 && isSevenPairsWild(counts, j);
    var pengpeng = !qidui && canAllTripletsWild(cloneCounts(counts), MJ.G.rule.sets - melds.length, j);
    var qingyise = nat > 0 && !honor && suitKeys.length === 1;
    var yitiaolong = false;
    if (!honor && suitKeys.length === 1) {
      var miss = 0, k;
      for (k = 1; k <= 9; k++) if (!counts[suitKeys[0] + k]) miss++;
      if (miss <= j) yitiaolong = true;
    }
    var fan = 1, labels = [];
    if (qidui) { fan = Math.max(fan, 4); labels.push('七对'); }
    else if (pengpeng) { fan = Math.max(fan, 2); labels.push('碰碰胡'); }
    if (yitiaolong) { fan = Math.max(fan, 4); labels.push('一条龙'); }
    if (qingyise) { fan = Math.max(fan, 4); labels.push('清一色'); }
    if (zimo) { fan = Math.max(fan, 2); labels.push('自摸'); }
    if (!labels.length) labels.push('平胡');
    var gang = 0;
    melds.forEach(function (m) {
      if (m.type === 'minggang') gang += 1;
      else if (m.type === 'angang') gang += 2;
    });
    return { fan: fan, gang: gang, labels: labels };
  }
  function cloneCounts(c) { var o = {}; for (var k in c) o[k] = c[k]; return o; }

  /* ---------------- AI：出牌策略 ---------------- */
  function usefulness(hand, t) {
    var s = (countOf(hand, t) - 1) * 3.2;
    var m = /^(wan|tong|tiao)([1-9])$/.exec(t);
    if (m) {
      var suit = m[1], num = +m[2], d;
      for (d = 1; d <= 2; d++) {
        if (num - d >= 1 && countOf(hand, suit + (num - d))) s += (3 - d) * 1.5;
        if (num + d <= 9 && countOf(hand, suit + (num + d))) s += (3 - d) * 1.5;
      }
      if (num === 1 || num === 9) s -= 0.7;
    } else {
      s -= 0.5;
    }
    return s;
  }

  function recommendDiscard() {
    var G = MJ.G;
    var p = G.players[0];
    var hand = p.hand || [];
    var full = hand.slice();
    if (G.drawn) full.push(G.drawn);
    var seen = {}, best = null, bestScore = 1e9;
    function consider(t, fromDrawn) {
      if (seen[t] || isLai(t)) return;
      seen[t] = 1;
      var s = usefulness(full, t);
      var suit = /^(wan|tong|tiao)([1-9])$/.exec(t);
      if (fromDrawn) s -= 0.25;
      if (!suit) s -= 0.6;
      else if (suit[2] === '1' || suit[2] === '9') s -= 0.15;
      if (s < bestScore) { bestScore = s; best = { tile: t, fromDrawn: !!fromDrawn }; }
    }
    for (var i = 0; i < hand.length; i++) consider(hand[i], false);
    if (G.drawn) consider(G.drawn, true);
    if (!best) {
      for (var q = 0; q < full.length; q++) if (!isLai(full[q])) return { tile: full[q], fromDrawn: false };
      return { tile: full[0] || 'dong', fromDrawn: false };
    }
    return best;
  }

  function botDiscard(pi) {
    var G = MJ.G;
    var hand = G.players[pi].hand;
    var uniq = hand.filter(function (t, i) { return hand.indexOf(t) === i && !isLai(t); });
    if (!uniq.length) uniq = hand.filter(function (t, i) { return hand.indexOf(t) === i; });

    var baoding = !!(G.rule && G.rule.needMen);
    var men = baoding ? countMen(hand, G.players[pi].melds || []) : null;

    var best = uniq[0], bestScore = 1e9;
    uniq.forEach(function (t) {
      var s = usefulness(hand, t) + Math.random() * 0.7;
      if (baoding && men) {
        var mv = /^(wan|tong|tiao)[1-9]$/.exec(t);
        var tsv = mv ? men[mv[1]] : (WIND_HONORS[t] ? men.feng : 0);
        if (tsv >= 5) s += 1.6;
        else if (tsv >= 3) s += 0.5;
        else if (tsv <= 2) s -= 1.1;
      }
      if (s < bestScore) { bestScore = s; best = t; }
    });
    return best;
  }

  /* ---------------- 导出 ---------------- */
  var api = {
    SEATS: SEATS, WINDS: WINDS, CAST: CAST, MODES: MODES, WILD_TILE: WILD_TILE, WIND_HONORS: WIND_HONORS,
    codes: ALL,
    face: face, nameOf: nameOf, speechOf: speechOf, sortIndex: sortIndex, sortHand: sortHand,
    countOf: countOf, removeOne: removeOne, removeN: removeN, sleep: sleep,
    nameOfSeat: nameOfSeat, actorOf: actorOf, meVoiceOrder: meVoiceOrder, pickCast: pickCast,
    fallbackStyle: fallbackStyle, makeAvatar: makeAvatar,
    isLai: isLai, modeOf: modeOf,
    countMen: countMen, maxMen: maxMen, menProgress: menProgress,
    checkMenConstraint: checkMenConstraint, checkWinConstraint: checkWinConstraint,
    canFormSets: canFormSets, isSevenPairs: isSevenPairs, isAllTriplets: isAllTriplets,
    canFormSetsWild: canFormSetsWild, isSevenPairsWild: isSevenPairsWild, isWinWild: isWinWild,
    canFormTripletsWild: canFormTripletsWild, canAllTripletsWild: canAllTripletsWild,
    isWin: isWin, canHu: canHu, tingTiles: tingTiles,
    fanOf: fanOf, fanOfWild: fanOfWild,
    usefulness: usefulness, recommendDiscard: recommendDiscard, botDiscard: botDiscard
  };
  for (var k in api) R[k] = api[k];
  R.seats = SEATS; R.winds = WINDS;
})();
