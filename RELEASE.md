# راهنمای انتشار معلم‌یار

> این فایل کنار `BUILD_GUIDE.md` است، ولی فقط چیزهایی را می‌گوید که **واقعاً** برای انتشار لازم است — با وضعیت فعلی کد.

## ۰) هویت اپ — یکدست شد ✅

| مورد | مقدار |
|---|---|
| نام نمایشی (اندروید/آی‌اواس/دسکتاپ) | **معلم‌یار** |
| Slug اکسپو | **moallemyar** |
| Scheme (دیپ‌لینک) | **moallemyar** |
| شناسهٔ بستهٔ اندروید و iOS | `ir.moallemaneha.moallemyar` |
| نسخه / buildNumber / versionCode | `1.0.0` / `1` / `1` |
| نام وب و PWA | معلم‌یار |
| مالک EAS | `arcadalabs` |

> ⚠️ **یک کار دستی:** slug قبلی `agon-preview` بود. روی [expo.dev](https://expo.dev) وارد پروژه شو و اسم پروژه را به `moallemyar` تغییر بده. `projectId` همان می‌ماند، ولی داشبورد و لینک‌ها با slug جدید هم‌خوان می‌شوند.

## ۱) چیزهایی که باید خودت پر کنی (من نمی‌توانم)

در `eas.json` سه جای خالی هست — مقدار واقعی‌شان فقط پیش توست:

```jsonc
"submit": {
  "production": {
    "android": {
      "serviceAccountKeyPath": "./secrets/google-service-account.json",  // ← از Google Play Console
      "track": "internal"                                               // بعداً: production
    },
    "ios": {
      "appleId": "REPLACE_WITH_APPLE_ID_EMAIL",                         // ← ایمیل اپل آیدی
      "ascAppId": "REPLACE_WITH_APP_STORE_CONNECT_APP_ID",              // ← App Store Connect
      "appleTeamId": "REPLACE_WITH_APPLE_TEAM_ID"                       // ← Team ID
    }
  }
}
```

پوشهٔ `secrets/` در `.gitignore` هست؛ کلید گوگل را **هرگز** کامیت نکن.

## ۲) پیش‌نیازهای حساب‌ها

| مورد | هزینه | لازم برای |
|---|---|---|
| حساب Expo (رایگان) | ۰ | بیلد ابری |
| Google Play Console | ۲۵ دلار یک‌بار | انتشار اندروید |
| Apple Developer Program | ۹۹ دلار در سال | انتشار iOS |
| دامنه/میزبان برای حریم خصوصی | — | هر دو استور، آدرس سیاست حریم خصوصی می‌خواهند |

## ۳) دستورهای ساخت

```bash
# اندروید — APK برای نصب مستقیم و تست
eas build -p android --profile preview

# اندروید — AAB برای گوگل‌پلی
eas build -p android --profile production

# iOS — نیازمند حساب اپل
eas build -p ios --profile production

# وب + PWA
npm run build:web        # خروجی در dist/
npm run serve:web        # پیش‌نمایش محلی
```

نکته: `appVersionSource: "local"` است، یعنی نسخه از `app.json` خوانده می‌شود. قبل از هر انتشار، دستی `version` و `buildNumber`/`versionCode` را بالا ببر (یا `autoIncrement` را true کن).

## ۴) آماده‌سازی‌های انجام‌شده در کد

- **Splash screen:** با پلاگین `expo-splash-screen` و تصویر `assets/splash.png` روی پس‌زمینهٔ `#162A62` (حالت تاریک: `#0B1533`). قبلاً هیچ splash تنظیم‌شده‌ای نبود.
- **آیکون adaptive اندروید:** سه لایهٔ واقعی روی بوم ۱۰۲۴ با پس‌زمینهٔ `#162A62`. پیش‌نمایش در `screenshots/adaptive-icon-preview.png`.
- **`expo-system-ui`:** برای این‌که `userInterfaceStyle: "light"` واقعاً اعمال شود (بدون آن، prebuild هشدار می‌داد).
- **iOS:** `ITSAppUsesNonExemptEncryption: false` تا در App Store Connect سؤال رمزنگاری گیر نکند؛ `CFBundleDisplayName` فارسی.
- **مجوزها:** اندروید `INTERNET`, `VIBRATE`, `RECORD_AUDIO` (فقط برای ثبت با صدا)؛ iOS `NSMicrophoneUsageDescription` + `NSSpeechRecognitionUsageDescription` + `NSPhotoLibraryAddUsageDescription`. هیچ مجوز مخاطبین یا مکان درخواست نمی‌شود.
- **سرویس گفتار:** برای فارسی، گوشی باید بستهٔ زبان fa-IR را داشته باشد (اندروید: سرویس «Speech Recognition & Synthesis» گوگل). اگر نبود، پیام راهنما نشان داده می‌شود.
- **`.gitignore`:** برای `node_modules`، `dist`، `android/`، `ios/`، `secrets/` و کلیدها.

## ۵) چیزهایی که باید بدانی (ریسک‌های واقعی)

1. **صفحه‌های وب‌محور روی موبایل:**
   - تشخیص گفتار **حل شد**: روی نیتیو با `expo-speech-recognition` کار می‌کند (مجوز میکروفن + سرویس گفتار دستگاه لازم است). چون ماژول نیتیو است، **فقط با بیلد تازه** فعال می‌شود، نه با آپدیت JS.
   - انتخاب فایل پشتیبان و ورود از اکسل/CSV هم `input[type=file]` مرورگر است؛ روی موبایل فقط مسیر «اشتراک‌گذاری» و «پیست متن» کار می‌کند.
   - برای پوشش کامل، نیاز به `expo-speech-recognition`، `expo-document-picker` و `expo-file-system` است. اگر بخواهی، این‌ها را اضافه می‌کنم.
2. **فونت‌های فارسی:** فایل موقت Lalezar با فونت واقعی B Titr Bold جایگزین شد و B Nazanin نیز اضافه شد؛ در نیتیو از TTF و در وب از WOFF2 کامل استفاده می‌شود. فایل‌های TTF از commit ثابت `2904afb` در مخزن `mohsen-1984/kelk` گرفته شده‌اند؛ یادداشت upstream آن‌ها را بایت‌به‌بایت مطابق آرشیوهای رسمی می‌داند. دریافت مستقیم آرشیوهای bornaray.com در این محیط timeout شد، پس مقایسهٔ hash مستقل انجام نشده است. اجازهٔ جاسازی برای این پروژه از سوی صاحب پروژه تأیید شده است. B Nazanin در بدنهٔ پیش‌فرض فعال نشده؛ برای استفادهٔ صریح `face="nazanin"` در `T` وجود دارد.
3. **RTL روی اندروید:** `android:supportsRtl="true"` است و رابط با `row-reverse` ساخته شده. اگر زبان گوشی فارسی باشد، ممکن است چیدمان دو بار آینه شود (همان مشکلی که در وب دیدیم). راه مطمئن: در `App.tsx` صریحاً `I18nManager.allowRTL(false)` و `forceRTL(false)` را در بالاترین نقطه صدا بزن. (منتظر تأیید تو برای این تغییر هستم.)
4. **جدول‌های گوگل‌پلی** به سیاست حریم خصوصی، تصاویر ۱۰۲۴×۵۰۰ برای هر زبان، و توضیحات فارسی نیاز دارند — آماده‌سازی‌شان سمت توست.
5. **`screens/More.tsx`** حالا از منو باز می‌شود، ولی هنوز با محتوای `Drawer` هم‌پوشانی دارد؛ اگر بخواهی یکی را حذف می‌کنم.

## ۶) چک‌لیست قبل از ارسال به استور

- [x] فایل‌های TTFِ B Nazanin و B Titr اضافه و در مسیرهای نیتیو/وب ثبت شدند
- [ ] فایل‌های TTF با دانلود مستقیم آرشیوهای رسمی، hash‌به‌hash مقایسه شوند (سرور رسمی هنگام آماده‌سازی timeout شد)
- [ ] `version` و `buildNumber` و `versionCode` به‌روز شد
- [ ] slug روی expo.dev به `moallemyar` تغییر کرد
- [ ] `secrets/google-service-account.json` ساخته شد (کامیت نشود)
- [ ] سه مقدار خالی `eas.json` پر شد
- [ ] آدرس سیاست حریم خصوصی آماده و در دسترس است
- [ ] `npm run typecheck` بدون خطاست
- [ ] `npm run build:web` و تست آفلاین ✅
- [ ] `eas build -p android --profile preview` روی گوشی تست شد
- [ ] APK تست‌شده، سپس `--profile production` (AAB) و آپلود در «تست داخلی» پلی
- [ ] اسکرین‌شات‌های فارسی هر صفحه برای فهرست استور گرفته شد

## نشانی انتشار (نسخهٔ ۱٫۰٫۱)
- Production: **https://moallemyar-three.vercel.app**
- پروژهٔ Vercel: `moallemyar` (framework: static) · خروجی: `dist/`
- برای انتشار دوباره پس از هر بیلد:
```bash
npm run build:web
rm -rf /tmp/site && mkdir /tmp/site && cp -r dist/. /tmp/site/
# vercel.json استاتیک را هم کنارش بگذار
cd /tmp/site && vercel deploy --prod --yes --name moallemyar --token "$VERCEL_TOKEN"
```
