# راهنمای ساخت نسخه‌های اندروید، وب و ویندوز «معلم‌یار»

این بسته شامل سورس کامل اپلیکیشن معلم‌یار (React Native + Expo) به‌همراه آیکون و فونت است.
با این سورس می‌توانید نسخهٔ **اندروید (APK/AAB)**، **وب (PWA)**، **ویندوز** و همچنین **iOS (IPA)** را بسازید.

## خلاصه سه نسخه درخواستی
- **وب:** با `npm run build:web` ساخته می‌شود (اکسپورت وب + تزریق PWA) و خروجی در `dist/` است؛ قابل انتشار روی هر میزبان استاتیک. این نسخه **واقعاً PWA** است: manifest، سرویس‌ورکر و حالت آفلاین.
- **ویندوز:** همان نسخهٔ وب به‌صورت **PWA قابل نصب** است؛ کافی است سایت را در مرورگر Edge یا Chrome باز کنید و گزینهٔ «Install app / نصب برنامه» (آیکون نصب در نوار آدرس) را بزنید تا به‌صورت یک برنامهٔ مستقل ویندوزی با آیکون خودش نصب شود. برای خروجی `.exe` از روش Electron در بخش ۴ استفاده کنید.
- **اندروید:** فایل نصبی APK با دستور `eas build -p android --profile preview` (بخش ۱). علاوه بر این، نسخهٔ PWA روی اندروید هم با «Add to Home screen» قابل نصب است.

> نکته: به‌دلیل محدودیت‌های محیط ساخت ابری، فایل APK/IPA آمادهٔ باینری در این بسته قرار ندارد؛
> اما با چند دستور ساده و به‌صورت رایگان می‌توانید فایل نصبی امضاشده را تولید کنید.

---

## ۰) پیش‌نیازها
- نصب Node.js نسخهٔ ۲۰ یا بالاتر: https://nodejs.org
- نصب ابزار EAS CLI:
  ```bash
  npm install -g eas-cli
  ```
- یک حساب رایگان Expo بسازید: https://expo.dev/signup
- نصب وابستگی‌های پروژه (داخل همین پوشه):
  ```bash
  npm install
  ```
- ورود به حساب:
  ```bash
  eas login
  ```

---

## ۱) ساخت فایل نصبی اندروید (APK) — ساده‌ترین روش
فایل APK برای نصب مستقیم روی گوشی (بدون نیاز به گوگل‌پلی):
```bash
eas build -p android --profile preview
```
- در اولین بار، EAS به‌صورت خودکار یک **کلید امضای اندروید (keystore)** می‌سازد و امن نگه می‌دارد؛ نیازی به کار دستی نیست.
- پس از پایان، لینک دانلود فایل `.apk` در ترمینال و در داشبورد Expo نمایش داده می‌شود.
- همان فایل را روی گوشی اندروید کپی و نصب کنید (نصب از منابع ناشناس را فعال کنید).

### ساخت نسخهٔ فروشگاهی (AAB برای گوگل‌پلی)
```bash
eas build -p android --profile production
```

---

## ۲) ساخت فایل نصبی iOS (IPA)
ساخت IPA نیازمند **حساب Apple Developer** (سالانه ۹۹ دلار) است:
```bash
eas build -p ios --profile production
```
- هنگام ساخت، EAS شما را برای ورود به حساب Apple و ساخت گواهی‌ها و پروفایل‌ها راهنمایی می‌کند (به‌صورت خودکار امضا می‌شود).
- خروجی فایل `.ipa` خواهد بود که از طریق TestFlight یا App Store قابل انتشار است.

### نصب روی گوشی iOS بدون فروشگاه (تست داخلی)
```bash
eas build -p ios --profile preview
```
سپس با سرویس داخلی Expo یا اتصال با Xcode روی دستگاه نصب کنید.

---

## ۳) ساخت محلی (اختیاری، بدون سرویس ابری)
اگر ابزارهای بومی را نصب دارید (Android Studio / Xcode):
```bash
npx expo prebuild          # ساخت پوشه‌های android و ios
# اندروید:
cd android && ./gradlew assembleRelease   # خروجی: android/app/build/outputs/apk/release/app-release.apk
# iOS (فقط روی macOS):
cd ios && pod install && open *.xcworkspace  # سپس Archive در Xcode
```

### امضای دستی APK اندروید (در صورت ساخت محلی)
```bash
keytool -genkeypair -v -keystore moallemyar.jks -alias moallemyar -keyalg RSA -keysize 2048 -validity 10000
# سپس در android/app/build.gradle و فایل gradle.properties تنظیمات signingConfig را وارد کنید.
```

---

## ۴) نسخه وب و ویندوز (PWA + Electron)

### خروجی وب
```bash
npm install
npm run build:web     # = expo export --platform web --output-dir dist && bash inject-offline.sh dist
npm run serve:web     # پیش‌نمایش محلی
```
اسکریپت `inject-offline.sh` این‌ها را انجام می‌دهد: کپی `web/` (manifest + `sw.js` + آیکون‌های PWA) به `dist/`، تزریق باندل‌های هش‌دار همین بیلد در فهرست پیش‌کش سرویس‌ورکر، افزودن تگ‌های `manifest`/`theme-color`/`apple-touch-icon` و ثبت سرویس‌ورکر در `index.html`.
سپس پوشهٔ `dist/` را روی هر میزبان استاتیک (مثل Vercel، Netlify یا یک وب‌سرور ساده) منتشر کنید.

### نصب روی ویندوز (ساده‌ترین روش — PWA)
۱. سایت منتشرشده را در مرورگر **Microsoft Edge** یا **Google Chrome** باز کنید.
۲. روی آیکون «Install / نصب» در نوار آدرس (یا منو ⋯ → Apps → Install this site as an app) کلیک کنید.
۳. برنامه با نام و آیکون «معلم‌یار» روی دسکتاپ و منوی استارت نصب می‌شود و مستقل و آفلاین اجرا می‌گردد.

### ساخت فایل اجرایی ویندوز (.exe) با Electron — اختیاری
```bash
# ابتدا خروجی وب را در dist/ بسازید (مراحل بالا)، سپس:
npm init -y
npm install --save-dev electron electron-packager
# یک فایل main.js بسازید که dist/index.html را در پنجره Electron بارگذاری کند،
# سپس:
npx electron-packager . Moallemyar --platform=win32 --arch=x64 --overwrite
# خروجی: پوشه Moallemyar-win32-x64 شامل Moallemyar.exe
```
نمونهٔ `main.js`:
```js
const { app, BrowserWindow } = require('electron');
function createWindow () {
  const win = new BrowserWindow({ width: 420, height: 860, title: 'معلم‌یار' });
  win.loadFile('dist/index.html');
}
app.whenReady().then(createWindow);
```

---

## مشخصات برنامه
- نام: معلم‌یار · slug اکسپو: `moallemyar` · scheme: `moallemyar`
- شناسهٔ بسته (Android/iOS): `ir.moallemaneha.moallemyar`
- نسخه: 1.0.0 (buildNumber/versionCode: 1)
- آیکون: `assets/icon.png` (۱۰۲۴×۱۰۲۴) + سه لایهٔ adaptive اندروید
- فونت‌ها: **BTitr** (تیتر) · **Lalezar** (لوگو) · **Vazirmatn** (بدنه)
  فونت «خوارزمی» در این پروژه استفاده نمی‌شود.

## انتشار در استورها
راهنمای گام‌به‌گام و چک‌لیست انتشار در فایل **`RELEASE.md`** است.

## ارتباط
- اینستاگرام: moallemaneha
- تلگرام: moallemaneha_edu

موفق باشید 🌱
