# راهنمای ویندوز — از صفر تا APK آمادهٔ بازار

مخصوص ویندوز ۱۰/۱۱. همهٔ دستورها را در **PowerShell** یا **Git Bash** می‌زنی (هر جا گفته شده).
ترتیب: الف (کلید) → ب (ابزارها) → پ (ساخت) → ت (پنل بازار).

---

## الف) کلید امضا

کلید امضا هویت برنامهٔ تو در بازار است و **یک‌بار برای همیشه** ساخته می‌شود.

### ۱) اگر کلید را از قبل داری
فایل `moallemyar-release.keystore` را در پوشهٔ `keystore\` پروژه بگذار (قدم الف/۳) و برو سراغ پشتیبان‌گیری (الف/۴).
اثر انگشت درست: `85:F0:26:3C:06:85:20:AF:9B:BA…:E2:D5`

### ۲) اگر کلید نداری — ساختن کلید (PowerShell، بعد از نصب JDK)
```powershell
$jdk=(Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory | Where-Object Name -like "jdk-17*" | Select-Object -First 1).FullName
$kt="$jdk\bin\keytool.exe"
New-Item -ItemType Directory -Force C:\moallemyar-build | Out-Null
& $kt -genkeypair -v -keystore C:\moallemyar-build\moallemyar-release.keystore `
  -alias moallemyar -keyalg RSA -keysize 2048 -validity 10950 `
  -storepass "یک-رمز-قوی" -keypass "یک-رمز-قوی" `
  -dname "CN=Moallemyar, OU=Moallemaneha, O=Moallemaneha, L=Tehran, ST=Tehran, C=IR"
& $kt -list -v -keystore C:\moallemyar-build\moallemyar-release.keystore -storepass "یک-رمز-قوی" -alias moallemyar | Select-String "SHA256"
```

آخرین خط، اثر انگشت کلید تازه را نشان می‌دهد. همان را در یک یادداشت امن بنویس
(اگر خواستی برای نسخهٔ بعدی هم روی همان رایانه/CI بسازی، باید بدانی کدام کلید است).

> کلید فعلی معلم‌یار اثر انگشت زیر را دارد و در `C:\moallemyar-build\moallemyar-release.keystore` ساخته شده است:
> `85:F0:26:3C:06:85:20:AF:9B:BA:68:53:FD:6B:CD:1F:D0:89:DA:C8:71:49:4A:A1:B9:00:DC:72:B2:75:E2:D5`

### ۳) گذاشتن کلید در پروژه
```powershell
cd <مسیر پروژهٔ moallemyar>
New-Item -ItemType Directory -Force keystore | Out-Null
Copy-Item C:\moallemyar-build\moallemyar-release.keystore keystore\
dir keystore
```
> پوشهٔ `keystore/` در `.gitignore` است ⇒ روی گیت‌هاب نمی‌رود. خوب است، این فایل رمز است.

### ۴) پشتیبان کلید (همین امروز)
- یک کپی در **فلش‌مموری** و یک کپی در **فضای ابری خودت** (گوگل‌درایو/وان‌درایو) بگذار.
- رمز را در جایی امن (یادداشت رمزدار) نگه دار.
- **اگر این فایل و رمز گم شود، دیگر نمی‌توانی نسخهٔ جدید معلم‌یار را در بازار منتشر کنی.**

### ۵) (اختیاری) استفاده در GitHub Actions
اگر خواستی APK را روی گیت‌هاب بسازی، کلید را Base64 کن و در Secret بگذار:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\moallemyar-build\moallemyar-release.keystore")) | Set-Content C:\moallemyar-build\key.b64
```
محتوای `key.b64` را در Secret به نام `KEYSTORE_BASE64` بگذار (و رمز را در `KEYSTORE_PASSWORD`).

## ب) نصب ابزارها (یک‌بار، ۱۵ دقیقه)

### ۱) Node.js 20 یا بالاتر
```powershell
winget install OpenJS.NodeJS.LTS
```
بعد PowerShell را **ببند و باز کن** و: `node -v` → باید `v20.x` یا بالاتر بدهد.

### ۲) JDK 17
```powershell
winget install EclipseAdoptium.Temurin.17.JDK
```
مسیر معمول: `C:\Program Files\Eclipse Adoptium\jdk-17.0.x-hotspot\`

تنظیم `JAVA_HOME` (PowerShell — مسیر را با نسخهٔ خودت هم‌خوان کن):
```powershell
$jdk = (Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory | Where-Object Name -like "jdk-17*" | Select-Object -First 1).FullName
[Environment]::SetEnvironmentVariable("JAVA_HOME", $jdk, "User")
[Environment]::SetEnvironmentVariable("PATH", "$env:PATH;$jdk\bin", "User")
$env:JAVA_HOME = $jdk; $env:PATH = "$env:PATH;$jdk\bin"
java -version    # باید 17 باشد
```

### ۳) Git (همراهش Git Bash می‌آید)
```powershell
winget install Git.Git
```

### ۴) گرفتن پروژه و نصب وابستگی‌ها
در **Git Bash** (از منوی استارت باز کن):
```bash
cd /c/
git clone https://github.com/deathdealerai/moallemyar.git
cd moallemyar
npm install
mkdir -p keystore && cp /c/moallemyar-build/moallemyar-release.keystore keystore/
```

---

## پ) ساخت APK (۱۰ تا ۲۵ دقیقه)

در **Git Bash**، داخل پوشهٔ پروژه:
```bash
bash scripts/setup-android.sh          # نصب خودکار Android SDK (~۳ گیگ، یک‌بار)
source .env.android.sdk
bash scripts/build-bazaar-apk.sh
```

پایان موفق چنین است:
```
✓ zipalign انجام شد
✓ امضا معتبر است
  فایل:  dist-apk/moallemyar-1.0.20-bazaar.apk (…)
  بسته:  ir.moallemaneha.moallemyar · نسخه 1.0.20 (20)
```

### اگر خطا داد
| پیام | راه‌حل |
|---|---|
| `bash: command not found` | Git Bash را نصب کن و از همان استفاده کن (نه CMD). |
| `Java (JDK 17+) نصب نیست` | قدم ب/۲؛ بعد Git Bash را ببند و باز کن تا `JAVA_HOME` بخواند. |
| `unzip: command not found` | لازم نیست؛ اسکریپت خودش با `tar` باز می‌کند. |
| `Access is denied` / `Permission denied` | Git Bash را «Run as administrator» اجرا کن یا پروژه را در `C:\moallemyar` بگذار (نه در Desktop/OneDrive). |
| `Java heap space` | `GRADLE_WORKERS=1 bash scripts/build-bazaar-apk.sh --arm64-only` |
| خیلی کند است | ویندوز دیفندر پوشهٔ `%USERPROFILE%\.gradle` و پوشهٔ پروژه را Exclude کن. |
| `No space left on device` | حداقل ۸ گیگ خالی لازم است. |

> راه جایگزین اگر خواستی هیچ‌چیز نصب نکنی: `README.md` → «راه ب) GitHub Actions».

---

## ت) پنل بازار

از `README.md` → «مرحلهٔ ۳» به بعد را دنبال کن. خلاصه:

1. [pishkhan.cafebazaar.ir](https://pishkhan.cafebazaar.ir) → ساخت حساب توسعه‌دهنده (حقیقی) → احراز هویت.
2. برنامهٔ جدید با نام بستهٔ **`ir.moallemaneha.moallemyar`**.
3. آپلود `dist-apk\moallemyar-1.0.20-bazaar.apk`.
4. متن‌ها و تصاویر از `store/bazaar/`: `listing-fa.md` · `icon-512.png` · `feature-graphic.png` · `screenshots\`
5. سیاست حریم خصوصی: `https://moallemyar-three.vercel.app/privacy.html`
6. «ارسال برای بازبینی».

---

## برای نسخهٔ بعدی (۱٫۰٫۲۱)

1. در `app.json`: `"version": "1.0.21"` و `"versionCode": 21`
2. در `lib/updates.ts`: `APP_VERSION = '1.0.21'`
3. در `web/version.json`: `version` و `versionCode`
4. `npm test` (باید همه سبز باشد) → `bash scripts/build-bazaar-apk.sh`
5. در پنل بازار: «نسخهٔ جدید» → آپلود APK تازه. **همان کلید، همان رمز.**
