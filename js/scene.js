/* 사운드ON — 상황별 움직이는 감성 배경
   - AI 생성 장면 이미지 14종(assets/scenes/*.jpg)을 가장 강한 소리에 맞춰 크로스페이드 전환
   - 그 위에 Canvas로 빗줄기·번개·불티·달빛 윤슬·나뭇잎·커피 김·반딧불이·별빛·열차 보케·눈송이·온천 수증기·먼지 입자·
     창가 햇살 먼지(sunmotes)·달빛 안개(moonfog)·이슬 반짝임(dewglint)을 실시간 합성
   - 섞어 들을 때: 가장 큰 소리가 메인 배경, 나머지 소리의 파티클을 자연스럽게 합성
   - prefers-reduced-motion: reduce 에서는 이미지 전환만(애니메이션 정지) */
(function () {
  'use strict';

  var BASE = './assets/scenes/';
  var LS_SCENE = 'soundon_v1_scene';
  var IMG_W = 720, IMG_H = 1280;

  var LAYER_SCENE = {
    rain: 'rain', thunder: 'thunder', campfire: 'fire', ocean: 'wave',
    wind: 'wind', cafe: 'cafe', night: 'night', pink: 'wave',
    train: 'train', snow: 'snow', onsen: 'onsen',
    playground: 'playground', nightforest: 'nightforest', cricket: 'night', dew: 'morningdew',
    cafemusic: 'cafe', library: 'cafe', sleep: 'night'
  };
  var SCENE_IDS = ['rain', 'thunder', 'fire', 'wave', 'wind', 'cafe', 'night', 'noise', 'train', 'snow', 'onsen',
    'playground', 'nightforest', 'morningdew'];
  var SCENE_URL = {};
  SCENE_IDS.forEach(function (id) { SCENE_URL[id] = BASE + id + '.jpg'; });

  var LAYER_FX = {
    rain: 'rain', thunder: 'storm', campfire: 'embers', ocean: 'shimmer',
    wind: 'leaves', cafe: 'steam', night: 'fireflies', pink: 'shimmer',
    train: 'bokeh', snow: 'snowfall', onsen: 'vapor',
    playground: 'sunmotes', nightforest: 'moonfog', cricket: 'fireflies', dew: 'dewglint',
    cafemusic: 'steam', library: 'dust', sleep: 'moonfog'
  };
  var PRIORITY = ['rain', 'thunder', 'campfire', 'ocean', 'wind', 'cafe', 'night', 'pink', 'train', 'snow', 'onsen',
    'playground', 'nightforest', 'cricket', 'dew', 'cafemusic', 'library', 'sleep'];

  /* 장면 이미지 안의 기준점(0~1, 이미지 좌표). x0/x1/y0/y1은 열차 창문 영역(보케가 지나갈 범위) */
  var ANCHORS = {
    rain: { x: 0.50, y: 0.52 },
    thunder: { x: 0.66, y: 0.68 },
    fire: { x: 0.55, y: 0.63 },
    wave: { x: 0.51, y: 0.44 },
    wind: { x: 0.46, y: 0.32 },
    cafe: { x: 0.66, y: 0.65 },
    night: { x: 0.50, y: 0.74 },
    noise: { x: 0.60, y: 0.42 },
    train: { x: 0.62, y: 0.51, x0: 0.32, x1: 0.90, y0: 0.25, y1: 0.77 },
    snow: { x: 0.64, y: 0.63 },
    onsen: { x: 0.50, y: 0.80 },
    playground: { x: 0.46, y: 0.46 },
    nightforest: { x: 0.50, y: 0.66 },
    morningdew: { x: 0.50, y: 0.58 }
  };

  var el = null, sceneA = null, sceneB = null, canvas = null, ctx = null;
  var visible = true, reduced = false, running = false;
  var layers = null, playing = false;
  var mainLayer = 'rain', mainScene = 'rain';
  var fxMap = {};
  var fxList = [];
  var activeSlot = 'A', shownScene = 'rain', wantScene = 'rain';
  var loaded = {};
  var waiters = {};
  var W = 0, H = 0, DPR = 1, anchors = {};
  var raf = 0, lastT = 0, frameCount = 0;
  var flashCount = 0, lastFlash = 0, nextFlashAt = 0, stormFirst = true, bolt = [];
  var shootStart = 0, shootNext = 0, shootXY = null;
  var pools = {};
  var sprites = {};

  function rr(a, b) { return a + Math.random() * (b - a); }
  function clamp(n, a, b) { return n < a ? a : n > b ? b : n; }

  /* ── 좌표: background-size:cover / center 와 같은 매핑 ── */
  function mapPoint(ix, iy) {
    var scale = Math.max(W / IMG_W, H / IMG_H);
    var dw = IMG_W * scale, dh = IMG_H * scale;
    var ox = (W - dw) / 2, oy = (H - dh) / 2;
    return { x: ox + ix * dw, y: oy + iy * dh };
  }
  function computeAnchors() {
    anchors = {};
    SCENE_IDS.forEach(function (id) {
      var a = ANCHORS[id];
      var p = mapPoint(a.x, a.y);
      var o = { x: p.x, y: p.y };
      if (a.x0 != null) {
        var p0 = mapPoint(a.x0, a.y0), p1 = mapPoint(a.x1, a.y1);
        o.box = { x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y };
      }
      anchors[id] = o;
    });
  }

  /* ── 파티클 스프라이트(매 프레임 그라데이션 생성 대신 미리 그려 둔 원형 빛) ── */
  function makeGlowSprite(rgb, size) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d');
    var half = size / 2;
    var g = x.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, 'rgba(' + rgb + ',1)');
    g.addColorStop(0.32, 'rgba(' + rgb + ',0.48)');
    g.addColorStop(0.68, 'rgba(' + rgb + ',0.14)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
    return c;
  }

  /* ── 장면 이미지 미리 불러오기 + 크로스페이드 ── */
  function ensureScene(id, cb) {
    if (loaded[id] === true) { if (cb) cb(true); return; }
    if (loaded[id] === 'error') { if (cb) cb(false); return; }
    if (waiters[id]) { if (cb) waiters[id].push(cb); return; }
    waiters[id] = cb ? [cb] : [];
    var im = new Image();
    im.onload = function () {
      loaded[id] = true;
      var ws = waiters[id] || []; delete waiters[id];
      ws.forEach(function (f) { if (f) f(true); });
    };
    im.onerror = function () {
      loaded[id] = 'error';
      var ws = waiters[id] || []; delete waiters[id];
      ws.forEach(function (f) { if (f) f(false); });
    };
    im.src = SCENE_URL[id];
  }

  function applyScene(id) {
    var incoming = activeSlot === 'A' ? sceneB : sceneA;
    var outgoing = activeSlot === 'A' ? sceneA : sceneB;
    if (!incoming || !outgoing) return;
    incoming.style.backgroundImage = 'url("' + SCENE_URL[id] + '")';
    void incoming.offsetWidth; /* 리플로우 후 전환 */
    incoming.classList.add('is-active');
    outgoing.classList.remove('is-active');
    activeSlot = activeSlot === 'A' ? 'B' : 'A';
    shownScene = id;
    if (el) el.setAttribute('data-shown', id);
  }

  function showScene(id) {
    wantScene = id;
    if (shownScene === id) return;
    ensureScene(id, function (ok) {
      if (!ok || wantScene !== id || shownScene === id) return;
      applyScene(id);
    });
  }

  /* ── 파티클 풀 ── */
  function initRainPool() {
    var s = [], d = [], i;
    for (i = 0; i < 150; i++) s.push({ x: rr(-0.15, 1.15) * W, y: rr(-H, H), len: rr(16, 44), sp: rr(620, 1020), lw: rr(0.8, 1.6), a: rr(0.12, 0.30) });
    for (i = 0; i < 24; i++) d.push({ x: rr(0, W), y: rr(0, H * 0.86), r: rr(1.2, 3.0), vy: rr(3, 16), ph: rr(0, 6.28) });
    return { streaks: s, drops: d };
  }
  function initStormPool() {
    var s = [], i;
    for (i = 0; i < 190; i++) s.push({ x: rr(-0.2, 1.2) * W, y: rr(-H, H), len: rr(26, 64), sp: rr(880, 1380), lw: rr(0.9, 1.8), a: rr(0.10, 0.24) });
    return { streaks: s };
  }
  function initEmbersPool() {
    var a = (mainScene === 'snow' && anchors.snow) ? anchors.snow : (anchors.fire || { x: W * 0.6, y: H * 0.66 });
    var list = [], i;
    for (i = 0; i < 64; i++) {
      var life = rr(3.2, 8.5);
      list.push({ x: a.x + rr(-0.10, 0.10) * W, y: a.y + rr(-0.02, 0.07) * H, vx: rr(-14, 14), vy: -rr(18, 70), r: rr(1.4, 3.2), ph: rr(0, 6.28), age: rr(0, life), life: life });
    }
    return { list: list };
  }
  function initShimmerPool() {
    var list = [], i;
    for (i = 0; i < 80; i++) {
      var u = Math.pow(Math.random(), 1.25);
      list.push({ u: u, off: rr(-1, 1), len: rr(5, 16) * (0.6 + u), sp: rr(1.2, 3.2), ph: rr(0, 6.28), a: rr(0.35, 0.95), w: rr(1, 2.2) });
    }
    return { list: list };
  }
  function initLeavesPool() {
    var leaves = [], motes = [], i;
    for (i = 0; i < 20; i++) leaves.push({ x: rr(0, W), y: rr(0.05, 0.95) * H, vx: rr(26, 78), size: rr(7, 15), rot: rr(0, 6.28), vr: rr(-1.2, 1.2), ph: rr(0, 6.28), dark: Math.random() < 0.55, a: rr(0.24, 0.5) });
    for (i = 0; i < 32; i++) motes.push({ x: rr(0, W), y: rr(0, H), vx: rr(6, 26), vy: rr(-18, -4), r: rr(1.2, 3.2), ph: rr(0, 6.28), sp: rr(0.5, 1.4) });
    return { leaves: leaves, motes: motes };
  }
  function initSteamPool() { return {}; }
  function initFirefliesPool() {
    var list = [], i;
    for (i = 0; i < 50; i++) list.push({ x: rr(-0.42, 0.42) * W, y: rr(-0.40, 0.10) * H, ax: rr(18, 55), ay: rr(10, 32), sp: rr(0.25, 0.7), ph: rr(0, 6.28), bph: rr(0, 6.28), bsp: rr(0.7, 1.6), r: rr(1.3, 2.5) });
    return { list: list };
  }
  function initStarsPool() {
    var stars = [], i;
    for (i = 0; i < 110; i++) stars.push({ x: rr(0, W), y: rr(0, H * 0.78), r: rr(0.6, 1.8), ph: rr(0, 6.28), sp: rr(0.6, 2.2), a: rr(0.35, 0.95) });
    return { stars: stars };
  }
  /* 9. 열차 — 창밖으로 스쳐 지나가는 황금빛 가로등 보케 */
  function initBokehPool() {
    var list = [], tints = [0, 0, 1, 1, 2], i;
    for (i = 0; i < 18; i++) list.push({ u: Math.random(), v: rr(0.06, 0.94), sp: rr(0.045, 0.16), r: rr(12, 42), a: rr(0.34, 0.82), tint: tints[Math.floor(rr(0, tints.length))], ph: rr(0, 6.28), pulse: rr(0.6, 1.9) });
    return { list: list };
  }
  /* 10. 눈 — 천천히 흔들리며 내리는 눈송이 (60fps) */
  function initSnowfallPool() {
    var list = [], i;
    for (i = 0; i < 130; i++) list.push({ x: rr(0, W), y: rr(0, H), r: rr(0.9, 3.4), sp: rr(20, 58), drift: rr(-10, 10), swing: rr(6, 22), sw: rr(0.35, 1.05), ph: rr(0, 6.28), a: rr(0.3, 0.9) });
    return { list: list };
  }
  /* 11. 온천 — 5줄기로 피어오르는 수증기 (drawVapor가 anchors.onsen 사용) */
  function initVaporPool() { return {}; }
  /* 도서관 — 따뜻한 스탠드 불빛 속을 떠다니는 먼지·빛 입자 */
  function initDustPool() {
    var list = [], i;
    for (i = 0; i < 64; i++) list.push({ x: rr(0.06, 0.94) * W, y: rr(0.08, 0.9) * H, r: rr(1.1, 3.0), vx: rr(-7, 7), vy: rr(-6, 6), ph: rr(0, 6.28), tw: rr(0.4, 1.15), a: rr(0.24, 0.7) });
    return { list: list };
  }
  /* 창가 햇살 — 햇빛 속을 천천히 떠도는 황금빛 먼지·꽃가루 */
  function initSunmotesPool() {
    var list = [], i;
    for (i = 0; i < 46; i++) list.push({ x: rr(0.04, 0.96) * W, y: rr(0.06, 0.94) * H, r: rr(1.1, 3.0), vx: rr(-6, 6), vy: rr(-10, -1.5), ph: rr(0, 6.28), tw: rr(0.5, 1.4), a: rr(0.25, 0.78) });
    return { list: list };
  }
  /* 깊은 밤 숲 — 나무 사이로 천천히 흐르는 얇은 달빛 안개 띠 */
  function initMoonfogPool() {
    var bands = [], i;
    for (i = 0; i < 6; i++) bands.push({ x: rr(-0.3, 1.3) * W, y: rr(0.44, 0.84) * H, w: rr(1.7, 2.9), h: rr(26, 62), vx: rr(-9, 9), ph: rr(0, 6.28), sp: rr(0.12, 0.3), a: rr(0.070, 0.13) });
    return { bands: bands };
  }
  /* 아침 이슬 — 이슬방울 반짝임 + 가끔 떨어지는 물방울 + 옅은 새벽 물안개 */
  function initDewglintPool() {
    var glints = [], drops = [], i;
    for (i = 0; i < 36; i++) glints.push({ x: rr(0.04, 0.96) * W, y: rr(0.16, 0.94) * H, r: rr(1.8, 4.6), sp: rr(0.55, 1.5), ph: rr(0, 6.28), a: rr(0.45, 0.95) });
    for (i = 0; i < 8; i++) drops.push({ x: rr(0.08, 0.92) * W, y0: rr(0.25, 0.68) * H, period: rr(3.6, 7.5), ph: rr(0, 6.28), len: rr(10, 24), sp: rr(220, 340) });
    return { glints: glints, drops: drops };
  }
  var POOL_INIT = {
    rain: initRainPool, storm: initStormPool, embers: initEmbersPool, shimmer: initShimmerPool,
    leaves: initLeavesPool, steam: initSteamPool, fireflies: initFirefliesPool, stars: initStarsPool,
    bokeh: initBokehPool, snowfall: initSnowfallPool, vapor: initVaporPool, dust: initDustPool,
    sunmotes: initSunmotesPool, moonfog: initMoonfogPool, dewglint: initDewglintPool
  };
  function needPool(type) {
    if (!pools[type] && POOL_INIT[type]) pools[type] = POOL_INIT[type]();
    return pools[type];
  }

  /* ── 효과 1: 빗소리 — 사선 빗줄기 + 유리창 물방울 ── */
  function drawRain(t, dt, I) {
    var P = needPool('rain'), i;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    var n = Math.max(1, Math.round(P.streaks.length * (0.35 + 0.65 * I)));
    for (i = 0; i < n; i++) {
      var s = P.streaks[i];
      var vy = s.sp * (0.65 + 0.5 * I);
      s.y += vy * dt;
      s.x -= vy * 0.17 * dt;
      if (s.y > H + s.len) { s.y = -s.len - rr(0, 60); s.x = rr(-0.1, 1.2) * W; }
      if (s.x < -50) s.x += W + 100;
      ctx.strokeStyle = 'rgba(186,212,255,' + clamp(s.a * (0.55 + 0.45 * I), 0, 1).toFixed(3) + ')';
      ctx.lineWidth = s.lw;
      ctx.beginPath();
      ctx.moveTo(s.x + s.len * 0.17, s.y - s.len);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    for (i = 0; i < P.drops.length; i++) {
      var d = P.drops[i];
      d.y += d.vy * dt * (0.5 + I);
      if (d.y > H * 0.95) { d.y = rr(0, H * 0.2); d.x = rr(0, W); }
      var a = Math.max(0, (0.12 + 0.10 * Math.sin(t * 0.9 + d.ph)) * (0.5 + 0.5 * I));
      ctx.fillStyle = 'rgba(205,225,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.85).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.35, 0, 6.2832); ctx.fill();
    }
  }

  /* ── 효과 2: 천둥 — 거센 빗줄기 + 간헐적 번개 플래시 ── */
  function flashAlpha(now) {
    if (!lastFlash) return 0;
    var d = now - lastFlash;
    if (d < 0 || d > 1500) return 0;
    var a = Math.exp(-d / 150) * 0.8;
    var d2 = d - 160;
    if (d2 > 0) a += Math.exp(-d2 / 300) * 0.5;
    return Math.min(1, a);
  }
  function makeBolt() {
    var a = anchors.thunder || { x: W * 0.6, y: H * 0.62 };
    var pts = [], i, steps = 9;
    var x0 = a.x + rr(-0.07, 0.07) * W;
    var yEnd = a.y + 24;
    for (i = 0; i <= steps; i++) {
      var k = i / steps;
      pts.push({ x: x0 + rr(-0.035, 0.035) * W * (1 - k * 0.4) + (a.x - x0) * k, y: -10 + (yEnd + 10) * k });
    }
    return pts;
  }
  function drawStorm(t, dt, I) {
    var P = needPool('storm'), i;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    var n = Math.max(1, Math.round(P.streaks.length * (0.35 + 0.65 * I)));
    for (i = 0; i < n; i++) {
      var s = P.streaks[i];
      var vy = s.sp * (0.7 + 0.4 * I);
      s.y += vy * dt;
      s.x -= vy * 0.21 * dt;
      if (s.y > H + s.len) { s.y = -s.len - rr(0, 80); s.x = rr(-0.1, 1.25) * W; }
      if (s.x < -60) s.x += W + 120;
      ctx.strokeStyle = 'rgba(178,204,244,' + clamp(s.a * (0.5 + 0.5 * I), 0, 1).toFixed(3) + ')';
      ctx.lineWidth = s.lw;
      ctx.beginPath();
      ctx.moveTo(s.x + s.len * 0.21, s.y - s.len);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    var now = t * 1000;
    if (now >= nextFlashAt) {
      lastFlash = now;
      flashCount++;
      bolt = makeBolt();
      nextFlashAt = now + rr(5200, 11500);
      if (el) el.setAttribute('data-flash', String(flashCount));
    }
    var fa = flashAlpha(now);
    if (fa > 0.004) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(160,196,255,' + (fa * 0.24 * (0.45 + 0.55 * I)).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      if (bolt.length && fa > 0.12) {
        ctx.strokeStyle = 'rgba(216,233,255,' + clamp(fa * 0.85, 0, 1).toFixed(3) + ')';
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(150,190,255,.9)';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        for (i = 0; i < bolt.length; i++) {
          if (i === 0) ctx.moveTo(bolt[i].x, bolt[i].y); else ctx.lineTo(bolt[i].x, bolt[i].y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }

  /* ── 효과 3: 장작불 — 흔들리는 주황 불빛 + 위로 날아오르는 불티 ── */
  function drawEmbers(t, dt, I) {
    var a = (mainScene === 'snow' && anchors.snow) ? anchors.snow : (anchors.fire || { x: W * 0.6, y: H * 0.66 });
    var glow = Math.max(0, (0.06 + 0.028 * Math.sin(t * 2.3) + 0.018 * Math.sin(t * 5.1 + 1)) * (0.5 + 0.5 * I));
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(a.x, a.y + H * 0.06, 10, a.x, a.y + H * 0.06, W * 0.85);
    g.addColorStop(0, 'rgba(255,140,50,' + glow.toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(255,110,40,' + (glow * 0.42).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var P = needPool('embers'), i;
    var sp = sprites.ember;
    var n = Math.max(1, Math.round(P.list.length * (0.4 + 0.6 * I)));
    for (i = 0; i < n; i++) {
      var p = P.list[i];
      p.age += dt;
      if (p.age >= p.life) {
        var life = rr(3.2, 8.5);
        p.life = life; p.age = 0;
        p.x = a.x + rr(-0.10, 0.10) * W; p.y = a.y + rr(-0.01, 0.07) * H;
        p.vx = rr(-14, 14); p.vy = -rr(18, 70); p.r = rr(1.4, 3.2); p.ph = rr(0, 6.28);
      }
      var k = p.age / p.life;
      p.x += (p.vx + Math.sin(t * 1.7 + p.ph) * 18) * dt;
      p.y += p.vy * dt * (1.15 - k * 0.4);
      var alpha = Math.pow(1 - k, 1.2) * (0.6 + 0.4 * Math.sin(t * 11 + p.ph)) * (0.4 + 0.6 * I);
      if (alpha <= 0.01) continue;
      var r = p.r * 4.6;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(sp, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ── 효과 4: 파도 — 달빛 윤슬이 일렁이는 수면 ── */
  function drawShimmer(t, dt, I) {
    var a = anchors.wave || { x: W * 0.51, y: H * 0.44 };
    var bottom = mapPoint(0.51, 0.95).y;
    var midY = (a.y + bottom) / 2;
    var spanH = Math.max(80, bottom - a.y);
    ctx.globalCompositeOperation = 'lighter';
    var breathe = 0.05 + 0.025 * Math.sin(t * 0.5);
    ctx.save();
    ctx.translate(a.x, midY);
    ctx.scale(0.55, 1);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, spanH * 0.8);
    g.addColorStop(0, 'rgba(170,200,255,' + Math.max(0, breathe * (0.5 + 0.5 * I)).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(170,200,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W * 2, -spanH, W * 4, spanH * 2);
    ctx.restore();

    var P = needPool('shimmer'), i;
    ctx.lineCap = 'round';
    for (i = 0; i < P.list.length; i++) {
      var d = P.list[i];
      var flick = Math.pow(0.5 + 0.5 * Math.sin(t * d.sp + d.ph), 3);
      var alpha = clamp(d.a * (0.22 + 0.78 * flick) * (0.45 + 0.55 * I), 0, 1);
      if (alpha < 0.02) continue;
      var y = a.y + d.u * spanH + Math.sin(t * 0.9 + d.ph) * 2.2;
      var halfw = (0.03 + 0.30 * d.u) * W;
      var x = a.x + d.off * halfw;
      var len = d.len * (0.7 + 0.6 * flick);
      ctx.strokeStyle = 'rgba(214,232,255,' + alpha.toFixed(3) + ')';
      ctx.lineWidth = d.w;
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  /* ── 효과 5: 숲바람 — 흔들리는 나뭇잎 실루엣 + 떠다니는 빛 입자 ── */
  function drawLeaves(t, dt, I) {
    var a = anchors.wind || { x: W * 0.46, y: H * 0.32 };
    ctx.globalCompositeOperation = 'lighter';
    var beamA = Math.max(0, (0.045 + 0.02 * Math.sin(t * 0.4)) * (0.45 + 0.55 * I));
    var g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, W * 0.75);
    g.addColorStop(0, 'rgba(255,244,196,' + beamA.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,244,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var P = needPool('leaves'), i;
    var msp = sprites.mote;
    for (i = 0; i < P.motes.length; i++) {
      var m = P.motes[i];
      m.x += (m.vx + Math.sin(t * 0.6 + m.ph) * 10) * dt;
      m.y += m.vy * dt;
      if (m.x > W + 10) m.x = -10;
      if (m.y < -10) { m.y = H + 10; m.x = rr(0, W); }
      var ma = Math.pow(0.5 + 0.5 * Math.sin(t * m.sp + m.ph), 2) * 0.55 * (0.4 + 0.6 * I);
      if (ma < 0.02) continue;
      var mr = m.r * 3;
      ctx.globalAlpha = clamp(ma, 0, 1);
      ctx.drawImage(msp, m.x - mr, m.y - mr, mr * 2, mr * 2);
    }
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < P.leaves.length; i++) {
      var lf = P.leaves[i];
      lf.x += lf.vx * dt * (0.6 + 0.4 * I);
      lf.y += Math.sin(t * 0.9 + lf.ph) * 18 * dt + 6 * dt;
      lf.rot += lf.vr * dt;
      if (lf.x > W + 28) { lf.x = -28; lf.y = rr(0.05, 0.95) * H; }
      if (lf.y > H + 20) lf.y = -10;
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, lf.size, 0, 6.2832);
      ctx.fillStyle = lf.dark
        ? 'rgba(12,42,32,' + clamp(lf.a * (0.5 + 0.5 * I), 0, 1).toFixed(3) + ')'
        : 'rgba(156,208,144,' + clamp(lf.a * 0.8 * (0.5 + 0.5 * I), 0, 1).toFixed(3) + ')';
      ctx.fill();
      ctx.restore();
    }
  }

  /* ── 효과 6: 카페 — 머그컵 위로 피어오르는 커피 김 + 은은한 조명 일렁임 ── */
  function drawSteam(t, dt, I) {
    var a = anchors.cafe || { x: W * 0.66, y: H * 0.65 };
    var lp = mapPoint(0.86, 0.50);
    ctx.globalCompositeOperation = 'lighter';
    var la = Math.max(0, (0.055 + 0.024 * Math.sin(t * 0.8)) * (0.45 + 0.55 * I));
    var lg = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, W * 0.44);
    lg.addColorStop(0, 'rgba(255,190,110,' + la.toFixed(3) + ')');
    lg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);

    var sp = sprites.steam;
    var rise = H * 0.30;
    var sx = a.x, sy = a.y;
    for (var s = 0; s < 4; s++) {
      for (var i = 0; i < 15; i++) {
        var prog = (t * 0.10 + i / 15 + s * 0.23) % 1;
        var y = sy - prog * rise;
        var amp = 5 + prog * 20;
        var x = sx + (s - 1.5) * 5 + Math.sin(prog * 5.2 + t * 0.75 + s * 1.9) * amp;
        var r = 5 + prog * 22;
        var al = Math.sin(prog * Math.PI) * 0.10 * (0.6 + 0.4 * Math.sin(t * 0.6 + s)) * (0.45 + 0.55 * I);
        if (al <= 0.004) continue;
        ctx.globalAlpha = clamp(al, 0, 1);
        ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ── 효과 7: 밤벌레 — 천천히 깜빡이며 날아다니는 반딧불이 (흐름 세기에 따라 개수 증가) ── */
  function drawFireflies(t, dt, I) {
    var a = (mainScene === 'nightforest' && anchors.nightforest) ? anchors.nightforest : (anchors.night || { x: W * 0.52, y: H * 0.76 });
    var P = needPool('fireflies'), i;
    var sp = sprites.firefly;
    var n = Math.max(1, Math.round(P.list.length * (0.42 + 0.58 * I)));
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      var f = P.list[i];
      var x = a.x + f.x + Math.sin(t * f.sp + f.ph) * f.ax;
      var y = a.y + f.y + Math.cos(t * f.sp * 0.8 + f.ph) * f.ay;
      var blink = Math.pow(Math.max(0, Math.sin(t * f.bsp + f.bph)), 3);
      if (blink < 0.02) continue;
      var alpha = blink * (0.5 + 0.5 * I);
      var r = f.r * 6.5;
      ctx.globalAlpha = clamp(alpha * 0.85, 0, 1);
      ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
      var cr = f.r * 1.8;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(sp, x - cr, y - cr, cr * 2, cr * 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ── 효과 8: 핑크노이즈 / 수면 — 느리게 숨 쉬는 오로라·별빛 + 별똥별 ── */
  function drawStars(t, dt, I) {
    var blobs = [[0.28, 0.26, '64,220,190', 0.9], [0.72, 0.38, '150,120,255', 0.8], [0.5, 0.14, '255,130,200', 0.6]];
    ctx.globalCompositeOperation = 'lighter';
    for (var b = 0; b < blobs.length; b++) {
      var bb = blobs[b];
      var p = mapPoint(bb[0], bb[1]);
      var rad = W * 0.78;
      var al = Math.max(0, (0.045 + 0.03 * Math.sin(t * 0.22 + b * 2.1)) * (0.45 + 0.55 * I));
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
      g.addColorStop(0, 'rgba(' + bb[2] + ',' + (al * bb[3]).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + bb[2] + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    var P = needPool('stars'), i;
    var sp = sprites.star;
    for (i = 0; i < P.stars.length; i++) {
      var s = P.stars[i];
      var tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * s.sp + s.ph), 2);
      ctx.globalAlpha = clamp(s.a * tw * (0.45 + 0.55 * I), 0, 1);
      var r = s.r * 3.2;
      ctx.drawImage(sp, s.x - r, s.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    var now = t * 1000;
    if (shootNext === 0) shootNext = now + rr(4500, 9000);
    if (now >= shootNext) {
      shootStart = now;
      shootNext = now + rr(8000, 15000);
      shootXY = { x: rr(0.15, 0.75) * W, y: rr(0.05, 0.3) * H };
    }
    if (shootStart) {
      var k = (now - shootStart) / 700;
      if (k >= 1) {
        shootStart = 0;
      } else {
        var x0 = shootXY.x + k * 0.35 * W, y0 = shootXY.y + k * 0.2 * H;
        var x1 = x0 - 0.09 * W, y1 = y0 - 0.05 * H;
        var ga = Math.sin(k * Math.PI) * 0.8 * (0.4 + 0.6 * I);
        var grd = ctx.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, 'rgba(255,255,255,' + clamp(ga, 0, 1).toFixed(3) + ')');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grd;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }
  }

  /* ── 효과 9: 심야 기차 — 창밖으로 스쳐 지나가는 황금빛 가로등 보케 (창문 안쪽으로 클리핑) ── */
  function drawBokeh(t, dt, I) {
    var a = anchors.train || {};
    var box = a.box || { x0: W * 0.3, y0: H * 0.22, x1: W * 0.92, y1: H * 0.8 };
    var bw = Math.max(10, box.x1 - box.x0), bh = Math.max(10, box.y1 - box.y0);
    var P = needPool('bokeh'), i;
    var spritesList = sprites.bokeh || [];
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x0, box.y0, bw, bh);
    ctx.clip();
    for (i = 0; i < P.list.length; i++) {
      var b = P.list[i];
      b.u -= b.sp * dt * (0.55 + 0.75 * I);
      if (b.u < -0.18) { b.u += 1.36; b.v = rr(0.06, 0.94); b.r = rr(12, 42); b.a = rr(0.34, 0.82); }
      var x = box.x0 - bw * 0.12 + b.u * bw * 1.24;
      var y = box.y0 + b.v * bh;
      var pulse = 0.72 + 0.28 * Math.sin(t * b.pulse + b.ph);
      var al = clamp(b.a * pulse * (0.45 + 0.55 * I), 0, 1);
      var sp = spritesList[b.tint % Math.max(1, spritesList.length)];
      if (!sp) continue;
      var rx = b.r * 1.7, ry = b.r * (0.78 + 0.1 * Math.sin(t * 0.8 + b.ph));
      ctx.globalAlpha = al;
      ctx.drawImage(sp, x - rx, y - ry, rx * 2, ry * 2);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ── 효과 10: 눈 — 천천히 흔들리며 내리는 눈송이 (60fps) ── */
  function drawSnowfall(t, dt, I) {
    var P = needPool('snowfall'), i;
    var sp = sprites.snowflake;
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < P.list.length; i++) {
      var f = P.list[i];
      f.y += f.sp * dt * (0.55 + 0.5 * I);
      f.x += (f.drift + Math.sin(t * f.sw + f.ph) * f.swing) * dt;
      if (f.y > H + 8) { f.y = -8; f.x = rr(0, W); }
      if (f.x < -10) f.x += W + 20; else if (f.x > W + 10) f.x -= W + 20;
      var tw = 0.72 + 0.28 * Math.sin(t * 1.3 + f.ph);
      var al = clamp(f.a * tw * (0.4 + 0.6 * I), 0, 1);
      if (f.r > 2.2) {
        var r = f.r * 2.4;
        ctx.globalAlpha = al * 0.85;
        ctx.drawImage(sp, f.x - r, f.y - r, r * 2, r * 2);
        ctx.globalAlpha = al;
        ctx.fillStyle = 'rgba(240,246,255,1)';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.55, 0, 6.2832); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(232,240,255,' + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ── 효과 11: 온천 — 물 위로 피어오르는 수증기 ── */
  function drawVapor(t, dt, I) {
    var a = anchors.onsen || { x: W * 0.5, y: H * 0.78 };
    var sp = sprites.steam;
    ctx.globalCompositeOperation = 'lighter';
    var cols = 5;
    for (var s = 0; s < cols; s++) {
      for (var i = 0; i < 11; i++) {
        var prog = (t * 0.052 + i / 11 + s * 0.21) % 1;
        var baseX = a.x + (s - (cols - 1) / 2) * (W * 0.155);
        var y = a.y + 8 - prog * H * 0.52;
        var amp = 10 + prog * 30;
        var x = baseX + Math.sin(prog * 4.4 + t * 0.45 + s * 1.7) * amp;
        var r = 28 + prog * 76;
        var al = Math.sin(prog * Math.PI) * 0.115 * (0.65 + 0.35 * Math.sin(t * 0.4 + s * 1.3)) * (0.45 + 0.55 * I);
        if (al <= 0.003) continue;
        ctx.globalAlpha = clamp(al, 0, 1);
        ctx.drawImage(sp, x - r, y - r, r * 2, r * 1.1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ── 도서관 — 따뜻한 스탠드 불빛 속을 떠다니는 먼지·빛 입자 ── */
  function drawDust(t, dt, I) {
    var lp = mapPoint(0.80, 0.52);
    ctx.globalCompositeOperation = 'lighter';
    var la = Math.max(0, (0.10 + 0.035 * Math.sin(t * 0.5)) * (0.45 + 0.55 * I));
    var lg = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, W * 0.62);
    lg.addColorStop(0, 'rgba(255,196,120,' + la.toFixed(3) + ')');
    lg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    var P = needPool('dust'), i, sp = sprites.dustMote;
    for (i = 0; i < P.list.length; i++) {
      var d = P.list[i];
      d.x += (d.vx + Math.sin(t * 0.45 + d.ph) * 5) * dt;
      d.y += (d.vy + Math.cos(t * 0.37 + d.ph) * 4) * dt;
      if (d.x < -8) d.x = W + 8; else if (d.x > W + 8) d.x = -8;
      if (d.y < -8) d.y = H + 8; else if (d.y > H + 8) d.y = -8;
      var tw = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * d.tw + d.ph), 2);
      var al = clamp(d.a * tw * (0.45 + 0.55 * I), 0, 1);
      if (al < 0.02) continue;
      var r = d.r * 3.8;
      ctx.globalAlpha = al;
      ctx.drawImage(sp, d.x - r, d.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ── 창가 햇살(sunmotes) — 은은한 빛줄기 호흡 + 황금빛 먼지·꽃가루 ── */
  function drawSunmotes(t, dt, I) {
    var a = anchors.playground || { x: W * 0.46, y: H * 0.46 };
    var top = mapPoint(0.46, 0.28);
    var bot = mapPoint(0.30, 1.00);
    ctx.globalCompositeOperation = 'lighter';
    /* 창가 햇살 글로우 호흡 */
    var gl = Math.max(0, (0.085 + 0.03 * Math.sin(t * 0.31)) * (0.45 + 0.55 * I));
    var g = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, W * 0.78);
    g.addColorStop(0, 'rgba(255,222,150,' + gl.toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(255,206,120,' + (gl * 0.4).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    /* 사선 빛줄기 3겹 */
    for (var s = -1; s <= 1; s++) {
      var sa = Math.max(0, (0.038 + 0.016 * Math.sin(t * 0.37 + s * 0.9)) * (0.45 + 0.55 * I));
      var x0 = top.x + s * W * 0.09 - W * 0.05, y0 = top.y;
      var x1 = top.x + s * W * 0.13 + W * 0.05, y1 = top.y;
      var x2 = bot.x + s * W * 0.22 + W * 0.15, y2 = bot.y;
      var x3 = bot.x + s * W * 0.22 - W * 0.16, y3 = bot.y;
      var lg = ctx.createLinearGradient(x0, y0, (x2 + x3) / 2, y2);
      lg.addColorStop(0, 'rgba(255,224,156,' + sa.toFixed(3) + ')');
      lg.addColorStop(0.55, 'rgba(255,210,130,' + (sa * 0.55).toFixed(3) + ')');
      lg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
      ctx.closePath(); ctx.fill();
    }
    /* 떠도는 황금빛 먼지·꽃가루 */
    var P = needPool('sunmotes'), i, sp = sprites.sunMote;
    for (i = 0; i < P.list.length; i++) {
      var p = P.list[i];
      p.x += (p.vx + Math.sin(t * 0.52 + p.ph) * 9) * dt;
      p.y += (p.vy + Math.cos(t * 0.41 + p.ph) * 3.5) * dt;
      if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
      if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
      var tw = 0.30 + 0.70 * Math.pow(0.5 + 0.5 * Math.sin(t * p.tw + p.ph), 2);
      var al = clamp(p.a * tw * (0.45 + 0.55 * I), 0, 1);
      if (al < 0.02) continue;
      var r = p.r * 5.0;
      ctx.globalAlpha = al;
      ctx.drawImage(sp, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ── 달빛 안개(moonfog) — 숲 사이로 천천히 흐르는 푸른 달빛 안개 띠 ── */
  function drawMoonfog(t, dt, I) {
    var moon = mapPoint(0.62, 0.22);
    ctx.globalCompositeOperation = 'lighter';
    var gl = Math.max(0, (0.06 + 0.024 * Math.sin(t * 0.27)) * (0.45 + 0.55 * I));
    var g = ctx.createRadialGradient(moon.x, moon.y, 0, moon.x, moon.y, W * 0.86);
    g.addColorStop(0, 'rgba(170,205,255,' + gl.toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(120,165,235,' + (gl * 0.4).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(100,150,230,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var P = needPool('moonfog'), i;
    for (i = 0; i < P.bands.length; i++) {
      var b = P.bands[i];
      b.x += b.vx * dt;
      if (b.x > W * 1.5) b.x = -W * 0.4; else if (b.x < -W * 0.4) b.x = W * 1.5;
      var cx = b.x + Math.sin(t * 0.16 + b.ph) * W * 0.08;
      var cy = b.y + Math.sin(t * 0.21 + b.ph) * 7;
      var al = clamp(b.a * (0.62 + 0.38 * Math.sin(t * b.sp + b.ph)) * (0.45 + 0.55 * I), 0, 1);
      if (al < 0.004) continue;
      var R = b.h * 2.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(b.w, 1);
      var fg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      fg.addColorStop(0, 'rgba(185,214,255,' + al.toFixed(3) + ')');
      fg.addColorStop(0.42, 'rgba(165,200,255,' + (al * 0.5).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(150,190,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
    }
  }

  /* ── 아침 이슬(dewglint) — 새벽 물안개 + 이슬 반짝임 + 가끔 떨어지는 물방울 ── */
  function drawDewglint(t, dt, I) {
    var sun = mapPoint(0.80, 0.12);
    ctx.globalCompositeOperation = 'lighter';
    var gl = Math.max(0, (0.11 + 0.04 * Math.sin(t * 0.38)) * (0.45 + 0.55 * I));
    var g = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, W * 0.95);
    g.addColorStop(0, 'rgba(255,230,200,' + gl.toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(255,220,190,' + (gl * 0.38).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,214,186,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 새벽 물안개 3겹 */
    for (var m = 0; m < 3; m++) {
      var cx = W * (0.5 + 0.24 * Math.sin(t * 0.09 + m * 2.1));
      var cy = H * (0.60 + m * 0.115) + Math.sin(t * 0.17 + m * 1.3) * 8;
      var R = H * (0.085 + 0.012 * m);
      var ma = Math.max(0, (0.05 + 0.02 * Math.sin(t * 0.23 + m * 1.7)) * (0.45 + 0.55 * I));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(4.4, 1);
      var mg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      mg.addColorStop(0, 'rgba(240,246,232,' + ma.toFixed(3) + ')');
      mg.addColorStop(0.5, 'rgba(236,244,226,' + (ma * 0.45).toFixed(3) + ')');
      mg.addColorStop(1, 'rgba(232,242,222,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
    }

    var P = needPool('dewglint'), i, sp = sprites.dewGlint;
    /* 이슬방울 반짝임 */
    for (i = 0; i < P.glints.length; i++) {
      var d = P.glints[i];
      var spark = Math.pow(Math.max(0, Math.sin(t * d.sp + d.ph)), 6);
      if (spark < 0.03) continue;
      var al = clamp(d.a * spark * (0.45 + 0.55 * I), 0, 1);
      var r = d.r * (1.4 + spark * 1.5);
      ctx.globalAlpha = al;
      ctx.drawImage(sp, d.x - r, d.y - r, r * 2, r * 2);
      if (spark > 0.55) {
        ctx.globalAlpha = al * 0.6;
        ctx.strokeStyle = 'rgba(255,250,236,1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(d.x - r * 2.1, d.y); ctx.lineTo(d.x + r * 2.1, d.y);
        ctx.moveTo(d.x, d.y - r * 2.1); ctx.lineTo(d.x, d.y + r * 2.1);
        ctx.stroke();
      }
    }
    /* 가끔 떨어지는 작은 물방울 */
    ctx.globalAlpha = 1;
    for (i = 0; i < P.drops.length; i++) {
      var f = P.drops[i];
      var cyc = ((t + f.ph) % f.period) / f.period * f.period; /* 경과 초 */
      var fall = 0.55;
      if (cyc > fall) continue;
      var k = cyc / fall;
      var y = f.y0 + 0.5 * f.sp * cyc * cyc * 2.4;
      var da = Math.sin(k * Math.PI) * 0.85 * (0.45 + 0.55 * I);
      if (da < 0.03) continue;
      var tg = ctx.createLinearGradient(f.x, y - f.len, f.x, y);
      tg.addColorStop(0, 'rgba(255,252,240,0)');
      tg.addColorStop(1, 'rgba(255,252,240,' + (da * 0.7).toFixed(3) + ')');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(f.x, y - f.len * (0.5 + k * 0.7)); ctx.lineTo(f.x, y); ctx.stroke();
      ctx.globalAlpha = clamp(da, 0, 1);
      var dr = 5.5;
      ctx.drawImage(sp, f.x - dr, y - dr, dr * 2, dr * 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ── 프레임 그리기 ── */
  function draw(now, dt) {
    if (!ctx) return;
    var t = now / 1000;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (fxMap.rain) drawRain(t, dt, fxMap.rain);
    if (fxMap.storm) drawStorm(t, dt, fxMap.storm);
    if (fxMap.embers) drawEmbers(t, dt, fxMap.embers);
    if (fxMap.shimmer) drawShimmer(t, dt, fxMap.shimmer);
    if (fxMap.leaves) drawLeaves(t, dt, fxMap.leaves);
    if (fxMap.steam) drawSteam(t, dt, fxMap.steam);
    if (fxMap.fireflies) drawFireflies(t, dt, fxMap.fireflies);
    if (fxMap.stars) drawStars(t, dt, fxMap.stars);
    if (fxMap.bokeh) drawBokeh(t, dt, fxMap.bokeh);
    if (fxMap.snowfall) drawSnowfall(t, dt, fxMap.snowfall);
    if (fxMap.vapor) drawVapor(t, dt, fxMap.vapor);
    if (fxMap.dust) drawDust(t, dt, fxMap.dust);
    if (fxMap.sunmotes) drawSunmotes(t, dt, fxMap.sunmotes);
    if (fxMap.moonfog) drawMoonfog(t, dt, fxMap.moonfog);
    if (fxMap.dewglint) drawDewglint(t, dt, fxMap.dewglint);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function hasFx() {
    for (var k in fxMap) { if (fxMap[k] > 0) return true; }
    return false;
  }
  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!lastT) lastT = now;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    draw(now, dt);
    frameCount++;
  }
  function startAnim() {
    if (running) return;
    running = true;
    lastT = 0;
    raf = requestAnimationFrame(loop);
    if (el) el.setAttribute('data-anim', 'true');
  }
  function stopAnim() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (el) el.setAttribute('data-anim', 'false');
  }
  function clearCanvas() {
    if (!ctx) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    frameCount = 0;
  }
  function updateAnimState() {
    var should = visible && !reduced && hasFx() && !!ctx;
    if (should && !running) startAnim();
    else if (!should && running) { stopAnim(); clearCanvas(); }
    else if (!should && !running && frameCount) { clearCanvas(); }
    if (el) el.setAttribute('data-anim', running ? 'true' : 'false');
  }

  /* ── 표시/숨김 ── */
  function setVisible(v) {
    visible = !!v;
    if (el) el.setAttribute('data-on', visible ? 'true' : 'false');
    document.documentElement.classList.toggle('scene-on', visible);
    try { localStorage.setItem(LS_SCENE, visible ? '1' : '0'); } catch (e) { /* 무시 */ }
    updateAnimState();
    return visible;
  }
  function toggle() { return setVisible(!visible); }
  function isVisible() { return visible; }

  /* ── 상태 반영: 가장 큰 소리 = 메인 장면, 켜진 모든 소리 = 파티클 합성
     프리셋에 scene/fx 예외가 있으면 그 구성을 따른다(예: 조용한 도서관 = cafe 장면 + 먼지 입자) ── */
  function update(ls, pl, presetId) {
    if (ls) layers = ls;
    playing = !!pl;
    var best = null, bestVol = 0;
    fxMap = {};
    if (layers) {
      PRIORITY.forEach(function (k) {
        var s = layers[k];
        if (!s || !s.on) return;
        var v = clamp(Math.round(Number(s.vol) || 0), 0, 100);
        if (v <= 0) return;
        if (v > bestVol) { bestVol = v; best = k; }
        var fx = LAYER_FX[k];
        if (fx) {
          var inten = 0.25 + 0.75 * (v / 100);
          if (!fxMap[fx] || inten > fxMap[fx]) fxMap[fx] = inten;
        }
      });
    }
    var preset = null;
    if (presetId && window.SOUNDON_PRESETS) {
      for (var pi = 0; pi < window.SOUNDON_PRESETS.length; pi++) {
        if (window.SOUNDON_PRESETS[pi].id === presetId) { preset = window.SOUNDON_PRESETS[pi]; break; }
      }
    }
    if (preset && preset.fx) {
      fxMap = {};
      Object.keys(preset.fx).forEach(function (k) { fxMap[k] = clamp(Number(preset.fx[k]) || 0.6, 0, 1); });
    }
    var prevScene = mainScene;
    mainLayer = best || 'rain';
    mainScene = LAYER_SCENE[mainLayer] || 'rain';
    if (preset && preset.scene) mainScene = preset.scene;
    fxList = Object.keys(fxMap);
    if (!fxMap.storm) { nextFlashAt = 0; stormFirst = true; lastFlash = 0; bolt = []; }
    if (fxMap.storm && nextFlashAt === 0) {
      nextFlashAt = performance.now() + (stormFirst ? rr(900, 2000) : rr(3500, 8000));
      stormFirst = false;
    }
    /* 천둥 장면으로 막 넘어왔을 때는 곧 번개가 번쩍이도록 */
    if (fxMap.storm && mainScene === 'thunder' && prevScene !== 'thunder') {
      nextFlashAt = performance.now() + rr(800, 1800);
    }
    if (el) {
      el.setAttribute('data-scene', mainScene);
      el.setAttribute('data-fx', fxList.join(' '));
    }
    showScene(mainScene);
    updateAnimState();
    return mainScene;
  }

  /* ── 검증용 해시(캔버스에 실제로 그려졌는지) ── */
  function canvasProbe() {
    if (!ctx || !canvas) return { hash: 0, painted: 0 };
    try {
      var w = canvas.width, h = canvas.height;
      var d = ctx.getImageData(0, 0, w, h).data;
      var sum = 0, painted = 0;
      var step = 4 * 397;
      for (var i = 0; i < d.length; i += step) {
        if (d[i + 3] > 4) painted++;
        sum = (sum + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + d[i + 3] * 11) >>> 0;
      }
      return { hash: sum, painted: painted };
    } catch (e) { return { hash: -1, painted: -1 }; }
  }

  function debug() {
    var probe = canvasProbe();
    return {
      visible: visible, reduced: reduced, animating: running, frames: frameCount,
      main: mainLayer, scene: mainScene, shown: shownScene, want: wantScene,
      fx: fxList.slice(), fxIntensity: JSON.parse(JSON.stringify(fxMap)),
      loaded: JSON.parse(JSON.stringify(loaded)),
      slots: {
        A: !!(sceneA && sceneA.classList.contains('is-active')),
        B: !!(sceneB && sceneB.classList.contains('is-active'))
      },
      activeSlot: activeSlot,
      flashCount: flashCount, lastFlash: lastFlash,
      canvas: { w: canvas ? canvas.width : 0, h: canvas ? canvas.height : 0 },
      hash: probe.hash, painted: probe.painted
    };
  }

  /* ── 초기화 ── */
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth || 390;
    H = window.innerHeight || 844;
    if (canvas) {
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
    }
    ctx = canvas ? canvas.getContext('2d') : null;
    pools = {};
    computeAnchors();
  }

  function init() {
    el = document.getElementById('scene');
    sceneA = document.getElementById('sceneImgA');
    sceneB = document.getElementById('sceneImgB');
    canvas = document.getElementById('sceneFx');
    if (!el || !sceneA || !sceneB || !canvas) return;
    try {
      reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { reduced = false; }
    try {
      if (localStorage.getItem(LS_SCENE) === '0') visible = false;
    } catch (e) { /* 무시 */ }

    sprites.star = makeGlowSprite('255,255,255', 32);
    sprites.ember = makeGlowSprite('255,176,84', 64);
    sprites.firefly = makeGlowSprite('190,255,120', 64);
    sprites.mote = makeGlowSprite('230,255,200', 32);
    sprites.steam = makeGlowSprite('226,235,255', 96);
    sprites.snowflake = makeGlowSprite('225,236,255', 32);
    sprites.dustMote = makeGlowSprite('255,228,176', 24);
    sprites.sunMote = makeGlowSprite('255,222,150', 32);
    sprites.dewGlint = makeGlowSprite('255,248,226', 32);
    sprites.bokeh = [makeGlowSprite('255,188,92', 96), makeGlowSprite('255,150,72', 96), makeGlowSprite('255,226,156', 96)];

    resize();
    window.addEventListener('resize', function () { resize(); });

    shownScene = 'rain';
    wantScene = 'rain';
    activeSlot = 'A';
    el.setAttribute('data-scene', 'rain');
    el.setAttribute('data-shown', 'rain');
    ensureScene('rain', function (ok) {
      if (ok) {
        sceneA.style.backgroundImage = 'url("' + SCENE_URL.rain + '")';
        sceneA.classList.add('is-active');
      }
    });
    el.setAttribute('data-on', visible ? 'true' : 'false');
    document.documentElement.classList.toggle('scene-on', visible);

    /* 나머지 장면은 조금 뒤 미리 받아 둔다 */
    setTimeout(function () {
      SCENE_IDS.forEach(function (id) { if (id !== 'rain') ensureScene(id); });
    }, 900);
  }

  window.SoundONScene = {
    init: init,
    update: update,
    toggle: toggle,
    setVisible: setVisible,
    isVisible: isVisible,
    debug: debug
  };
})();
