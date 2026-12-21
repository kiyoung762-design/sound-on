/* 사운드ON — Web Audio API 실시간 합성 엔진 + CC0 내장 실제 녹음·음악 레이어
   천둥·장작불·숲바람·밤벌레·심야 기차·겨울 바람·놀이터/밤 숲/귀뚜라미/아침 이슬의 옅은 바탕은
   브라우저 안에서 합성하고, 빗소리·계곡 물·파도·천둥·카페·도서관·포근한 파도·수면 앰비언트는
   Freesound CC0 1.0 실제 녹음과 따뜻한 음악(카페 재즈 피아노)을 내장(assets/audio/*.mp3, 오프라인 · 출처 README)한다.
   실제 녹음이 로드되면 기존 합성 레이어는 옅은 보강용으로 자동으로 낮아진다. 외부 스트리밍 0. */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var KEYS = ['rain', 'thunder', 'campfire', 'ocean', 'wind', 'cafe', 'night', 'pink', 'train', 'snow', 'onsen',
    'playground', 'nightforest', 'cricket', 'dew', 'cafemusic', 'library', 'sleep'];

  /* ── CC0 내장 샘플 (assets/audio/*.mp3 — 짧은 심리스 루프·원샷) ── */
  var SAMPLE_BASE = './assets/audio/';
  var SAMPLE_FILES = {
    playground: 'playground.mp3',
    nightforest: 'nightforest.mp3',
    owl: 'owl.mp3',
    cricketChorus: 'cricket-chorus.mp3',
    cricketLone: 'cricket-lone.mp3',
    bird: 'bird.mp3',
    rainReal: 'rain_real.mp3',
    streamReal: 'stream_real.mp3',
    cafeMusic: 'cafe_jazz.mp3',
    libraryReal: 'library_real.mp3',
    cafeAmbient: 'cafe_ambient.mp3',
    oceanReal: 'ocean_real.mp3',
    gentleWaves: 'gentle_waves.mp3',
    thunderReal: 'thunder_real.mp3',
    sleepAmbient: 'sleep_ambient.mp3'
  };
  var sampleBuf = {};    // name -> AudioBuffer
  var sampleState = {};  // name -> 'loading' | 'ok' | 'error'
  var loops = {};        // layer key -> [{ src, gain }]

  var ctx = null, master = null, comp = null, timerGain = null, playGain = null, analyser = null;
  var graph = null;
  var playing = false;
  var fadeFactor = 1;
  var tickTimer = null;
  var nextThunder = 0;
  var nextTrain = 0;
  var nextOwl = 0;
  var nextBird = 0;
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

  /* ── 11종 레이어 그래프 ── */
  function buildLayers(B) {
    var L = {};

    /* 1. 빗소리 — 실제 CC0 빗소리 루프(rain_real.mp3)가 본체, 합성은 로드 전 폴백·로드 후 아주 옅은 보강 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var hp = F('highpass', 320, 0.5), lp = F('lowpass', 4200, 0.45), pk = F('peaking', 2400, 0.7);
      pk.gain.value = 3.5;
      var body = G(0.52);
      chain(src(B.pink), hp, lp, pk, body, bus);
      /* 가는 빗방울 소리 */
      var bp = F('bandpass', 3400, 0.7), drop = G(0.085);
      chain(src(B.white, 1.0), bp, drop, bus);
      lfo(0.21, 0.035, drop.gain);
      lfo(0.09, 0.02, drop.gain);
      /* 아주 옅은 이슬비 */
      var hp2 = F('highpass', 5200, 0.7), drizzle = G(0.03);
      chain(src(B.white, 1.01), hp2, drizzle, bus);
      lfo(0.13, 0.018, drizzle.gain);
      L.rain = { out: out, bus: bus, synth: [{ g: body, base: 0.52 }, { g: drop, base: 0.085 }, { g: drizzle, base: 0.03 }] };
    })();

    /* 2. 천둥 — 실제 CC0 천둥소리 루프(thunder_real.mp3)가 본체, 합성 럼블은 로드 전 폴백 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var lp = F('lowpass', 72, 0.6), base = G(0.30);
      chain(src(B.brown), lp, base, bus);
      var lp2 = F('lowpass', 135, 0.4), strike = G(0.0001);
      chain(src(B.brown, 0.94), lp2, strike, bus);
      L.thunder = { out: out, bus: bus, strike: strike, synth: [{ g: base, base: 0.30 }] };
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

    /* 4. 파도 — 실제 CC0 바다 파도 루프(ocean_real.mp3)가 본체, 합성 스웰은 로드 전 폴백 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var lp = F('lowpass', 650, 0.5), wave = G(0.30);
      chain(src(B.pink), lp, wave, bus);
      lfo(0.075, 0.24, wave.gain);
      lfo(0.028, 0.05, wave.gain);
      lfo(0.075, 320, lp.frequency);
      lfo(0.028, 80, lp.frequency);
      var bp = F('bandpass', 1900, 0.6), foam = G(0.055);
      chain(src(B.white, 0.99), bp, foam, bus);
      lfo(0.075, 0.045, foam.gain);
      L.ocean = { out: out, bus: bus, synth: [{ g: wave, base: 0.30 }, { g: foam, base: 0.055 }] };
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

    /* 6. 카페 — 실제 CC0 카페 웅성거림 루프(cafe_ambient.mp3)가 본체, 합성 앰비언스는 로드 전 폴백 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var lp = F('lowpass', 1150, 0.5), room = G(0.42);
      chain(src(B.pink), lp, room, bus);
      var mbp = F('bandpass', 520, 0.8), murmur = G(0.34);
      chain(src(B.pink, 0.97), mbp, murmur, bus);
      lfo(0.37, 0.06, murmur.gain);
      lfo(1.27, 0.035, murmur.gain);
      lfo(0.21, 0.05, room.gain);
      var low = F('lowpass', 260, 0.5), roomLow = G(0.22);
      chain(src(B.brown, 1.1), low, roomLow, bus);
      L.cafe = { out: out, bus: bus, synth: [{ g: room, base: 0.42 }, { g: murmur, base: 0.34 }, { g: roomLow, base: 0.22 }] };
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

    /* 8. 포근한 파도(옛 핑크노이즈) — 실제 CC0 잔잔한 밤 파도 루프(gentle_waves.mp3)가 본체, 합성 노이즈는 로드 전 폴백 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var lp = F('lowpass', 8500, 0.5), body = G(0.70);
      chain(src(B.pink), lp, body, bus);
      var hs = F('highshelf', 4200, 0.5); hs.gain.value = -3;
      var air = G(0.18);
      chain(src(B.pink, 0.997), hs, air, bus);
      L.pink = { out: out, bus: bus, synth: [{ g: body, base: 0.70 }, { g: air, base: 0.18 }] };
    })();

    /* 9. 심야 기차 — 로우패스 차체 럼블 + 리듬감 있는 레일 굴림 + 은은한 바람
          (규칙적인 덜컹덜컹 소리는 tick에서 scheduleTrain으로 스케줄) */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 95, 0.6), rumble = G(0.40);
      chain(src(B.brown, 0.82), lp, rumble, out);
      lfo(0.12, 0.08, rumble.gain);
      /* 부드러운 레일 굴림 — 느린 리듬 스웰 */
      var bp = F('bandpass', 290, 0.8), roll = G(0.15);
      chain(src(B.pink, 0.92), bp, roll, out);
      lfo(2.05, 0.065, roll.gain);
      lfo(0.11, 0.045, roll.gain);
      /* 창문 틈으로 스며드는 은은한 바람 */
      var wbp = F('bandpass', 620, 1.2), air = G(0.085);
      chain(src(B.pink, 1.03), wbp, air, out);
      lfo(0.071, 130, wbp.frequency);
      lfo(0.093, 0.03, air.gain);
      /* 아주 낮은 궤도 허밍 */
      var hlp = F('lowpass', 58, 0.5), hum = G(0.22);
      chain(src(B.brown, 0.62), hlp, hum, out);
      L.train = { out: out };
    })();

    /* 10. 겨울 바람(눈) — 차고 부드러운 밴드패스 스윕 + 눈발 히스 + 낮은 겨울 공기 */
    (function () {
      var out = G(0); out.connect(master);
      var bp = F('bandpass', 430, 0.9), wind = G(0.36);
      chain(src(B.pink, 1.02), bp, wind, out);
      lfo(0.047, 180, bp.frequency);
      lfo(0.131, 70, bp.frequency);
      lfo(0.083, 0.13, wind.gain);
      /* 눈발 스치는 화이트 히스 */
      var hp = F('highpass', 3200, 0.6), hiss = G(0.05);
      chain(src(B.white, 0.97), hp, hiss, out);
      lfo(0.173, 0.03, hiss.gain);
      lfo(0.59, 0.014, hiss.gain);
      /* 낮게 깔리는 겨울 밤 공기 */
      var lp = F('lowpass', 140, 0.5), low = G(0.24);
      chain(src(B.brown, 0.9), lp, low, out);
      lfo(0.061, 0.06, low.gain);
      L.snow = { out: out };
    })();

    /* 11. 계곡 물 — 실제 CC0 시냇물 루프(stream_real.mp3)가 본체, 합성 물살은 로드 전 폴백 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var hp = F('highpass', 480, 0.5), body = G(0.38);
      chain(src(B.pink, 0.95), hp, body, bus);
      lfo(0.31, 0.06, body.gain);
      var bp = F('bandpass', 1250, 1.0), flow = G(0.16);
      chain(src(B.white, 1.0), bp, flow, bus);
      lfo(0.57, 0.05, flow.gain);
      lfo(1.37, 0.03, flow.gain);
      lfo(0.19, 260, bp.frequency);
      var bp2 = F('bandpass', 2500, 1.4), babble = G(0.062);
      chain(src(B.pink, 1.07), bp2, babble, bus);
      lfo(0.77, 0.035, babble.gain);
      lfo(2.11, 0.022, babble.gain);
      lfo(0.33, 420, bp2.frequency);
      var lp = F('lowpass', 190, 0.5), depth = G(0.20);
      chain(src(B.brown, 1.0), lp, depth, bus);
      lfo(0.13, 0.05, depth.gain);
      L.onsen = { out: out, bus: bus, synth: [{ g: body, base: 0.38 }, { g: flow, base: 0.16 }, { g: babble, base: 0.062 }, { g: depth, base: 0.20 }] };
    })();

    /* 12. 놀이터 — 멀리서 뛰노는 아이들(CC0 필드 녹음 루프) + 부드러운 오후 바람·나뭇잎 */
    (function () {
      var out = G(0); out.connect(master);
      var bp = F('bandpass', 360, 0.7), breeze = G(0.20);
      chain(src(B.pink, 0.96), bp, breeze, out);
      lfo(0.058, 150, bp.frequency);
      lfo(0.091, 0.07, breeze.gain);
      var hp = F('highpass', 1900, 0.6), leaf = G(0.03);
      chain(src(B.white, 0.99), hp, leaf, out);
      lfo(0.11, 0.02, leaf.gain);
      L.playground = { out: out };
    })();

    /* 13. 밤 숲 — 깊은 밤 숲의 낮은 바람·공기(합성) + 숲속 풀벌레 루프·멀리서 우는 올빼미(CC0) */
    (function () {
      var out = G(0); out.connect(master);
      var bp = F('bandpass', 300, 0.85), wind = G(0.19);
      chain(src(B.pink, 0.93), bp, wind, out);
      lfo(0.043, 120, bp.frequency);
      lfo(0.077, 0.07, wind.gain);
      var lp = F('lowpass', 95, 0.5), deep = G(0.26);
      chain(src(B.brown, 0.82), lp, deep, out);
      lfo(0.061, 0.06, deep.gain);
      var hp = F('highpass', 2400, 0.6), rustle = G(0.022);
      chain(src(B.white, 0.95), hp, rustle, out);
      lfo(0.127, 0.016, rustle.gain);
      L.nightforest = { out: out };
    })();

    /* 14. 귀뚜라미 — 또렷한 가을밤 귀뚜라미 합창·외로운 귀뚜라미(CC0 루프 2겹) + 옅은 밤 공기 */
    (function () {
      var out = G(0); out.connect(master);
      var lp = F('lowpass', 160, 0.5), air = G(0.20);
      chain(src(B.brown, 0.95), lp, air, out);
      lfo(0.074, 0.055, air.gain);
      var bp = F('bandpass', 420, 0.7), hush = G(0.04);
      chain(src(B.pink, 0.9), bp, hush, out);
      lfo(0.117, 0.018, hush.gain);
      L.cricket = { out: out };
    })();

    /* 15. 아침 이슬 — 새벽 공기(합성) + 풀잎에서 톡 떨어지는 물방울(합성 플럭) + 먼 새소리(CC0 스케줄·합성 폴백) */
    (function () {
      var out = G(0); out.connect(master);
      var hp = F('highpass', 480, 0.5), lp = F('lowpass', 5200, 0.5), air = G(0.085);
      chain(src(B.pink, 0.98), hp, lp, air, out);
      lfo(0.052, 0.03, air.gain);
      lfo(0.137, 0.014, air.gain);
      var lowlp = F('lowpass', 120, 0.5), dawn = G(0.18);
      chain(src(B.brown, 0.9), lowlp, dawn, out);
      lfo(0.067, 0.04, dawn.gain);
      L.dew = { out: out };
    })();

    /* 16. 카페 음악 — 가사 없는 카페 재즈 피아노(내장 MP3 루프)를 위한 출력 노드 */
    (function () {
      var out = G(0); out.connect(master);
      L.cafemusic = { out: out };
    })();

    /* 17. 도서관 — 실제 열람실 공기·책장 넘기기·연필 소리(내장 MP3 루프) + 아주 옅은 합성 실내 공기 */
    (function () {
      var out = G(0); out.connect(master);
      var bus = G(1); bus.connect(out);
      var lp = F('lowpass', 150, 0.5), room = G(0.06);
      chain(src(B.brown, 0.9), lp, room, bus);
      L.library = { out: out, bus: bus, synth: [{ g: room, base: 0.06 }] };
    })();

    /* 18. 수면 앰비언트 — 따뜻하고 몽환적인 수면 패드·잔물결(내장 MP3 루프) */
    (function () {
      var out = G(0); out.connect(master);
      L.sleep = { out: out };
    })();

    return L;
  }

  /* ── CC0 샘플 로딩·연결 ── */
  function startSampleLoop(layerKey, bufName, gain, rate) {
    if (!ctx || !graph || !graph.layers[layerKey]) return;
    var buf = sampleBuf[bufName];
    if (!buf) return;
    var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    var g = G(gain == null ? 0.85 : gain);
    s.connect(g); g.connect(graph.layers[layerKey].out);
    try { s.start(0); } catch (e) { /* 무시 */ }
    if (!loops[layerKey]) loops[layerKey] = [];
    loops[layerKey].push({ src: s, gain: g });
  }

  /* 실제 녹음이 로드되면 기존 합성 레이어를 옅은 보강용으로 낮춘다 (샘플 로드 실패 시엔 합성이 그대로 들림) */
  function duckSynth(layerKey, factor) {
    var lay = graph && graph.layers[layerKey];
    if (!lay || !ctx) return;
    var t = ctx.currentTime;
    if (lay.bus) {
      try {
        lay.bus.gain.cancelScheduledValues(t);
        lay.bus.gain.setTargetAtTime(factor, t, 0.25);
      } catch (e) { /* 무시 */ }
      return;
    }
    if (!lay.synth) return;
    lay.synth.forEach(function (s) {
      try {
        s.g.gain.cancelScheduledValues(t);
        s.g.gain.setTargetAtTime(s.base * factor, t, 0.25);
      } catch (e) { /* 무시 */ }
    });
  }

  /* 합성 천둥 스트라이크가 뒤늦게 울리지 않도록 정지 */
  function muteStrike() {
    var lay = graph && graph.layers.thunder;
    if (!lay || !lay.strike || !ctx) return;
    try {
      var t = ctx.currentTime;
      lay.strike.gain.cancelScheduledValues(t);
      lay.strike.gain.setTargetAtTime(0.0001, t, 0.08);
    } catch (e) { /* 무시 */ }
  }

  function attachSample(name) {
    if (name === 'playground') startSampleLoop('playground', 'playground', 0.9);
    else if (name === 'nightforest') startSampleLoop('nightforest', 'nightforest', 0.85);
    else if (name === 'cricketChorus') startSampleLoop('cricket', 'cricketChorus', 0.72);
    else if (name === 'cricketLone') startSampleLoop('cricket', 'cricketLone', 0.58);
    else if (name === 'rainReal') { duckSynth('rain', 0.10); startSampleLoop('rain', 'rainReal', 0.95); }
    else if (name === 'streamReal') { duckSynth('onsen', 0.08); startSampleLoop('onsen', 'streamReal', 0.95); }
    else if (name === 'cafeMusic') startSampleLoop('cafemusic', 'cafeMusic', 0.9);
    else if (name === 'libraryReal') { duckSynth('library', 0.15); startSampleLoop('library', 'libraryReal', 0.95); }
    else if (name === 'cafeAmbient') { duckSynth('cafe', 0.05); startSampleLoop('cafe', 'cafeAmbient', 0.95); }
    else if (name === 'oceanReal') { duckSynth('ocean', 0.06); startSampleLoop('ocean', 'oceanReal', 0.95); }
    else if (name === 'gentleWaves') { duckSynth('pink', 0.04); startSampleLoop('pink', 'gentleWaves', 0.95); }
    else if (name === 'thunderReal') { duckSynth('thunder', 0.08); muteStrike(); startSampleLoop('thunder', 'thunderReal', 0.95); }
    else if (name === 'sleepAmbient') startSampleLoop('sleep', 'sleepAmbient', 0.95);
  }

  function loadSamples() {
    if (!ctx || !window.fetch) return;
    Object.keys(SAMPLE_FILES).forEach(function (name) {
      if (sampleState[name]) return;
      sampleState[name] = 'loading';
      fetch(SAMPLE_BASE + SAMPLE_FILES[name]).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.arrayBuffer();
      }).then(function (ab) {
        return new Promise(function (res, rej) {
          var p = ctx.decodeAudioData(ab, res, rej);
          if (p && typeof p.then === 'function') p.then(res, rej);
        });
      }).then(function (buf) {
        sampleBuf[name] = buf;
        sampleState[name] = 'ok';
        attachSample(name);
      }).catch(function () {
        sampleState[name] = 'error';
      });
    });
  }

  /* 원샷 샘플 재생 (올빼미 울음·먼 새소리) */
  function playSample(name, when, opt) {
    var buf = sampleBuf[name];
    if (!buf || !graph) return false;
    opt = opt || {};
    var layer = graph.layers[opt.layer];
    if (!layer) return false;
    var s = ctx.createBufferSource(); s.buffer = buf;
    if (opt.rate) s.playbackRate.value = opt.rate;
    var g = G(opt.gain != null ? opt.gain : 0.4);
    var head = s;
    if (opt.lp) { var f = F('lowpass', opt.lp, 0.6); head.connect(f); head = f; }
    if (opt.hp) { var h = F('highpass', opt.hp, 0.5); head.connect(h); head = h; }
    head.connect(g); g.connect(layer.out);
    try {
      if (opt.dur) s.start(when, opt.offset || 0, opt.dur);
      else s.start(when, opt.offset || 0);
    } catch (e) { try { s.start(when); } catch (e2) { /* 무시 */ } }
    return true;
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
    nextTrain = 0.8;
    nextOwl = 3.5;
    nextBird = 2.5;
    loadSamples();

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

  /* 기차 레일 덜컹거림: 짧은 저역 노이즈 타격 네 번(두 축 × 두 번) */
  function railClack(when, amp, freq) {
    var s = ctx.createBufferSource(); s.buffer = graph.buffers.brown;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(amp, when + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    s.connect(f); f.connect(g); g.connect(graph.layers.train.out);
    try { s.start(when, Math.random() * 4.2, 0.2); } catch (e) { /* 무시 */ }
  }
  function scheduleTrain(when) {
    railClack(when, 0.16, 150);
    railClack(when + 0.17, 0.12, 128);
    railClack(when + 0.66, 0.10, 120);
    railClack(when + 0.83, 0.08, 156);
  }

  /* 계곡 물방울: 아주 작고 짧은 사인 글라이드 */
  function bubble(when) {
    var o = ctx.createOscillator(); o.type = 'sine';
    var f0 = 420 + Math.random() * 420;
    o.frequency.setValueAtTime(f0, when);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.4 + Math.random() * 0.7), when + 0.065);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.018 + Math.random() * 0.016, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    o.connect(g); g.connect(graph.layers.onsen.out);
    try { o.start(when); o.stop(when + 0.12); } catch (e) { /* 무시 */ }
  }

  /* 밤 숲 올빼미: 멀리서 은은하게 들리도록 낮은 로우패스(780Hz)로 한 번씩 */
  function owlHoot(when) {
    playSample('owl', when, { layer: 'nightforest', gain: 0.36, lp: 780, rate: 0.95 + Math.random() * 0.08 });
  }

  /* 아침 이슬: 풀잎에서 톡 떨어지는 청아한 물방울 (사인 글라이드 플럭) */
  function dewDrop(when) {
    var o = ctx.createOscillator(); o.type = 'sine';
    var f0 = 520 + Math.random() * 760;
    o.frequency.setValueAtTime(f0, when);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.35 + Math.random() * 0.8), when + 0.055);
    var g = ctx.createGain();
    var amp = 0.05 + Math.random() * 0.06;
    var dur = 0.15 + Math.random() * 0.09;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(amp, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(graph.layers.dew.out);
    try { o.start(when); o.stop(when + dur + 0.04); } catch (e) { /* 무시 */ }
  }

  /* 아침 이슬: 먼 새소리 — CC0 로빈 울음 1~2마디, 샘플이 없으면 아주 옅은 합성 지저귐 */
  function dewBird(when) {
    var ok = playSample('bird', when, {
      layer: 'dew', gain: 0.30, lp: 5200, rate: 0.94 + Math.random() * 0.14,
      offset: Math.random() * 0.5, dur: 0.9 + Math.random() * 0.8
    });
    if (ok) return;
    for (var i = 0; i < 2; i++) {
      var t0 = when + i * 0.16;
      var o = ctx.createOscillator(); o.type = 'sine';
      var f = 2700 + Math.random() * 600;
      o.frequency.setValueAtTime(f, t0);
      o.frequency.exponentialRampToValueAtTime(f * 1.28, t0 + 0.075);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.018, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      o.connect(g); g.connect(graph.layers.dew.out);
      try { o.start(t0); o.stop(t0 + 0.15); } catch (e) { /* 무시 */ }
    }
  }

  function tick() {
    if (!playing || !ctx || ctx.state !== 'running' || !graph) return;
    var now = ctx.currentTime;

    if (layers.thunder.on && sampleState.thunderReal !== 'ok') {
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

    if (layers.train.on) {
      if (nextTrain < now) {
        scheduleTrain(now + 0.02);
        nextTrain = now + 1.32 + Math.random() * 0.22;
      }
    } else if (nextTrain < now + 0.3) {
      nextTrain = now + 0.8;
    }

    if (layers.onsen.on && Math.random() < 0.05) bubble(now + 0.01);

    if (layers.nightforest.on) {
      if (nextOwl < now) {
        owlHoot(now + 0.05);
        nextOwl = now + 19 + Math.random() * 24;
      }
    } else if (nextOwl < now + 0.3) {
      nextOwl = now + 4.0;
    }

    if (layers.dew.on) {
      if (Math.random() < 0.032) {
        var dw = now + 0.01 + Math.random() * 0.04;
        dewDrop(dw);
        if (Math.random() < 0.32) dewDrop(dw + 0.17 + Math.random() * 0.14);
      }
      if (nextBird < now) {
        dewBird(now + 0.05);
        nextBird = now + 8 + Math.random() * 11;
      }
    } else if (nextBird < now + 0.3) {
      nextBird = now + 3.0;
    }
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
    if (nextTrain < t + 0.2) nextTrain = t + 0.5;
    if (nextOwl < t + 0.4) nextOwl = t + 3.2 + Math.random() * 3.0;
    if (nextBird < t + 0.4) nextBird = t + 2.2 + Math.random() * 3.0;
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
      layers: snap,
      samples: JSON.parse(JSON.stringify(sampleState)),
      loopSources: Object.keys(loops).reduce(function (o, k) { o[k] = loops[k].length; return o; }, {})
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
