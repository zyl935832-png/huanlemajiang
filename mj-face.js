/* =====================================================================
   MJFace —— 麻将牌面组件（34 种全套 Inline SVG）
   作者：为「欢乐麻将（长辈版）」项目封装
   用法：
     <span class="tile-face" data-tile="tong9"></span>   页面加载后自动填充
     MJFace.render('tiao8')                             返回完整 <svg> 字符串
     MJFace.name('wan3')                                → '三萬'
     MJFace.speechName('tiao8')                         → '八条'（供 TTS）
     MJFace.sortIndex('zhong')                          → 排序权重
   编码：tong1..9 / tiao1..9 / wan1..9 / dong nan xi bei zhong fa bai
   ===================================================================== */
(function (global) {
  'use strict';

  var FONT = "KaiTi,STKaiti,'Kaiti SC','Microsoft YaHei',serif";
  var n = function (v) { return Math.round(v * 10) / 10; };

  /* ---------- 共享渐变（竹节立体感）---------- */
  function ensureDefs() {
    if (document.getElementById('mjSharedDefs')) return;
    var holder = document.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    holder.innerHTML =
      '<svg width="0" height="0" xmlns="http://www.w3.org/2000/svg">' +
        '<defs id="mjSharedDefs">' +
          '<linearGradient id="bamG" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#41B87E"/><stop offset="0.42" stop-color="#17864F"/><stop offset="1" stop-color="#0A5A34"/>' +
          '</linearGradient>' +
          '<linearGradient id="bamR" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#E5574D"/><stop offset="0.42" stop-color="#BE2118"/><stop offset="1" stop-color="#85120D"/>' +
          '</linearGradient>' +
          '<linearGradient id="bamB" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#4B96DA"/><stop offset="0.42" stop-color="#1B5E9E"/><stop offset="1" stop-color="#0E3F70"/>' +
          '</linearGradient>' +
        '</defs>' +
      '</svg>';
    document.body.insertBefore(holder, document.body.firstChild);
  }

  /* ---------- 饼子（筒）---------- */
  var COIN = {
    blue:  {o:'#1B5E9E', d:'#0D3C6C', l:'#4A90CF'},
    green: {o:'#12764A', d:'#07482A', l:'#35A76E'},
    red:   {o:'#BE2118', d:'#7A110B', l:'#E4483B'}
  };
  function coin(cx, cy, r, c) {
    var k = COIN[c];
    return '<g>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + k.o + '" stroke="' + k.d + '" stroke-width="1"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .72) + '" fill="#FFF9EA"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .5) + '" fill="' + k.o + '"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .22) + '" fill="' + k.l + '"/>'
      + '<circle cx="' + n(cx - r * .36) + '" cy="' + n(cy - r * .38) + '" r="' + n(r * .15) + '" fill="#fff" opacity=".6"/>'
      + '</g>';
  }
  var DOTS = {
    2: [[42,34,15,'blue'],[42,78,15,'green']],
    3: [[23,27,11.5,'blue'],[42,56,11.5,'red'],[61,85,11.5,'green']],
    4: [[26,33,13,'blue'],[58,33,13,'green'],[26,81,13,'green'],[58,81,13,'blue']],
    5: [[25,32,12,'blue'],[59,32,12,'green'],[42,56,13,'red'],[25,80,12,'green'],[59,80,12,'blue']],
    6: [[27,24,12.5,'green'],[57,24,12.5,'green'],[27,56,12.5,'blue'],[57,56,12.5,'blue'],[27,88,12.5,'red'],[57,88,12.5,'red']],
    7: [[20,15,8.5,'blue'],[42,31,8.5,'blue'],[64,47,8.5,'green'],[26,70,10,'green'],[58,70,10,'blue'],[26,98,10,'green'],[58,98,10,'blue']],
    8: [[27,19,9.4,'blue'],[57,19,9.4,'blue'],[27,44,9.4,'green'],[57,44,9.4,'green'],[27,69,9.4,'blue'],[57,69,9.4,'blue'],[27,94,9.4,'green'],[57,94,9.4,'green']],
    9: [[21,24,9.6,'green'],[42,24,9.6,'green'],[63,24,9.6,'green'],[21,56,9.6,'red'],[42,56,9.6,'red'],[63,56,9.6,'red'],[21,88,9.6,'blue'],[42,88,9.6,'blue'],[63,88,9.6,'blue']]
  };
  function tong1() {
    var s = '<circle cx="42" cy="56" r="31" fill="#1B5E9E" stroke="#0D3C6C" stroke-width="1.4"/>'
      + '<circle cx="42" cy="56" r="26.5" fill="#FFF9EA"/>'
      + '<circle cx="42" cy="56" r="23.5" fill="#BE2118"/>'
      + '<circle cx="42" cy="56" r="17" fill="#FFF9EA"/>'
      + '<circle cx="42" cy="56" r="13.5" fill="#12764A"/>'
      + '<circle cx="42" cy="56" r="7.5" fill="#FFF9EA"/>'
      + '<circle cx="42" cy="56" r="4" fill="#1B5E9E"/>';
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      s += '<circle cx="' + n(42 + Math.cos(a) * 20.2) + '" cy="' + n(56 + Math.sin(a) * 20.2) + '" r="2.1" fill="#FFF3D6"/>';
    }
    return '<g>' + s + '</g>';
  }

  /* ---------- 条子（索）---------- */
  var BAM = {
    green: {g:'bamG', d:'#074726', l:'#9CE4BC'},
    red:   {g:'bamR', d:'#6A0E0A', l:'#F8B0A8'},
    blue:  {g:'bamB', d:'#0C3358', l:'#B4D8F6'}
  };
  /* 平滑曲线链：pts = [[dx,y],…]（dx 相对中轴），返回 C 指令串 */
  function curveThrough(pts, cx) {
    var s = '';
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      s += 'C' + n(cx + p1[0] + (p2[0] - p0[0]) / 6) + ' ' + n(p1[1] + (p2[1] - p0[1]) / 6)
        + ' ' + n(cx + p2[0] - (p3[0] - p1[0]) / 6) + ' ' + n(p2[1] - (p3[1] - p1[1]) / 6)
        + ' ' + n(cx + p2[0]) + ' ' + n(p2[1]);
    }
    return s;
  }

  /* 单根竹管：平口端面（切竹口）→ 直壁上缘微粗 → 中段收腰 → 两道凸起竹节箍 */
  function stick(cx, cy, w, h, c, rot) {
    var k = BAM[c] || BAM.green;
    var hw = w / 2;
    var y0 = cy - h / 2, y1 = cy + h / 2;
    var r = Math.min(w * .26, h * .07);            // 切口倒角（平口，不做圆头）
    var yA = y0 + r, yB = y1 - r;
    var span = yB - yA;
    var yN1 = yA + span * .26, yN2 = yA + span * .74;
    var yMid = (yA + yB) / 2;

    var prof = [                                    // 右半轮廓（dx 为半宽倍数）
      [1.00, yA],
      [0.94, yA + span * .09],
      [1.06, yN1],
      [0.86, yMid],
      [1.06, yN2],
      [0.94, yB - span * .09],
      [1.00, yB]
    ].map(function (p) { return [p[0] * hw, p[1]]; });
    var left = prof.slice().reverse().map(function (p) { return [-p[0], p[1]]; });

    var sw = n(Math.max(.8, w * .05));

    var d = 'M' + n(cx - hw + r) + ' ' + n(y0)
      + 'L' + n(cx + hw - r) + ' ' + n(y0)
      + 'Q' + n(cx + hw) + ' ' + n(y0) + ' ' + n(cx + hw) + ' ' + n(yA)
      + curveThrough(prof, cx)
      + 'Q' + n(cx + hw) + ' ' + n(y1) + ' ' + n(cx + hw - r) + ' ' + n(y1)
      + 'L' + n(cx - hw + r) + ' ' + n(y1)
      + 'Q' + n(cx - hw) + ' ' + n(y1) + ' ' + n(cx - hw) + ' ' + n(yB)
      + curveThrough(left, cx)
      + 'Q' + n(cx - hw) + ' ' + n(y0) + ' ' + n(cx - hw + r) + ' ' + n(y0)
      + 'Z';

    var body = '<path d="' + d + '" fill="url(#' + k.g + ')" stroke="' + k.d + '" stroke-width="' + sw + '" stroke-linejoin="round"/>';

    /* 竹身受光面（左侧一宽一窄两条竖向高光）*/
    var hl = '<path d="M' + n(cx - hw * .54) + ' ' + n(yA + 1.6) + 'L' + n(cx - hw * .54) + ' ' + n(yB - 1.6)
      + '" stroke="' + k.l + '" stroke-width="' + n(w * .18) + '" stroke-linecap="round" opacity=".52"/>'
      + '<path d="M' + n(cx - hw * .32) + ' ' + n(yA + 2.6) + 'L' + n(cx - hw * .32) + ' ' + n(yB - 2.6)
      + '" stroke="#FFFFFF" stroke-width="' + n(w * .06) + '" stroke-linecap="round" opacity=".38"/>';

    /* 竹节：上沿受光高光 + 箍线暗槽 */
    var rings = '';
    [yN1, yN2].forEach(function (ry) {
      rings += '<path d="M' + n(cx - hw * .95) + ' ' + n(ry - hw * .10)
        + 'Q' + n(cx) + ' ' + n(ry - hw * .26) + ' ' + n(cx + hw * .95) + ' ' + n(ry - hw * .10)
        + '" fill="none" stroke="' + k.l + '" stroke-width="' + n(Math.max(.6, w * .055)) + '" opacity=".62" stroke-linecap="round"/>'
        + '<path d="M' + n(cx - hw * .98) + ' ' + n(ry + hw * .10)
        + 'Q' + n(cx) + ' ' + n(ry + hw * .30) + ' ' + n(cx + hw * .98) + ' ' + n(ry + hw * .10)
        + '" fill="none" stroke="' + k.d + '" stroke-width="' + n(Math.max(.7, w * .07)) + '" opacity=".72" stroke-linecap="round"/>';
    });

    var out = '<g>' + body + hl + rings + '</g>';
    if (rot) out = '<g transform="rotate(' + rot + ' ' + n(cx) + ' ' + n(cy) + ')">' + out + '</g>';
    return out;
  }

  /* 真实麻将条子排布：2 上下 / 3 上1下2 / 4 田字 / 5 四角+中红 /
     6 上3下3全绿 / 7 顶端红+两排各3 / 8 上下对称斜竹(八字·M形) / 9 三三见九(左绿中红右绿) */
  var BAMBOO = {
    2: [[42,32,20,42,'green'],[42,80,20,42,'green']],
    3: [[42,25,19,34,'green'],[25,80,19,40,'green'],[59,80,19,40,'green']],
    4: [[25,32,19,40,'green'],[59,32,19,40,'green'],[25,80,19,40,'green'],[59,80,19,40,'green']],
    5: [[24,27,17,34,'green'],[60,27,17,34,'green'],[42,56,18,36,'red'],[24,85,17,34,'green'],[60,85,17,34,'green']],
    6: [[18,26,15,34,'green'],[42,26,15,34,'green'],[66,26,15,34,'green'],
        [18,86,15,34,'green'],[42,86,15,34,'green'],[66,86,15,34,'green']],
    7: [[42,17,15,22,'red'],
        [18,50,15,30,'green'],[42,50,15,30,'green'],[66,50,15,30,'green'],
        [18,86,15,30,'green'],[42,86,15,30,'green'],[66,86,15,30,'green']],
    8: [[15,30,9.5,34,'green',-11],[30,30,9.5,34,'green',18],[54,30,9.5,34,'green',-18],[69,30,9.5,34,'green',11],
        [15,82,9.5,34,'green',11],[30,82,9.5,34,'red',-18],[54,82,9.5,34,'red',18],[69,82,9.5,34,'green',-11]],
    9: [[18,22,15,28,'green'],[42,22,15,28,'red'],[66,22,15,28,'green'],
        [18,56,15,28,'green'],[42,56,15,28,'red'],[66,56,15,28,'green'],
        [18,90,15,28,'green'],[42,90,15,28,'red'],[66,90,15,28,'green']]
  };
  function bird() {
    return '<g>'
      + '<path d="M27 78 C17 79 8 85 4 97 C14 94 24 88 31 81 Z" fill="#12764A" stroke="#084B2C" stroke-width="1" stroke-linejoin="round"/>'
      + '<path d="M29 80 C22 88 18 96 18 104 C27 100 32 92 34 84 Z" fill="#BE2118" stroke="#7E120C" stroke-width="1" stroke-linejoin="round"/>'
      + '<path d="M25 74 C15 72 6 75 1 82 C11 83 20 81 28 78 Z" fill="#D0A63E" stroke="#8A6A26" stroke-width="1" stroke-linejoin="round"/>'
      + '<path d="M40 90 v10 M40 100 l-6 5 M40 100 l6 5" fill="none" stroke="#C08A22" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<ellipse cx="41" cy="68" rx="22" ry="24" fill="#17864F" stroke="#0A4E2D" stroke-width="1.4"/>'
      + '<ellipse cx="45" cy="76" rx="12" ry="13" fill="#F3E2A4" opacity=".95"/>'
      + '<path d="M31 58 C42 52 54 57 58 68 C51 80 37 80 29 71 Z" fill="#0E6E5C" stroke="#074A3E" stroke-width="1.2" stroke-linejoin="round"/>'
      + '<path d="M34 69 C42 72 50 71 55 66 M35 63 C42 65 49 64 53 60" fill="none" stroke="#D0A63E" stroke-width="1.3" opacity=".85" stroke-linecap="round"/>'
      + '<circle cx="53" cy="38" r="14" fill="#17864F" stroke="#0A4E2D" stroke-width="1.4"/>'
      + '<path d="M46 26 C42 17 45 10 52 12 C50 17 51 21 55 25 Z" fill="#BE2118" stroke="#7E120C" stroke-width="1" stroke-linejoin="round"/>'
      + '<path d="M52 25 C52 15 58 10 64 13 C60 17 59 21 60 26 Z" fill="#D6433A" stroke="#7E120C" stroke-width="1" stroke-linejoin="round"/>'
      + '<circle cx="57" cy="36" r="3.4" fill="#14201C"/>'
      + '<circle cx="56" cy="35" r="1.2" fill="#fff"/>'
      + '<path d="M66 36 L80 41 L66 47 Z" fill="#E9A81B" stroke="#96660A" stroke-width="1.1" stroke-linejoin="round"/>'
      + '<path d="M67 41.5 L78 41" stroke="#96660A" stroke-width="1"/>'
      + '</g>';
  }

  /* ---------- 万子 ---------- */
  var WAN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function wan(k) {
    return '<text x="42" y="49" text-anchor="middle" font-size="42" font-weight="900" fill="#1F2A33" stroke="#1F2A33" stroke-width=".6" stroke-linejoin="round" font-family="' + FONT + '">' + WAN_NUM[k] + '</text>'
      + '<text x="42" y="101" text-anchor="middle" font-size="38" font-weight="900" fill="#BE2118" stroke="#BE2118" stroke-width=".6" stroke-linejoin="round" font-family="' + FONT + '">萬</text>';
  }

  /* ---------- 字牌 ---------- */
  var HONORS = {
    dong: {t:'東', c:'#1F2A33', s:58, y:81},
    nan:  {t:'南', c:'#1F2A33', s:58, y:81},
    xi:   {t:'西', c:'#1F2A33', s:58, y:81},
    bei:  {t:'北', c:'#1F2A33', s:58, y:81},
    zhong:{t:'中', c:'#BE2118', s:62, y:82},
    fa:   {t:'發', c:'#0E7A44', s:58, y:80}
  };
  function honor(code) {
    var h = HONORS[code];
    return '<text x="42" y="' + h.y + '" text-anchor="middle" font-size="' + h.s + '" font-weight="900" fill="' + h.c + '" stroke="' + h.c + '" stroke-width=".6" stroke-linejoin="round" font-family="' + FONT + '">' + h.t + '</text>';
  }
  function baiban() {
    return '<g>'
      + '<rect x="15" y="16" width="54" height="80" rx="8" fill="none" stroke="#0D3C6C" stroke-width="7"/>'
      + '<rect x="15" y="16" width="54" height="80" rx="8" fill="none" stroke="#2C78BC" stroke-width="4.4"/>'
      + '<path d="M21 23 H63" stroke="#9FD2F6" stroke-width="1.6" opacity=".85" stroke-linecap="round"/>'
      + '<path d="M21 88 H63" stroke="#0A2E54" stroke-width="1.6" opacity=".7" stroke-linecap="round"/>'
      + '<rect x="25" y="26" width="34" height="60" rx="5" fill="rgba(200,162,76,.12)" stroke="#B48A2E" stroke-width="2.2"/>'
      + '<rect x="28.5" y="29.5" width="27" height="53" rx="3.5" fill="none" stroke="#E8C877" stroke-width="1" opacity=".9"/>'
      + '<path d="M33 38 v-5 h5 M51 38 v-5 h-5 M33 74 v5 h5 M51 74 v5 h-5" fill="none" stroke="#B48A2E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M42 48 l9 8 l-9 8 l-9 -8 z" fill="#B48A2E" stroke="#7E5E1E" stroke-width="1"/>'
      + '<circle cx="42" cy="56" r="3" fill="#FFF3D0"/>'
      + '<path d="M42 41 v4 M42 67 v4" stroke="#B48A2E" stroke-width="2" stroke-linecap="round"/>'
      + '</g>';
  }

  function faceBody(code) {
    var m = /^(tong|tiao|wan)([1-9])$/.exec(code);
    if (m) {
      var k = m[1], v = +m[2];
      if (k === 'tong') {
        if (v === 1) return tong1();
        return DOTS[v].map(function (d) { return coin(d[0], d[1], d[2], d[3]); }).join('');
      }
      if (k === 'tiao') {
        if (v === 1) return bird();
        return BAMBOO[v].map(function (s) { return stick(s[0], s[1], s[2], s[3], s[4], s[5]); }).join('');
      }
      return wan(v);
    }
    if (HONORS[code]) return honor(code);
    return baiban();
  }

  function render(code) {
    return '<svg class="mj-svg" viewBox="0 0 84 112" aria-hidden="true" focusable="false">' + faceBody(code) + '</svg>';
  }

  /* ---------- 牌名 / 排序 / 语音 ---------- */
  var SUIT_CN = {wan:'萬', tong:'筒', tiao:'條'};
  var HONOR_CN = {dong:'東', nan:'南', xi:'西', bei:'北', zhong:'中', fa:'發', bai:'白板'};
  var SPEECH = {
    '東':'东','南':'南','西':'西','北':'北','中':'中','發':'发','萬':'万','條':'条','筒':'筒'
  };

  function nameOf(code) {
    if (HONOR_CN[code]) return HONOR_CN[code];
    var m = /^(tong|tiao|wan)([1-9])$/.exec(code);
    if (!m) return code;
    return WAN_NUM[+m[2]] + SUIT_CN[m[1]];
  }

  function speechName(code) {
    return nameOf(code).replace(/[東南西北中發萬條]/g, function (ch) { return SPEECH[ch] || ch; });
  }

  function sortIndex(code) {
    var m = /^(wan|tong|tiao)([1-9])$/.exec(code);
    if (m) {
      var base = {wan:0, tong:10, tiao:20}[m[1]];
      return base + (+m[2]);
    }
    var order = ['dong','nan','xi','bei','zhong','fa','bai'];
    return 30 + order.indexOf(code);
  }

  var ALL_CODES = (function () {
    var a = [], i;
    for (i = 1; i <= 9; i++) a.push('tong' + i, 'tiao' + i, 'wan' + i);
    return a.concat(['dong', 'nan', 'xi', 'bei', 'zhong', 'fa', 'bai']);
  })();

  /* ---------- 自动填充 ---------- */
  function fill() {
    ensureDefs();
    var els = document.querySelectorAll('[data-tile]');
    for (var i = 0; i < els.length; i++) {
      els[i].innerHTML = render(els[i].getAttribute('data-tile'));
    }
  }

  global.MJFace = {
    render: render,
    name: nameOf,
    speechName: speechName,
    sortIndex: sortIndex,
    codes: ALL_CODES,
    fill: fill,
    ensureDefs: ensureDefs
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fill);
  } else {
    fill();
  }
})(window);
