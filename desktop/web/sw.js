/*
 * معلم‌یار — سرویس‌ورکر آفلاین
 * استراتژی:
 *   ناوبری (HTML)  → network-first، در نبود شبکه از کش می‌خواند
 *   فایل‌های هش‌دار /_expo/... و آیکون‌ها → cache-first
 *   بقیه → network با fallback به کش
 * نسخه را با هر انتشار عوض کن تا کش قدیمی پاک شود.
 */
const VERSION = 'moallemyar-v3';

// فهرست باندل‌های هش‌دار که inject-offline.sh هنگام بیلد در همین جا تزریق می‌کند
const BUILD_ASSETS = ["/_expo/static/js/web/About-f872e7a9ca2b363cd5e534fdf7531ba3.js","/_expo/static/js/web/AiAssistant-90150c1b4593e431d56dfa000d5e5cf3.js","/_expo/static/js/web/Attendance-e84f524ee1472d30b2b4e9b3a9c9073b.js","/_expo/static/js/web/Calendar-336c1a2ee1879e8015a99b9e7bece103.js","/_expo/static/js/web/EdTools-df573ec6b2f6a7abb28cebc12c3f9865.js","/_expo/static/js/web/ExamBuilder-3abbec80e7aff302a6211ce61939c080.js","/_expo/static/js/web/Exams-ff91b73f70c93c68d8b9b4e11a9062ad.js","/_expo/static/js/web/GradeBook-d7fdf47d5d2451aeee4a06cd5ef01b0c.js","/_expo/static/js/web/Growth-6299f5920ecd9badbb96b0c8d550e0b5.js","/_expo/static/js/web/Homework-7b0d92e76a6fe05e7c00fb6b9da7dbfb.js","/_expo/static/js/web/LessonPlans-7197defbd94d4affcf47878023429a08.js","/_expo/static/js/web/Library-17c77a8ed2c0e2fb4a2f80c828a09208.js","/_expo/static/js/web/Meetings-142ae21ae104ba94c222af53683d41dc.js","/_expo/static/js/web/MoreTeacher-75cbeb60be9d01afe5b1e2bfc3303176.js","/_expo/static/js/web/MyClass-870063d9534a4d89de0ea8dd15915dee.js","/_expo/static/js/web/ParentComm-7e98d26184bd2ddf4d094c41c5f7ca31.js","/_expo/static/js/web/People-9457b3a278e33421e8ff0a239a69e34c.js","/_expo/static/js/web/Planner-a484cc33badef09b7da32757d327216f.js","/_expo/static/js/web/Profile-283858a959b4a510cf87fd26b8ec3fa7.js","/_expo/static/js/web/Reports-48acced51b763dfcc111be3a066fe398.js","/_expo/static/js/web/Settings-75954a710172f06c0249a7e635b86d0c.js","/_expo/static/js/web/Sms-8a24c1565ba235b24ede2e3db53479b1.js","/_expo/static/js/web/TeacherSchedule-48c08391eaada1f3147a507dfa233b51.js","/_expo/static/js/web/__common-5501780170cc37283fc0b44bd602cd51.js","/_expo/static/js/web/__expo-metro-runtime-1f8f5d3ca6b7f58204d51e14506d73fb.js","/_expo/static/js/web/index-477db006fcc52064ecbb228b2d7a573c.js","/_expo/static/js/web/index-9b915b8e4479af278841ba2dae605601.js","/_expo/static/js/web/index-db5be9e36a2cb878d88f4d465941a77e.js","/_expo/static/js/web/xlsx-7392421a7312005f8302a86c660696b6.js","/assets/assets/avatar-female-happy.a0b2037eefb89a84ba04d6dd867323df.png","/assets/assets/avatar-female-serious.8076122bf2b2c5cfe55bfc2b88a626e0.png","/assets/assets/avatar-female-thoughtful.cddf86e5ccb4c860a1082b5f5c911e00.png","/assets/assets/avatar-male-happy.dad23b1a5f7c04e25509b3cef1c830ab.png","/assets/assets/avatar-male-serious.a9c1d7845810a62f2f6bc6942e9abe2b.png","/assets/assets/avatar-male-thoughtful.d18ed2593368d6f6d8d5e95adc2a28dd.png","/assets/assets/avatar-mojerreb-female.e642bfe41d88657ce556d880b95febb1.png","/assets/assets/avatar-mojerreb-male.50a4fec12a144eebfd520e009bdf4501.png","/assets/assets/avatar-nomoallem-female.c173160fec628b3c4fea4535758f3fbc.png","/assets/assets/avatar-nomoallem-male.269693c9ffdf4d56741d5501052628ea.png","/assets/assets/avatar.7101023ebf85a1b58cd2a5bb3e38fe80.png","/assets/assets/icon-256.c4f9a4790da8e07dfc3ba1e631fe8c81.png","/assets/assets/logo-transparent.d1589565eacdbd673d339b84beaefc3a.png","/assets/fonts-expo/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.b4eb097d35f44ed943676fd56f6bdc51.ttf","/assets/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.b4eb097d35f44ed943676fd56f6bdc51.ttf","/fonts/BNazanin.woff2","/fonts/BTitr.woff2","/fonts/Lalezar.woff2","/fonts/Vazirmatn.woff2","/fonts/VazirmatnBold.woff2","/fonts/VazirmatnMedium.woff2"];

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
