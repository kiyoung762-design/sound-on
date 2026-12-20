/* 사운드ON — Web Audio API 실시간 합성 엔진 (외부 음원 0 · 서버 0 · 저작권 0)
   8가지 레이어를 모두 브라우저 안에서 노이즈 버퍼 + 필터 + LFO로 합성한다. */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var KEYS = ['rain', 'thunder', 'campfire', 'ocean', 'wind', 'cafe', 'night', 'pink'];

  var ctx = null, master = null, comp = null, timerGain = null, playGain = null, analyser = null;
  var graph = null;
  var playing = false;
  var fadeFactor = 1;
  var tickTimer = null;
  var nextThunder = 0;
  var rmsBuf = null;

  var layers = {}; // { key: { on: bool, vol: 0..100 } }
  KEYS.forEach(function (k) { layers[k] = { on: false, vol: 60 }; });

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function volCurve(v) { v = clamp(v / 100, 0, 1); return Math.pow(v, 1.7); }

  /* ── 노드 헬퍼 ── */
  function G(v) { var g = ctx.createGain(); g.gain.value = v == null ? 1 : v; return g; }
  function F(type, f, q) {
    var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f;
    if (q != null) n.Q.value = q; return n;
  }
  function src(buf, rate) {
    var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate; s.start(); return s;
  }
  function chain() {
    var a = arguments;
    for (var i = 0; i < a.length - 1; i++) a[i].connect(a[i + 1]);
    return a[a.length - 1];
  }
  /* LFO: osc → depthGain → target(AudioParam에 더해짐) */
  function lfo(freq, depth, target, type) {
    var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
    var d = G(depth); o.connect(d); d.connect(target); o.start();
    return o;
  }

  /* ── 노이즈 버퍼 (화이트·핑크·브라운, 5초 루프) ── */
  function makeBuffers() {
    var sr = ctx.sampleRate, len = Math.floor(sr * 5);
    var white = ctx.createBuffer(1, len, sr), pink = ctx.createBuffer(1, len, sr), brown = ctx.createBuffer(1, len, sr);
    var wd = white.getChannelData(0), pd = pink.getChannelData(0), bd = brown.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      wd[i] = w;
      /* Paul Kellet 핑크노이즈 필터 */
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
      /* 브라운노이즈: 적분 + 누설 */
      last = (last + 0.02 * w) / 1.02;
      bd[i] = clamp(last * 3.2, -1, 1);
    }
    return { white: white, pink: pink, brown: brown };
  }

  /* ── 8종 레이어 그래프 ── */
  function buildLayers(B) {
    var L = {};

    /* 1. 빗소리 — 필터링된 핑크노이즈 + 미세 빗방울 모듈레이션 */
    (function () {
      var out = G(0); out.connect(master);
      var hp = F('highpass', 320, 0.5), lp = F('lowpass', 4200, 0.45), pk = F('peaking', 2400, 0.7);
      pk.gain.value = 3.5;
      var body = G(0.52);
      chain(src(B.pink), hp, lp, pk, body, out);
      /* 가는 빗방울 소리 */
      var bp = F('bandpass', 3400, 0.7), drop = G(0.085);
      chain(src(B.white, 1.0), bp, drop, out);
      lfo(0.21, 0.035, drop.gain);
      lfo(0.09, 0.02, drop.gain);
      /* 아주 옅은 이슬비 */
      var hp2 = F('highpass', 5200, 0.7), drizzle = G(0.03);
      chain(src(B.white, 1.01), hp2, drizzle, out);
      lfo(0.13, 0.018, drizzle.gain);
      L.rain = { out: out };
    })();

    /* 2. 천둥 — 부드러운 저역 럼블 + 주기적 페이드 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 72, 0.6), base = G(0.30);
      chain(src(B.brown), lp, base, out);
      var lp2 = F('lowpass', 135, 0.4), strike = G(0.0001);
      chain(src(B.brown, 0.94), lp2, strike, out);
      L.thunder = { out: out, strike: strike };
    })();

    /* 3. 장작불 — 따뜻한 로우패스 노이즈 + 랜덤 타닥거림 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 420, 0.5), hum = G(0.30);
      chain(src(B.brown, 1.05), lp, hum, out);
      var bp = F('bandpass', 1100, 0.5), hiss = G(0.045);
      chain(src(B.pink), bp, hiss, out);
      lfo(0.27, 0.028, hiss.gain);
      L.campfire = { out: out };
    })();

    /* 4. 파도 — 느린 LFO 파도 밀물/썰물 스웰 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 650, 0.5), wave = G(0.30);
      chain(src(B.pink), lp, wave, out);
      lfo(0.075, 0.24, wave.gain);
      lfo(0.028, 0.05, wave.gain);
      lfo(0.075, 320, lp.frequency);
      lfo(0.028, 80, lp.frequency);
      var bp = F('bandpass', 1900, 0.6), foam = G(0.055);
      chain(src(B.white, 0.99), bp, foam, out);
      lfo(0.075, 0.045, foam.gain);
      L.ocean = { out: out };
    })();

    /* 5. 숲바람 — 부드러운 밴드패스 스윕 */
    (function () {
      var out = G(0); out.connect(master);
      var bp = F('bandpass', 520, 1.1), wind = G(0.34);
      chain(src(B.pink), bp, wind, out);
      lfo(0.061, 240, bp.frequency);
      lfo(0.173, 90, bp.frequency);
      lfo(0.093, 0.11, wind.gain);
      var bp2 = F('bandpass', 1500, 2.2), leaf = G(0.045);
      chain(src(B.white, 0.98), bp2, leaf, out);
      lfo(0.117, 0.035, leaf.gain);
      lfo(0.047, 300, bp2.frequency);
      L.wind = { out: out };
    })();

    /* 6. 카페 — 은은한 로우미드 앰비언스 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 1150, 0.5), room = G(0.42);
      chain(src(B.pink), lp, room, out);
      var mbp = F('bandpass', 520, 0.8), murmur = G(0.34);
      chain(src(B.pink, 0.97), mbp, murmur, out);
      lfo(0.37, 0.06, murmur.gain);
      lfo(1.27, 0.035, murmur.gain);
      lfo(0.21, 0.05, room.gain);
      var low = F('lowpass', 260, 0.5), roomLow = G(0.22);
      chain(src(B.brown, 1.1), low, roomLow, out);
      L.cafe = { out: out };
    })();

    /* 7. 밤벌레 — 부드럽고 편안한 고역 리듬 (귀 거슬리지 않게 아주 낮게) */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 520, 0.5), air = G(0.10);
      chain(src(B.pink, 0.9), lp, air, out);
      function cricket(freq, amFreq, gateFreq, base) {
        var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq; osc.start();
        var am = G(0.5); osc.connect(am);
        lfo(amFreq, 0.5, am.gain, 'sine');
        var gate = G(base); am.connect(gate);
        lfo(gateFreq, base, gate.gain, 'triangle');
        var soft = F('lowpass', 5200, 0.5);
        chain(gate, soft, out);
      }
      cricket(4180, 24, 0.71, 0.032);
      cricket(4360, 27, 0.58, 0.026);
      L.night = { out: out };
    })();

    /* 8. 핑크노이즈 — 집중·수면 마스킹 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 8500, 0.5), body = G(0.70);
      chain(src(B.pink), lp, body, out);
      var hs = F('highshelf', 4200, 0.5); hs.gain.value = -3;
      var air = G(0.18);
      chain(src(B.pink, 0.997), hs, air, out);
      L.pink = { out: out };
    })();

    return L;
  }

  function init() {
    if (ctx) return;
    ctx = new AC();
    rmsBuf = new Float32Array(2048);

    master = G(1.0);
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5;
    comp.attack.value = 0.006; comp.release.value = 0.25;
    timerGain = G(1);
    playGain = G(0);
    master.connect(comp); comp.connect(timerGain); timerGain.connect(playGain); playGain.connect(ctx.destination);
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048; playGain.connect(analyser);

    var buffers = makeBuffers();
    graph = { buffers: buffers, layers: buildLayers(buffers) };

    applyAll(layers, 0.001);
    nextThunder = 1.5;

    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(tick, 65);
  }

  function applyAll(map, tc) {
    if (!map) return;
    KEYS.forEach(function (k) {
      if (!map[k]) return;
      layers[k].on = !!map[k].on;
      layers[k].vol = clamp(Number(map[k].vol) || 0, 0, 100);
    });
    if (!graph || !ctx) return;
    var now = ctx.currentTime;
    KEYS.forEach(function (k) {
      var target = layers[k].on ? volCurve(layers[k].vol) : 0;
      var p = graph.layers[k].out.gain;
      try { p.cancelScheduledValues(now); } catch (e) { /* 무시 */ }
      p.setTargetAtTime(target, now, tc == null ? 0.07 : tc);
    });
  }

  function setLayer(k, on, vol) {
    if (!layers[k]) return;
    layers[k].on = !!on;
    layers[k].vol = clamp(Number(vol) || 0, 0, 100);
    if (!graph || !ctx) return;
    var target = layers[k].on ? volCurve(layers[k].vol) : 0;
    graph.layers[k].out.gain.setTargetAtTime(target, ctx.currentTime, 0.07);
  }

  /* ── 랜덤 이벤트 (천둥·장작·카페) ── */
  function scheduleThunder(when) {
    var st = graph.layers.thunder.strike.gain;
    var N = 80, curve = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1);
      var a = Math.exp(-t * 3.6) * (1 - Math.exp(-t * 26));           /* 앞머리 큰 울림 */
      var b = 0.60 * Math.exp(-Math.abs(t - 0.42) * 16) * (1 - Math.exp(-t * 14)); /* 뒤따르는 굴림 */
      var c = 0.32 * Math.exp(-Math.abs(t - 0.72) * 24) * (t > 0.4 ? 1 : 0);
      curve[i] = Math.min(0.98, (a + b + c) * 0.92);
    }
    try {
      st.cancelScheduledValues(when);
      st.setValueAtTime(0.0001, when);
      st.setValueCurveAtTime(curve, when, 6.5);
    } catch (e) { /* 무시 */ }
  }

  function crackle(when, big) {
    var dur = big ? 0.16 + Math.random() * 0.09 : 0.02 + Math.random() * 0.055;
    var s = ctx.createBufferSource();
    s.buffer = graph.buffers.white;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = big ? 460 + Math.random() * 420 : 900 + Math.random() * 2200;
    f.Q.value = big ? 0.8 : 1.4;
    var g = ctx.createGain();
    var amp = big ? 0.42 + Math.random() * 0.25 : 0.16 + Math.random() * 0.42;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(amp, when + (big ? 0.008 : 0.003));
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    s.connect(f); f.connect(g); g.connect(graph.layers.campfire.out);
    try { s.start(when, Math.random() * 4.2, dur + 0.03); } catch (e) { /* 무시 */ }
  }

  function clink(when) {
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.value = 1700 + Math.random() * 1400;
    var g = ctx.createGain();
    var amp = 0.018 + Math.random() * 0.032;
    var dur = 0.22 + Math.random() * 0.2;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(amp, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(graph.layers.cafe.out);
    try { o.start(when); o.stop(when + dur + 0.03); } catch (e) { /* 무시 */ }
  }

  function tick() {
    if (!playing || !ctx || ctx.state !== 'running' || !graph) return;
    var now = ctx.currentTime;

    if (layers.thunder.on) {
      if (nextThunder < now) {
        scheduleThunder(now + 0.05);
        nextThunder = now + 9 + Math.random() * 12;
      }
    } else if (nextThunder < now + 0.3) {
      nextThunder = now + 1.2;
    }

    if (layers.campfire.on) {
      var r = Math.random();
      if (r < 0.26) crackle(now + 0.01 + Math.random() * 0.05, false);
      if (r < 0.010) crackle(now + 0.02, true);
    }

    if (layers.cafe.on && Math.random() < 0.010) clink(now + 0.01);
  }

  /* ── 공개 API ── */
  function supported() { return !!AC; }

  function play() {
    if (!AC) return false;
    try {
      init();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { return false; }
    playing = true;
    var t = ctx.currentTime;
    if (nextThunder < t + 0.4) nextThunder = t + 1.4 + Math.random() * 2.0;
    applyAll(layers, 0.01);
    var g = playGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(0.9, t + 0.35);
    return true;
  }

  function pause() {
    playing = false;
    if (!ctx || !graph) return;
    var t = ctx.currentTime;
    var g = playGain.gain;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.0001, t + 0.28);
    } catch (e) { /* 무시 */ }
    setTimeout(function () {
      if (!playing && ctx && ctx.state === 'running') {
        try { ctx.suspend(); } catch (e) { /* 무시 */ }
      }
    }, 340);
  }

  function setFade(f) {
    fadeFactor = clamp(Number(f), 0, 1);
    if (!ctx || !timerGain) return;
    try { timerGain.gain.setTargetAtTime(fadeFactor, ctx.currentTime, 0.05); } catch (e) { /* 무시 */ }
  }

  function rms() {
    if (!analyser || !rmsBuf) return 0;
    try {
      analyser.getFloatTimeDomainData(rmsBuf);
      var s = 0;
      for (var i = 0; i < rmsBuf.length; i++) s += rmsBuf[i] * rmsBuf[i];
      return Math.sqrt(s / rmsBuf.length);
    } catch (e) { return 0; }
  }

  function debug() {
    var snap = {};
    KEYS.forEach(function (k) {
      snap[k] = { on: layers[k].on, vol: layers[k].vol, target: layers[k].on ? volCurve(layers[k].vol) : 0 };
    });
    return {
      supported: supported(),
      initialized: !!ctx,
      ctxState: ctx ? ctx.state : 'none',
      playing: playing,
      fadeFactor: fadeFactor,
      graphLayers: graph ? Object.keys(graph.layers).length : 0,
      sampleRate: ctx ? ctx.sampleRate : 0,
      currentTime: ctx ? ctx.currentTime : 0,
      rms: rms(),
      layers: snap
    };
  }

  window.SoundONAudio = {
    supported: supported,
    play: play,
    pause: pause,
    setLayer: setLayer,
    applyAll: applyAll,
    setFade: setFade,
    rms: rms,
    debug: debug
  };
})();
