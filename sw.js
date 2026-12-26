/* 사운드ON 서비스 워커 — 앱 껍데기를 캐시해 오프라인에서도 열린다.
   소리는 전부 기기 안에서 합성·재생되고(CC0 실제 녹음·음악 일부 내장), 저장한 조합은 이 기기의 localStorage에만 남는다. */
const CACHE = 'soundon-shell-v7';
const FILES = [
  './',
  './index.html',
  './css/app.css?v=7',
  './js/i18n.js?v=7',
  './js/scene.js?v=7',
  './js/audio.js?v=7',
  './js/app.js?v=7',
  './manifest.json',
  './assets/cover/cover.jpg',
  './assets/scenes/rain.jpg',
  './assets/scenes/thunder.jpg',
  './assets/scenes/fire.jpg',
  './assets/scenes/wave.jpg',
  './assets/scenes/wind.jpg',
  './assets/scenes/cafe.jpg',
  './assets/scenes/night.jpg',
  './assets/scenes/noise.jpg',
  './assets/scenes/train.jpg',
  './assets/scenes/snow.jpg',
  './assets/scenes/onsen.jpg',
  './assets/scenes/playground.jpg',
  './assets/scenes/nightforest.jpg',
  './assets/scenes/morningdew.jpg',
  './assets/audio/playground.mp3',
  './assets/audio/nightforest.mp3',
  './assets/audio/owl.mp3',
  './assets/audio/cricket-chorus.mp3',
  './assets/audio/cricket-lone.mp3',
  './assets/audio/bird.mp3',
  './assets/audio/rain_real.mp3',
  './assets/audio/stream_real.mp3',
  './assets/audio/cafe_jazz.mp3',
  './assets/audio/library_real.mp3',
  './assets/audio/cafe_ambient.mp3',
  './assets/audio/ocean_real.mp3',
  './assets/audio/gentle_waves.mp3',
  './assets/audio/thunder_real.mp3',
  './assets/audio/sleep_ambient.mp3',
  './icons/favicon-32.png',
  './icons/icon-16.png',
  './icons/favicon.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()).catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 폰트 CDN 등 외부 요청은 그대로

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) (await caches.open(CACHE)).put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const cached = await caches.match(req);
        return cached || caches.match('./index.html');
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) (await caches.open(CACHE)).put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return cached || Response.error();
    }
  })());
});
