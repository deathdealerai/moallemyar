# انتشار معلم‌یار در کافه‌بازار — راهنمای قدم‌به‌قدم

نسخهٔ هدف: **معلم‌یار ۰٫۱٫۱** · بستهٔ `ir.moallemaneha.moallemyar` · versionCode `20`

این سند را از بالا به پایین انجام بده. هر قدم می‌گوید «چه بزنی» و «چه چیزی باید ببینی».
اگر جایی گیر کردی، بخش **«اگر خطا داد»** در انتهای همین فایل بیشتر مشکلات را پوشش می‌دهد.

---

## نقشهٔ راه (۶ مرحله)

| مرحله | کار | زمان تقریبی |
|---|---|---|
| ۱ | آماده‌کردن رایانه (Node + JDK) و کلید امضا | ۱۵ دقیقه |
| ۲ | ساخت APK امضاشده | ۱۰ تا ۲۵ دقیقه |
| ۳ | ثبت برنامه در پنل بازار | ۱۰ دقیقه |
| ۴ | پر کردن صفحهٔ فروشگاه (متن، آیکون، اسکرین‌شات) | ۱۵ دقیقه |
| ۵ | ارسال برای بازبینی | ۲ دقیقه |
| ۶ | بعد از تأیید: تست نصب و انتشار نسخه‌های بعدی | — |

---

> 🧩 **اگر ساختن فایل ورک‌فلو در گیت‌هاب اذیتت کرد:** [`CODESPACES.md`](CODESPACES.md) —
> کل ساخت داخل مرورگر و بدون نصب؛ فقط APK نهایی دانلود می‌شود.
>
> 🪟 **کاربر ویندوز؟** نسخهٔ مخصوص ویندوز با دستورهای PowerShell و حل خطاهای رایج:
> [`WINDOWS.md`](WINDOWS.md)

## مرحلهٔ ۱ — آماده‌کردن رایانه

### ۱٫۱ نصب Node.js و JDK 17

| سیستم | دستورها |
|---|---|
| **ویندوز** | Node را از [nodejs.org](https://nodejs.org) نصب کن (نسخهٔ ۲۰ LTS). برای JDK، [Temurin 17](https://adoptium.net/temurin/releases/?version=17) را نصب کن و گزینهٔ «Set JAVA_HOME» را در نصب‌کننده تیک بزن. بعد **Git Bash** را باز کن (`git-scm.com` اگر نداری). |
| **مک** | `brew install node@20 openjdk@17 && export JAVA_HOME=$(/usr/libexec/java_home -v 17)` |
| **لینوکس** | `sudo apt install openjdk-17-jdk unzip curl` (Node 20 از nodesource یا nvm) |

بررسی:
```bash
node -v      # باید v20 یا بالاتر باشد
java -version # باید 17 یا 21 باشد
```

### ۱٫۲ گرفتن کد پروژه

اگر پوشهٔ پروژه را از قبل داری، همان را باز کن. وگرنه:

```bash
git clone https://github.com/deathdealerai/moallemyar.git
cd moallemyar
npm install
```

### ۱٫۳ ساختن کلید امضا (مهم‌ترین قدم)

کلید امضا **هویت برنامه** در بازار است. این کلید یک‌بار ساخته می‌شود و تا آخر عمر برنامه همان می‌ماند:
هر نسخهٔ بعدی باید با همین کلید امضا شود، وگرنه بازار به‌روزرسانی را قبول نمی‌کند.
اگر کلید گم شود، دیگر نمی‌توانی نسخهٔ جدید معلم‌یار را منتشر کنی.

**معلم‌یار هنوز در بازار ثبت نشده است**؛ کلید امضا را در مرحلهٔ بعد بساز و اثر انگشتش را برای مقایسه این‌جا ثبت کن:

```
اثر انگشت کلید امضای معلم‌یار: پس از ساخت کلید (مرحلهٔ ۱٫۳) این‌جا ثبت شود
alias: moallemyar   ·   RSA 2048   ·   اعتبار ۳۰ سال
```

اگر کلید را روی رایانه‌ات داری (فایل `moallemyar-release.keystore`)، فقط در پروژه بگذارش:

```bash
mkdir -p keystore && cp /path/to/moallemyar-release.keystore keystore/
keytool -list -v -keystore keystore/moallemyar-release.keystore -alias moallemyar | grep SHA256
```

**اگر کلید را نداری (یا کلید تازه می‌خواهی)** — فقط برای اولین انتشار مجاز است، چون برنامه هنوز در بازار ثبت نشده:

```bash
keytool -genkeypair -v -keystore keystore/moallemyar-release.keystore \
  -alias moallemyar -keyalg RSA -keysize 2048 -validity 10950 \
  -storepass "یک-رمز-قوی" -keypass "یک-رمز-قوی" \
  -dname "CN=Moallemyar, OU=Moallemaneha, O=Moallemaneha, L=Tehran, ST=Tehran, C=IR"
```

> ⚠️ بعد از ساختن کلید، رمز و فایل را در **دو جای امن** (فلش + فضای ابری خودت) پشتیبان بگیر.
> بازار برای بازیابی کلید هیچ راهی ندارد.
> اگر رمز/alias را عوض کردی، هنگام ساخت این‌ها را ست کن:
> `MODIRYAR_STORE_PASSWORD` · `MODIRYAR_KEY_PASSWORD` · `MODIRYAR_KEY_ALIAS`.
> پوشهٔ `keystore/` در `.gitignore` است ⇒ اشتباهی روی گیت‌هاب نمی‌رود.

## مرحلهٔ ۲ — ساخت APK

### راه الف) روی رایانهٔ خودت (دو فرمان)

```bash
bash scripts/setup-android.sh          # نصب خودکار Android SDK (~۳ گیگ، یک‌بار)
source .env.android.sdk
bash scripts/build-bazaar-apk.sh       # ساخت APK امضاشده
```

خروجی مورد انتظار در پایان:

```
✓ zipalign انجام شد
✓ امضا معتبر است
  فایل:  dist-apk/moallemyar-1.0.20-bazaar.apk (…)
  بسته:  ir.moallemaneha.moallemyar · نسخه 1.0.20 (20)
  sha256: …
```

> APK شامل دو معماری `arm64-v8a` و `armeabi-v7a` است (همهٔ گوشی‌های اندرویدی امروز).
> اگر عجله داری: `bash scripts/build-bazaar-apk.sh --arm64-only` سریع‌تر است.

### راه ب) بدون نصب هیچ‌چیز — GitHub Actions ⭐ (اگر اینترنت گران است)

اگر نمی‌خواهی ۳ گیگابایت Android SDK دانلود کنی، اینترنتت گران است یا رایانه‌ات ضعیف است —
راهنمای کامل و کلیک‌به‌کلیک: [`GITHUB-BUILD.md`](GITHUB-BUILD.md) (مصرف اینترنت ≈ ۷۰ مگابایت).
خلاصه:

1. در گیت‌هاب → مخزن `moallemyar` → **Add file → Create new file** → نامش را بگذار
   `.github/workflows/bazaar-apk.yml` و محتوای فایل `BAZAAR-WORKFLOW-pending.yml` را داخلش paste کن → **Commit**.
   (این فایل در ریشه گذاشته شده چون توکن فعلی گیت‌هاب اجازهٔ ساخت workflow را نداشت؛ از رابط وب این محدودیت را ندارد.)
2. **Settings → Secrets and variables → Actions → New repository secret** و این چهار مورد را بساز:

   | نام | مقدار |
   |---|---|
   | `KEYSTORE_BASE64` | همان متن Base64 داخل `bazaar-keystore-transfer.txt` |
   | `KEYSTORE_PASSWORD` | `Moallemyar1405Release!key` |
   | `KEY_ALIAS` | `moallemyar` |
   | `KEY_PASSWORD` | `Moallemyar1405Release!key` |

3. تب **Actions → APK کافه‌بازار → Run workflow** → حدود ۱۵ دقیقه.
4. از پایین صفحهٔ همان اجرا، فایل `moallemyar-bazaar-apk` را دانلود کن → داخلش `moallemyar-1.0.20-bazaar.apk`.

هر دو راه **همان کلید** را به کار می‌برند، پس امضا یکسان است.

### بررسی نهایی فایل قبل از بارگذاری

```bash
# امضا
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs dist-apk/moallemyar-1.0.20-bazaar.apk | head -3
# اطلاعات بسته
$ANDROID_HOME/build-tools/36.0.0/aapt2 dump badging dist-apk/moallemyar-1.0.20-bazaar.apk | head -3
```

باید ببینی: `package: name='ir.moallemaneha.moallemyar' versionCode='20' versionName='1.0.20'`

---

## مرحلهٔ ۳ — ثبت برنامه در پنل بازار

1. برو به **[pishkhan.cafebazaar.ir](https://pishkhan.cafebazaar.ir)** و با شمارهٔ موبایل وارد شو.
2. اگر حساب توسعه‌دهنده نداری: **«توسعه‌دهنده شوید»** → نوع حساب (**حقیقی**) → کد ملی، شمارهٔ شبا/کارت برای تسویه، و تأیید هویت.
   (برای برنامهٔ رایگان هم این مرحله لازم است؛ بازار برای هر توسعه‌دهنده یک بار آن را می‌خواهد.)
3. **«برنامهٔ جدید»** → این‌ها را دقیق پر کن:

   | فیلد | مقدار |
   |---|---|
   | نام برنامه | `معلم‌یار — دستیار کار معلم` |
   | نام بسته (Package Name) | `ir.moallemaneha.moallemyar` |
   | دستهٔ برنامه | آموزش |
   | نوع برنامه | رایگان |
   | زبان پیش‌فرض | فارسی |

   > ⚠️ نام بسته بعد از ثبت **قابل تغییر نیست**. همین رشته را عیناً بگذار.
4. آپلود فایل: `dist-apk/moallemyar-1.0.20-bazaar.apk` را بکش و رها کن. اگر پیام سبز «فایل با موفقیت بارگذاری شد» آمد، مرحلهٔ ۳ تمام است.

> اگر بازار گفت «نسخهٔ قبلی با کلید متفاوت امضا شده» یعنی APK با کلید دیگری امضا شده؛ به مرحلهٔ ۱٫۳ برگرد.

---

## مرحلهٔ ۴ — پر کردن صفحهٔ فروشگاه

هر چیزی که لازم است در پوشهٔ `store/bazaar/` آماده است:

| در پنل بازار | از کجا کپی کنی |
|---|---|
| توضیح کوتاه | `listing-fa.md` → «توضیح کوتاه» |
| توضیح کامل | `listing-fa.md` → «توضیح کامل» (کل بلوک را کپی کن) |
| تازه‌ها در این نسخه | `listing-fa.md` → «تازه‌ها در این نسخه» |
| آیکون ۵۱۲×۵۱۲ | `icon-512.png` |
| تصویر شاخص/کاور | `feature-graphic.png` |
| تصاویر صفحه‌نمایش (حداقل ۲) | `screenshots/01-dashboard.png` تا `08-schedule.png` (۸ تصویر ۱۰۸۰×۱۹۲۰) |
| ردهٔ سنی | همهٔ سنین (بدون محتوای نامناسب) |
| سیاست حریم خصوصی | `https://moallemyar-three.vercel.app/privacy.html` |
| توجیه مجوزها | `permissions-justification.md` (کل جدول را در فیلد توضیحات بازبینی paste کن) |
| راه‌های ارتباطی | `listing-fa.md` → «اطلاعات تماس توسعه‌دهنده» |

> تصاویر `marketing/*-frame.png` نسخهٔ قاب‌دار و تبلیغاتی‌اند — برای شبکه‌های اجتماعی خوب‌اند،
> برای پنل بازار همان تصاویر سادهٔ `screenshots/` را بگذار (بازار تصویر دستکاری‌شده را دوست ندارد).

---

## مرحلهٔ ۵ — ارسال برای بازبینی

1. در پنل، همهٔ تب‌ها باید تیک سبز داشته باشند: **اطلاعات برنامه، فایل APK، تصاویر، حریم خصوصی**.
2. دکمهٔ **«ارسال برای بازبینی»** را بزن → تأیید کن.
3. وضعیت به «در حال بررسی» تغییر می‌کند. معمولاً **۲ تا ۵ روز کاری**.
4. اگر کارشناس سؤال پرسید، پاسخ‌های آماده در `README` اصلی همین پوشه («پرسش‌های رایج بازبینی») و در `permissions-justification.md` هست.

---

## مرحلهٔ ۶ — بعد از تأیید

- برنامه با جستجوی «معلم‌یار» در بازار پیدا می‌شود. لینک صفحه‌اش را بردار و در اینستاگرام/تلگرام معلمانه‌ها بگذار.
- APK بازار را روی یک گوشی واقعی نصب کن و این‌ها را یک‌بار امتحان کن:
  ثبت حضور و غیاب · ساخت یادآور · پیوست تصویر فاکتور · پشتیبان‌گیری · چاپ صورت‌جلسه.
- **نسخهٔ بعدی:** در `app.json` و `lib/updates.ts` و `web/version.json` عدد نسخه را بالا ببر
  (`1.0.21` و `versionCode: 21`) → `npm test` → `bash scripts/build-bazaar-apk.sh` → همان مسیر پنل: «نسخهٔ جدید».
  هرگز با کلید دیگری امضا نکن.

---

## اگر خطا داد

| خطا | معنی و راه‌حل |
|---|---|
| `Android SDK پیدا نشد` | `bash scripts/setup-android.sh` را اجرا کن، بعد `source .env.android.sdk`. |
| `SDK location not found` | `android/local.properties` باید خط `sdk.dir=…` داشته باشد (اسکریپت خودش می‌نویسد). |
| `Unsupported class file major version` / `invalid source release` | JDK ناسازگار است. JDK 17 را نصب کن و `JAVA_HOME` را به آن بده. |
| `Java heap space` یا کندی شدید | رم کم است: با `GRADLE_WORKERS=1 bash scripts/build-bazaar-apk.sh --arm64-only` امتحان کن و برنامه‌های دیگر را ببند. |
| `No space left on device` | حداقل ۸ گیگ فضا لازم است؛ `~/.gradle` و `android/.cxx` را پاک کن. |
| `keystore password was incorrect` | رمز/alias را چک کن: alias `moallemyar` · رمز `Moallemyar1405Release!key`. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` (روی گوشی) | نسخهٔ قدیمی با کلید دیگری نصب است؛ اول برنامهٔ قبلی را حذف کن. |
| بازار: «این بسته قبلاً با امضای دیگری ثبت شده» | همان مشکل بالا در سمت بازار؛ با همان کلید اول امضا کن. |
| بازار: «مجوز غیرمجاز» | جدول `permissions-justification.md` را برای کارشناس بفرست؛ برنامه فقط ۱۰ مجوز دارد و همه مستند شده‌اند. |

---

## چه چیزهایی از قبل آماده شده (تا بدانی چه چیزی را دست نزنی)

- `DISTRIBUTION = 'bazaar'` در `lib/distribution.ts` ⇒ برنامه کد اجرایی از بیرون بازار دانلود نمی‌کند (قانون بازار).
- `updates.enabled = false` در `app.json` ⇒ OTA اکسپو خاموش است.
- مجوزها: ۱۰ مجوز، بقیه مسدود (`blockedPermissions`).
- `allowBackup = false` ⇒ دادهٔ مدرسه در پشتیبان ابری گوشی کپی نمی‌شود.
- سیاست حریم خصوصی: `web/privacy.html` (روی سایت زنده: `moallemyar-three.vercel.app/privacy.html`).
- اسکریپت‌ها: `scripts/setup-android.sh` · `scripts/build-bazaar-apk.sh` · `tools/store-screenshots.py`
