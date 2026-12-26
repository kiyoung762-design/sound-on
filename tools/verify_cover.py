#!/usr/bin/env python3
"""사운드ON v6 — 풀블리드 감성 표지(첫 화면) 검증 + 스크린샷.

사용법:
  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_cover.py
  LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_cover.py https://kiyoung762-design.github.io/sound-on/

로컬 실행이면 downloads/soundon_cover_m.png · downloads/soundon_cover_d.png · downloads/soundon_main_m.png 를 저장하고,
라이브 실행이면 downloads/live_soundon_cover_m.png · live_soundon_cover_d.png · live_soundon_main_m.png 를 저장한다.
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
PREFIX = 'live_' if LIVE else ''

HANGUL = re.compile(r'[\uAC00-\uD7A3\u3131-\u318E\u1100-\u11FF]')
SCAN_HANGUL_JS = """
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
    out = {'base': base, 'checks': [], 'console': []}
    def check(name, cond, detail=''):
        out['checks'].append({'name': name, 'ok': bool(cond), 'detail': str(detail)[:300]})

    def attach(page, tag=''):
        page.on('console', lambda m: out['console'].append({'type': 'error', 'text': tag + m.text}) if m.type == 'error' else None)
        page.on('pageerror', lambda e: out['console'].append({'type': 'pageerror', 'text': tag + str(e)}))
        page.on('requestfailed', lambda r: out['console'].append({'type': 'requestfailed', 'text': tag + r.url + ' ' + str(r.failure)}))
        page.on('response', lambda r: out['console'].append({'type': 'http', 'text': tag + str(r.status) + ' ' + r.url}) if r.status >= 400 else None)

    def cover_state(page):
        return page.evaluate("window.SoundON && window.SoundON.cover ? window.SoundON.cover() : null")

    def overflow(page):
        return page.evaluate("({sw: document.documentElement.scrollWidth, iw: window.innerWidth, cw: document.getElementById('cover').scrollWidth})")

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ── 모바일 390×844 (새 탭 = 첫 방문) ──
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  locale='ko-KR', timezone_id='Asia/Seoul')
        page = ctx.new_page()
        attach(page, '[m] ')
        resp = page.goto(base, wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(1300)

        check('index.html 200', resp and resp.status == 200, resp.status if resp else None)
        st = cover_state(page)
        check('첫 방문: 표지 표시', st and st['open'] and not st['hidden'], st)
        cbox = page.locator('#cover').bounding_box()
        check('표지 풀블리드(뷰포트 전체 덮음)',
              cbox and abs(cbox['x']) < 1 and abs(cbox['y']) < 1 and abs(cbox['width'] - 390) < 1 and abs(cbox['height'] - 844) < 1, cbox)
        art = page.evaluate("""() => { const s = getComputedStyle(document.querySelector('.cover-art'));
            return {bg: s.backgroundImage, size: s.backgroundSize, anim: s.animationName, fit: s.backgroundSize}; }""")
        check('배경 커버 이미지 cover.jpg 로드', 'assets/cover/cover.jpg' in art['bg'], art['bg'])
        check('배경 cover(꽉 채움)', 'cover' in art['size'], art['size'])
        check('표지 미세 애니메이션(숨쉬는 빛·별빛)', 'coverBreathe' in art['anim'] and page.evaluate("getComputedStyle(document.querySelector('.cover-stars')).animationName").find('coverTwinkle') >= 0, art['anim'])
        check('표지 로고 사운드ON', page.inner_text('#coverTitle').strip() == '사운드ON', page.inner_text('#coverTitle'))
        check('표지 서브카피', page.inner_text('.cover-sub').strip() == '깊은 밤, 나만의 고요한 소리', page.inner_text('.cover-sub'))
        check('표지 시작하기 버튼', page.locator('#coverStart').is_visible() and '시작하기' in page.inner_text('#coverStart'))
        tbox = page.locator('#coverTitle').bounding_box()
        sbox = page.locator('#coverStart').bounding_box()
        check('로고는 상단~중단, 버튼은 하단', tbox and 80 < tbox['y'] < 420 and sbox and sbox['y'] > 620 and sbox['y'] + sbox['height'] < 844, {'title': tbox, 'btn': sbox})
        check('버튼 글래스모피즘', page.evaluate("getComputedStyle(document.querySelector('.cover-start')).backdropFilter").find('blur') >= 0)
        ov = overflow(page)
        check('가로 오버플로 0', ov['sw'] <= ov['iw'], ov)
        check('표지 위에서 소리 자동재생 없음(무음 진입)',
              page.evaluate("window.SoundON.audio().initialized") is False and page.evaluate("window.SoundON.debug().playing") is False)
        check('뒤 앱 inert·aria-hidden', page.evaluate("() => { const a = document.getElementById('app'); return a.inert === true && a.getAttribute('aria-hidden') === 'true'; }"))
        check('본문 스크롤 잠금', page.evaluate("document.documentElement.classList.contains('cover-open') && getComputedStyle(document.documentElement).overflow === 'hidden'"))
        page.screenshot(path=os.path.join(SHOTS, PREFIX + 'soundon_cover_m.png'), full_page=False)

        # 시작하기 → 페이드아웃 → 메인
        page.click('#coverStart')
        closing = page.evaluate("document.getElementById('cover').classList.contains('is-closing')")
        check('시작하기 즉시 페이드아웃 시작', closing)
        page.wait_for_function("() => { const c = window.SoundON.cover(); return !c.open && c.hidden; }", timeout=4000)
        page.wait_for_timeout(300)
        check('페이드아웃 후 표지 숨김', page.locator('#cover').is_hidden())
        check('메인 화면 표시(프리셋 16·믹서 18)', page.locator('#presetList .preset').count() == 16 and page.locator('#layerList .layer').count() == 18 and page.locator('#playBtn').is_visible())
        check('시작 후 inert 해제·스크롤 가능', page.evaluate("() => { const a = document.getElementById('app'); return !a.inert && !a.hasAttribute('aria-hidden') && !document.documentElement.classList.contains('cover-open'); }"))
        ov2 = overflow(page)
        check('메인 가로 오버플로 0', ov2['sw'] <= ov2['iw'], ov2)
        check('시작 후에도 AudioContext 미생성(무음)', page.evaluate("window.SoundON.audio().initialized") is False)
        check('sessionStorage 표지 기록', page.evaluate("sessionStorage.getItem('soundon_cover_seen')") == '1')
        page.screenshot(path=os.path.join(SHOTS, PREFIX + 'soundon_main_m.png'), full_page=False)

        # 메인 화면 모드 전환
        page.click('[data-preset="sleep"]')
        page.wait_for_timeout(900)
        d1 = page.evaluate("window.SoundON.debug()")
        check('모드 전환: 깊은 수면 재생', d1['preset'] == 'sleep' and d1['playing'] and d1['activeKeys'] == ['sleep'], d1['activeKeys'])
        check('모드 전환: 프리셋 배지', '깊은 수면' in page.inner_text('#presetBadge'), page.inner_text('#presetBadge'))
        page.click('[data-preset="raincafe"]')
        page.wait_for_timeout(600)
        d2 = page.evaluate("window.SoundON.debug()")
        check('모드 전환: 카페 음악', d2['preset'] == 'raincafe' and d2['activeKeys'] == ['cafemusic'] and '카페 음악' in page.inner_text('#presetBadge'), [d2['activeKeys'], page.inner_text('#presetBadge')])
        page.click('[data-preset="morningdew"]')
        page.wait_for_timeout(600)
        d3 = page.evaluate("window.SoundON.debug()")
        check('모드 전환: 아침 이슬', d3['preset'] == 'morningdew' and d3['activeKeys'] == ['dew'], d3['activeKeys'])
        page.click('#playBtn')
        page.wait_for_timeout(300)
        check('일시정지 동작', page.evaluate("window.SoundON.debug().playing") is False)

        # 같은 탭 새로고침 → 표지 건너뛰고 메인 바로
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#layerList .layer')
        page.wait_for_timeout(300)
        check('새로고침: 표지 건너뛰고 메인 바로', page.locator('#cover').is_hidden() and page.evaluate("window.SoundON.cover().open") is False and page.locator('#playBtn').is_visible())

        # 헤더 '표지' 버튼으로 다시 열기 → ESC 닫기
        check('헤더 표지 버튼 존재·라벨', page.locator('#coverBtn').is_visible() and '표지' in page.inner_text('#coverBtn'), page.inner_text('#coverBtn'))
        page.click('#coverBtn')
        page.wait_for_timeout(700)
        check('헤더 표지 버튼 → 표지 다시 열림', page.locator('#cover').is_visible() and page.evaluate("window.SoundON.cover().open"))
        check('다시 연 표지도 풀블리드', page.locator('#cover').bounding_box()['height'] == 844)
        page.keyboard.press('Escape')
        page.wait_for_function("() => window.SoundON.cover().hidden", timeout=4000)
        page.wait_for_timeout(200)
        check('ESC로 표지 닫힘', page.locator('#cover').is_hidden() and page.locator('#playBtn').is_visible())
        ctx.close()

        # 새 탭(새 컨텍스트)에서는 다시 표지 표시
        ctx_b = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR')
        pg_b = ctx_b.new_page()
        attach(pg_b, '[newtab] ')
        pg_b.goto(base, wait_until='networkidle')
        pg_b.wait_for_selector('#layerList .layer')
        check('새 탭에서는 표지 다시 표시(탭 세션당 1회)', pg_b.locator('#cover').is_visible() and pg_b.evaluate("window.SoundON.cover().open"))
        ctx_b.close()

        # ── 다국어 표지 (EN / JA) ──
        for lang, title, subfrag, btn, scan_name in [
            ('en', 'SoundON', 'night', 'Begin', 'EN'),
            ('ja', 'サウンドON', '深い夜', 'はじめる', 'JA'),
        ]:
            c2 = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR')
            p2 = c2.new_page()
            attach(p2, '[%s] ' % lang)
            p2.goto(base + ('&' if '?' in base else '?') + 'lang=' + lang, wait_until='networkidle')
            p2.wait_for_selector('#layerList .layer')
            p2.wait_for_timeout(400)
            tt = p2.inner_text('#coverTitle').strip()
            sb = p2.inner_text('.cover-sub')
            bt = p2.inner_text('#coverStart')
            check('%s 표지: 로고 %s' % (scan_name, title), tt == title, tt)
            check('%s 표지: 서브카피·버튼 번역' % scan_name, subfrag in sb and btn in bt, [sb, bt])
            bad = p2.evaluate(SCAN_HANGUL_JS)
            check('%s 표지: 한글 0자' % scan_name, len(bad) == 0, bad[:5])
            check('%s 표지: 헤더 표지 버튼 라벨 번역' % scan_name, HANGUL.search(p2.get_attribute('#coverBtn', 'aria-label') or '') is None, p2.get_attribute('#coverBtn', 'aria-label'))
            p2.click('#coverStart')
            p2.wait_for_function("() => window.SoundON.cover().hidden", timeout=4000)
            check('%s: 시작 후 메인 진입' % scan_name, p2.locator('#playBtn').is_visible() and p2.evaluate("document.documentElement.lang") == lang)
            c2.close()

        # ── 데스크톱 1280×720 ──
        c3 = browser.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1, locale='ko-KR', timezone_id='Asia/Seoul')
        p3 = c3.new_page()
        attach(p3, '[d] ')
        p3.goto(base, wait_until='networkidle')
        p3.wait_for_selector('#layerList .layer')
        p3.wait_for_timeout(1300)
        check('데스크톱: 표지 표시', p3.locator('#cover').is_visible() and p3.evaluate("window.SoundON.cover().open"))
        db = p3.locator('#cover').bounding_box()
        check('데스크톱: 표지 풀블리드 1280×720', db and abs(db['width'] - 1280) < 1 and abs(db['height'] - 720) < 1, db)
        dt = p3.locator('#coverTitle').bounding_box()
        ds = p3.locator('#coverStart').bounding_box()
        check('데스크톱: 로고 상단·버튼 하단 온전히 보임', dt and dt['y'] >= 30 and dt['y'] + dt['height'] < 400 and ds and ds['y'] > 560 and ds['y'] + ds['height'] < 720, {'t': dt, 'b': ds})
        check('데스크톱: 가로 오버플로 0', p3.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        check('데스크톱: 로고 사운드ON', p3.inner_text('#coverTitle').strip() == '사운드ON')
        p3.screenshot(path=os.path.join(SHOTS, PREFIX + 'soundon_cover_d.png'), full_page=False)
        p3.click('#coverStart')
        p3.wait_for_function("() => window.SoundON.cover().hidden", timeout=4000)
        p3.wait_for_timeout(300)
        check('데스크톱: 시작 후 메인 진입', p3.locator('#playBtn').is_visible() and p3.locator('#presetList .preset').count() == 16)
        check('데스크톱: 메인 가로 오버플로 0', p3.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        c3.close()
        browser.close()

    # ── 정적 파일·금지어 ──
    base_root = base.rstrip('/') + '/'
    files = ['index.html', 'css/app.css', 'js/app.js', 'js/i18n.js', 'sw.js', 'manifest.json', 'assets/cover/cover.jpg']
    texts = {}
    for f in files:
        try:
            r = urllib.request.urlopen(urllib.request.Request(base_root + f, headers={'User-Agent': 'soundon-cover-verify'}), timeout=20)
            data = r.read()
            check('%s HTTP 200' % f, r.status == 200 and len(data) > 500, (r.status, len(data)))
            if f.endswith('cover.jpg'):
                check('cover.jpg 크기 적정(100~400KB)', 100000 < len(data) < 400000, len(data))
            else:
                texts[f] = data.decode('utf-8', 'replace')
        except Exception as e:
            check('%s HTTP 200' % f, False, e)
    blob = '\n'.join(texts.values())
    for word in ['피클', 'Pickle', 'BetterSleep', 'Calm']:
        hits = len(re.findall(re.escape(word), blob, flags=re.I))
        check('금지어 0건: %s' % word, hits == 0, hits)
    check('sw.js 캐시 v7 · cover.jpg 캐시 목록', 'soundon-shell-v7' in texts.get('sw.js', '') and './assets/cover/cover.jpg' in texts.get('sw.js', ''))
    check('index.html ?v=7 캐시버스팅', texts.get('index.html', '').count('?v=7') >= 5, texts.get('index.html', '').count('?v=7'))
    errs = out['console']
    check('콘솔·페이지·요청 오류 0', len(errs) == 0, errs[:5])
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
    shots = [os.path.join(SHOTS, n) for n in [PREFIX + 'soundon_cover_m.png', PREFIX + 'soundon_cover_d.png', PREFIX + 'soundon_main_m.png'] if os.path.exists(os.path.join(SHOTS, n))]
    print(json.dumps({'base': res['base'], 'passed': passed, 'total': total, 'failed': failed, 'console_errors': res['console'][:10], 'shots': shots}, ensure_ascii=False, indent=2))
    sys.exit(0 if passed == total else 1)


if __name__ == '__main__':
    main()
