/* 사운드ON — 앱 로직 (믹서 · 프리셋 · 수면 타이머 · 내 조합 · KO/EN/JA) */
(function () {
  'use strict';

  var LAYER_META = window.SOUNDON_LAYERS || [];
  var PRESETS = window.SOUNDON_PRESETS || [];
  var TIMERS = window.SOUNDON_TIMERS || [];
  var DICT = window.SOUNDON_TEXT || {};
  var AUDIO = window.SoundONAudio || null;
  var SCENE = window.SoundONScene || null;
  var LANGS = ['ko', 'en', 'ja'];
  var MAX_MIXES = 10;

  var LS_LANG = 'soundon_lang';
  var LS_STATE = 'soundon_v1_state';
  var LS_MIXES = 'soundon_v1_mixes';
  var SS_COVER = 'soundon_cover_seen';
  var COVER_FADE_MS = 760;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, a, b) { return n < a ? a : n > b ? b : n; }

  var KEYS = LAYER_META.map(function (l) { return l.key; });
  var META_BY_KEY = {};
  LAYER_META.forEach(function (l) { META_BY_KEY[l.key] = l; });

  var state = {
    lang: 'ko',
    layers: {},
    preset: null,
    timerMin: 0,
    timerEnd: null,
    playing: false,
    mixes: [],
    coverOpen: false
  };

  /* ── i18n ── */
  function t(key, params) {
    var d = DICT[state.lang] || DICT.ko || {};
    var s = d[key];
    if (s == null) s = (DICT.ko || {})[key];
    if (s == null) s = key;
    if (params) {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return params[k] != null ? params[k] : m;
      });
    }
    return s;
  }

  function resolveLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q) {
        q = q.toLowerCase();
        if (LANGS.indexOf(q) >= 0) return { lang: q, fromQuery: true };
      }
    } catch (e) { /* 무시 */ }
    try {
      var s = localStorage.getItem(LS_LANG);
      if (s && LANGS.indexOf(s) >= 0) return { lang: s, fromQuery: false };
    } catch (e) { /* 무시 */ }
    var nav = String(navigator.language || 'en').toLowerCase();
    if (nav.indexOf('ko') === 0) return { lang: 'ko', fromQuery: false };
    if (nav.indexOf('ja') === 0) return { lang: 'ja', fromQuery: false };
    return { lang: 'en', fromQuery: false };
  }

  function setMetaName(name, content) {
    var el = document.querySelector('meta[name="' + name + '"]');
    if (el) el.setAttribute('content', content);
  }
  function setMetaProp(prop, content) {
    var el = document.querySelector('meta[property="' + prop + '"]');
    if (el) el.setAttribute('content', content);
  }

  function applyLang(lang) {
    state.lang = lang;
    var html = document.documentElement;
    html.setAttribute('lang', lang);
    html.setAttribute('data-lang', lang);

    document.title = t('doc.title');
    setMetaName('description', t('doc.desc'));
    setMetaName('apple-mobile-web-app-title', t('meta.appleTitle'));
    setMetaProp('og:title', t('og.title'));
    setMetaProp('og:description', t('doc.desc'));

    var bn = $('#brandName');
    if (bn) bn.innerHTML = t('brand.html');
    var brand = $('#brand');
    if (brand) brand.setAttribute('aria-label', t('brand.name'));

    var lb = $('#langBtn');
    if (lb) {
      lb.textContent = lang.toUpperCase();
      lb.setAttribute('aria-label', t('lang.aria'));
      lb.title = t('lang.title');
      lb.setAttribute('data-lang', lang);
    }

    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-title]').forEach(function (el) { el.title = t(el.getAttribute('data-i18n-title')); });
    $$('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });

    renderPresets();
    renderTimers();
    renderLayers();
    renderMixes();
    updateStatus();
    updatePlayUI();
    updateTimerUI();
    updateMediaSession();
    updateSceneUI();
  }

  /* ── 풀블리드 감성 표지 ── */
  var coverTimer = null;

  function coverSeen() {
    try { return sessionStorage.getItem(SS_COVER) === '1'; } catch (e) { return false; }
  }
  function markCoverSeen() {
    try { sessionStorage.setItem(SS_COVER, '1'); } catch (e) { /* 무시 */ }
  }

  /* 표지가 떠 있는 동안 뒤 화면은 포커스·탭·스크린리더에서 막아 둔다 */
  function setBehindInert(on) {
    var app = $('#app');
    if (!app) return;
    if (on) {
      app.setAttribute('aria-hidden', 'true');
      app.setAttribute('inert', '');
      try { app.inert = true; } catch (e) { /* 무시 */ }
    } else {
      app.removeAttribute('aria-hidden');
      app.removeAttribute('inert');
      try { app.inert = false; } catch (e) { /* 무시 */ }
    }
  }

  function openCover(focusStart) {
    var cv = $('#cover');
    if (!cv) return;
    if (coverTimer) { clearTimeout(coverTimer); coverTimer = null; }
    cv.classList.remove('is-closing');
    cv.hidden = false;
    state.coverOpen = true;
    document.documentElement.classList.add('cover-open');
    setBehindInert(true);
    if (focusStart) {
      var sb = $('#coverStart');
      if (sb) { try { sb.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
    }
  }

  function hideCoverInstant() {
    var cv = $('#cover');
    if (coverTimer) { clearTimeout(coverTimer); coverTimer = null; }
    if (cv) { cv.classList.remove('is-closing'); cv.hidden = true; }
    state.coverOpen = false;
    document.documentElement.classList.remove('cover-open');
    setBehindInert(false);
  }

  /* '시작하기' · ESC → 부드러운 페이드아웃 후 기존 16모드 메인 화면 (소리는 켜지 않음) */
  function closeCover() {
    var cv = $('#cover');
    if (!cv || cv.hidden || cv.classList.contains('is-closing')) return;
    cv.classList.add('is-closing');
    state.coverOpen = false;
    markCoverSeen();
    document.documentElement.classList.remove('cover-open');
    setBehindInert(false);
    if (coverTimer) clearTimeout(coverTimer);
    coverTimer = setTimeout(function () {
      cv.hidden = true;
      cv.classList.remove('is-closing');
      coverTimer = null;
    }, COVER_FADE_MS);
    var play = $('#playBtn');
    if (play) { try { play.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
  }

  /* ── 상황별 배경 버튼 ── */
  function updateSceneUI() {
    var btn = $('#sceneBtn');
    if (!btn) return;
    var on = SCENE ? SCENE.isVisible() : false;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', t(on ? 'scene.hide' : 'scene.show'));
    btn.title = t('scene.title');
    btn.classList.toggle('is-off', !on);
  }

  function syncScene() {
    if (SCENE) SCENE.update(state.layers, state.playing, state.preset);
  }

  function setLang(next) {
    if (LANGS.indexOf(next) < 0) return;
    try { localStorage.setItem(LS_LANG, next); } catch (e) { /* 무시 */ }
    try {
      var url = new URL(location.href);
      url.searchParams.set('lang', next);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* 무시 */ }
    applyLang(next);
  }

  /* ── 저장 ── */
  function snapshotLayers() {
    var snap = {};
    KEYS.forEach(function (k) { snap[k] = { on: !!state.layers[k].on, vol: state.layers[k].vol }; });
    return snap;
  }

  function loadState() {
    KEYS.forEach(function (k) {
      state.layers[k] = { on: k === 'rain', vol: META_BY_KEY[k].defVol };
    });
    state.preset = null;
    state.timerMin = 0;
    try {
      var raw = JSON.parse(localStorage.getItem(LS_STATE) || 'null');
      if (raw && typeof raw === 'object') {
        if (raw.layers && typeof raw.layers === 'object') {
          KEYS.forEach(function (k) {
            var s = raw.layers[k];
            if (!s) return;
            state.layers[k].on = !!s.on;
            state.layers[k].vol = clamp(Math.round(Number(s.vol) || 0), 0, 100);
          });
        }
        if (typeof raw.preset === 'string' && PRESETS.some(function (p) { return p.id === raw.preset; })) {
          state.preset = raw.preset;
        }
        var tm = Number(raw.timerMin);
        if (TIMERS.indexOf(tm) >= 0) state.timerMin = tm;
      }
    } catch (e) { /* 무시 */ }
    state.timerEnd = null;
  }

  function saveState() {
    try {
      localStorage.setItem(LS_STATE, JSON.stringify({
        layers: snapshotLayers(),
        preset: state.preset,
        timerMin: state.timerMin
      }));
    } catch (e) { /* 무시 */ }
  }

  function loadMixes() {
    try {
      var arr = JSON.parse(localStorage.getItem(LS_MIXES) || '[]');
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (m) {
        return m && typeof m.id === 'string' && typeof m.name === 'string' && m.layers && typeof m.layers === 'object';
      }).slice(0, MAX_MIXES).map(function (m) {
        var lay = {};
        KEYS.forEach(function (k) {
          var s = m.layers[k] || {};
          lay[k] = { on: !!s.on, vol: clamp(Math.round(Number(s.vol) || 0), 0, 100) };
        });
        return { id: m.id, name: String(m.name).slice(0, 24), layers: lay, ts: Number(m.ts) || 0 };
      });
    } catch (e) { return []; }
  }

  function saveMixes() {
    try {
      localStorage.setItem(LS_MIXES, JSON.stringify(state.mixes));
      return true;
    } catch (e) { return false; }
  }

  /* ── 렌더 ── */
  function renderPresets() {
    var list = $('#presetList');
    if (!list) return;
    list.innerHTML = PRESETS.map(function (p) {
      var active = state.preset === p.id;
      var names = Object.keys(p.layers).map(function (k) { return t('layer.' + k); }).join(' + ');
      var dkey = 'preset.' + p.id + '.desc';
      var desc = t(dkey);
      var tip = (desc !== dkey ? desc + ' · ' : '') + names;
      return '<button type="button" class="preset' + (active ? ' is-active' : '') + '" data-preset="' + esc(p.id) + '"' +
        ' aria-pressed="' + (active ? 'true' : 'false') + '" title="' + esc(tip) + '">' +
        '<span class="p-emoji" aria-hidden="true">' + p.emoji + '</span>' +
        '<span class="p-name">' + esc(t('preset.' + p.id)) + '</span></button>';
    }).join('');
  }

  function renderTimers() {
    var wrap = $('#timerList');
    if (!wrap) return;
    wrap.innerHTML = TIMERS.map(function (m) {
      var active = state.timerMin === m;
      return '<button type="button" class="timer' + (active ? ' is-active' : '') + '" data-min="' + m + '"' +
        ' aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(t('timer.' + m)) + '</button>';
    }).join('');
  }

  function renderLayers() {
    var wrap = $('#layerList');
    if (!wrap) return;
    wrap.innerHTML = LAYER_META.map(function (l) {
      var st = state.layers[l.key];
      var on = st.on, vol = st.vol;
      var name = t('layer.' + l.key);
      return '<article class="layer" data-layer="' + l.key + '" data-on="' + on + '">' +
        '<div class="layer-head">' +
          '<span class="layer-icon" aria-hidden="true">' + l.emoji + '</span>' +
          '<div class="layer-title">' +
            '<h3 class="layer-name">' + esc(name) + '</h3>' +
            '<p class="layer-desc">' + esc(t('layer.' + l.key + '.desc')) + '</p>' +
          '</div>' +
          '<button type="button" class="switch" role="switch" data-toggle="' + l.key + '" aria-checked="' + on + '"' +
            ' aria-label="' + esc(t(on ? 'layer.toggleOff' : 'layer.toggleOn', { name: name })) + '">' +
            '<span class="knob" aria-hidden="true"></span></button>' +
        '</div>' +
        '<div class="layer-slider">' +
          '<input type="range" min="0" max="100" step="1" value="' + vol + '" data-vol="' + l.key + '"' +
            ' style="--p:' + vol + '%" aria-label="' + esc(t('layer.vol', { name: name })) + '">' +
          '<span class="vol-num" data-volnum="' + l.key + '">' + vol + '</span>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function renderMixes() {
    var list = $('#mixList');
    if (!list) return;
    list.innerHTML = state.mixes.map(function (m) {
      var emojis = KEYS.filter(function (k) { return m.layers[k] && m.layers[k].on; })
        .map(function (k) { return META_BY_KEY[k].emoji; }).join(' ');
      return '<div class="mix-item" data-mix="' + esc(m.id) + '">' +
        '<button type="button" class="mix-load" data-load="' + esc(m.id) + '" aria-label="' + esc(t('mix.load', { name: m.name })) + '">' +
          '<span class="mix-name">' + esc(m.name) + '</span>' +
          '<span class="mix-emojis" aria-hidden="true">' + (emojis || '·') + '</span>' +
        '</button>' +
        '<button type="button" class="mix-del" data-del="' + esc(m.id) + '" aria-label="' + esc(t('mix.delete', { name: m.name })) + '">✕</button>' +
      '</div>';
    }).join('');
    var empty = $('#mixEmpty');
    if (empty) empty.hidden = state.mixes.length > 0;
    var cnt = $('#mixCount');
    if (cnt) cnt.textContent = state.mixes.length ? t('mix.count', { n: state.mixes.length }) : '';
  }

  /* ── 상태 표시 ── */
  function enabledKeys() {
    return KEYS.filter(function (k) { return state.layers[k] && state.layers[k].on; });
  }

  function layerSummary() {
    var names = enabledKeys().map(function (k) { return t('layer.' + k); });
    var shown = names.slice(0, 2).join(' + ');
    if (names.length > 2) shown += ' ' + t('status.more', { n: names.length - 2 });
    return shown;
  }

  function updateStatus() {
    syncScene();
    var ks = enabledKeys();
    var txt;
    if (!ks.length) txt = t('status.none');
    else if (state.playing) txt = t('status.playingList', { list: layerSummary() });
    else txt = t('status.idle');
    var hs = $('#heroStatus');
    if (hs) hs.textContent = txt;
    var hero = $('#hero');
    if (hero) hero.classList.toggle('is-playing', !!state.playing);

    var pb = $('#presetBadge');
    if (pb) {
      var p = null;
      for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === state.preset) p = PRESETS[i];
      if (p) {
        pb.hidden = false;
        pb.innerHTML = '<span aria-hidden="true">' + p.emoji + '</span> ' + esc(t('preset.' + p.id));
      } else {
        pb.hidden = true;
      }
    }
  }

  function updatePlayUI() {
    var b = $('#playBtn');
    if (!b) return;
    b.classList.toggle('is-playing', !!state.playing);
    b.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
    var label = state.playing ? t('pause.aria') : t('play.aria');
    b.setAttribute('aria-label', label);
    b.title = label;
  }

  function fmtTime(ms) {
    var secs = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(secs / 60), s = secs % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function updateTimerUI() {
    var badge = $('#timerBadge'), text = $('#timerBadgeText');
    if (!badge || !text) return;
    if (state.timerMin > 0) {
      var ms = (state.playing && state.timerEnd) ? Math.max(0, state.timerEnd - Date.now()) : state.timerMin * 60000;
      var str = fmtTime(ms);
      badge.hidden = false;
      text.textContent = str;
      badge.title = t('timer.left', { time: str });
      badge.setAttribute('aria-label', t('timer.left', { time: str }));
    } else {
      badge.hidden = true;
    }
  }

  /* ── 토스트 ── */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  /* ── 재생/정지 ── */
  function doPlay() {
    if (!AUDIO || !AUDIO.supported()) { toast(t('toast.noAudio')); return; }
    if (!enabledKeys().length) {
      state.layers.rain.on = true;
      if (!state.layers.rain.vol) state.layers.rain.vol = 70;
      AUDIO.setLayer('rain', true, state.layers.rain.vol);
      syncLayerCard('rain');
      state.preset = null;
      renderPresets();
    }
    AUDIO.applyAll(state.layers);
    var ok = AUDIO.play();
    if (!ok) { toast(t('toast.noAudio')); return; }
    state.playing = true;
    AUDIO.setFade(1);
    state.timerEnd = state.timerMin > 0 ? Date.now() + state.timerMin * 60000 : null;
    updatePlayUI();
    updateStatus();
    updateTimerUI();
    updateMediaSession();
    saveState();
  }

  function doPause() {
    if (AUDIO) { AUDIO.pause(); AUDIO.setFade(1); }
    state.playing = false;
    state.timerEnd = null;
    updatePlayUI();
    updateStatus();
    updateTimerUI();
    updateMediaSession();
    saveState();
  }

  function finishTimer() {
    if (AUDIO) { AUDIO.pause(); AUDIO.setFade(1); }
    state.playing = false;
    state.timerEnd = null;
    state.timerMin = 0;
    renderTimers();
    updatePlayUI();
    updateStatus();
    updateTimerUI();
    updateMediaSession();
    saveState();
    toast(t('toast.timerDone'));
  }

  function tickTimer() {
    if (state.playing && state.timerMin > 0) {
      if (!state.timerEnd) state.timerEnd = Date.now() + state.timerMin * 60000;
      var left = state.timerEnd - Date.now();
      if (left <= 0) { finishTimer(); return; }
      if (left <= 10000 && AUDIO) AUDIO.setFade(Math.max(0.01, left / 10000));
    }
    updateTimerUI();
  }

  /* ── 레이어 UI 동기화 ── */
  function syncLayerCard(k) {
    var el = $('.layer[data-layer="' + k + '"]');
    if (!el) return;
    var st = state.layers[k];
    el.setAttribute('data-on', st.on ? 'true' : 'false');
    var sw = $('[data-toggle="' + k + '"]', el);
    if (sw) {
      sw.setAttribute('aria-checked', st.on ? 'true' : 'false');
      sw.setAttribute('aria-label', t(st.on ? 'layer.toggleOff' : 'layer.toggleOn', { name: t('layer.' + k) }));
    }
    var inp = $('[data-vol="' + k + '"]', el);
    if (inp) { inp.value = st.vol; inp.style.setProperty('--p', st.vol + '%'); }
    var num = $('[data-volnum="' + k + '"]', el);
    if (num) num.textContent = st.vol;
  }

  function applyPreset(id, gesture) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) p = PRESETS[i];
    if (!p) return;
    KEYS.forEach(function (k) {
      var v = p.layers[k];
      if (v) { state.layers[k].on = true; state.layers[k].vol = v; }
      else { state.layers[k].on = false; }
    });
    state.preset = id;
    if (AUDIO) AUDIO.applyAll(state.layers);
    renderLayers();
    renderPresets();
    updateStatus();
    updateMediaSession();
    if (gesture && !state.playing) doPlay(); else saveState();
  }

  /* ── 내 조합 ── */
  function saveCurrentMix(raw) {
    var name = String(raw == null ? '' : raw).trim();
    if (!name) name = t('mix.defaultName', { n: state.mixes.length + 1 });
    if (name.length > 24) name = name.slice(0, 24);
    var existing = -1;
    for (var i = 0; i < state.mixes.length; i++) if (state.mixes[i].name === name) { existing = i; break; }
    if (existing < 0 && state.mixes.length >= MAX_MIXES) { toast(t('toast.max')); return false; }
    var entry = {
      id: existing >= 0 ? state.mixes[existing].id : 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name,
      layers: snapshotLayers(),
      ts: Date.now()
    };
    if (existing >= 0) state.mixes[existing] = entry; else state.mixes.push(entry);
    if (!saveMixes()) toast(t('toast.saveFail'));
    renderMixes();
    var inp = $('#mixName');
    if (inp) inp.value = '';
    toast(t(existing >= 0 ? 'toast.updated' : 'toast.saved', { name: name }));
    return true;
  }

  function loadMix(id) {
    var m = null;
    for (var i = 0; i < state.mixes.length; i++) if (state.mixes[i].id === id) m = state.mixes[i];
    if (!m) return;
    KEYS.forEach(function (k) {
      var s = m.layers[k] || {};
      state.layers[k].on = !!s.on;
      state.layers[k].vol = clamp(Math.round(Number(s.vol) || 0), 0, 100);
    });
    state.preset = null;
    if (AUDIO) AUDIO.applyAll(state.layers);
    renderLayers();
    renderPresets();
    updateStatus();
    updateMediaSession();
    if (!state.playing) doPlay(); else saveState();
    toast(t('toast.loaded', { name: m.name }));
  }

  function deleteMix(id) {
    var idx = -1;
    for (var i = 0; i < state.mixes.length; i++) if (state.mixes[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var name = state.mixes[idx].name;
    state.mixes.splice(idx, 1);
    saveMixes();
    renderMixes();
    toast(t('toast.deleted', { name: name }));
  }

  /* ── Media Session (잠금화면·알림 제어) ── */
  function updateMediaSession() {
    if (!('mediaSession' in navigator) || typeof window.MediaMetadata !== 'function') return;
    try {
      var names = enabledKeys().map(function (k) { return t('layer.' + k); });
      var list = names.slice(0, 3).join(' + ');
      if (names.length > 3) list += ' ' + t('status.more', { n: names.length - 3 });
      var title = t('brand.name') + (list ? ' — ' + list : '');
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title,
        artist: t('meta.artist'),
        album: t('meta.album'),
        artwork: [{ src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }]
      });
      navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', function () { if (!state.playing) doPlay(); });
      navigator.mediaSession.setActionHandler('pause', function () { if (state.playing) doPause(); });
      navigator.mediaSession.setActionHandler('stop', function () { if (state.playing) doPause(); });
    } catch (e) { /* 무시 */ }
  }

  /* ── 이벤트 연결 ── */
  function bind() {
    var playBtn = $('#playBtn');
    if (playBtn) playBtn.addEventListener('click', function () {
      if (state.playing) doPause(); else doPlay();
    });

    var coverStart = $('#coverStart');
    if (coverStart) coverStart.addEventListener('click', closeCover);

    var coverBtn = $('#coverBtn');
    if (coverBtn) coverBtn.addEventListener('click', function () { openCover(true); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.coverOpen) closeCover();
    });

    var sceneBtn = $('#sceneBtn');
    if (sceneBtn) sceneBtn.addEventListener('click', function () {
      if (SCENE) SCENE.toggle();
      updateSceneUI();
      syncScene();
    });

    var langBtn = $('#langBtn');
    if (langBtn) langBtn.addEventListener('click', function () {
      var next = LANGS[(LANGS.indexOf(state.lang) + 1) % LANGS.length];
      setLang(next);
    });

    var layerList = $('#layerList');
    if (layerList) {
      layerList.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-toggle]') : null;
        if (!btn) return;
        var k = btn.getAttribute('data-toggle');
        var st = state.layers[k];
        st.on = !st.on;
        if (AUDIO) AUDIO.setLayer(k, st.on, st.vol);
        state.preset = null;
        syncLayerCard(k);
        renderPresets();
        updateStatus();
        updateMediaSession();
        if (st.on && !state.playing) doPlay(); else saveState();
      });
      layerList.addEventListener('input', function (e) {
        var inp = e.target.closest ? e.target.closest('[data-vol]') : null;
        if (!inp) return;
        var k = inp.getAttribute('data-vol');
        var v = clamp(Math.round(Number(inp.value) || 0), 0, 100);
        state.layers[k].vol = v;
        inp.style.setProperty('--p', v + '%');
        var card = inp.closest('.layer');
        var num = card ? $('[data-volnum="' + k + '"]', card) : null;
        if (num) num.textContent = v;
        if (AUDIO) AUDIO.setLayer(k, state.layers[k].on, v);
        if (state.preset) { state.preset = null; renderPresets(); updateStatus(); }
        syncScene();
        saveState();
      });
      layerList.addEventListener('change', function (e) {
        var inp = e.target.closest ? e.target.closest('[data-vol]') : null;
        if (inp) updateMediaSession();
      });
    }

    var presetList = $('#presetList');
    if (presetList) presetList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-preset]') : null;
      if (!btn) return;
      applyPreset(btn.getAttribute('data-preset'), true);
    });

    var timerList = $('#timerList');
    if (timerList) timerList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-min]') : null;
      if (!btn) return;
      var m = Number(btn.getAttribute('data-min'));
      if (m === 0) {
        state.timerMin = 0;
        state.timerEnd = null;
        if (AUDIO) AUDIO.setFade(1);
      } else if (state.timerMin === m && state.timerEnd) {
        /* 같은 시간 칩을 다시 누르면 타이머 취소 */
        state.timerMin = 0;
        state.timerEnd = null;
        if (AUDIO) AUDIO.setFade(1);
      } else {
        state.timerMin = m;
        if (state.playing) {
          state.timerEnd = Date.now() + m * 60000;
          if (AUDIO) AUDIO.setFade(1);
          toast(t('toast.timerSet', { n: m }));
        } else {
          state.timerEnd = null;
        }
      }
      renderTimers();
      updateTimerUI();
      saveState();
    });

    var form = $('#mixForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      saveCurrentMix($('#mixName') ? $('#mixName').value : '');
    });

    var mixList = $('#mixList');
    if (mixList) mixList.addEventListener('click', function (e) {
      var load = e.target.closest ? e.target.closest('[data-load]') : null;
      if (load) { loadMix(load.getAttribute('data-load')); return; }
      var del = e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) { deleteMix(del.getAttribute('data-del')); return; }
    });
  }

  /* ── 검증용 진단 창구 ── */
  window.SoundON = {
    debug: function () {
      return {
        lang: state.lang,
        playing: state.playing,
        preset: state.preset,
        timerMin: state.timerMin,
        timerEnd: state.timerEnd,
        activeKeys: enabledKeys(),
        layers: JSON.parse(JSON.stringify(state.layers)),
        mixes: state.mixes.length
      };
    },
    audio: function () { return AUDIO ? AUDIO.debug() : null; },
    scene: function () { return SCENE ? SCENE.debug() : null; },
    cover: function () {
      var cv = $('#cover');
      return { open: !!state.coverOpen, hidden: cv ? !!cv.hidden : true, seen: coverSeen() };
    },
    /* 타이머 페이드아웃을 빠르게 확인하기 위한 검증용 도우미 (타이머 종료 시각을 ms 뒤로) */
    setTimerEndIn: function (ms) {
      if (!state.timerMin) state.timerMin = 15;
      state.timerEnd = Date.now() + Number(ms);
      renderTimers();
      updateTimerUI();
      return state.timerEnd;
    }
  };

  function init() {
    if (SCENE) SCENE.init();
    loadState();
    state.mixes = loadMixes();
    bind();
    var r = resolveLang();
    if (r.fromQuery) { try { localStorage.setItem(LS_LANG, r.lang); } catch (e) { /* 무시 */ } }
    applyLang(r.lang);
    updatePlayUI();
    updateTimerUI();
    setInterval(tickTimer, 250);

    /* 표지: 탭 세션당 1회 첫 화면으로 (재방문·새로고침에는 메인으로 바로) */
    if (coverSeen()) hideCoverInstant();
    else openCover(false);

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        try { navigator.serviceWorker.register('./sw.js').catch(function () { /* 무시 */ }); } catch (e) { /* 무시 */ }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
