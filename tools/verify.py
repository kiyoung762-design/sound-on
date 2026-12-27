#!/usr/bin/env python3
"""사운드ON — 로컬 서버 + Playwright 390×844 전 기능 검증 (KO/EN/JA) 및 스크린샷.

사용법:
  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py
  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py https://kiyoung762-design.github.io/sound-on/

환경변수 SKIP_HUB=1 이면 허브(28번째 등록) 확인을 건너뛴다.
"""
import sys, os, re, json, threading, functools, urllib.request
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
WS = os.path.abspath(os.path.join(ROOT, '..'))
SHOTS = os.path.join(WS, 'downloads')
os.makedirs(SHOTS, exist_ok=True)
LIVE = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else None
SKIP_HUB = os.environ.get('SKIP_HUB') == '1'

HANGUL = re.compile(r'[\uAC00-\uD7A3\u3131-\u318E\u1100-\u11FF]')

KEYS = ['rain', 'thunder', 'campfire', 'ocean', 'wind', 'cafe', 'night', 'pink', 'train', 'snow', 'onsen',
        'playground', 'nightforest', 'cricket', 'dew', 'cafemusic', 'library', 'sleep']
NEW_SAMPLES = ['rainReal', 'streamReal', 'cafeMusic', 'libraryReal', 'cafeAmbient', 'oceanReal', 'gentleWaves', 'thunderReal', 'sleepAmbient']
PRESETS = {
    'sleep':    {'sleep': 84},
    'raincafe': {'cafemusic': 78},
    'campfire': {'campfire': 70, 'night': 35, 'wind': 25, 'thunder': 10},
    'focus':    {'library': 92},
    'ocean':    {'ocean': 72, 'wind': 20},
    'lullaby':  {'pink': 72, 'sleep': 52},
    'train':    {'train': 70},
    'snow':     {'snow': 18, 'campfire': 68},
    'onsen':    {'onsen': 76},
    'library':  {'library': 78},
    'storm':    {'thunder': 82, 'rain': 66},
    'summernight': {'night': 62, 'wind': 24},
    'playground':  {'playground': 74, 'wind': 18},
    'nightforest': {'nightforest': 78},
    'cricket':     {'cricket': 78},
    'morningdew':  {'dew': 78},
}
KO_LAYERS = ['빗소리', '천둥', '장작불', '파도', '숲바람', '카페', '밤벌레', '포근한 파도', '심야 기차', '겨울 바람', '계곡 물', '놀이터', '밤 숲', '귀뚜라미', '아침 이슬', '카페 음악', '도서관', '수면 앰비언트']
KO_PRESETS = ['깊은 수면', '카페 음악', '캠프파이어 밤', '집중 모드', '바다 산책', '자장가 파도', '심야 기차', '눈 오는 오두막', '밤 온천·계곡', '조용한 도서관', '폭풍우 밤', '여름밤 들판', '햇살 창가', '깊은 밤 숲속', '귀뚜라미 밤', '아침 이슬']
KO_TIMERS = ['15분', '30분', '45분', '60분', '120분', '계속 듣기']
EN_LAYERS = ['Rain', 'Thunder', 'Campfire', 'Ocean', 'Forest Wind', 'Café', 'Night Crickets', 'Gentle Waves', 'Night Train', 'Winter Wind', 'Stream', 'Playground', 'Night Forest', 'Crickets', 'Morning Dew', 'Café Music', 'Library', 'Sleep Ambient']
EN_PRESETS = ['Deep Sleep', 'Quiet Café', 'Campfire Night', 'Focus Mode', 'Ocean Walk', 'Lullaby Waves', 'Night Train', 'Snowy Cabin', 'Hot Spring Night', 'Quiet Library', 'Stormy Night', 'Summer Meadow', 'Sunny Window', 'Night Forest', 'Cricket Night', 'Morning Dew']
EN_TIMERS = ['15 min', '30 min', '45 min', '60 min', '120 min', 'Continuous']
JA_LAYERS = ['雨音', '雷', '焚き火', '波', '森の風', 'カフェ', '夜の虫', '穏やかな波', '深夜列車', '冬の風', 'せせらぎ', '遊び場', '夜の森', 'コオロギ', '朝露', 'カフェ音楽', '図書館', '睡眠アンビエント']
JA_PRESETS = ['深い眠り', '静かなカフェ', 'キャンプファイヤーの夜', '集中モード', '海辺の散歩', '子守唄の波', '深夜列車', '雪の小屋', '夜の温泉', '静かな図書館', '嵐の夜', '夏の夜の草原', '陽だまりの窓辺', '夜の森', 'コオロギの夜', '朝露']
JA_TIMERS = ['15分', '30分', '45分', '60分', '120分', '連続再生']

ICON_FILES = ['icons/icon-16.png', 'icons/favicon-32.png', 'icons/favicon.png', 'icons/apple-touch-icon.png',
              'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-192-maskable.png', 'icons/icon-512-maskable.png']


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    h = functools.partial(Quiet, directory=ROOT)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, 'http://127.0.0.1:%d/' % srv.server_address[1]


INIT_SCRIPT = """
window.__acCount = 0;
(function(){
  var Orig = window.AudioContext || window.webkitAudioContext;
  if (!Orig) return;
  function Wrapped() {
    window.__acCount++;
    return new Orig(...arguments);
  }
  Wrapped.prototype = Orig.prototype;
  window.AudioContext = Wrapped;
})();
"""

SCAN_HANGUL_JS = """
() => {
  const re = /[\\uAC00-\\uD7A3\\u3131-\\u318E\\u1100-\\u11FF]/;
  const bad = [];
  const push = (where, txt) => { if (txt && re.test(txt)) bad.push(where + ': ' + String(txt).slice(0, 90)); };
  push('title', document.title);
  document.querySelectorAll('meta[name], meta[property]').forEach(m => { push('meta ' + (m.getAttribute('name') || m.getAttribute('property')), m.getAttribute('content')); });
  push('innerText', document.body.innerText);
  push('toast', (document.getElementById('toast') || {}).textContent || '');
  document.querySelectorAll('*').forEach(el => {
    ['aria-label', 'title', 'placeholder', 'alt'].forEach(a => {
      if (el.hasAttribute && el.hasAttribute(a)) push(el.tagName.toLowerCase() + '[' + a + ']', el.getAttribute(a));
    });
  });
  return bad;
}
"""


def run(base):
    out = {'base': base, 'checks': [], 'errors': [], 'console': [], 'shots': [], 'layer_rms': {}, 'hangul': {}}

    def check(name, cond, detail=''):
        out['checks'].append({'name': name, 'ok': bool(cond), 'detail': str(detail)[:300]})

    def attach(page, tag=''):
        page.on('console', lambda m: out['console'].append({'type': m.type, 'text': tag + m.text}) if m.type == 'error' else None)
        page.on('pageerror', lambda e: out['errors'].append('pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: out['console'].append({'type': 'requestfailed', 'text': tag + r.url + ' ' + str(r.failure)}))
        page.on('response', lambda r: out['console'].append({'type': 'http', 'text': tag + str(r.status) + ' ' + r.url}) if r.status >= 400 else None)

    def dbg(page):
        return page.evaluate("() => ({ app: window.SoundON ? window.SoundON.debug() : null, audio: window.SoundON ? window.SoundON.audio() : null, ac: window.__acCount || 0 })")

    def wait_playing(page, want=True, timeout=4000):
        page.wait_for_function("(w) => window.SoundON && window.SoundON.debug().playing === w", arg=want, timeout=timeout)

    def rms_poll(page, samples=8, gap=110):
        mx = 0.0
        for _ in range(samples):
            page.wait_for_timeout(gap)
            v = page.evaluate("() => window.SoundON.audio().rms")
            if v and v > mx:
                mx = v
        return mx

    def set_vol(page, key, val):
        page.evaluate(
            """([k, v]) => {
                const el = document.querySelector('[data-vol="' + k + '"]');
                el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
            }""", [key, val])

    def scan(page):
        return page.evaluate(SCAN_HANGUL_JS)

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ══════════════════ KO 메인 ══════════════════
        kctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                   locale='ko-KR', timezone_id='Asia/Seoul')
        kctx.add_init_script(INIT_SCRIPT)
        page = kctx.new_page()
        attach(page, '[ko] ')
        page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')

        # ══════════════════ KO 풀블리드 감성 표지(첫 화면) ══════════════════
        page.wait_for_timeout(1200)
        check('표지: 새 탭 첫 화면에 표시', page.locator('#cover').is_visible() and page.evaluate("window.SoundON.cover().open"))
        check('표지: 로고 사운드ON', page.inner_text('#coverTitle').strip() == '사운드ON', page.inner_text('#coverTitle'))
        check('표지: 서브카피', '깊은 밤' in page.inner_text('.cover-sub'), page.inner_text('.cover-sub'))
        check('표지: 시작하기 버튼', page.locator('#coverStart').is_visible() and '시작하기' in page.inner_text('#coverStart'), page.inner_text('#coverStart'))
        cbox = page.locator('#coverStart').bounding_box()
        check('표지: 버튼이 하단에 온전히 보임', bool(cbox) and cbox['y'] > 500 and cbox['y'] + cbox['height'] < 844, cbox)
        check('표지: 배경 cover.jpg 적용', 'cover.jpg' in page.evaluate("getComputedStyle(document.querySelector('.cover-art')).backgroundImage"))
        check('표지: 가로 오버플로 0', page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        check('표지: 뒤 화면 inert', page.evaluate("() => { const a = document.getElementById('app'); return a.hasAttribute('inert') && a.getAttribute('aria-hidden') === 'true'; }"))
        page.screenshot(path=os.path.join(SHOTS, 'soundon_cover_m.png'), full_page=False)
        ac_before = page.evaluate("window.__acCount || 0")
        page.click('#coverStart')
        page.wait_for_function("() => { const c = window.SoundON.cover(); return !c.open && c.hidden; }", timeout=4000)
        page.wait_for_timeout(250)
        check('표지: 시작하기 → 페이드아웃 후 메인', page.locator('#cover').is_hidden() and not page.evaluate("window.SoundON.cover().open"))
        check('표지: 진입 시 소리 자동재생 없음', page.evaluate("window.__acCount || 0") == ac_before and page.evaluate("window.SoundON.debug().playing") is False)
        check('표지: sessionStorage 기록', page.evaluate("sessionStorage.getItem('soundon_cover_seen')") == '1')
        check('표지: 닫힌 뒤 inert 해제', page.evaluate("() => { const a = document.getElementById('app'); return !a.hasAttribute('inert') && !a.hasAttribute('aria-hidden'); }"))
        page.screenshot(path=os.path.join(SHOTS, 'soundon_main_m.png'), full_page=False)
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        check('표지: 같은 탭 새로고침엔 건너뛰고 메인 바로', page.locator('#cover').is_hidden() and page.evaluate("window.SoundON.cover().open") is False)
        page.click('#coverBtn')
        page.wait_for_timeout(600)
        check('표지: 헤더 표지 버튼으로 다시 열기', page.locator('#cover').is_visible() and page.evaluate("window.SoundON.cover().open"))
        page.keyboard.press('Escape')
        page.wait_for_function("() => { const c = window.SoundON.cover(); return !c.open && c.hidden; }", timeout=4000)
        page.wait_for_timeout(200)
        check('표지: ESC로 닫기', page.locator('#cover').is_hidden())

        body = page.inner_text('body')
        check('KO 자동 감지(html lang=ko)', page.evaluate("document.documentElement.lang") == 'ko', page.evaluate("document.documentElement.lang"))
        check('타이틀', '사운드ON' in page.title(), page.title())
        check('브랜드명 사운드ON', '사운드ON' in page.inner_text('#brandName'), page.inner_text('#brandName'))
        check('레이어 카드 18개', page.locator('#layerList .layer').count() == 18, page.locator('#layerList .layer').count())
        check('프리셋 칩 16개 (4×4)', page.locator('#presetList .preset').count() == 16, page.locator('#presetList .preset').count())
        check('타이머 칩 6개', page.locator('#timerList .timer').count() == 6, page.locator('#timerList .timer').count())
        check('18종 레이어 이름 KO', all(n in body for n in KO_LAYERS), [n for n in KO_LAYERS if n not in body])
        check('프리셋 16종 이름 KO', all(n in body for n in KO_PRESETS), [n for n in KO_PRESETS if n not in body])
        check('타이머 6종 라벨 KO', all(n in body for n in KO_TIMERS), [n for n in KO_TIMERS if n not in body])
        check('하단 고지', '다온소프트 · 100% 무료 · 광고 없음 · 가입 없음' in body, [l for l in body.split('\n') if '다온소프트' in l][:2])
        check('하단 합성·재생 안내', '기기 안에서 합성' in body and '서버 전송 0' in body)
        check('피클 문구 0건', '피클' not in body and '피클' not in page.content())
        check('첫 화면 큰 재생 버튼', page.locator('#playBtn').is_visible() and page.locator('#playBtn').bounding_box()['width'] >= 100,
              page.locator('#playBtn').bounding_box())
        pb_box = page.locator('#playBtn').bounding_box()
        layer_box = page.locator('#layerList .layer').first.bounding_box()
        check('첫 화면에 재생 버튼·프리셋·타이머·믹서 카드', pb_box['y'] < 400 and layer_box['y'] < 844, {'playY': round(pb_box['y']), 'firstLayerY': round(layer_box['y'])})
        check('초기 상태: 빗소리만 켜짐', page.evaluate("window.SoundON.debug().activeKeys") == ['rain'], page.evaluate("window.SoundON.debug().activeKeys"))
        check('초기 AudioContext 미생성', page.evaluate("window.SoundON.audio().initialized") is False)
        check('초기 재생 상태 표시', '일시정지됨' in page.inner_text('#heroStatus'), page.inner_text('#heroStatus'))

        # ── 재생: AudioContext 생성·상태 ──
        page.click('#playBtn')
        page.wait_for_timeout(1000)
        d = dbg(page)
        out['audio_after_play'] = d['audio']
        check('재생: AudioContext running', d['audio']['initialized'] and d['audio']['ctxState'] == 'running', d['audio']['ctxState'])
        check('재생: AudioContext 생성 1회', d['ac'] == 1, d['ac'])
        check('재생: 그래프 18레이어', d['audio']['graphLayers'] == 18, d['audio']['graphLayers'])
        check('재생: 실제 소리 출력(rms>0)', d['audio']['rms'] > 0.001, d['audio']['rms'])
        check('재생: UI aria-pressed=true', page.get_attribute('#playBtn', 'aria-pressed') == 'true')
        check('재생: 상태 문구 재생 중', '재생 중' in page.inner_text('#heroStatus') and '빗소리' in page.inner_text('#heroStatus'), page.inner_text('#heroStatus'))
        ms = page.evaluate("() => window.navigator.mediaSession && window.navigator.mediaSession.metadata ? {title: navigator.mediaSession.metadata.title, artist: navigator.mediaSession.metadata.artist, state: navigator.mediaSession.playbackState} : null")
        check('Media Session 메타데이터', bool(ms) and '사운드ON' in ms['title'] and '빗소리' in ms['title'] and ms['state'] == 'playing', ms)

        # 일시정지 → 다시 재생
        page.click('#playBtn')
        page.wait_for_timeout(700)
        d = dbg(page)
        check('일시정지: ctx suspended', (not d['audio']['playing']) and d['audio']['ctxState'] == 'suspended', d['audio']['ctxState'])
        check('일시정지: 출력 0', d['audio']['rms'] < 0.0005, d['audio']['rms'])
        check('일시정지: 상태 표시', '일시정지됨' in page.inner_text('#heroStatus'))
        page.click('#playBtn')
        page.wait_for_timeout(700)
        d = dbg(page)
        check('다시 재생: running·출력', d['audio']['playing'] and d['audio']['ctxState'] == 'running' and d['audio']['rms'] > 0.0005, d['audio']['rms'])
        check('AudioContext 재사용(총 1회)', d['ac'] == 1, d['ac'])

        # ── 15종 레이어 토글 ──
        for k in KEYS:
            is_on = page.evaluate("(k) => window.SoundON.debug().layers[k].on", k)
            if not is_on:
                page.click('[data-toggle="%s"]' % k)
                page.wait_for_timeout(220)
            on_state = page.evaluate("(k) => ({on: SoundON.debug().layers[k].on, t: SoundON.audio().layers[k].target, aria: document.querySelector('[data-toggle=\"' + k + '\"]').getAttribute('aria-checked')})", k)
            check('레이어 ON ' + k, on_state['on'] and on_state['t'] > 0 and on_state['aria'] == 'true', on_state)
        d = dbg(page)
        check('18종 전부 켜짐', len(d['app']['activeKeys']) == 18, d['app']['activeKeys'])
        page.wait_for_timeout(500)
        check('18종 합주 출력', page.evaluate("SoundON.audio().rms") > 0.002, page.evaluate("SoundON.audio().rms"))

        # ── 내장 샘플 15종 로드 확인 (기존 CC0 6종 + 실제 빗소리·계곡·카페 재즈·도서관·카페·파도·포근한 파도·천둥·수면 앰비언트) ──
        try:
            page.wait_for_function("() => { const s = SoundON.audio().samples; return Object.keys(s).length === 15 && Object.values(s).every(v => v === 'ok'); }", timeout=15000)
        except Exception:
            pass
        smp = page.evaluate("() => ({s: SoundON.audio().samples, loops: SoundON.audio().loopSources})")
        out['samples'] = smp
        check('내장 샘플 15종 로드 ok', len(smp['s']) == 15 and all(v == 'ok' for v in smp['s'].values()), smp['s'])
        check('실제 녹음·카페 음악 샘플 9종 로드 ok', all(smp['s'].get(k) == 'ok' for k in NEW_SAMPLES), {k: smp['s'].get(k) for k in NEW_SAMPLES})
        check('샘플 루프 연결(playground 1 · nightforest 1 · cricket 2)', smp['loops'].get('playground') == 1 and smp['loops'].get('nightforest') == 1 and smp['loops'].get('cricket') == 2, smp['loops'])
        check('새 샘플 루프 연결(rain·onsen·cafemusic·library·cafe·ocean·pink·thunder·sleep 각 1)', all(smp['loops'].get(k) == 1 for k in ['rain', 'onsen', 'cafemusic', 'library', 'cafe', 'ocean', 'pink', 'thunder', 'sleep']), smp['loops'])
        check('실제 녹음 파일명 매핑(rain_real·stream_real·cafe_jazz·library_real·cafe_ambient·ocean_real·gentle_waves·thunder_real·sleep_ambient)', all(smp['s'].get(k) == 'ok' for k in NEW_SAMPLES), smp['s'])

        # 각 레이어 OFF→ON 왕복
        for k in KEYS:
            page.click('[data-toggle="%s"]' % k)
            page.wait_for_timeout(140)
            off = page.evaluate("(k) => ({on: SoundON.debug().layers[k].on, t: SoundON.audio().layers[k].target, aria: document.querySelector('[data-toggle=\"' + k + '\"]').getAttribute('aria-checked'), card: document.querySelector('.layer[data-layer=\"' + k + '\"]').getAttribute('data-on')})", k)
            page.click('[data-toggle="%s"]' % k)
            page.wait_for_timeout(140)
            on = page.evaluate("(k) => ({on: SoundON.debug().layers[k].on, t: SoundON.audio().layers[k].target, aria: document.querySelector('[data-toggle=\"' + k + '\"]').getAttribute('aria-checked'), card: document.querySelector('.layer[data-layer=\"' + k + '\"]').getAttribute('data-on')})", k)
            check('레이어 토글 왕복 ' + k, (not off['on']) and off['t'] == 0 and off['aria'] == 'false' and off['card'] == 'false' and on['on'] and on['t'] > 0 and on['aria'] == 'true' and on['card'] == 'true', {'off': off, 'on': on})
        check('수동 조작 후 프리셋 해제', page.evaluate("SoundON.debug().preset") is None)

        # ── 볼륨 슬라이더 ──
        set_vol(page, 'rain', 90)
        page.wait_for_timeout(150)
        v90 = page.evaluate("() => ({vol: SoundON.debug().layers.rain.vol, t: SoundON.audio().layers.rain.target, num: document.querySelector('[data-volnum=\"rain\"]').textContent, p: document.querySelector('[data-vol=\"rain\"]').style.getPropertyValue('--p')})")
        check('볼륨 90: 상태·타깃', v90['vol'] == 90 and v90['t'] > 0.80 and v90['num'] == '90' and v90['p'].strip() == '90%', v90)
        set_vol(page, 'rain', 30)
        page.wait_for_timeout(150)
        v30 = page.evaluate("() => ({vol: SoundON.debug().layers.rain.vol, t: SoundON.audio().layers.rain.target, num: document.querySelector('[data-volnum=\"rain\"]').textContent})")
        check('볼륨 30: 타깃 감소', v30['vol'] == 30 and v30['t'] < 0.25 and v30['num'] == '30', v30)

        # ── 레이어별 단독 출력 확인 ──
        for k in KEYS:
            cur = page.evaluate("SoundON.debug().activeKeys")
            for other in cur:
                if other != k:
                    page.click('[data-toggle="%s"]' % other)
            if not page.evaluate("(k) => SoundON.debug().layers[k].on", k):
                page.click('[data-toggle="%s"]' % k)
            set_vol(page, k, 100)
            page.wait_for_timeout(450)
            r = rms_poll(page, samples=7, gap=100)
            out['layer_rms'][k] = round(r, 5)
            check('레이어 단독 합성 출력 ' + k, r > 0.0004, r)
        # 레이어 하나만 켜진 상태에서 다른 레이어를 켜면 자동 재생 확인용 아님(이미 재생 중)

        # ── 프리셋 16종 ──
        page.click('[data-toggle="pink"]')  # 임의 수동 변경
        page.wait_for_timeout(120)
        for pid, exp in PRESETS.items():
            page.click('[data-preset="%s"]' % pid)
            page.wait_for_timeout(420)
            st = page.evaluate("() => ({p: SoundON.debug().preset, layers: SoundON.debug().layers, playing: SoundON.debug().playing, active: SoundON.debug().activeKeys})")
            ok = st['p'] == pid
            for k in KEYS:
                want_on = k in exp
                want_vol = exp.get(k)
                lay = st['layers'][k]
                if lay['on'] != want_on:
                    ok = False
                if want_on and lay['vol'] != want_vol:
                    ok = False
            active_chip = page.locator('#presetList .preset.is-active').count() == 1 and page.get_attribute('[data-preset="%s"]' % pid, 'aria-pressed') == 'true'
            badge = page.inner_text('#presetBadge') if page.locator('#presetBadge').is_visible() else ''
            check('프리셋 ' + pid, ok and active_chip and st['playing'] and badge.strip() != '', {'ok': ok, 'chip': active_chip, 'badge': badge, 'active': st['active']})
            if not ok:
                out.setdefault('preset_debug', {})[pid] = st

        # ── 실제 녹음·음악 활성 검증( v7: 깊은 수면·카페 음악·집중 모드·자장가 파도는 빗소리 0 ) · 바다 산책 · 밤 온천·계곡 · 도서관 · 폭풍우 밤 ──
        for pid, want_keys in [('sleep', {'sleep': 84}), ('raincafe', {'cafemusic': 78}), ('focus', {'library': 92}), ('ocean', {'ocean': 72, 'wind': 20}), ('lullaby', {'pink': 72, 'sleep': 52}), ('onsen', {'onsen': 76}), ('library', {'library': 78}), ('storm', {'thunder': 82, 'rain': 66}), ('snow', {'snow': 18, 'campfire': 68})]:
            page.click('[data-preset="%s"]' % pid)
            page.wait_for_timeout(900)
            st2 = page.evaluate("() => ({p: SoundON.debug().preset, playing: SoundON.debug().playing, active: SoundON.debug().activeKeys, layers: SoundON.audio().layers, loops: SoundON.audio().loopSources, samples: SoundON.audio().samples, rms: SoundON.audio().rms, status: document.getElementById('heroStatus').textContent})")
            keys_ok = set(st2['active']) == set(want_keys.keys()) and all(st2['layers'][k]['on'] and st2['layers'][k]['target'] > 0.03 and abs(st2['layers'][k]['target'] - (want_keys[k] / 100.0) ** 1.7) < 0.005 for k in want_keys)
            check('프리셋 %s: 활성 레이어·활성 볼륨' % pid, st2['p'] == pid and st2['playing'] and keys_ok, {'active': st2['active'], 'targets': {k: round(st2['layers'][k]['target'], 3) for k in want_keys}})
            check('프리셋 %s: 실제 오디오 출력(rms)' % pid, st2['rms'] > 0.0008, st2['rms'])
            if pid in ('sleep', 'raincafe', 'focus', 'lullaby'):
                check('v7 %s: 빗소리 꺼짐(on=false·목표음량 0)' % pid, st2['layers']['rain']['on'] is False and st2['layers']['rain']['target'] == 0, {'on': st2['layers']['rain']['on'], 'target': st2['layers']['rain']['target']})
            if pid == 'sleep':
                check('깊은 수면: 수면 앰비언트만 (빗소리 꺼짐, 합성 핑크·천둥·바람 없음)', st2['loops'].get('sleep', 0) >= 1 and st2['samples'].get('sleepAmbient') == 'ok' and (not st2['layers']['rain']['on']) and (not st2['layers']['pink']['on']) and (not st2['layers']['thunder']['on']) and (not st2['layers']['wind']['on']), {'loops': st2['loops'], 'active': st2['active']})
                check('깊은 수면: 상태 문구에 수면 앰비언트', '수면 앰비언트' in st2['status'] and '빗소리' not in st2['status'], st2['status'])
            if pid == 'raincafe':
                check('카페 음악: 카페 재즈 피아노만 (빗소리 0·카페 웅성거림 꺼짐)', st2['loops'].get('cafemusic', 0) >= 1 and st2['samples'].get('cafeMusic') == 'ok' and abs(st2['layers']['cafemusic']['target'] - 0.655) < 0.005 and (not st2['layers']['cafe']['on']) and (not st2['layers']['rain']['on']), {'loops': st2['loops'], 'targets': {k: round(st2['layers'][k]['target'], 3) for k in ['rain', 'cafemusic', 'cafe']}})
                check('카페 음악: 상태 문구 카페 음악 (빗소리 없음)', '카페 음악' in st2['status'] and '빗소리' not in st2['status'], st2['status'])
            if pid == 'focus':
                check('v8 집중 모드: 열람실 녹음(library_real) 단독 92 — 카페 피아노 완전 제거 (빗소리·카페·포근한 파도 없음)', st2['active'] == ['library'] and st2['loops'].get('library', 0) == 1 and st2['samples'].get('libraryReal') == 'ok' and abs(st2['layers']['library']['target'] - 0.868) < 0.005 and (not st2['layers']['cafemusic']['on']) and st2['layers']['cafemusic']['target'] == 0 and (not st2['layers']['rain']['on']) and (not st2['layers']['pink']['on']) and (not st2['layers']['cafe']['on']), {'loops': st2['loops'], 'active': st2['active'], 'targets': {k: round(st2['layers'][k]['target'], 3) for k in ['library', 'cafemusic']}})
                check('v8 집중 모드: 상태 문구에 도서관, 카페 음악 없음', '도서관' in st2['status'] and '카페 음악' not in st2['status'], st2['status'])
            if pid == 'ocean':
                check('바다 산책: 실제 ocean_real.mp3 파도 활성', st2['loops'].get('ocean', 0) >= 1 and st2['samples'].get('oceanReal') == 'ok', {'loops': st2['loops'], 'target': st2['layers']['ocean']['target']})
            if pid == 'lullaby':
                check('자장가 파도: 포근한 실제 밤 파도 + 수면 앰비언트 (빗소리·합성 핑크노이즈 없음)', st2['loops'].get('pink', 0) >= 1 and st2['loops'].get('sleep', 0) >= 1 and (not st2['layers']['rain']['on']) and st2['samples'].get('gentleWaves') == 'ok' and st2['samples'].get('sleepAmbient') == 'ok', {'loops': st2['loops'], 'targets': {k: round(st2['layers'][k]['target'], 3) for k in ['pink', 'sleep', 'rain']}})
            if pid == 'library':
                check('조용한 도서관: 실제 library_real.mp3 재생 활성', st2['loops'].get('library') == 1 and st2['samples'].get('libraryReal') == 'ok' and abs(st2['layers']['library']['target'] - 0.655) < 0.005, {'loops': st2['loops'], 'target': st2['layers']['library']['target']})
            if pid == 'storm':
                check('폭풍우 밤: 실제 천둥소리 + 굵은 폭우(rain_real) 활성', st2['loops'].get('thunder') == 1 and st2['loops'].get('rain') == 1 and st2['samples'].get('thunderReal') == 'ok' and st2['samples'].get('rainReal') == 'ok', {'loops': st2['loops'], 'targets': {k: round(st2['layers'][k]['target'], 3) for k in ['thunder', 'rain']}})
            if pid == 'snow':
                check('눈 오는 오두막: 장작불 68 + 겨울 바람 18 (바람은 은은하게)', st2['layers']['campfire']['on'] and st2['layers']['campfire']['vol'] == 68 and abs(st2['layers']['campfire']['target'] - 0.519) < 0.005 and st2['layers']['snow']['on'] and st2['layers']['snow']['vol'] == 18 and abs(st2['layers']['snow']['target'] - 0.054) < 0.005 and '장작불' in st2['status'] and st2['layers']['campfire']['vol'] > st2['layers']['snow']['vol'] * 3, {'vols': {k: st2['layers'][k]['vol'] for k in ['snow', 'campfire']}, 'targets': {k: round(st2['layers'][k]['target'], 3) for k in ['snow', 'campfire']}, 'status': st2['status']})
            if pid == 'onsen':
                check('밤 온천·계곡: 실제 stream_real.mp3 재생 활성', st2['loops'].get('onsen') == 1 and st2['samples'].get('streamReal') == 'ok' and abs(st2['layers']['onsen']['target'] - 0.627) < 0.005, {'loops': st2['loops'], 'target': st2['layers']['onsen']['target']})

        # ── 신규 4종 프리셋: 장면·파티클 확인 ──
        for pid, want_scene, want_fx in [('playground', 'playground', ['sunmotes']), ('nightforest', 'nightforest', ['moonfog', 'fireflies']),
                                         ('cricket', 'night', ['fireflies']), ('morningdew', 'morningdew', ['dewglint'])]:
            page.click('[data-preset="%s"]' % pid)
            page.wait_for_timeout(700)
            try:
                page.wait_for_function("(id) => window.SoundON.scene().shown === id", arg=want_scene, timeout=5000)
            except Exception:
                pass
            sc = page.evaluate("() => window.SoundON.scene()")
            h1 = sc['hash']
            page.wait_for_timeout(400)
            h2 = page.evaluate("window.SoundON.scene().hash")
            check('신규 프리셋 %s → 장면 %s · fx %s' % (pid, want_scene, '+'.join(want_fx)),
                  sc['shown'] == want_scene and sc['scene'] == want_scene and sorted(sc['fx']) == sorted(want_fx) and sc['animating'] and h1 != h2 and sc['painted'] > 0,
                  {'shown': sc['shown'], 'fx': sc['fx'], 'changed': h1 != h2, 'painted': sc['painted']})
            check('신규 프리셋 %s: 배지 표시' % pid, page.locator('#presetBadge').is_visible() and page.inner_text('#presetBadge').strip() != '', page.inner_text('#presetBadge') if page.locator('#presetBadge').is_visible() else '')

        # 프리셋이 멈춘 상태에서 누르면 자동 재생
        page.click('[data-preset="focus"]')
        page.wait_for_timeout(300)
        page.click('#playBtn')
        page.wait_for_timeout(600)
        check('프리셋 후 일시정지', not page.evaluate("SoundON.debug().playing"))
        page.click('[data-preset="ocean"]')
        page.wait_for_timeout(700)
        d = dbg(page)
        check('정지 중 프리셋 클릭 → 자동 재생', d['app']['playing'] and d['app']['preset'] == 'ocean' and d['audio']['ctxState'] == 'running', d['app']['preset'])

        # ── 수면 타이머 ──
        page.click('[data-preset="raincafe"]')
        page.wait_for_timeout(400)
        page.click('#timerList [data-min="30"]')
        page.wait_for_timeout(350)
        t1 = page.inner_text('#timerBadgeText') if page.locator('#timerBadge').is_visible() else ''
        d = dbg(page)
        check('타이머 30분 시작', d['app']['timerMin'] == 30 and d['app']['timerEnd'] is not None and re.match(r'^(30:00|29:5\d)$', t1) and page.locator('#timerBadge').is_visible(), {'t': t1, 'timerMin': d['app']['timerMin']})
        check('타이머 시작 토스트', '30분 타이머를 시작했어요' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.wait_for_timeout(1500)
        t2 = page.inner_text('#timerBadgeText')
        check('타이머 카운트다운 감소', t2 != t1 and re.match(r'^29:5\d$', t2), {'t1': t1, 't2': t2})
        page.click('#timerList [data-min="0"]')
        page.wait_for_timeout(400)
        d = dbg(page)
        check('타이머 취소(계속 듣기)', d['app']['timerMin'] == 0 and d['app']['timerEnd'] is None and (not page.locator('#timerBadge').is_visible()) and page.evaluate("SoundON.audio().fadeFactor") == 1, d['app']['timerEnd'])
        # 같은 칩 다시 누르면 취소
        page.click('#timerList [data-min="15"]')
        page.wait_for_timeout(250)
        on15 = page.evaluate("SoundON.debug().timerEnd") is not None
        page.click('#timerList [data-min="15"]')
        page.wait_for_timeout(250)
        check('타이머 같은 칩 재클릭 → 취소', on15 and page.evaluate("SoundON.debug().timerMin") == 0 and page.evaluate("SoundON.debug().timerEnd") is None)
        # 정지 중 선택 → 시작 시 카운트다운
        page.click('#playBtn')
        page.wait_for_timeout(600)
        page.click('#timerList [data-min="45"]')
        page.wait_for_timeout(250)
        check('정지 중 45분 선택 → 45:00 표시', page.locator('#timerBadge').is_visible() and page.inner_text('#timerBadgeText') == '45:00', page.inner_text('#timerBadgeText'))
        page.click('#playBtn')
        page.wait_for_timeout(1300)
        t45 = page.inner_text('#timerBadgeText')
        check('재생 시작 → 45분 카운트다운', re.match(r'^44:5\d$', t45) is not None, t45)
        page.click('#timerList [data-min="0"]')
        page.wait_for_timeout(200)

        # 10초 페이드아웃 → 자동 정지
        page.evaluate("SoundON.setTimerEndIn(9500)")
        page.wait_for_timeout(1300)
        fade_mid = page.evaluate("SoundON.audio().fadeFactor")
        check('종료 10초 전 페이드아웃 시작', 0.5 < fade_mid < 0.95, fade_mid)
        try:
            page.wait_for_function("() => SoundON.debug().playing === false", timeout=12000)
        except Exception:
            pass
        page.wait_for_timeout(500)
        d = dbg(page)
        check('타이머 종료 → 자동 정지', (not d['app']['playing']) and d['audio']['ctxState'] == 'suspended' and d['app']['timerMin'] == 0 and d['app']['timerEnd'] is None, d['app'])
        check('타이머 종료 토스트', '타이머가 끝나 조용히 멈췄어요' in page.inner_text('#toast'), page.inner_text('#toast'))
        check('타이머 종료 후 배지 숨김', not page.locator('#timerBadge').is_visible())

        # ── 내 조합 저장·불러오기·삭제 ──
        page.evaluate("localStorage.removeItem('soundon_v1_mixes')")
        page.click('[data-preset="campfire"]')
        page.wait_for_timeout(400)
        page.click('[data-toggle="rain"]')
        set_vol(page, 'rain', 80)
        set_vol(page, 'night', 20)
        page.wait_for_timeout(250)
        snap = page.evaluate("SoundON.debug().layers")
        page.fill('#mixName', '비 오는 밤')
        page.click('#mixSave')
        page.wait_for_timeout(350)
        d = dbg(page)
        stored = page.evaluate("JSON.parse(localStorage.getItem('soundon_v1_mixes') || '[]')")
        check('조합 저장: localStorage 1개', len(stored) == 1 and stored[0]['name'] == '비 오는 밤' and d['app']['mixes'] == 1, stored[:1])
        check('조합 저장: 카드 표시', page.locator('#mixList .mix-item').count() == 1 and '비 오는 밤' in page.inner_text('#mixList') and page.inner_text('#mixCount') == '1/10')
        check('조합 저장: 토스트', '「비 오는 밤」 저장했어요' in page.inner_text('#toast'), page.inner_text('#toast'))
        check('조합 저장: 볼륨·켜짐 일치', all(stored[0]['layers'][k]['on'] == snap[k]['on'] and stored[0]['layers'][k]['vol'] == snap[k]['vol'] for k in KEYS))
        check('조합 저장 후 입력칸 비움', page.input_value('#mixName') == '')

        page.click('[data-preset="focus"]')
        page.wait_for_timeout(350)
        check('불러오기 전 프리셋 변경', page.evaluate("SoundON.debug().preset") == 'focus')
        page.click('#mixList [data-load]')
        page.wait_for_timeout(550)
        d = dbg(page)
        same = all(d['app']['layers'][k]['on'] == snap[k]['on'] and d['app']['layers'][k]['vol'] == snap[k]['vol'] for k in KEYS)
        check('조합 불러오기: 레이어 복원', same and d['app']['preset'] is None and d['app']['playing'], d['app']['activeKeys'])
        check('조합 불러오기: 토스트', '「비 오는 밤」 불러왔어요' in page.inner_text('#toast'), page.inner_text('#toast'))
        check('조합 불러오기: UI 카드 반영', page.locator('.layer[data-layer="rain"]').get_attribute('data-on') == 'true' and page.eval_on_selector('[data-vol="rain"]', 'e => e.value') == '80')

        # 새로고침 후 유지
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        d = dbg(page)
        pers = all(d['app']['layers'][k]['on'] == snap[k]['on'] and d['app']['layers'][k]['vol'] == snap[k]['vol'] for k in KEYS)
        check('새로고침 후 조합·믹서 상태 유지', pers and d['app']['mixes'] == 1 and '비 오는 밤' in page.inner_text('#mixList'), d['app']['activeKeys'])
        check('새로고침 후 마지막 상태(정지)', d['app']['playing'] is False and d['audio']['initialized'] is False)

        # 삭제
        page.click('#mixList .mix-del')
        page.wait_for_timeout(300)
        d = dbg(page)
        check('조합 삭제', d['app']['mixes'] == 0 and page.locator('#mixList .mix-item').count() == 0 and page.locator('#mixEmpty').is_visible() and page.evaluate("JSON.parse(localStorage.getItem('soundon_v1_mixes')||'[]')") == [])
        check('조합 삭제: 토스트', '「비 오는 밤」 삭제했어요' in page.inner_text('#toast'), page.inner_text('#toast'))

        # 최대 10개 + 이름 없으면 자동 이름
        page.evaluate("""() => {
            const arr = [];
            for (let i = 1; i <= 10; i++) arr.push({ id: 'seed' + i, name: '조합 ' + i, layers: { rain: { on: true, vol: 40 } }, ts: i });
            localStorage.setItem('soundon_v1_mixes', JSON.stringify(arr));
        }""")
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        check('저장 조합 10개 표시', page.locator('#mixList .mix-item').count() == 10 and page.inner_text('#mixCount') == '10/10', page.locator('#mixList .mix-item').count())
        page.fill('#mixName', '열한 번째')
        page.click('#mixSave')
        page.wait_for_timeout(300)
        check('최대 10개 제한', page.evaluate("SoundON.debug().mixes") == 10 and '최대 10개까지 저장할 수 있어요' in page.inner_text('#toast'), page.inner_text('#toast'))
        check('10개 초과 저장 안 됨', len(page.evaluate("JSON.parse(localStorage.getItem('soundon_v1_mixes')||'[]')")) == 10)
        page.evaluate("localStorage.removeItem('soundon_v1_mixes')")
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.click('#mixSave')
        page.wait_for_timeout(300)
        check('빈 이름 → 자동 이름 「내 조합 1」', '내 조합 1' in page.inner_text('#mixList'), page.inner_text('#mixList'))
        page.evaluate("localStorage.removeItem('soundon_v1_mixes')")

        # ── 스크린샷 1: 홈 (KO) ──
        page.evaluate("localStorage.removeItem('soundon_v1_state'); localStorage.removeItem('soundon_lang');")
        page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.click('[data-preset="sleep"]')
        page.wait_for_timeout(400)
        page.click('#timerList [data-min="30"]')
        page.wait_for_timeout(3000)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        p1 = os.path.join(SHOTS, 'soundon-home.png')
        page.screenshot(path=p1, full_page=False)
        out['shots'].append('downloads/soundon-home.png')

        # ── 스크린샷 2: 믹서 (KO) ──
        page.click('[data-preset="raincafe"]')
        page.wait_for_timeout(450)
        page.evaluate("document.getElementById('mixerTitle').scrollIntoView({block:'start'}); window.scrollBy(0, -12)")
        page.wait_for_timeout(450)
        p2 = os.path.join(SHOTS, 'soundon-mixer.png')
        page.screenshot(path=p2, full_page=False)
        out['shots'].append('downloads/soundon-mixer.png')

        # ── 스크린샷 3: 카페 음악 대표 (v7 — 잔잔한 카페 재즈 피아노만) ──
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(3200)
        page.screenshot(path=os.path.join(SHOTS, 'soundon-cafe-v5.png'), full_page=False)
        out['shots'].append('downloads/soundon-cafe-v5.png')

        # 오버플로(가로 넘침) 확인
        ov = page.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
        check('가로 넘침 없음(390px)', ov['sw'] <= ov['cw'] + 1, ov)
        page.click('#playBtn')  # 정지
        page.wait_for_timeout(400)

        # ══════════════════ EN ══════════════════
        page.goto(base + ('&' if '?' in base else '?') + 'lang=en', wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.evaluate("localStorage.removeItem('soundon_v1_mixes'); localStorage.removeItem('soundon_v1_state');")
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        ebody = page.inner_text('body')
        check('EN: html lang=en · 버튼 EN', page.evaluate("document.documentElement.lang") == 'en' and page.inner_text('#langBtn').strip() == 'EN')
        check('EN: 타이틀·브랜드 SoundON', 'SoundON' in page.title() and 'SoundON' in page.inner_text('#brandName'), page.title())
        check('EN: 레이어 18종', all(n in ebody for n in EN_LAYERS), [n for n in EN_LAYERS if n not in ebody])
        check('EN: 프리셋 16종', all(n in ebody for n in EN_PRESETS), [n for n in EN_PRESETS if n not in ebody])
        check('EN: 타이머 6종', all(n in ebody for n in EN_TIMERS), [n for n in EN_TIMERS if n not in ebody])
        check('EN: 섹션 제목', all(n in ebody for n in ['Presets', 'Sleep Timer', '18-Sound Mixer', 'My Mixes']))
        check('EN: 하단 고지', 'DAONSOFT · 100% Free · No Ads · No Sign-up' in ebody, [l for l in ebody.split('\n') if 'DAONSOFT' in l])
        bad = scan(page)
        out['hangul']['en'] = bad[:10]
        check('EN: 잔존 한글 0자', len(bad) == 0, bad[:6])

        page.click('#coverBtn')
        page.wait_for_timeout(600)
        check('EN: 표지 로고·서브카피', page.inner_text('#coverTitle').strip() == 'SoundON' and 'night' in page.inner_text('.cover-sub').lower(), [page.inner_text('#coverTitle'), page.inner_text('.cover-sub')])
        check('EN: 표지 버튼 Begin', 'Begin' in page.inner_text('#coverStart') and page.inner_text('#coverBtn').find('Cover') >= 0, [page.inner_text('#coverStart'), page.inner_text('#coverBtn')])
        bad_cov = scan(page)
        check('EN: 표지에 잔존 한글 0자', len(bad_cov) == 0, bad_cov[:6])
        page.keyboard.press('Escape')
        page.wait_for_function("() => window.SoundON.cover().hidden", timeout=4000)
        page.wait_for_timeout(200)

        page.click('#playBtn')
        page.wait_for_timeout(900)
        d = dbg(page)
        check('EN: 재생·AudioContext', d['app']['playing'] and d['audio']['ctxState'] == 'running' and d['audio']['rms'] > 0.001, d['audio']['rms'])
        check('EN: 상태 문구', 'Now playing' in page.inner_text('#heroStatus') and 'Rain' in page.inner_text('#heroStatus'), page.inner_text('#heroStatus'))
        page.click('[data-toggle="cafe"]')
        page.wait_for_timeout(200)
        set_vol(page, 'cafe', 77)
        page.wait_for_timeout(200)
        check('EN: 레이어 토글·볼륨', page.evaluate("SoundON.debug().layers.cafe.on") and page.evaluate("SoundON.debug().layers.cafe.vol") == 77)
        page.click('[data-preset="raincafe"]')
        page.wait_for_timeout(400)
        check('EN: 프리셋 적용', page.evaluate("SoundON.debug().preset") == 'raincafe' and page.evaluate("SoundON.debug().playing"))
        page.click('[data-preset="playground"]')
        page.wait_for_timeout(600)
        check('EN: 신규 프리셋 playground → Sunny Window · 장면 playground', page.evaluate("SoundON.debug().preset") == 'playground' and 'Sunny Window' in page.inner_text('#presetBadge') and page.evaluate("SoundON.scene().shown") == 'playground')
        page.click('[data-preset="cricket"]')
        page.wait_for_timeout(400)
        check('EN: 신규 프리셋 cricket → Cricket Night', page.evaluate("SoundON.debug().preset") == 'cricket' and 'Cricket Night' in page.inner_text('#presetBadge'))
        page.click('[data-preset="raincafe"]')
        page.wait_for_timeout(300)
        page.click('#timerList [data-min="30"]')
        page.wait_for_timeout(350)
        check('EN: 타이머 시작·토스트', page.locator('#timerBadge').is_visible() and '30-minute timer started' in page.inner_text('#toast'), page.inner_text('#toast'))
        bad2 = scan(page)
        check('EN: 동작 중에도 한글 0자', len(bad2) == 0, bad2[:6])
        page.wait_for_timeout(2500)  # 타이머 토스트가 사라진 뒤 깨끗한 화면으로 캡처
        # EN 스크린샷용 상태: 프리셋 + 타이머 + 재생 중
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(SHOTS, 'soundon-en.png'), full_page=False)
        out['shots'].append('downloads/soundon-en.png')
        # EN 조합 저장/불러오기/삭제 (토스트 영문)
        page.fill('#mixName', 'Test Mix')
        page.click('#mixSave')
        page.wait_for_timeout(300)
        check('EN: 조합 저장·토스트', page.evaluate("SoundON.debug().mixes") == 1 and 'Saved “Test Mix”' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.click('#mixList [data-load]')
        page.wait_for_timeout(300)
        check('EN: 조합 불러오기 토스트', 'Loaded “Test Mix”' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.click('#mixList .mix-del')
        page.wait_for_timeout(250)
        check('EN: 조합 삭제 토스트', 'Deleted “Test Mix”' in page.inner_text('#toast'), page.inner_text('#toast'))
        bad3 = scan(page)
        check('EN: 조합 동작 후에도 한글 0자', len(bad3) == 0, bad3[:6])
        page.click('#playBtn')
        page.wait_for_timeout(500)
        check('EN: 일시정지', not page.evaluate("SoundON.debug().playing") and 'Paused' in page.inner_text('#heroStatus'))

        # ══════════════════ JA ══════════════════
        page.goto(base + ('&' if '?' in base else '?') + 'lang=ja', wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.evaluate("localStorage.removeItem('soundon_v1_mixes'); localStorage.removeItem('soundon_v1_state');")
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        jbody = page.inner_text('body')
        check('JA: html lang=ja · 버튼 JA', page.evaluate("document.documentElement.lang") == 'ja' and page.inner_text('#langBtn').strip() == 'JA')
        check('JA: 타이틀·브랜드 サウンドON', 'サウンドON' in page.title() and 'サウンドON' in page.inner_text('#brandName'), page.title())
        check('JA: 레이어 18종', all(n in jbody for n in JA_LAYERS), [n for n in JA_LAYERS if n not in jbody])
        check('JA: 프리셋 16종', all(n in jbody for n in JA_PRESETS), [n for n in JA_PRESETS if n not in jbody])
        check('JA: 타이머 6종', all(n in jbody for n in JA_TIMERS), [n for n in JA_TIMERS if n not in jbody])
        check('JA: 섹션 제목', all(n in jbody for n in ['プリセット', 'スリープタイマー', '18音サウンドミキサー', 'マイミックス']))
        check('JA: 하단 고지', 'DAONSOFT · 100%無料 · 広告なし · 登録不要' in jbody, [l for l in jbody.split('\n') if 'DAONSOFT' in l])
        jbad = scan(page)
        out['hangul']['ja'] = jbad[:10]
        check('JA: 잔존 한글 0자', len(jbad) == 0, jbad[:6])

        page.click('#coverBtn')
        page.wait_for_timeout(600)
        check('JA: 표지 로고·서브카피', page.inner_text('#coverTitle').strip() == 'サウンドON' and '深い夜' in page.inner_text('.cover-sub'), [page.inner_text('#coverTitle'), page.inner_text('.cover-sub')])
        check('JA: 표지 버튼 はじめる', 'はじめる' in page.inner_text('#coverStart'), page.inner_text('#coverStart'))
        jbad_cov = scan(page)
        check('JA: 표지에 잔존 한글 0자', len(jbad_cov) == 0, jbad_cov[:6])
        page.keyboard.press('Escape')
        page.wait_for_function("() => window.SoundON.cover().hidden", timeout=4000)
        page.wait_for_timeout(200)

        page.click('#playBtn')
        page.wait_for_timeout(900)
        d = dbg(page)
        check('JA: 재생·AudioContext', d['app']['playing'] and d['audio']['ctxState'] == 'running' and d['audio']['rms'] > 0.001, d['audio']['rms'])
        check('JA: 상태 문구', '再生中' in page.inner_text('#heroStatus') and '雨音' in page.inner_text('#heroStatus'), page.inner_text('#heroStatus'))
        page.click('[data-preset="campfire"]')
        page.wait_for_timeout(450)
        check('JA: 프리셋 적용', page.evaluate("SoundON.debug().preset") == 'campfire' and page.evaluate("SoundON.debug().playing") and 'キャンプファイヤーの夜' in page.inner_text('#presetBadge'))
        page.click('[data-preset="nightforest"]')
        page.wait_for_timeout(600)
        check('JA: 신규 프리셋 nightforest → 夜の森 · 장면 nightforest', page.evaluate("SoundON.debug().preset") == 'nightforest' and '夜の森' in page.inner_text('#presetBadge') and page.evaluate("SoundON.scene().shown") == 'nightforest')
        page.click('[data-preset="morningdew"]')
        page.wait_for_timeout(600)
        check('JA: 신규 프리셋 morningdew → 朝露', page.evaluate("SoundON.debug().preset") == 'morningdew' and '朝露' in page.inner_text('#presetBadge') and page.evaluate("SoundON.scene().shown") == 'morningdew')
        check('JA: 신규 모드 동작 중 한글 0자', len(scan(page)) == 0, scan(page)[:4])
        page.click('[data-preset="campfire"]')
        page.wait_for_timeout(350)
        page.click('#timerList [data-min="15"]')
        page.wait_for_timeout(350)
        check('JA: 타이머 시작·토스트', page.locator('#timerBadge').is_visible() and '15分のタイマーを開始しました' in page.inner_text('#toast'), page.inner_text('#toast'))
        page.click('[data-toggle="wind"]')
        page.wait_for_timeout(200)
        check('JA: 레이어 토글', not page.evaluate("SoundON.debug().layers.wind.on"))
        page.fill('#mixName', '雨の夜')
        page.click('#mixSave')
        page.wait_for_timeout(300)
        check('JA: 조합 저장·토스트', page.evaluate("SoundON.debug().mixes") == 1 and '「雨の夜」を保存しました' in page.inner_text('#toast'), page.inner_text('#toast'))
        jbad2 = scan(page)
        check('JA: 동작 후에도 한글 0자', len(jbad2) == 0, jbad2[:6])
        page.click('#playBtn')
        page.wait_for_timeout(400)
        page.evaluate("localStorage.removeItem('soundon_v1_mixes'); localStorage.removeItem('soundon_v1_state');")

        # ══════════════════ 언어 전환 버튼 왕복 ══════════════════
        page.goto(base + ('&' if '?' in base else '?') + 'lang=ko', wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.evaluate("localStorage.removeItem('soundon_lang');")
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        seq = []
        page.click('#langBtn'); page.wait_for_timeout(350)
        seq.append((page.evaluate("document.documentElement.lang"), page.evaluate("localStorage.getItem('soundon_lang')"), page.inner_text('#langBtn').strip(), len(scan(page))))
        page.click('#langBtn'); page.wait_for_timeout(350)
        seq.append((page.evaluate("document.documentElement.lang"), page.evaluate("localStorage.getItem('soundon_lang')"), page.inner_text('#langBtn').strip(), len(scan(page))))
        page.click('#langBtn'); page.wait_for_timeout(350)
        seq.append((page.evaluate("document.documentElement.lang"), page.evaluate("localStorage.getItem('soundon_lang')"), page.inner_text('#langBtn').strip(), len(scan(page))))
        out['lang_cycle'] = seq
        check('언어 버튼 KO→EN→JA→KO', seq[0][0] == 'en' and seq[1][0] == 'ja' and seq[2][0] == 'ko' and seq[0][2] == 'EN' and seq[1][2] == 'JA' and seq[2][2] == 'KO', seq)
        check('전환 즉시 한글 0자(EN/JA)', seq[0][3] == 0 and seq[1][3] == 0)
        check('전환 후 localStorage 저장', seq[0][1] == 'en' and seq[1][1] == 'ja' and seq[2][1] == 'ko')
        check('KO 복귀 시 한국어 UI', '감성 프리셋' in page.inner_text('body') and '사운드ON' in page.inner_text('#brandName'))
        check('전환 URL ?lang= 반영', 'lang=ko' in page.url, page.url)
        kbad = scan(page)
        check('KO 모드 정상(한글 존재)', len(kbad) > 0)

        # ══════════════════ 자동 감지(브라우저 언어) ══════════════════
        for loc, expect in [('en-US', 'en'), ('ja-JP', 'ja'), ('ko-KR', 'ko')]:
            c2 = browser.new_context(viewport={'width': 390, 'height': 844}, locale=loc)
            pg2 = c2.new_page()
            pg2.goto(base, wait_until='networkidle')
            pg2.wait_for_selector('#layerList .layer')
            got = pg2.evaluate("document.documentElement.lang")
            check('자동 감지 ' + loc + ' → ' + expect, got == expect, got)
            c2.close()
        c3 = browser.new_context(viewport={'width': 390, 'height': 844}, locale='en-US')
        pg3 = c3.new_page()
        pg3.goto(base + ('&' if '?' in base else '?') + 'lang=ko', wait_until='networkidle')
        pg3.wait_for_selector('#layerList .layer')
        check('쿼리 ?lang=ko 우선', pg3.evaluate("document.documentElement.lang") == 'ko')
        c3.close()

        # ══════════════════ PWA·정적 파일 ══════════════════
        page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        man_href = page.get_attribute('link[rel="manifest"]', 'href')
        check('manifest 링크', man_href and 'manifest.json' in man_href, man_href)
        try:
            r = page.request.get(base.rstrip('/') + '/manifest.json')
            man = json.loads(r.text())
            check('manifest.json 200 · 4아이콘', r.ok and len(man.get('icons', [])) == 4 and man.get('short_name') == '사운드ON', man.get('short_name'))
        except Exception as e:
            check('manifest.json 200 · 4아이콘', False, e)
        ok_icons = []
        for f in ICON_FILES:
            try:
                r2 = page.request.get(base.rstrip('/') + '/' + f)
                ok_icons.append(r2.ok and len(r2.body()) > 200)
            except Exception:
                ok_icons.append(False)
        check('아이콘 8종 200', all(ok_icons), list(zip(ICON_FILES, ok_icons)))
        try:
            r3 = page.request.get(base.rstrip('/') + '/sw.js')
            check('sw.js 200 · 캐시 버전 v8', r3.ok and 'soundon-shell-v8' in r3.text())
        except Exception as e:
            check('sw.js 200 · 캐시 버전', False, e)
        ok_media = []
        for f in ['assets/cover/cover.jpg', 'assets/scenes/playground.jpg', 'assets/scenes/nightforest.jpg', 'assets/scenes/morningdew.jpg',
                  'assets/audio/playground.mp3', 'assets/audio/nightforest.mp3', 'assets/audio/owl.mp3',
                  'assets/audio/cricket-chorus.mp3', 'assets/audio/cricket-lone.mp3', 'assets/audio/bird.mp3',
                  'assets/audio/rain_real.mp3', 'assets/audio/stream_real.mp3', 'assets/audio/cafe_jazz.mp3', 'assets/audio/library_real.mp3',
                  'assets/audio/cafe_ambient.mp3', 'assets/audio/ocean_real.mp3', 'assets/audio/gentle_waves.mp3', 'assets/audio/thunder_real.mp3', 'assets/audio/sleep_ambient.mp3']:
            try:
                rm = page.request.get(base.rstrip('/') + '/' + f)
                ok_media.append(rm.ok and len(rm.body()) > 10000)
            except Exception:
                ok_media.append(False)
        check('표지·신규 장면 3종·내장 음원 15종 HTTP 200', all(ok_media), ok_media)
        page.wait_for_timeout(1500)
        sw_reg = page.evaluate("async () => { try { const regs = await navigator.serviceWorker.getRegistrations(); return regs.length; } catch (e) { return -1; } }")
        check('서비스 워커 등록', sw_reg >= 1, sw_reg)
        page.wait_for_timeout(400)

        kctx.close()
        browser.close()

    # ── 허브 확인 ──
    if not SKIP_HUB:
        hub_url = 'https://kiyoung762-design.github.io/' if LIVE else 'file://' + os.path.join(WS, 'hub-repo', 'index.html')
        try:
            if LIVE:
                req = urllib.request.Request(hub_url, headers={'User-Agent': 'soundon-verify'})
                html = urllib.request.urlopen(req, timeout=15).read().decode('utf-8', 'replace')
            else:
                html = open(os.path.join(WS, 'hub-repo', 'index.html'), encoding='utf-8').read()
            check('허브: 사운드ON 카드 ./sound-on/', 'href="./sound-on/"' in html and './sound-on/icons/icon-192.png' in html and '사운드ON' in html)
            check('허브: 앱 수 표기(28개 이상)', bool(re.search(r'앱\s*(?:<b>)?(\d+)개', html)) and int(re.search(r'앱\s*(?:<b>)?(\d+)개', html).group(1)) >= 28 and '만든 앱 27개' not in html)
        except Exception as e:
            check('허브 확인', False, e)

    errs = [c for c in out['console'] if c['type'] in ('error', 'requestfailed', 'http')]
    out['console_errors'] = errs
    check('콘솔 오류 0', len(errs) == 0, errs[:5])
    check('pageerror 0', len(out['errors']) == 0, out['errors'][:5])
    return out


def main():
    srv = None
    if LIVE:
        base = LIVE if LIVE.endswith('/') else LIVE + '/'
    else:
        srv, base = serve()
    try:
        res = run(base)
    finally:
        if srv:
            srv.shutdown()
    passed = sum(1 for c in res['checks'] if c['ok'])
    total = len(res['checks'])
    failed = [c for c in res['checks'] if not c['ok']]
    print(json.dumps({
        'base': res['base'], 'passed': passed, 'total': total, 'failed': failed,
        'layer_rms': res.get('layer_rms'), 'samples': res.get('samples'), 'hangul': res.get('hangul'), 'lang_cycle': res.get('lang_cycle'),
        'console_errors': res.get('console_errors', []), 'pageerrors': res.get('errors', []),
        'shots': res['shots']
    }, ensure_ascii=False, indent=2))
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
