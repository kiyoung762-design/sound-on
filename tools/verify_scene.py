#!/usr/bin/env python3
"""사운드ON — 상황별 움직이는 감성 배경 검증 (Playwright 390×844 · 로컬/라이브).

  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py
  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py https://kiyoung762-design.github.io/sound-on/

확인: 8종 장면 이미지 로드·상황별 크로스페이드·Canvas 프레임 변화(픽셀 해시)·믹스 합성·
      번개 플래시·배경 토글/저장·reduced-motion·EN/JA 문구·가독성 스크림·콘솔 오류 0·
      대표 스크린샷 downloads/soundon-scene-{rain,fire,cafe}.png
"""
import sys, os, re, json, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
WS = os.path.abspath(os.path.join(ROOT, '..'))
SHOTS = os.path.join(WS, 'downloads')
os.makedirs(SHOTS, exist_ok=True)
LIVE = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else None

KEYS = ['rain', 'thunder', 'campfire', 'ocean', 'wind', 'cafe', 'night', 'pink', 'train', 'snow', 'onsen',
        'playground', 'nightforest', 'cricket', 'dew', 'cafemusic', 'library', 'sleep']
SCENES = ['rain', 'thunder', 'fire', 'wave', 'wind', 'cafe', 'night', 'noise', 'train', 'snow', 'onsen',
          'playground', 'nightforest', 'morningdew']
KEY_SCENE = {'rain': 'rain', 'thunder': 'thunder', 'campfire': 'fire', 'ocean': 'wave',
             'wind': 'wind', 'cafe': 'cafe', 'night': 'night', 'pink': 'wave',
             'train': 'train', 'snow': 'snow', 'onsen': 'onsen',
             'playground': 'playground', 'nightforest': 'nightforest', 'cricket': 'night', 'dew': 'morningdew',
             'cafemusic': 'cafe', 'library': 'cafe', 'sleep': 'night'}
KEY_FX = {'rain': 'rain', 'thunder': 'storm', 'campfire': 'embers', 'ocean': 'shimmer',
          'wind': 'leaves', 'cafe': 'steam', 'night': 'fireflies', 'pink': 'shimmer',
          'train': 'bokeh', 'snow': 'snowfall', 'onsen': 'vapor',
          'playground': 'sunmotes', 'nightforest': 'moonfog', 'cricket': 'fireflies', 'dew': 'dewglint',
          'cafemusic': 'steam', 'library': 'dust', 'sleep': 'moonfog'}
HANGUL = re.compile(r'[\uAC00-\uD7A3\u3131-\u318E\u1100-\u11FF]')

SCAN_JS = """
() => {
  const re = /[\\uAC00-\\uD7A3\\u3131-\\u318E\\u1100-\\u11FF]/;
  const bad = [];
  const push = (where, txt) => { if (txt && re.test(txt)) bad.push(where + ': ' + String(txt).slice(0, 90)); };
  push('title', document.title);
  document.querySelectorAll('meta[name], meta[property]').forEach(m => { push('meta', m.getAttribute('content')); });
  push('innerText', document.body.innerText);
  document.querySelectorAll('*').forEach(el => {
    ['aria-label', 'title', 'placeholder', 'alt'].forEach(a => {
      if (el.hasAttribute && el.hasAttribute(a)) push(el.tagName.toLowerCase() + '[' + a + ']', el.getAttribute(a));
    });
  });
  return bad;
}
"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    h = functools.partial(Quiet, directory=ROOT)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, 'http://127.0.0.1:%d/' % srv.server_address[1]


def run(base):
    out = {'base': base, 'checks': [], 'errors': [], 'console': [], 'shots': [], 'transitions': []}

    def check(name, cond, detail=''):
        out['checks'].append({'name': name, 'ok': bool(cond), 'detail': str(detail)[:300]})

    def attach(page, tag=''):
        page.on('console', lambda m: out['console'].append({'type': 'error', 'text': tag + m.text}) if m.type == 'error' else None)
        page.on('pageerror', lambda e: out['errors'].append(tag + 'pageerror: ' + str(e)))
        page.on('requestfailed', lambda r: out['console'].append({'type': 'requestfailed', 'text': tag + r.url}))
        page.on('response', lambda r: out['console'].append({'type': 'http', 'text': tag + str(r.status) + ' ' + r.url}) if r.status >= 400 else None)

    def scene(page):
        return page.evaluate("() => window.SoundON ? window.SoundON.scene() : null")

    def set_vol(page, key, val):
        page.evaluate(
            """([k, v]) => {
                const el = document.querySelector('[data-vol="' + k + '"]');
                el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
            }""", [key, val])

    def configure(page, spec):
        cur = page.evaluate("() => SoundON.debug().layers")
        for k in KEYS:
            want = k in spec
            if cur[k]['on'] != want:
                page.click('[data-toggle="%s"]' % k)
                page.wait_for_timeout(70)
        for k, v in spec.items():
            set_vol(page, k, v)
        page.wait_for_timeout(200)

    def wait_shown(page, sid, timeout=6000):
        try:
            page.wait_for_function("(id) => window.SoundON.scene().shown === id", arg=sid, timeout=timeout)
            return True
        except Exception:
            return False

    def active_img(page):
        return page.evaluate("""() => {
            const els = [document.getElementById('sceneImgA'), document.getElementById('sceneImgB')];
            return els.map(el => ({
              on: el.classList.contains('is-active'),
              bg: getComputedStyle(el).backgroundImage,
              op: getComputedStyle(el).opacity,
              tr: getComputedStyle(el).transitionDuration
            }));
        }""")

    def hash_sample(page, gap=380):
        a = scene(page)
        page.wait_for_timeout(gap)
        b = scene(page)
        return a, b

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ══════════════════ KO 메인 ══════════════════
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  locale='ko-KR', timezone_id='Asia/Seoul')
        page = ctx.new_page()
        attach(page, '[ko] ')
        page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        # v6: 첫 화면 풀블리드 표지 → '시작하기'로 메인 진입 후 배경 검증
        page.wait_for_timeout(300)
        page.click('#coverStart')
        page.wait_for_function("() => window.SoundON.cover().hidden", timeout=5000)
        page.wait_for_function("() => window.SoundON && window.SoundON.scene() && window.SoundON.scene().loaded.rain === true", timeout=6000)
        page.wait_for_function("() => { const el = document.getElementById('sceneImgA'); return el && el.classList.contains('is-active') && getComputedStyle(el).opacity === '1'; }", timeout=4000)
        page.wait_for_timeout(300)

        def btn_text(pg):
            return pg.inner_text('#sceneBtn .scene-btn-tx').strip()

        s0 = scene(page)
        check('KO: 배경 DOM·초기 상태', page.locator('#scene').count() == 1 and page.locator('#sceneFx').count() == 1 and page.locator('#sceneBtn').is_visible(), s0['scene'])
        check('KO: 초기 장면 빗소리(rain)', s0['scene'] == 'rain' and s0['shown'] == 'rain' and s0['main'] == 'rain' and 'rain' in s0['fx'], {'scene': s0['scene'], 'fx': s0['fx']})
        check('KO: 초기 배경 표시·html.scene-on', s0['visible'] is True and page.evaluate("document.documentElement.classList.contains('scene-on')") and page.get_attribute('#scene', 'data-on') == 'true')
        check('KO: 배경 버튼 aria-pressed=true · 라벨 「배경」', page.get_attribute('#sceneBtn', 'aria-pressed') == 'true' and btn_text(page) == '배경', btn_text(page))
        check('KO: Canvas 크기(390×844@2x)', s0['canvas']['w'] == 780 and s0['canvas']['h'] == 1688, s0['canvas'])
        ai0 = active_img(page)
        check('KO: rain.jpg 활성 이미지 로드', any(a['on'] and 'rain.jpg' in a['bg'] and a['op'] == '1' for a in ai0), ai0)
        check('KO: 크로스페이드 transition 1.4s', any(a['tr'].startswith('1.4s') for a in ai0), [a['tr'] for a in ai0])

        # 8종 장면 파일 200
        ok_files = []
        for sid in SCENES:
            try:
                r = page.request.get(base.rstrip('/') + '/assets/scenes/%s.jpg' % sid)
                ok_files.append(r.ok and len(r.body()) > 20000)
            except Exception:
                ok_files.append(False)
        check('장면 이미지 14종 HTTP 200(>20KB)', all(ok_files), list(zip(SCENES, ok_files)))

        # Canvas 프레임 변화(픽셀 해시)
        a, b = hash_sample(page)
        out['hash_rain'] = [a['hash'], b['hash'], a['painted'], b['frames']]
        check('Canvas 애니메이션: 프레임 진행', b['frames'] > a['frames'] and b['animating'] and page.get_attribute('#scene', 'data-anim') == 'true', {'f0': a['frames'], 'f1': b['frames']})
        check('Canvas 프레임 간 픽셀 변화(빗줄기)', a['hash'] != b['hash'] and a['painted'] > 0 and b['painted'] > 0, [a['hash'], b['hash'], a['painted']])
        check('빗소리 배경 효과 = rain', s0['fx'] == ['rain'], s0['fx'])

        # ── 각 레이어 단독 → 장면·파티클 전환 ──
        for k in KEYS:
            configure(page, {k: 80})
            want = KEY_SCENE[k]
            ok_shown = wait_shown(page, want)
            page.wait_for_timeout(250)
            s = scene(page)
            ai = active_img(page)
            ok_img = any(a['on'] and (want + '.jpg') in a['bg'] for a in ai)
            h1, h2 = hash_sample(page, 360)
            changed = h1['hash'] != h2['hash'] and h2['painted'] > 0
            out['transitions'].append({'layer': k, 'scene': want, 'shown': s['shown'], 'fx': s['fx'], 'hashChanged': changed, 'painted': h2['painted']})
            check('장면 전환 %s → %s.jpg' % (k, want), ok_shown and s['shown'] == want and s['scene'] == want and s['main'] == k and ok_img and s['loaded'].get(want) is True, {'shown': s['shown'], 'main': s['main'], 'img': ok_img})
            check('파티클 %s = %s · 프레임 변화' % (k, KEY_FX[k]), s['fx'] == [KEY_FX[k]] and changed, {'fx': s['fx'], 'changed': changed, 'painted': h2['painted']})
            check('전환 후 비활성 레이어 1개(A/B 교대)', sum(1 for x in ai if x['on']) == 1, [x['on'] for x in ai])

        # ── 크로스페이드 관찰: wave 정착 → campfire 클릭 직후 rAF로 opacity 기록 ──
        page.click('[data-preset="ocean"]')
        wait_shown(page, 'wave')
        page.wait_for_timeout(1800)
        page.evaluate("""() => {
            window.__fade = [];
            const t0 = performance.now();
            function tick() {
              const A = document.getElementById('sceneImgA'), B = document.getElementById('sceneImgB');
              window.__fade.push([Math.round(performance.now() - t0), +getComputedStyle(A).opacity, +getComputedStyle(B).opacity]);
              if (performance.now() - t0 < 2200) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        }""")
        page.click('[data-preset="campfire"]')
        page.wait_for_timeout(2300)
        fade = page.evaluate("window.__fade")
        overlap = max([min(a, b) for _, a, b in fade] or [0])
        out['crossfade_samples'] = fade[::max(1, len(fade) // 8)][:10]
        out['crossfade_overlap'] = round(overlap, 3)
        fin = active_img(page)
        check('크로스페이드: 전환 중 두 이미지 겹침(최대 min opacity > 0.15)', overlap > 0.15, overlap)
        check('크로스페이드 완료: fire.jpg 활성 opacity 1 · 이전 0', any(x['on'] and x['op'] == '1' and 'fire.jpg' in x['bg'] for x in fin) and any((not x['on']) and x['op'] == '0' for x in fin), fin)

        # ── 번개 플래시(천둥) ──
        configure(page, {'thunder': 80})
        wait_shown(page, 'thunder')
        page.wait_for_timeout(300)
        base_flash = scene(page)['flashCount']
        flashed = False
        try:
            page.wait_for_function("(b) => window.SoundON.scene().flashCount > b", arg=base_flash, timeout=6000)
            flashed = True
        except Exception:
            pass
        sf = scene(page)
        check('천둥: 번개 플래시 발생(flashCount 증가)', flashed and sf['flashCount'] > base_flash and sf['lastFlash'] > 0 and page.get_attribute('#scene', 'data-flash') is not None, {'flash': sf['flashCount'], 'last': sf['lastFlash']})

        # ── 섞어 듣기: 가장 큰 소리 = 메인 배경, 나머지 파티클 합성 ──
        configure(page, {'rain': 60, 'campfire': 50})
        wait_shown(page, 'rain')
        page.wait_for_timeout(300)
        sm1 = scene(page)
        check('믹스1: rain 60 + campfire 50 → 메인 rain · fx rain+embers', sm1['main'] == 'rain' and sm1['scene'] == 'rain' and sorted(sm1['fx']) == ['embers', 'rain'], {'main': sm1['main'], 'fx': sm1['fx']})
        configure(page, {'campfire': 70, 'rain': 40})
        wait_shown(page, 'fire')
        page.wait_for_timeout(300)
        sm2 = scene(page)
        check('믹스2: campfire 70 + rain 40 → 메인 fire · fx rain+embers', sm2['main'] == 'campfire' and sm2['scene'] == 'fire' and sorted(sm2['fx']) == ['embers', 'rain'], {'main': sm2['main'], 'fx': sm2['fx']})

        # ── 프리셋 16종 → 장면 자동 선택 ──
        check('프리셋 칩 16개', page.locator('#presetList .preset').count() == 16, page.locator('#presetList .preset').count())
        for pid, want in [('sleep', 'night'), ('raincafe', 'cafe'), ('campfire', 'fire'), ('focus', 'cafe'), ('ocean', 'wave'), ('lullaby', 'wave'),
                          ('train', 'train'), ('snow', 'fire'), ('onsen', 'onsen'), ('library', 'cafe'), ('storm', 'thunder'), ('summernight', 'night'),
                          ('playground', 'playground'), ('nightforest', 'nightforest'), ('cricket', 'night'), ('morningdew', 'morningdew')]:
            page.click('[data-preset="%s"]' % pid)
            ok = wait_shown(page, want)
            page.wait_for_timeout(250)
            sp = scene(page)
            min_fx = 1 if pid in ('library', 'focus', 'train', 'onsen', 'playground', 'cricket', 'morningdew', 'sleep', 'raincafe') else 2
            check('프리셋 %s → 장면 %s' % (pid, want), ok and sp['scene'] == want and sp['shown'] == want and len(sp['fx']) >= min_fx, {'scene': sp['scene'], 'fx': sp['fx']})
            if pid == 'sleep':
                check('프리셋 sleep fx = moonfog (빗방울 없음)', sp['fx'] == ['moonfog'] and sp['main'] == 'sleep', {'fx': sp['fx'], 'main': sp['main']})
            if pid == 'raincafe':
                check('프리셋 raincafe fx = steam (조용한 카페 재즈 피아노만 · 빗방울 없음)', sp['fx'] == ['steam'] and sp['main'] == 'cafemusic', {'fx': sp['fx'], 'main': sp['main']})
            if pid == 'focus':
                check('v8 프리셋 focus: 도서관 메인 · fx = dust만 (피아노·빗방울 없음)', sp['fx'] == ['dust'] and sp['main'] == 'library', {'fx': sp['fx'], 'main': sp['main']})
            if pid == 'lullaby':
                check('프리셋 lullaby fx = moonfog·shimmer (빗방울 없음)', sorted(sp['fx']) == ['moonfog', 'shimmer'] and sp['main'] == 'pink', {'fx': sp['fx'], 'main': sp['main']})
            if pid == 'train':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 train fx = bokeh · 픽셀 변화', sp['fx'] == ['bokeh'] and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'painted': h2['painted']})
            if pid == 'snow':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 snow: 장작불 메인(fire) fx = snowfall·embers · 픽셀 변화', sorted(sp['fx']) == ['embers', 'snowfall'] and sp['main'] == 'campfire' and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})
            if pid == 'onsen':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 onsen fx = vapor · 픽셀 변화', sp['fx'] == ['vapor'] and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'painted': h2['painted']})
            if pid == 'library':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 library: cafe 장면 + dust 입자 · 픽셀 변화', sp['fx'] == ['dust'] and sp['main'] == 'library' and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})
            if pid == 'storm':
                check('프리셋 storm fx = storm·rain (실제 천둥 + 굵은 폭우)', sorted(sp['fx']) == ['rain', 'storm'] and sp['main'] == 'thunder', {'fx': sp['fx'], 'main': sp['main']})
            if pid == 'summernight':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 summernight fx = fireflies·leaves · 픽셀 변화', sorted(sp['fx']) == ['fireflies', 'leaves'] and sp['main'] == 'night' and h1['hash'] != h2['hash'], {'fx': sp['fx'], 'main': sp['main']})
                check('여름밤 반딧불이 풀 50개', sp['fxIntensity']['fireflies'] > 0.6, sp['fxIntensity'])
            if pid == 'playground':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 playground: 창가 장면 + sunmotes 먼지 입자 · 픽셀 변화', sp['fx'] == ['sunmotes'] and sp['main'] == 'playground' and sp['loaded'].get('playground') is True and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})
            if pid == 'nightforest':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 nightforest: 밤 숲 장면 + moonfog 안개·반딧불이 · 픽셀 변화', sorted(sp['fx']) == ['fireflies', 'moonfog'] and sp['main'] == 'nightforest' and sp['loaded'].get('nightforest') is True and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})
            if pid == 'cricket':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 cricket: night 장면 + fireflies · 픽셀 변화', sp['fx'] == ['fireflies'] and sp['main'] == 'cricket' and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})
            if pid == 'morningdew':
                h1, h2 = hash_sample(page, 360)
                check('프리셋 morningdew: 이슬 장면 + dewglint 반짝임 · 픽셀 변화', sp['fx'] == ['dewglint'] and sp['main'] == 'dew' and sp['loaded'].get('morningdew') is True and h1['hash'] != h2['hash'] and h2['painted'] > 0, {'fx': sp['fx'], 'main': sp['main'], 'painted': h2['painted']})

        # ── 배경 숨김/표시 토글 + 저장 ──
        page.click('#sceneBtn')
        page.wait_for_timeout(600)
        s_off = scene(page)
        check('배경 토글 OFF: aria-pressed=false · data-on=false · 정지', page.get_attribute('#sceneBtn', 'aria-pressed') == 'false' and page.get_attribute('#scene', 'data-on') == 'false' and s_off['visible'] is False and s_off['animating'] is False, {'vis': s_off['visible'], 'anim': s_off['animating']})
        check('배경 토글 OFF: html.scene-on 제거 · localStorage 0', (not page.evaluate("document.documentElement.classList.contains('scene-on')")) and page.evaluate("localStorage.getItem('soundon_v1_scene')") == '0')
        check('배경 토글 OFF: 버튼 라벨(aria) 「배경 효과 켜기」', page.get_attribute('#sceneBtn', 'aria-label') == '배경 효과 켜기', page.get_attribute('#sceneBtn', 'aria-label'))
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(400)
        s_re = scene(page)
        check('새로고침 후 배경 숨김 유지', s_re['visible'] is False and page.get_attribute('#sceneBtn', 'aria-pressed') == 'false' and page.get_attribute('#scene', 'data-on') == 'false', s_re['visible'])
        page.click('#sceneBtn')
        page.wait_for_timeout(500)
        s_on = scene(page)
        check('배경 다시 표시: aria-pressed=true · 애니메이션 재개', page.get_attribute('#sceneBtn', 'aria-pressed') == 'true' and s_on['visible'] is True and s_on['animating'] is True and page.evaluate("localStorage.getItem('soundon_v1_scene')") == '1', {'vis': s_on['visible'], 'anim': s_on['animating']})

        # ── 가독성: 스크림·카드 불투명도 ──
        vis = page.evaluate("""() => {
            const sc = document.getElementById('scene');
            const after = getComputedStyle(sc, '::after');
            const hero = getComputedStyle(document.getElementById('hero'));
            const layer = document.querySelector('#layerList .layer');
            const layerBg = getComputedStyle(layer).backgroundImage;
            return { scrim: after.backgroundImage, heroBg: hero.backgroundImage, layerBg: layerBg, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        }""")
        alpha_ok = False
        m = [float(x) for x in re.findall(r'rgba\(\d+,\s*\d+,\s*\d+,\s*([0-9.]+)\)', vis['layerBg'])]
        if m:
            alpha_ok = min(m) >= 0.85
        check('가독성: 장면 위 다크 스크림 그라데이션', 'linear-gradient' in vis['scrim'] and 'rgba(7, 11, 28' in vis['scrim'], vis['scrim'][:120])
        check('가독성: 믹서 카드 불투명도 ≥ 0.85', alpha_ok, vis['layerBg'][:140])
        check('390px 가로 넘침 없음', vis['overflow'] <= 1, vis['overflow'])

        # ── 대표 스크린샷 3장 ──
        page.evaluate("localStorage.removeItem('soundon_v1_state'); localStorage.removeItem('soundon_v1_mixes');")
        page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(400)

        # 1) 깊은 수면 — 수면 앰비언트만(빗소리 없음) 프리셋 + 30분 타이머 (스타 밤하늘 장면)
        page.click('[data-preset="sleep"]')
        wait_shown(page, 'night')
        page.click('#timerList [data-min="30"]')
        page.wait_for_timeout(3200)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, 'soundon-scene-sleep.png'), full_page=False)
        out['shots'].append('downloads/soundon-scene-sleep.png')
        s_shot = scene(page)
        check('스크린샷 sleep 장면 상태(night · moonfog, 빗방울 없음)', s_shot['shown'] == 'night' and s_shot['animating'] and 'moonfog' in s_shot['fx'] and 'rain' not in s_shot['fx'] and page.inner_text('#heroStatus').startswith('재생 중'), {'shown': s_shot['shown'], 'fx': s_shot['fx'], 'status': page.inner_text('#heroStatus')})

        # 2) 장작불 — 캠프파이어 밤 프리셋 + 30분 타이머
        page.click('#timerList [data-min="0"]')
        page.click('[data-preset="campfire"]')
        wait_shown(page, 'fire')
        page.click('#timerList [data-min="30"]')
        page.wait_for_timeout(3200)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, 'soundon-scene-fire.png'), full_page=False)
        out['shots'].append('downloads/soundon-scene-fire.png')
        s_shot = scene(page)
        check('스크린샷 fire 장면 상태', s_shot['shown'] == 'fire' and s_shot['animating'] and 'embers' in s_shot['fx'], {'shown': s_shot['shown'], 'fx': s_shot['fx']})

        # 3) 카페 — 카페 음악 프리셋(카페 재즈 피아노만) → 카페 장면 메인
        page.click('[data-preset="raincafe"]')
        wait_shown(page, 'cafe')
        page.wait_for_timeout(3200)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, 'soundon-scene-cafe.png'), full_page=False)
        out['shots'].append('downloads/soundon-scene-cafe.png')
        s_shot = scene(page)
        check('스크린샷 cafe 장면 상태', s_shot['shown'] == 'cafe' and s_shot['main'] == 'cafemusic' and s_shot['animating'] and 'steam' in s_shot['fx'] and 'rain' not in s_shot['fx'], {'shown': s_shot['shown'], 'main': s_shot['main'], 'fx': s_shot['fx']})

        # ── 대표 스크린샷: 새 프리셋 7종(심야 기차 · 눈 오는 오두막 · 밤 온천 · 햇살 창가 · 깊은 밤 숲속 · 귀뚜라미 밤 · 아침 이슬) ──
        for pid, want, fx_want in [('train', 'train', 'bokeh'), ('snow', 'fire', 'snowfall'), ('onsen', 'onsen', 'vapor'),
                                   ('playground', 'playground', 'sunmotes'), ('nightforest', 'nightforest', 'moonfog'),
                                   ('cricket', 'night', 'fireflies'), ('morningdew', 'morningdew', 'dewglint')]:
            page.click('[data-preset="%s"]' % pid)
            wait_shown(page, want)
            page.wait_for_timeout(3000)
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(250)
            shot = 'soundon-mode-%s.png' % pid
            page.screenshot(path=os.path.join(SHOTS, shot), full_page=False)
            out['shots'].append('downloads/' + shot)
            s_shot = scene(page)
            check('스크린샷 %s 장면 상태' % pid, s_shot['shown'] == want and s_shot['animating'] and fx_want in s_shot['fx'], {'shown': s_shot['shown'], 'fx': s_shot['fx']})

        page.click('#playBtn')
        page.wait_for_timeout(400)

        # ══════════════════ EN / JA 문구 ══════════════════
        page.goto(base + ('&' if '?' in base else '?') + 'lang=en', wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(300)
        en_txt = btn_text(page)
        en_aria = page.get_attribute('#sceneBtn', 'aria-label')
        bad_en = page.evaluate(SCAN_JS)
        check('EN: 배경 버튼 Scene · aria', en_txt == 'Scene' and en_aria == 'Turn off background effects', {'txt': en_txt, 'aria': en_aria})
        check('EN: 잔존 한글 0자(배경 버튼 포함)', len(bad_en) == 0, bad_en[:6])
        page.click('[data-preset="campfire"]')
        ok_en = wait_shown(page, 'fire')
        check('EN: 프리셋 campfire → fire 장면 · 한글 0자', ok_en and len(page.evaluate(SCAN_JS)) == 0)
        page.click('[data-preset="snow"]')
        ok_en2 = wait_shown(page, 'fire')
        check('EN: 프리셋 snow → fire 장면(장작불) · 한글 0자', ok_en2 and 'Snowy Cabin' in page.inner_text('#presetBadge') and len(page.evaluate(SCAN_JS)) == 0)
        page.click('[data-preset="playground"]')
        ok_en3 = wait_shown(page, 'playground')
        check('EN: 프리셋 playground → playground 장면 · 한글 0자', ok_en3 and 'Sunny Window' in page.inner_text('#presetBadge') and len(page.evaluate(SCAN_JS)) == 0)
        page.click('[data-preset="morningdew"]')
        ok_en4 = wait_shown(page, 'morningdew')
        check('EN: 프리셋 morningdew → morningdew 장면 · 한글 0자', ok_en4 and 'Morning Dew' in page.inner_text('#presetBadge') and len(page.evaluate(SCAN_JS)) == 0)
        page.click('#playBtn')
        page.wait_for_timeout(300)

        page.goto(base + ('&' if '?' in base else '?') + 'lang=ja', wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(300)
        ja_txt = btn_text(page)
        ja_aria = page.get_attribute('#sceneBtn', 'aria-label')
        bad_ja = page.evaluate(SCAN_JS)
        check('JA: 배경 버튼 背景 · aria', ja_txt == '背景' and ja_aria == '背景エフェクトをオフ', {'txt': ja_txt, 'aria': ja_aria})
        check('JA: 잔존 한글 0자(배경 버튼 포함)', len(bad_ja) == 0, bad_ja[:6])
        page.click('[data-preset="ocean"]')
        ok_ja = wait_shown(page, 'wave')
        check('JA: 프리셋 ocean → wave 장면', ok_ja)
        page.click('[data-preset="summernight"]')
        ok_ja2 = wait_shown(page, 'night')
        check('JA: 프리셋 summernight → night 장면 · 한글 0자', ok_ja2 and len(page.evaluate(SCAN_JS)) == 0)
        page.click('[data-preset="nightforest"]')
        ok_ja3 = wait_shown(page, 'nightforest')
        check('JA: 프리셋 nightforest → nightforest 장면 · 한글 0자', ok_ja3 and '夜の森' in page.inner_text('#presetBadge') and len(page.evaluate(SCAN_JS)) == 0)
        page.click('[data-preset="cricket"]')
        ok_ja4 = wait_shown(page, 'night')
        check('JA: 프리셋 cricket → night 장면 · コオロギの夜 · 한글 0자', ok_ja4 and 'コオロギの夜' in page.inner_text('#presetBadge') and len(page.evaluate(SCAN_JS)) == 0)
        ctx.close()

        # ══════════════════ prefers-reduced-motion ══════════════════
        rctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='ko-KR', reduced_motion='reduce')
        rpage = rctx.new_page()
        attach(rpage, '[reduced] ')
        rpage.goto(base, wait_until='networkidle')
        rpage.wait_for_selector('#layerList .layer')
        rpage.wait_for_timeout(300)
        check('reduced-motion: 표지 미세 애니메이션 정지', rpage.evaluate("getComputedStyle(document.querySelector('.cover-art')).animationName") == 'none' and rpage.evaluate("getComputedStyle(document.querySelector('.cover-stars')).animationName") == 'none')
        rpage.click('#coverStart')
        rpage.wait_for_function("() => window.SoundON.cover().hidden", timeout=5000)
        rpage.wait_for_function("() => window.SoundON && window.SoundON.scene() && window.SoundON.scene().loaded.rain === true", timeout=6000)
        rpage.wait_for_timeout(500)
        sr = scene(rpage)
        check('reduced-motion: 이미지 표시 · Canvas 애니메이션 정지', sr['visible'] is True and sr['reduced'] is True and sr['animating'] is False and sr['frames'] == 0, {'reduced': sr['reduced'], 'anim': sr['animating'], 'frames': sr['frames']})
        rpage.click('[data-preset="campfire"]')
        rok = wait_shown(rpage, 'fire')
        rpage.wait_for_timeout(500)
        sr2 = scene(rpage)
        check('reduced-motion: 장면 전환은 되고 애니메이션은 정지 유지', rok and sr2['shown'] == 'fire' and sr2['animating'] is False and sr2['frames'] == 0, {'shown': sr2['shown'], 'anim': sr2['animating']})
        rctx.close()

        browser.close()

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
        'shots': res['shots'], 'transitions': res.get('transitions'),
        'hash_rain': res.get('hash_rain'), 'crossfade_overlap': res.get('crossfade_overlap'),
        'crossfade_samples': res.get('crossfade_samples'),
        'console_errors': res.get('console_errors', []), 'pageerrors': res.get('errors', [])
    }, ensure_ascii=False, indent=2))
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
