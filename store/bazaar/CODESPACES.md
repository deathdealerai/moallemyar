# ساخت APK در مرورگر با GitHub Codespaces (بدون نصب، بدون کپی/پیست دردسرساز)

اگر ساخت فایل ورک‌فلو در گیت‌هاب اذیتت کرد یا نمی‌خواهی ۳ گیگ دانلود کنی، این راه ساده‌ترین است:
یک «کامپیوتر ابری» رایگان در مرورگر باز می‌شود، همهٔ کامپایل آنجا انجام می‌شود و تو فقط APK نهایی
(حدود ۷۰ مگابایت) را دانلود می‌کنی.

**اینترنت مصرفی تو:** ≈ ۷۰ مگابایت (فقط APK) — نصب SDK و Gradle همه در فضای ابری است.

---

## قدم ۱ — ساختن Codespace (۲ دقیقه)

1. برو به: `https://github.com/deathdealerai/moallemyar`
2. دکمهٔ سبز **Code** ▾ → تب **Codespaces** → **Create codespace on main**
3. یک صفحهٔ VS Code در مرورگر باز می‌شود. اولین بار ۱ تا ۳ دقیقه طول می‌کشد.
   (اگر پرسید ماشین چند هسته: همان **2-core** پیش‌فرض کافی است.)

> رایگان است: حساب شخصی گیت‌هاب ماهانه ۱۲۰ ساعت-هسته رایگان دارد (یعنی ۶۰ ساعت با ۲ هسته).

---

## قدم ۲ — گذاشتن کلید امضا در پروژه (۳۰ ثانیه)

کلید در رایانهٔ خودت است: `C:\moallemyar-build\moallemyar-release.keystore`

1. در Codespace، در پنل چپ (Explorer) پوشهٔ جدید بساز: راست‌کلیک روی فضای خالی → **New Folder** → نام: `keystore`
2. فایل `moallemyar-release.keystore` را از ویندوز **بکش و روی پوشهٔ `keystore` رها کن** (Drag & Drop).
3. در ترمینال پایین صفحه چک کن:
```bash
ls -l keystore
```
باید فایل را با حجم **۲۷۳۲ بایت** ببینی.

---

## قدم ۳ — نصب ابزارها (۱۰ تا ۲۰ دقیقه، در ابر)

در همان ترمینال Codespace (پایین صفحه):
```bash
java -version 2>/dev/null || sudo apt-get update && sudo apt-get install -y openjdk-17-jdk
bash scripts/setup-android.sh
source .env.android.sdk
```
پایان درست: `✓ پلتفرم و NDK نصب شد`.

> اگر بین راه قطع شد، Codespace را ببند و بعداً باز کن — نصب ادامه پیدا می‌کند
> (پوشهٔ `~/android-sdk` در همان Codespace می‌ماند).

---

## قدم ۴ — ساخت APK (۱۰ تا ۲۵ دقیقه)

```bash
bash scripts/build-bazaar-apk.sh
```

پایان درست:
```
✓ zipalign انجام شد
✓ امضا معتبر است
  فایل:  dist-apk/moallemyar-1.0.20-bazaar.apk (…)
  بسته:  ir.moallemaneha.moallemyar · نسخه 1.0.20 (20)
  sha256: …
```

---

## قدم ۵ — دانلود APK (۷۰ مگابایت)

1. در پنل چپ، پوشهٔ `dist-apk` را باز کن.
2. روی `moallemyar-1.0.20-bazaar.apk` **راست‌کلیک → Download**.
3. فایل در پوشهٔ Downloads ویندوز ذخیره می‌شود.

> فایل `SHA256-1.0.20.txt` را هم دانلود کن (چند بایت) — برای مقایسه و بایگانی خوب است.

---

## قدم ۶ — بستن Codespace (برای اینکه سهمیهٔ رایگان مصرف نشود)

1. `https://github.com/codespaces`
2. کنار Codespace باز، **⋯ → Stop codespace**

(اگر فقط تب مرورگر را ببندی، ماشین تا ۳۰ دقیقه بی‌کار روشن می‌ماند و از سهمیه کم می‌شود.)

---

## قدم ۷ — بارگذاری در بازار

همان مسیر `README.md` → «مرحلهٔ ۳» به بعد:
پنل بازار → برنامهٔ جدید با بستهٔ `ir.moallemaneha.moallemyar` → آپلود `moallemyar-1.0.20-bazaar.apk`
→ متن‌ها و تصاویر از `store/bazaar/` → سیاست حریم خصوصی → **ارسال برای بازبینی**.

---

## (اختیاری) اگر خواستی ورک‌فلوی Actions را هم درست کنی

داخل همان Codespace، در ترمینال:
```bash
bash tools/install-workflow.sh
git add -A && git commit -m "ورک‌فلو ساخت APK بازار"
git push
```
از داخل Codespace، حساب خودت احراز هویت شده است، پس محدودیت «workflow scope» که در
رایانهٔ من بود اینجا وجود ندارد. بعد در گیت‌هاب: **Actions → APK کافه‌بازار → Run workflow**.

از آن به بعد، هر نسخهٔ جدید را با یک کلیک در گیت‌هاب می‌سازی و لازم نیست Codespace باز کنی.

---

## مشکلات رایج

| مشکل | راه‌حل |
|---|---|
| `java: command not found` | `sudo apt-get install -y openjdk-17-jdk` |
| `bash: scripts/setup-android.sh: No such file` | در پوشهٔ پروژه نیستی: `cd /workspaces/moallemyar` |
| `Android SDK پیدا نشد` | `source .env.android.sdk` را فراموش کردی |
| `keystore` پیدا نشد | فایل را دوباره در پوشهٔ `keystore` بکش و رها کن؛ بعد `ls -l keystore` |
| `Java heap space` | `GRADLE_WORKERS=1 bash scripts/build-bazaar-apk.sh --arm64-only` |
| Codespace ساخت نشد / سهمیه تمام | پیام خطا را بفرست؛ راه سوم: رایانهٔ یک آشنا با Android Studio |
