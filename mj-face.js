/* =====================================================================
   MJFace —— 麻将牌面组件（34 种全套 Inline SVG）v3
   特点：圆润饱满的雕刻感大字 + 颜色分明的筒 / 条 / 万 + 经典八条 M/W 折角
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

  /* 圆润饱满的字体栈：优先幼圆 / 圆体 / 黑体粗体，安卓 WebView 落到 Noto/思源黑体 */
  var FONT = "'Yuanti SC','YouYuan','STYuanti-SC-Bold','PingFang SC','Noto Sans SC','Source Han Sans SC','Microsoft YaHei',sans-serif";
  var n = function (v) { return Math.round(v * 10) / 10; };

  /* ---------- 共享渐变 ---------- */
  function ensureDefs() {
    if (document.getElementById('mjSharedDefs')) return;
    var holder = document.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    holder.innerHTML =
      '<svg width="0" height="0" xmlns="http://www.w3.org/2000/svg">' +
        '<defs id="mjSharedDefs">' +
          '<linearGradient id="bamG" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#7FE0A6"/><stop offset="0.36" stop-color="#2AAE6A"/>' +
            '<stop offset="0.74" stop-color="#12844E"/><stop offset="1" stop-color="#0A5C36"/>' +
          '</linearGradient>' +
          '<linearGradient id="bamR" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#FF9E90"/><stop offset="0.36" stop-color="#E0443A"/>' +
            '<stop offset="0.74" stop-color="#BE2118"/><stop offset="1" stop-color="#8A130D"/>' +
          '</linearGradient>' +
          '<linearGradient id="bamB" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#8FC8F5"/><stop offset="0.36" stop-color="#2E86CB"/>' +
            '<stop offset="0.74" stop-color="#1A5E9E"/><stop offset="1" stop-color="#0E3F70"/>' +
          '</linearGradient>' +
          '<linearGradient id="wanInk" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#3A4854"/><stop offset="1" stop-color="#141C24"/>' +
          '</linearGradient>' +
          '<linearGradient id="wanRed" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#E4473A"/><stop offset="1" stop-color="#A8130C"/>' +
          '</linearGradient>' +
        '</defs>' +
      '</svg>';
    document.body.insertBefore(holder, document.body.firstChild);
  }

  /* ---------- 饼子（筒）---------- */
  var COIN = {
    blue:  {o:'#1C64A8', d:'#0C3A68', l:'#69AEE6'},
    green: {o:'#158652', d:'#07482A', l:'#4CC084'},
    red:   {o:'#C8251B', d:'#7A110B', l:'#F26A5B'}
  };
  function coin(cx, cy, r, c) {
    var k = COIN[c];
    return '<g>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + k.o + '" stroke="' + k.d + '" stroke-width="1.4"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .74) + '" fill="#FFFBEF"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .54) + '" fill="' + k.o + '"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * .26) + '" fill="' + k.l + '"/>'
      + '<circle cx="' + n(cx - r * .36) + '" cy="' + n(cy - r * .38) + '" r="' + n(r * .16) + '" fill="#fff" opacity=".72"/>'
      + '</g>';
  }
  var DOTS = {
    2: [[42,34,15,'blue'],[42,78,15,'green']],
    3: [[23,27,11.8,'blue'],[42,56,11.8,'red'],[61,85,11.8,'green']],
    4: [[26,33,13.2,'blue'],[58,33,13.2,'green'],[26,81,13.2,'green'],[58,81,13.2,'blue']],
    5: [[25,32,12.2,'blue'],[59,32,12.2,'green'],[42,56,13.2,'red'],[25,80,12.2,'green'],[59,80,12.2,'blue']],
    6: [[27,24,12.6,'green'],[57,24,12.6,'green'],[27,56,12.6,'blue'],[57,56,12.6,'blue'],[27,88,12.6,'red'],[57,88,12.6,'red']],
    7: [[20,15,8.8,'blue'],[42,31,8.8,'blue'],[64,47,8.8,'green'],[26,70,10,'green'],[58,70,10,'blue'],[26,98,10,'green'],[58,98,10,'blue']],
    8: [[27,19,9.6,'blue'],[57,19,9.6,'blue'],[27,44,9.6,'green'],[57,44,9.6,'green'],[27,69,9.6,'blue'],[57,69,9.6,'blue'],[27,94,9.6,'green'],[57,94,9.6,'green']],
    9: [[21,24,9.8,'green'],[42,24,9.8,'green'],[63,24,9.8,'green'],[21,56,9.8,'red'],[42,56,9.8,'red'],[63,56,9.8,'red'],[21,88,9.8,'blue'],[42,88,9.8,'blue'],[63,88,9.8,'blue']]
  };
  function tong1() {
    var cx = 42, cy = 56;
    var s = '<circle cx="' + cx + '" cy="' + cy + '" r="32" fill="#1C64A8" stroke="#0C3A68" stroke-width="1.8"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="27.5" fill="#FFFBEF"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="24" fill="#C8251B"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="18" fill="#FFFBEF"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="14" fill="#158652"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="7.8" fill="#FFFBEF"/>'
      + '<circle cx="' + cx + '" cy="' + cy + '" r="4.2" fill="#1C64A8"/>';
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      s += '<circle cx="' + n(cx + Math.cos(a) * 20.8) + '" cy="' + n(cy + Math.sin(a) * 20.8) + '" r="2.2" fill="#FFF3D6"/>';
    }
    return '<g>' + s + '</g>';
  }

  /* ---------- 条子（索）：圆润竹棒，无生硬竹节 ---------- */
  var BAM = {
    green: {g:'bamG', d:'#074726', l:'#D8F8E4'},
    red:   {g:'bamR', d:'#6A0E0A', l:'#FFE0DA'},
    blue:  {g:'bamB', d:'#0C3358', l:'#DDEEFF'}
  };

  /* 单根圆润竹棒：圆形端头 + 圆柱渐变 + 高光条 */
  function stick(cx, cy, w, h, c, rot) {
    var k = BAM[c] || BAM.green;
    var hw = w / 2;
    var x0 = cx - hw, y0 = cy - h / 2;
    var rx = n(hw * 0.86);
    var body = '<rect x="' + n(x0) + '" y="' + n(y0) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + rx + '" fill="url(#' + k.g + ')" stroke="' + k.d + '" stroke-width="' + n(Math.max(1.2, w * 0.1)) + '"/>';
    /* 左侧竖向高光 + 右侧暗部，做出圆柱体感 */
    var hl = '<rect x="' + n(x0 + w * 0.2) + '" y="' + n(y0 + h * 0.14) + '" width="' + n(w * 0.17) + '" height="' + n(h * 0.72) + '" rx="' + n(w * 0.085) + '" fill="' + k.l + '" opacity=".66"/>'
      + '<rect x="' + n(x0 + w * 0.68) + '" y="' + n(y0 + h * 0.16) + '" width="' + n(w * 0.1) + '" height="' + n(h * 0.68) + '" rx="' + n(w * 0.05) + '" fill="#000" opacity=".16"/>'
      + '<circle cx="' + n(cx) + '" cy="' + n(y0 + h * 0.07) + '" r="' + n(hw * 0.34) + '" fill="#fff" opacity=".5"/>';
    var out = '<g>' + body + hl + '</g>';
    if (rot) out = '<g transform="rotate(' + n(rot) + ' ' + n(cx) + ' ' + n(cy) + ')">' + out + '</g>';
    return out;
  }

  /* 沿折线铺竹棒：pts = [[x,y],…]，每段中线放一根 */
  function zigzag(pts, w, h, c) {
    var out = '';
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      var rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90;
      out += stick(mx, my, w, h, c, rot);
    }
    return out;
  }

  /* 真实麻将条子排布
     2 上下 / 3 上1下2 / 4 田字 / 5 四角+中红 / 6 上3下3全绿 /
     7 顶端一红 + 两排各 3 绿 / 8 上 M 下 W 对称折角 / 9 3×3 左绿中红右绿 */
  var BAMBOO = {
    2: [[42,32,22,40,'green'],[42,80,22,40,'green']],
    3: [[42,24,19,34,'green'],[25,81,19,38,'green'],[59,81,19,38,'green']],
    4: [[26,32,20,40,'green'],[58,32,20,40,'green'],[26,80,20,40,'green'],[58,80,20,40,'green']],
    5: [[24,28,18,34,'green'],[60,28,18,34,'green'],[42,56,19,36,'red'],[24,84,18,34,'green'],[60,84,18,34,'green']],
    6: [[17,26,16,38,'green'],[42,26,16,38,'green'],[67,26,16,38,'green'],
        [17,84,16,38,'green'],[42,84,16,38,'green'],[67,84,16,38,'green']],
    7: [[42,15,15,24,'red'],
        [17,49,16,30,'green'],[42,49,16,30,'green'],[67,49,16,30,'green'],
        [17,85,16,30,'green'],[42,85,16,30,'green'],[67,85,16,30,'green']],
    9: [[17,22,16,28,'green'],[42,22,16,28,'red'],[67,22,16,28,'green'],
        [17,56,16,28,'green'],[42,56,16,28,'red'],[67,56,16,28,'green'],
        [17,90,16,28,'green'],[42,90,16,28,'red'],[67,90,16,28,'green']]
  };
  /* 八条：上半四根拼成 M，下半四根镜像拼成 W，左右上下完全对称 */
  function tiao8() {
    var top = [[11,48],[26,15],[42,46],[58,15],[73,48]];
    var bot = top.map(function (p) { return [p[0], 112 - p[1]]; }); // 关于 y=56 镜像 → W
    return zigzag(top, 11.5, 35, 'green') + zigzag(bot, 11.5, 35, 'green');
  }

  function bird() {
    return '<g>'
      + '<path d="M27 78 C17 79 8 85 4 97 C14 94 24 88 31 81 Z" fill="#12764A" stroke="#084B2C" stroke-width="1.2" stroke-linejoin="round"/>'
      + '<path d="M29 80 C22 88 18 96 18 104 C27 100 32 92 34 84 Z" fill="#BE2118" stroke="#7E120C" stroke-width="1.2" stroke-linejoin="round"/>'
      + '<path d="M25 74 C15 72 6 75 1 82 C11 83 20 81 28 78 Z" fill="#D0A63E" stroke="#8A6A26" stroke-width="1.2" stroke-linejoin="round"/>'
      + '<path d="M40 90 v10 M40 100 l-6 5 M40 100 l6 5" fill="none" stroke="#C08A22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<ellipse cx="41" cy="68" rx="22" ry="24" fill="#1A9258" stroke="#0A4E2D" stroke-width="1.6"/>'
      + '<ellipse cx="45" cy="76" rx="12" ry="13" fill="#F6E7AE" opacity=".95"/>'
      + '<path d="M31 58 C42 52 54 57 58 68 C51 80 37 80 29 71 Z" fill="#0E7A62" stroke="#074A3E" stroke-width="1.4" stroke-linejoin="round"/>'
      + '<path d="M34 69 C42 72 50 71 55 66 M35 63 C42 65 49 64 53 60" fill="none" stroke="#D0A63E" stroke-width="1.4" opacity=".9" stroke-linecap="round"/>'
      + '<circle cx="53" cy="38" r="14" fill="#1A9258" stroke="#0A4E2D" stroke-width="1.6"/>'
      + '<path d="M46 26 C42 17 45 10 52 12 C50 17 51 21 55 25 Z" fill="#CD2A1E" stroke="#7E120C" stroke-width="1.1" stroke-linejoin="round"/>'
      + '<path d="M52 25 C52 15 58 10 64 13 C60 17 59 21 60 26 Z" fill="#E24A3E" stroke="#7E120C" stroke-width="1.1" stroke-linejoin="round"/>'
      + '<circle cx="57" cy="36" r="3.6" fill="#14201C"/>'
      + '<circle cx="56" cy="35" r="1.3" fill="#fff"/>'
      + '<path d="M66 36 L80 41 L66 47 Z" fill="#EFAE1E" stroke="#96660A" stroke-width="1.2" stroke-linejoin="round"/>'
      + '<path d="M67 41.5 L78 41" stroke="#96660A" stroke-width="1.1"/>'
      + '</g>';
  }

  /* ---------- 万子：黑数字 + 朱红萬（粗描边增厚，雕刻感） ---------- */
  var WAN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function carvedText(x, y, size, txt, fill, grad, stroke) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + size + '" font-weight="900" '
      + 'fill="' + (grad ? 'url(#' + grad + ')' : fill) + '" stroke="' + stroke + '" stroke-width="2.6" '
      + 'stroke-linejoin="round" paint-order="stroke" font-family="' + FONT + '">' + txt + '</text>';
  }
  function wan(k) {
    return carvedText(42, 50, 43, WAN_NUM[k], null, 'wanInk', '#141C24')
      + carvedText(42, 102, 39, '萬', null, 'wanRed', '#8A0F0A');
  }

  /* ---------- 字牌 ---------- */
  var HONORS = {
    dong: {t:'東', g:'wanInk', s:'#141C24', z:60, y:82},
    nan:  {t:'南', g:'wanInk', s:'#141C24', z:60, y:82},
    xi:   {t:'西', g:'wanInk', s:'#141C24', z:60, y:82},
    bei:  {t:'北', g:'wanInk', s:'#141C24', z:60, y:82},
    zhong:{t:'中', g:'wanRed', s:'#8A0F0A', z:64, y:84},
    fa:   {t:'發', g:null, s:'#0A5C36', z:60, y:82, fill:'#12844E'}
  };
  function honor(code) {
    var h = HONORS[code];
    return carvedText(42, h.y, h.z, h.t, h.fill || null, h.g, h.s);
  }
  function baiban() {
    return '<g>'
      + '<rect x="14" y="15" width="56" height="82" rx="9" fill="#F7FBFF" stroke="#0D3C6C" stroke-width="7"/>'
      + '<rect x="14" y="15" width="56" height="82" rx="9" fill="none" stroke="#2C78BC" stroke-width="4.4"/>'
      + '<path d="M21 23 H63" stroke="#BFE2FA" stroke-width="1.8" opacity=".9" stroke-linecap="round"/>'
      + '<path d="M21 89 H63" stroke="#0A2E54" stroke-width="1.8" opacity=".75" stroke-linecap="round"/>'
      + '<rect x="25" y="26" width="34" height="60" rx="5" fill="rgba(201,162,76,.16)" stroke="#B48A2E" stroke-width="2.6"/>'
      + '<rect x="29" y="30" width="26" height="52" rx="3.5" fill="none" stroke="#E8C877" stroke-width="1.2" opacity=".95"/>'
      + '<path d="M33 38 v-5 h5 M51 38 v-5 h-5 M33 74 v5 h5 M51 74 v5 h-5" fill="none" stroke="#B48A2E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M42 47 l10 9 l-10 9 l-10 -9 z" fill="#B48A2E" stroke="#7E5E1E" stroke-width="1.2"/>'
      + '<circle cx="42" cy="56" r="3.4" fill="#FFF6D8"/>'
      + '<path d="M42 40 v5 M42 67 v5" stroke="#B48A2E" stroke-width="2.2" stroke-linecap="round"/>'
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
        if (v === 8) return tiao8();
        return BAMBOO[v].map(function (s) { return stick(s[0], s[1], s[2], s[3], s[4]); }).join('');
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

  /* ---------- 玩法元数据（单一数据源） ----------
     所有页面共享：新增 / 改名玩法只改这里一处。
     id        玩法键（存 mj_mode）
     name      完整名
     short     短名（牌桌顶栏 / 历史记录）
     hand      起手张数
     sets      胡牌所需面子组数
     wild      是否有癞子（红中万能）
     needMen   保定八张专属：一门≥8 门槛（其余玩法无此字段） */
  var MODES = {
    tuidaohu: { id: 'tuidaohu', name: '大众推倒胡',       short: '推倒胡',   hand: 13, sets: 4, wild: false },
    bazhang:  { id: 'bazhang',  name: '保定八张',         short: '保定八张', hand: 13, sets: 4, wild: false, needMen: 8 },
    laizi:    { id: 'laizi',    name: '红中癞子（百搭版）', short: '红中癞子', hand: 13, sets: 4, wild: true }
  };
  var MODE_ORDER = ['tuidaohu', 'bazhang', 'laizi'];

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
    MODES: MODES,
    MODE_ORDER: MODE_ORDER,
    fill: fill,
    ensureDefs: ensureDefs
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fill);
  } else {
    fill();
  }
})(window);
