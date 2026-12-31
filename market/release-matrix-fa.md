# معلم‌یار — ریلیز چهارسکویی و هم‌زمانی آپدیت‌ها
**کار ۵۹ / بند ۶ — تاریخ: ۲۳ آذر ۱۴۰۵ (2026-12-14) — «ممکن است تغییر کند»**

## قاعدهٔ اجرایی

از این پس **یک نسخه = چهار خروجی**. هیچ برچسبی تک‌سکویی منتشر نمی‌شود.

| سکو | خروجی | چطور ساخته می‌شود | چطور نصب می‌شود |
|---|---|---|---|
| اندروید | `moallemyar-<نسخه>-<کد>-android.apk` + `.sha256` | Gradle `assembleRelease` با کلید ثابت بازار | نصب مستقیم یا بارگذاری در بازار |
| iOS | `…-ios-unsigned.ipa` (+ `.txt` توضیح) | `expo prebuild` + `xcodebuild` روی رانر مک با `CODE_SIGNING_ALLOWED=NO` | Sideloadly/AltStore، یا امضا با گواهی توزیع خودت و آپلود به App Store Connect |
| ویندوز | `…-windows-setup.exe` + `.sha256` | باندل وب داخل پوستهٔ Electron + نصب‌کنندهٔ NSIS | نصب ویندوزی با میان‌بر «معلم‌یار» |
| وب‌اپ | `…-webapp.zip` + `.sha256` | همان `dist` استاتیک (`npm run build:web`) | روی هر میزبان استاتیک؛ PWA نصب‌شدنی |

گردش‌کار: `.github/workflows/release-all.yml`
اجرا: `Actions ← انتشار چهارسکویی ← Run workflow` یا `git tag v<نسخه>-<کد> && git push origin <tag>`

## زنجیرهٔ کارها در گردش‌کار

1. **preflight** — `npm run verify` (تایپ‌چک، ۲۸۵ تست، ممیزی‌ها، آیکون‌ها)، سپس
   `tools/release/version-sync.mjs` (هم‌ترازی نسخه در همهٔ محل‌ها)، سپس
   آزمون سرور محلی ویندوز و آزمون PDF وب.
2. **android / ios / windows / webapp** — چهار ساخت موازی از **همان کامیت**.
3. **publish** — پیش از ساخت Release، حضور هر چهار فایل بررسی می‌شود؛ اگر یکی نباشد
   انتشار متوقف می‌شود (پس هیچ‌وقت نسخهٔ نیمه‌کاره منتشر نمی‌شود).

## هم‌ترازی نسخه (ریشهٔ «نسخهٔ قدیمی نشان می‌داد»)

`tools/release/version-sync.mjs` این محل‌ها را یک‌جا نگه می‌دارد:

| محل | فیلد |
|---|---|
| `app.json` | `expo.version` |
| `app.json` | `expo.android.versionCode` |
| `app.json` | `expo.ios.buildNumber` |
| `android/app/build.gradle` | `versionName` |
| `android/app/build.gradle` | `versionCode` |
| `lib/updates.ts` | `APP_VERSION` |
| `web/version.json` | `version` و `versionCode` |
| `package.json` | `version` |
| `desktop/package.json` | `version` |

- بررسی: `npm run release:check` (کد خروج ۱ اگر ناهم‌تراز باشد)
- نوشتن: `npm run release:set -- 1.1.24 37`
- **تصمیم تاریخ‌دار:** `expo.ios.buildNumber` از «۱۸» به «۳۶» هم‌تراز شد تا کد نسخه
  در چهار سکو یکی باشد. اگر بخواهیم iOS شمارندهٔ مستقل داشته باشد، باید از این
  هم‌ترازی خارج شود — عمداً خارج نشد.

## وضعیت اجراشده (اجرای CI `53023143543` — همه سبز)

Release: **`v1.1.23-36`** — «معلم‌یار 1.1.23 — چهارسکویی (36)». شاهدها:
`market/evidence/import-59/`.

| کار | نتیجه |
|---|---|
| دروازهٔ کیفیت و هم‌ترازی | ✅ |
| APK اندروید | ✅ ۵۳٫۴۸MB · امضا معتبر |
| بستهٔ iOS | ✅ ۱۳٫۷۶MB · Info.plist = 1.1.23 / 36 |
| نصب‌کنندهٔ ویندوز | ✅ ۷۹٫۹۸MB · NSIS |
| وب‌اپ | ✅ ۲٫۴۷MB · ۹۶ فایل + PWA |
| انتشار هر چهار سکو | ✅ (پیش از انتشار، حضور هر چهار فایل بررسی می‌شود) |

## وضعیت واقعی و محدودیت‌ها (بدون خوش‌بینی)

- **اندروید:** مسیر آزموده‌شده است (`53006638903` و سپس `53023143543`؛ امضا با کلید بازار).
- **ویندوز:** نصب‌کنندهٔ NSIS ساخته و بازرسی شد؛ **امضای کد ندارد** (هشدار SmartScreen).
  پوسته و کارساز محلی هم با ۶ بررسی خودکار سنجیده شد
  (`node tools/e2e/desktop-server.mjs`): سرو `index.html`، باندل‌های `/_expo`،
  بازگشت SPA، بستن عبور از ریشه، و پروکسی `/api/*`. **رابط گرافیکی Electron در این
  محیط اجرا نشد** (بدون نمایشگر)؛ صحت نصب‌کنندهٔ NSIS فقط از ساخت CI می‌آید.
- **iOS:** بسته **بدون امضای توزیع** است؛ روی دستگاه عادی نصب نمی‌شود مگر با
  Sideload یا امضای شما با گواهی Apple Developer. گواهی/پروفایل در مخزن نیست و
  نباید باشد.
- **وب‌اپ:** خروجی همان `dist` است که آزمون‌های وب روی آن اجرا شده‌اند.
- **هم‌زمانی:** تضمین ساختاری است (یک کامیت، چهار ساخت، یک Release)، نه وعدهٔ زمانی؛
  زمان ساخت هر سکو متفاوت است (اندروید/iOS چند ده دقیقه، وب چند دقیقه).

## پنجرهٔ آزمون‌ها (دستورهای تکرارپذیر)

```bash
npm test                              # ۲۸۵ تست، شامل هم‌ترازی نسخه و ساختار گردش‌کار
npm run typecheck && npm run audit
npm run design:gate                   # سنجه‌های بصری/دسترس‌پذیری با Playwright
npm run build:web && npm run build:desktop && npm run e2e:desktop
node test/serveDist.mjs & BASE=http://127.0.0.1:4173/ npm run e2e:pdf:web
node tools/e2e/infographic-bbox.mjs    # متن/شماره از کادر بیرون نزند
npm run test:image:live                # خالی/تکراری نبودن تصویر (وابسته به موتور بیرونی)
npm run release:check
```
