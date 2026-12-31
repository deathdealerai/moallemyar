/*
 * معلم‌یار — سرویس‌ورکر آفلاین
 * استراتژی:
 *   ناوبری (HTML)  → network-first، در نبود شبکه از کش می‌خواند
 *   فایل‌های هش‌دار /_expo/... و آیکون‌ها → cache-first
 *   بقیه → network با fallback به کش
 * نسخه را با هر انتشار عوض کن تا کش قدیمی پاک شود.
 */
// نسخه هنگام بیلد از web/version.json تزریق می‌شود (inject-offline.sh).
// پیش‌تر رشتهٔ ثابت بود؛ نتیجه: کش هر انتشار انبار می‌شد و نسخهٔ قدیمی هرگز
// پاک نمی‌شد. با نسخهٔ تزریقی، activate کش‌های نسخه‌های قبلی را پاک می‌کند.
const VERSION = '__SW_VERSION__';

// فهرست باندل‌های هش‌دار که inject-offline.sh هنگام بیلد در همین جا تزریق می‌کند
const BUILD_ASSETS = __BUILD_ASSETS__;

const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/privacy.html',
  '/icons/v4/icon-192.png',
  '/icons/v4/icon-512.png',
  '/icons/v4/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // هر فایلی که نبود، نصب را نشکند
      await Promise.all(
        [...CORE, ...BUILD_ASSETS].map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

function isAsset(url) {
  return (
    url.pathname.startsWith('/_expo/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ناوبری: شبکه اول، آفلاین از کش
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(VERSION);
          cache.put('/index.html', fresh.clone()).catch(() => undefined);
          return fresh;
        } catch {
          const cache = await caches.open(VERSION);
          return (
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            new Response('آفلاین هستید و نسخهٔ ذخیره‌شده‌ای موجود نیست.', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // دارایی‌ها: کش اول
  if (isAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) cache.put(req, fresh.clone()).catch(() => undefined);
          return fresh;
        } catch {
          return hit || Response.error();
        }
      })()
    );
    return;
  }

  // بقیه
  event.respondWith(
    (async () => {
      try {
        return await fetch(req);
      } catch {
        const cache = await caches.open(VERSION);
        return (await cache.match(req)) || Response.error();
      }
    })()
  );
});

// پیام «بروزرسانی آماده است» از سمت اپ
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
