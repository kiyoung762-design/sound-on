/* 사운드ON 서비스 워커 — 앱 껍데기를 캐시해 오프라인에서도 열린다.
   소리는 전부 기기 안에서 실시간 합성되고, 저장한 조합은 이 기기의 localStorage에만 남는다. */
const CACHE = 'soundon-shell-v3';
const FILES = [
  './',
  './index.html',
  './css/app.css?v=3',
  './js/i18n.js?v=3',
  './js/scene.js?v=3',
  './js/audio.js?v=3',
  './js/app.js?v=3',
  './manifest.json',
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
