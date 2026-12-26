/* =====================================================================
   欢乐麻将 · js/audio.js —— 统一音频调度（v20 模块化）
   ---------------------------------------------------------------------
   SFX：Web Audio 合成（DynamicsCompressor 限幅 + ducking + 真实/合成 BGM 双路径）
   VOICE：本地 mp3 优先 → 系统 TTS 兜底（角色音色 + 喊话保护窗）
   AUDIO：统一封装 audio/fx/<name>.mp3（mp3 优先、合成兜底、FX_VOL ≤ 0.88）

   导出到 window.MJ.audio = { SFX, VOICE, AUDIO }。
   依赖 MJ.rules.actorOf（借声）与 MJ.G（运行时状态）。
   ===================================================================== */
(function () {
  'use strict';

  var MJ = window.MJ = window.MJ || {};
  var R = MJ.rules;
  var A = MJ.audio = MJ.audio || {};

  /* =====================================================================
     一、音效引擎（Web Audio 合成）
     ===================================================================== */
  var SFX = (function () {
    var ctx = null, master = null, comp = null, musicBus = null, sfxBus = null;
    var noiseBuf = null;
    var musicTimer = null, nextAt = 0, step = 0, musicWanted = false;
    var BGM_URL = 'audio/fx/bgm_loop.mp3';
    var BGM_VOL = 0.30;
    var bgmEl = null, bgmState = 'unknown', bgmFade = null;
    var musicOn = localStorage.getItem('mj_music') !== '0';
    var sfxOn = localStorage.getItem('mj_sfx') !== '0';
    var voiceOn = localStorage.getItem('mj_voice') !== '0';
    var stats = { notes: 0, cues: 0 };

    function ac() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }

      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 20;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.24;

      master = ctx.createGain();
      master.gain.value = 1;
      comp.connect(master);
      master.connect(ctx.destination);

      musicBus = ctx.createGain();
      musicBus.gain.value = 0.0001;
      musicBus.connect(comp);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.9;
      sfxBus.connect(comp);
      return ctx;
    }

    function noise() {
      if (noiseBuf) return noiseBuf;
      var len = Math.floor(ctx.sampleRate * 1.0);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return noiseBuf;
    }

    function hiss(when, dur, gainv, type, freq, q) {
      var s = ctx.createBufferSource();
      s.buffer = noise();
      var f = ctx.createBiquadFilter();
      f.type = type || 'bandpass';
      f.frequency.value = freq || 2200;
      f.Q.value = q == null ? 1 : q;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gainv, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      s.connect(f); f.connect(g); g.connect(sfxBus);
      s.start(when, Math.random() * 0.3, dur + 0.05);
    }

    function tone(when, f0, f1, dur, gainv, type) {
      var o = ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, when);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gainv, when + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(sfxBus);
      o.start(when); o.stop(when + dur + 0.02);
    }

    function pluck(freq, when, dur, gv, bus) {
      stats.notes++;
      var o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = freq;
      var o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = freq * 2.006;

      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(9000, freq * 8), when);
      lp.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.7), when + dur * 0.85);
      lp.Q.value = 0.9;

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gv, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(bus || musicBus);
      o1.start(when); o2.start(when);
      o1.stop(when + dur + 0.03); o2.stop(when + dur + 0.03);
    }

    function bell(when, base, dur, gv, bus) {
      var parts = [[1, 1], [2.01, 0.52], [3.02, 0.28], [4.17, 0.15], [5.43, 0.08]];
      parts.forEach(function (p) {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = base * p[0];
        var g = ctx.createGain();
        var d = dur * (1 - p[0] * 0.09);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(gv * p[1], when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.12, d));
        o.connect(g); g.connect(bus || sfxBus);
        o.start(when); o.stop(when + Math.max(0.14, d) + 0.02);
      });
      hiss(when, 0.03, gv * 0.5, 'highpass', 3200, 0.7);
    }

    function shuffle() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.03;
      for (var i = 0; i < 16; i++) {
        var w = t + i * 0.058 + Math.random() * 0.014;
        hiss(w, 0.05 + Math.random() * 0.02, 0.13 + Math.random() * 0.1, 'bandpass', 2000 + Math.random() * 2800, 0.85);
      }
      hiss(t + 1.0, 0.09, 0.24, 'lowpass', 1300, 0.7);
      hiss(t + 1.1, 0.07, 0.17, 'lowpass', 900, 0.7);
    }

    function tap() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime;
      tone(t, 1450, 560, 0.055, 0.30, 'triangle');
      hiss(t, 0.03, 0.16, 'bandpass', 2500, 1.5);
    }

    function slap() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime;
      tone(t, 235, 58, 0.17, 0.52, 'sine');
      tone(t, 430, 150, 0.075, 0.20, 'triangle');
      hiss(t, 0.08, 0.30, 'lowpass', 3200, 0.6);
      hiss(t + 0.012, 0.05, 0.14, 'bandpass', 1600, 1.2);
    }

    function chime(strong) {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.01;
      if (strong) {
        bell(t, 523.25, 0.95, 0.26);
        bell(t + 0.125, 783.99, 0.95, 0.22);
      } else {
        bell(t, 587.33, 0.75, 0.26);
        bell(t + 0.10, 880.00, 0.70, 0.18);
      }
    }

    function ding() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime;
      bell(t, 1568, 0.34, 0.16);
      tone(t, 3136, 3136, 0.12, 0.05, 'sine');
    }

    function win() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.02;
      var notes = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1396.91];
      notes.forEach(function (f, i) { pluck(f, t + i * 0.082, 0.62, 0.34, sfxBus); });
      for (var i = 0; i < 16; i++) {
        var w = t + 0.55 + Math.random() * 0.95;
        tone(w, 2100 + Math.random() * 2500, 0, 0.085, 0.075, 'sine');
      }
      bell(t, 392, 1.5, 0.16);
      bell(t + 0.42, 523.25, 1.4, 0.14);
    }

    function draw() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime;
      tone(t, 320, 250, 0.16, 0.28, 'sine');
      tone(t + 0.22, 280, 220, 0.2, 0.22, 'sine');
    }

    function tick(strong) {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.005;
      tone(t, strong ? 660 : 520, strong ? 990 : 520, 0.09, 0.12, 'sine');
      if (strong) {
        bell(t, 1046.5, 0.42, 0.2, sfxBus);
        bell(t + 0.085, 1568.0, 0.52, 0.16, sfxBus);
      } else {
        hiss(t, 0.03, 0.08, 'bandpass', 1800, 1.4);
      }
    }

    function dice() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.01, i;
      for (i = 0; i < 8; i++) {
        var w = t + i * 0.068 + Math.random() * 0.02;
        hiss(w, 0.035, 0.12 + Math.random() * 0.08, 'bandpass', 1400 + Math.random() * 1600, 1.3);
        tone(w, 300 + Math.random() * 180, 180, 0.05, 0.14 + Math.random() * 0.06, 'triangle');
      }
      tone(t + 0.58, 420, 260, 0.1, 0.22, 'triangle');
      bell(t + 0.64, 1318.5, 0.26, 0.14, sfxBus);
    }

    var dealFlip = 0;
    function dealTick() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.004;
      dealFlip++;
      var odd = (dealFlip & 1) === 1;
      var f = (odd ? 3600 : 4300) + Math.random() * 800;
      hiss(t, 0.024 + Math.random() * 0.008, odd ? 0.10 : 0.082, 'bandpass', f, 1.2);
      tone(t, odd ? 1080 : 1260, odd ? 720 : 860, 0.026, odd ? 0.095 : 0.078, 'triangle');
      if (dealFlip % 4 === 0) hiss(t + 0.007, 0.03, 0.055, 'lowpass', 1500, 0.7);
    }

    function fx(kind) {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.01;
      if (kind === 'peng') {
        tone(t, 320, 180, 0.12, 0.26, 'triangle');
        bell(t, 880, 0.3, 0.22, sfxBus);
        bell(t + 0.085, 1318.5, 0.44, 0.2, sfxBus);
      } else if (kind === 'minggang') {
        tone(t, 196, 110, 0.2, 0.3, 'triangle');
        bell(t, 784, 0.3, 0.2, sfxBus);
        bell(t + 0.1, 1046.5, 0.34, 0.2, sfxBus);
        bell(t + 0.2, 1568.0, 0.52, 0.22, sfxBus);
      } else if (kind === 'angang') {
        tone(t, 130.8, 98, 0.5, 0.3, 'sine');
        tone(t + 0.03, 523.25, 523.25, 0.36, 0.12, 'sine');
        bell(t + 0.14, 659.25, 0.46, 0.16, sfxBus);
        tone(t + 0.22, 1046.5, 1046.5, 0.3, 0.07, 'sine');
      } else if (kind === 'hu') {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { bell(t + i * 0.075, f, 0.6, 0.2, sfxBus); });
        hiss(t + 0.3, 0.5, 0.1, 'highpass', 3500, 0.6);
      } else if (kind === 'zimo') {
        [587.33, 783.99, 1046.5, 1318.5, 1568.0, 2093.0].forEach(function (f, i) { bell(t + i * 0.07, f, 0.62, 0.19, sfxBus); });
        hiss(t + 0.28, 0.55, 0.1, 'highpass', 4200, 0.6);
      }
    }

    function pop() {
      if (!sfxOn || !ac()) return;
      var t = ctx.currentTime + 0.02;
      hiss(t, 0.28, 0.16, 'lowpass', 2600, 0.6);
      for (var i = 0; i < 6; i++) tone(t + 0.1 + Math.random() * 0.5, 1800 + Math.random() * 2400, 0, 0.07, 0.05, 'sine');
    }

    /* ---------- 背景音乐：五声音阶循环 ---------- */
    var SCALE = [0, 2, 4, 7, 9];
    var ROOT = 293.66;
    var STEP = 0.265;
    var MEL = [
      0, 2, 4, 3, 2, -1, 4, 5,
      3, 2, 1, 2, 0, -1, -1, 2,
      4, 5, 7, 5, 4, 2, 1, 2,
      3, 4, 2, 1, 0, -1, -1, -1
    ];

    function freqOf(deg) {
      var oct = Math.floor(deg / 5);
      var idx = ((deg % 5) + 5) % 5;
      return ROOT * Math.pow(2, (SCALE[idx] + 12 * oct) / 12);
    }

    function woodblock(when, gv) {
      var o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(1180, when);
      o.frequency.exponentialRampToValueAtTime(760, when + 0.04);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gv, when + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
      o.connect(g); g.connect(musicBus);
      o.start(when); o.stop(when + 0.08);
    }

    function schedule() {
      if (!ctx) return;
      var horizon = ctx.currentTime + 0.6;
      while (nextAt < horizon) {
        var d = MEL[step % MEL.length];
        if (d >= 0) {
          pluck(freqOf(d), nextAt, 0.6, 0.42, musicBus);
          if (step % 8 === 0) pluck(freqOf(d - 5), nextAt, 1.0, 0.30, musicBus);
        }
        if (step % 2 === 0) woodblock(nextAt, step % 8 === 0 ? 0.10 : 0.06);
        nextAt += STEP;
        step++;
      }
    }

    function startSynthMusic() {
      if (!musicOn || !ac()) return;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), ctx.currentTime);
      musicBus.gain.exponentialRampToValueAtTime(0.20, ctx.currentTime + 1.2);
      if (musicTimer) return;
      nextAt = ctx.currentTime + 0.2;
      step = 0;
      musicTimer = setInterval(schedule, 90);
    }

    function stopSynthMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      if (!ctx) return;
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), ctx.currentTime);
      musicBus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    }

    function fadeBgm(target, ms, done) {
      var el = bgmEl;
      if (!el) { if (done) done(); return; }
      if (bgmFade) { clearInterval(bgmFade); bgmFade = null; }
      var from = el.volume, t0 = Date.now();
      if (ms <= 0) {
        try { el.volume = Math.max(0, Math.min(1, target)); } catch (e) {}
        if (done) done();
        return;
      }
      bgmFade = setInterval(function () {
        if (!el) { clearInterval(bgmFade); bgmFade = null; return; }
        var k = Math.min(1, (Date.now() - t0) / ms);
        var e = 1 - Math.pow(1 - k, 2);
        try { el.volume = Math.max(0, Math.min(1, from + (target - from) * e)); } catch (err) {}
        if (k >= 1) {
          clearInterval(bgmFade); bgmFade = null;
          if (done) done();
        }
      }, 40);
    }

    function getBgm() {
      if (bgmState === 'fail') return null;
      if (bgmEl) return bgmEl;
      if (typeof Audio === 'undefined') { bgmState = 'fail'; return null; }
      var el;
      try { el = new Audio(BGM_URL); } catch (e) { bgmState = 'fail'; return null; }
      bgmEl = el;
      bgmState = 'loading';
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.addEventListener('loadeddata', function () { if (bgmState !== 'fail') bgmState = 'ok'; });
      el.addEventListener('canplaythrough', function () { if (bgmState !== 'fail') bgmState = 'ok'; });
      el.addEventListener('error', bgmUnavailable);
      return el;
    }

    function bgmUnavailable() {
      if (bgmState === 'fail') return;
      bgmState = 'fail';
      if (bgmFade) { clearInterval(bgmFade); bgmFade = null; }
      if (bgmEl) { try { bgmEl.pause(); } catch (e) {} }
      if (musicOn && musicWanted) startSynthMusic();
    }

    function startMusic() {
      if (!musicOn) return;
      musicWanted = true;
      var el = getBgm();
      if (!el) { startSynthMusic(); return; }
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!el.paused) {
        fadeBgm(BGM_VOL, 900);
        return;
      }
      try { el.currentTime = 0; } catch (e) {}
      try { el.volume = 0; } catch (e) {}
      var p;
      try { p = el.play(); } catch (err) { bgmUnavailable(); return; }
      if (p && typeof p.then === 'function') {
        p.then(function () {
          if (musicOn && musicWanted && bgmState !== 'fail') fadeBgm(BGM_VOL, 1600);
        }, function (err) {
          if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) return;
          bgmUnavailable();
        });
      } else if (bgmState !== 'fail') {
        fadeBgm(BGM_VOL, 1600);
      }
    }

    function stopBgm() {
      if (!bgmEl) return;
      if (bgmEl.paused) {
        if (bgmFade) { clearInterval(bgmFade); bgmFade = null; }
        try { bgmEl.volume = 0; } catch (e) {}
        return;
      }
      fadeBgm(0, 500, function () {
        if (!musicWanted && bgmEl) {
          try { bgmEl.pause(); bgmEl.currentTime = 0; } catch (e) {}
        }
      });
    }

    var BGM_DUCK = 0.12;
    var SYNTH_MUSIC_LEVEL = 0.20;
    var bgmDuckTimer = null;
    function duck(ms) {
      var hasSynth = !!musicTimer;
      var hasReal = bgmEl && bgmState !== 'fail';
      if (!hasReal && !hasSynth) return;
      if (bgmDuckTimer) { clearTimeout(bgmDuckTimer); bgmDuckTimer = null; }
      if (hasReal && !bgmEl.paused) fadeBgm(BGM_DUCK, 110);
      if (hasSynth && ctx) {
        var t0 = ctx.currentTime;
        musicBus.gain.cancelScheduledValues(t0);
        musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t0);
        musicBus.gain.exponentialRampToValueAtTime(BGM_DUCK, t0 + 0.11);
      }
      bgmDuckTimer = setTimeout(function () {
        bgmDuckTimer = null;
        if (hasReal && musicOn && musicWanted && bgmEl && !bgmEl.paused && bgmState !== 'fail') fadeBgm(BGM_VOL, 450);
        if (hasSynth && ctx && musicTimer) {
          var t1 = ctx.currentTime;
          musicBus.gain.cancelScheduledValues(t1);
          musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t1);
          musicBus.gain.exponentialRampToValueAtTime(SYNTH_MUSIC_LEVEL, t1 + 0.45);
        }
      }, ms || 1250);
    }

    function stopMusic() {
      musicWanted = false;
      stopSynthMusic();
      stopBgm();
    }

    function alertCue() {
      if (!ac() || !sfxOn) return;
      var t = ctx.currentTime + 0.01;
      bell(t, 1046.5, 0.46, 0.26, sfxBus);
      bell(t + 0.13, 1568.0, 0.62, 0.20, sfxBus);
    }

    function unlock() {
      if (!ac()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (musicOn && !musicTimer) startMusic();
    }

    return {
      stats: stats,
      unlock: unlock,
      shuffle: shuffle,
      tap: tap,
      slap: slap,
      chime: chime,
      ding: ding,
      alert: alertCue,
      win: win,
      draw: draw,
      tick: tick,
      dice: dice,
      dealTick: dealTick,
      fx: fx,
      pop: pop,
      duck: duck,
      isMusicOn: function () { return musicOn; },
      isSfxOn: function () { return sfxOn; },
      isVoiceOn: function () { return voiceOn; },
      setVoice: function (v) {
        voiceOn = !!v;
        localStorage.setItem('mj_voice', voiceOn ? '1' : '0');
        if (!voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      },
      setMusic: function (v) {
        musicOn = !!v;
        localStorage.setItem('mj_music', musicOn ? '1' : '0');
        if (musicOn) startMusic(); else stopMusic();
      },
      setSfx: function (v) {
        sfxOn = !!v;
        localStorage.setItem('mj_sfx', sfxOn ? '1' : '0');
      },
      resumeMusic: function () { if (musicOn && musicWanted === false) startMusic(); },
      bgmInfo: function () {
        return {
          state: bgmState, synth: !!musicTimer, wanted: musicWanted,
          paused: bgmEl ? bgmEl.paused : true, loop: bgmEl ? bgmEl.loop : false,
          volume: bgmEl ? Math.round(bgmEl.volume * 1000) / 1000 : 0,
          time: bgmEl ? Math.round(bgmEl.currentTime * 100) / 100 : 0,
          src: bgmEl ? (bgmEl.currentSrc || bgmEl.src) : ''
        };
      },
      syncStore: function () {
        musicOn = localStorage.getItem('mj_music') !== '0';
        sfxOn = localStorage.getItem('mj_sfx') !== '0';
        voiceOn = localStorage.getItem('mj_voice') !== '0';
        if (musicOn) {
          if (!musicTimer && !(bgmEl && !bgmEl.paused)) startMusic();
        } else { stopMusic(); }
        if (!voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      }
    };
  })();

  /* =====================================================================
     一·五、配音层：本地 mp3 优先 → 系统 TTS 兜底
     ===================================================================== */
  var CUE_TEXT = { peng: '碰', gang: '杠', hu: '胡' };
  var SAY_FIX = {
    zhong: '红中', fa: '发财', bai: '白板',
    dong: '东风', nan: '南风', xi: '西风', bei: '北风'
  };

  var VOICE = (function () {
    var DIR = 'audio/';
    var cache = {};
    var chosen = null;
    var PREF = ['xiaoxiao', 'yunxi', 'yunyang', 'ting-ting', 'tingting', 'yating',
                'google 普通话', 'google zh', 'huihui', 'yaoyao', 'kangkang', 'sinji', 'li-mu'];
    var stats = { local: 0, tts: 0 };
    var pre = {};

    function prefixOf(url) {
      var m = /^audio\/(voice\/[^/]+\/|voice\/|fx\/)?/.exec(url);
      return m ? (m[1] || 'root/') : 'root/';
    }

    function pick() {
      if (chosen) return chosen;
      if (!('speechSynthesis' in window)) return null;
      var list = window.speechSynthesis.getVoices() || [];
      if (!list.length) return null;
      var best = null, bs = -1, i, j;
      for (i = 0; i < list.length; i++) {
        var v = list[i];
        var n = (v.name || '').toLowerCase();
        var l = (v.lang || '').toLowerCase();
        if (!/zh|cmn|chinese|中文/.test(n + ' ' + l)) continue;
        var sc = 40;
        for (j = 0; j < PREF.length; j++) {
          if (n.indexOf(PREF[j]) >= 0) { sc = 100 - j * 3; break; }
        }
        if (l === 'zh-cn') sc += 6;
        if (/natural|neural|online|premium/.test(n)) sc += 8;
        if (n.indexOf('google') >= 0) sc += 4;
        if (sc > bs) { bs = sc; best = v; }
      }
      if (best) chosen = best;
      return best;
    }

    function voiceName() {
      if (!('speechSynthesis' in window)) return '不可用';
      var v = pick();
      return v ? v.name.replace(/^Microsoft\s+/, '').replace(/\s*-\s*Chinese.*$/i, '') : '系统默认';
    }

    var CAST_TTS = {
      zhangshu:    { pitch: 0.82, rate: 0.96 },
      er_niu:      { pitch: 1.36, rate: 1.12 },
      li_ayi:      { pitch: 1.10, rate: 0.98 },
      zhao_nainai: { pitch: 1.20, rate: 0.86 },
      wang_daye:   { pitch: 0.68, rate: 0.85 },
      daliu:       { pitch: 0.92, rate: 0.92 }
    };
    function ttsProfile(cast) {
      if (!cast) return null;
      if (typeof cast === 'string') return CAST_TTS[cast] || null;
      return CAST_TTS[cast.voiceDir] || CAST_TTS[cast.id] || null;
    }

    var ttsTimer = null, ttsSeq = 0, shoutUntil = 0;
    function tts(text, cast, opts) {
      if (!text) return;
      if (!('speechSynthesis' in window)) return;
      try {
        var sy = window.speechSynthesis;
        opts = opts || {};
        var isShout = !!opts.shout;
        var inShout = !isShout && Date.now() < shoutUntil;
        if (isShout) shoutUntil = Date.now() + 1050;
        var u = new SpeechSynthesisUtterance(text);
        var v = pick();
        if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'zh-CN'; }
        var pf = ttsProfile(cast);
        u.rate = pf ? (isShout ? Math.min(1.15, pf.rate * 1.05) : pf.rate) : (isShout ? 1.05 : 1);
        u.pitch = pf ? pf.pitch : 1;
        u.volume = 1;
        if (inShout) {
          if (ttsTimer) {
            setTimeout(function () { try { sy.speak(u); stats.tts++; } catch (e) {} }, 70);
          } else {
            sy.speak(u);
            stats.tts++;
          }
          return;
        }
        var seq = ++ttsSeq;
        if (ttsTimer) { clearTimeout(ttsTimer); ttsTimer = null; }
        sy.cancel();
        ttsTimer = setTimeout(function () {
          ttsTimer = null;
          if (seq !== ttsSeq) return;
          try {
            if (sy.paused) sy.resume();
            sy.speak(u);
            stats.tts++;
          } catch (e) {}
        }, isShout ? 40 : 55);
      } catch (e) {}
    }

    function shout(text, cast) {
      if (!text || !SFX.isVoiceOn()) return;
      tts(text, cast, { shout: true });
    }

    function markFail(c) {
      if (c.state === 'fail') return;
      c.state = 'fail';
      var st = pre[c.pf] || (pre[c.pf] = { miss: 0, hit: 0 });
      st.miss++;
    }

    function getSlot(url) {
      var c = cache[url];
      if (c) return c;
      var a;
      try { a = new Audio(url); } catch (e) { return null; }
      c = cache[url] = { el: a, state: 'unknown', pf: prefixOf(url) };
      a.preload = 'auto';
      a.volume = 0.95;
      a.addEventListener('canplaythrough', function () { if (c.state !== 'fail') c.state = 'ok'; });
      a.addEventListener('error', function () { markFail(c); });
      return c;
    }

    function playUrl(url, vol) {
      var pf = prefixOf(url);
      var st = pre[pf] || (pre[pf] = { miss: 0, hit: 0 });
      if (st.miss >= 8 && st.hit === 0) return Promise.resolve(false);
      var c = getSlot(url);
      if (!c) return Promise.resolve(false);
      if (c.state === 'fail') return Promise.resolve(false);
      if (vol != null) { try { c.el.volume = Math.max(0, Math.min(1, vol)); } catch (e) {} }
      var p;
      try {
        if (c.state === 'unknown' || (c.el.duration && c.el.currentTime > 0 && !c.el.paused)) {
          /* 正在播：不重置 currentTime */
        } else {
          c.el.currentTime = 0;
        }
        p = c.el.play();
      } catch (e) {
        markFail(c);
        return Promise.resolve(false);
      }
      if (!p || typeof p.then !== 'function') { c.state = 'ok'; stats.local++; st.hit++; return Promise.resolve(true); }
      return p.then(function () {
        c.state = 'ok'; stats.local++; st.hit++; return true;
      }, function (err) {
        if (err && err.name === 'NotAllowedError') return false;
        markFail(c);
        return false;
      });
    }

    function say(key, text, cast) {
      if (!SFX.isVoiceOn()) return;
      playUrl(DIR + key + '.mp3').then(function (ok) { if (!ok) tts(text, cast); });
    }

    function sayTile(code, pi) {
      if (!SFX.isVoiceOn()) return;
      var doIt = function () {
        var cast = R.actorOf(pi == null ? 0 : pi);
        var txt = SAY_FIX[code] || R.speechOf(code);
        if (cast && cast.voiceDir) {
          playUrl(DIR + 'voice/' + cast.voiceDir + '/' + code + '.mp3').then(function (ok) {
            if (!ok) tts(txt, cast);
          });
          return;
        }
        playUrl(DIR + code + '.mp3').then(function (ok) { if (!ok) tts(txt, cast); });
      };
      if (Date.now() < shoutUntil) {
        setTimeout(doIt, Math.max(0, shoutUntil - Date.now()) + 20);
      } else {
        doIt();
      }
    }

    return {
      say: say,
      tts: tts,
      shout: shout,
      playUrl: playUrl,
      name: voiceName,
      stats: stats,
      sayTile: sayTile,
      sayCue: function (cue, text, cast) { say(cue, text || CUE_TEXT[cue], cast); },
      word: function (text) { if (SFX.isVoiceOn()) tts(text); },
      profile: ttsProfile,
      reset: function () { chosen = null; }
    };
  })();

  /* =====================================================================
     一·六、统一音频封装：audio/fx/<name>.mp3 优先，缺文件回退合成
     ===================================================================== */
  var AUDIO = (function () {
    var FX_URL = {
      peng: 'audio/fx/peng.mp3',
      minggang: 'audio/fx/minggang.mp3',
      angang: 'audio/fx/angang.mp3',
      hu: 'audio/fx/hu.mp3',
      zimo: 'audio/fx/zimo.mp3',
      dice: 'audio/fx/dice.mp3',
      firework: 'audio/fx/firework.mp3',
      wait_flower: 'audio/fx/wait_flower.mp3',
      shuffle: 'audio/fx/shuffle.mp3',
      tile_clack: 'audio/fx/tile_clack.mp3',
      hu_win_chime: 'audio/fx/hu_win_chime.mp3'
    };
    var FX_VOL = { peng: 0.88, minggang: 0.88, angang: 0.88, hu: 0.88, zimo: 0.88 };
    function fx(name, fallback) {
      if (!SFX.isSfxOn()) return Promise.resolve(false);
      var url = FX_URL[name];
      if (!url) { if (fallback) fallback(); return Promise.resolve(false); }
      return VOICE.playUrl(url, FX_VOL[name] != null ? FX_VOL[name] : 0.95).then(function (ok) {
        if (!ok && fallback) fallback();
        return ok;
      });
    }
    function waitFlower() {
      if (!SFX.isVoiceOn()) return;
      VOICE.playUrl(FX_URL.wait_flower).then(function (ok) {
        if (!ok) VOICE.tts('我等得花儿都谢了');
      });
    }
    return { fx: fx, waitFlower: waitFlower, url: function (n) { return FX_URL[n] || ''; } };
  })();

  A.SFX = SFX;
  A.VOICE = VOICE;
  A.AUDIO = AUDIO;
  A.CUE_TEXT = CUE_TEXT;
  A.SAY_FIX = SAY_FIX;
})();
