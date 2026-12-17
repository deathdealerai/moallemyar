# ساخت APK بدون دانلود ۳ گیگابایت — ساخت روی سرور گیت‌هاب

اگر اینترنت گران/کم‌سرعت است، این بهترین راه است: **هیچ‌چیز روی رایانهٔ تو نصب نمی‌شود.**
کامپایل روی سرورهای گیت‌هاب انجام می‌شود و تو فقط فایل نهایی را دانلود می‌کنی.

## مصرف اینترنت در این روش

| کار | حجم |
|---|---|
| افزودن ورک‌فلو + چهار Secret | چند کیلوبایت |
| اجرای بیلد روی سرور گیت‌هاب | **صفر** (از اینترنت تو مصرف نمی‌شود) |
| دانلود APK ساخته‌شده | حدود ۶۰ تا ۹۰ مگابایت |
| **جمع** | **≈ ۷۰ مگابایت** (به‌جای ≈ ۳ گیگابایت) |

> مخزن معلم‌یار عمومی (public) است ⇒ دقیقه‌های Actions **رایگان و نامحدود** است.

---

## قدم ۱ — ساختن فایل ورک‌فلو (۲ دقیقه)

1. این نشانی را در مرورگر باز کن:
   `https://raw.githubusercontent.com/deathdealerai/moallemyar/main/BAZAAR-WORKFLOW-pending.yml`
2. **Ctrl+A** بعد **Ctrl+C** (کل متن کپی می‌شود).
3. برو به مخزن: `https://github.com/deathdealerai/moallemyar`
4. **Add file → Create new file**
5. در کادر نام فایل این را بنویس (اسلش‌ها خودشان پوشه می‌سازند):
   ```
   .github/workflows/bazaar-apk.yml
   ```
6. در کادر متن، **Ctrl+V** کن.
7. پایین صفحه **Commit changes** → **Commit changes**.

بعد از این، تب **Actions** بالای مخزن باید ورک‌فلوی «APK کافه‌بازار» را نشان دهد.

---

## قدم ۲ — چهار Secret (۳ دقیقه)

### الف) کلید امضا را به متن Base64 تبدیل کن
در **PowerShell** روی ویندوز:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\moallemyar-build\moallemyar-release.keystore")) | Set-Clipboard
```
حالا متن Base64 در کلیپ‌بورد است (حدود ۳٬۶۰۰ نویسه).

### ب) ساختن Secretها
در مخزن: **Settings → Secrets and variables → Actions → New repository secret**

| Name | Secret |
|---|---|
| `KEYSTORE_BASE64` | همان متنی که الان کپی شد |
| `KEYSTORE_PASSWORD` | `Moallemyar1405Release!key` |
| `KEY_ALIAS` | `moallemyar` |
| `KEY_PASSWORD` | `Moallemyar1405Release!key` |

> اسم‌ها را **دقیقاً** با همین حروف بزرگ/کوچک بنویس.

---

## قدم ۳ — اجرا (یک کلیک)

1. تب **Actions**
2. در ستون چپ: **APK کافه‌بازار**
3. دکمهٔ **Run workflow** (سمت راست) → دوباره **Run workflow**
4. حدود **۱۵ تا ۲۵ دقیقه** طول می‌کشد. صفحه را می‌توانی ببندی؛ بعداً نتیجه را ببین.

> اگر می‌خواهی فایل سبک‌تر و ساخت سریع‌تر باشد، در کادر `abi` مقدار `arm64-v8a` بگذار
> (فقط گوشی‌های ۶۴ بیتی، حدود ۹۹٪ گوشی‌های امروز). حالت پیش‌فرض هر دو معماری را دارد و یونیورسال است.

---

## قدم ۴ — دانلود APK

1. همان اجرا را باز کن (از تب Actions).
2. پایین صفحهٔ اجرا، بخش **Artifacts** → `moallemyar-bazaar-apk` را کلیک کن.
3. یک فایل zip دانلود می‌شود (۶۰–۹۰ مگابایت) → از حالت فشرده در بیاور.
4. داخلش:
   ```
   moallemyar-1.0.20-bazaar.apk
   SHA256-1.0.20.txt
   ```

---

> 🔁 **اگر کپی/پیست فایل ورک‌فلو در مرورگرت جواب نداد** (فایل خالی کامیت می‌شود):
> راه بدون کپی/پیست در [`CODESPACES.md`](CODESPACES.md) است — همان‌جا با یک فرمان این فایل ساخته و push می‌شود.

## قدم ۵ — بارگذاری در بازار

طبق `README.md` → «مرحلهٔ ۳» به بعد:

1. [pishkhan.cafebazaar.ir](https://pishkhan.cafebazaar.ir) → حساب توسعه‌دهنده → برنامهٔ جدید
2. نام بسته: **`ir.moallemaneha.moallemyar`**
3. آپلود همان `moallemyar-1.0.20-bazaar.apk`
4. متن‌ها و تصاویر از `store/bazaar/` (`listing-fa.md`، `icon-512.png`، `feature-graphic.png`، `screenshots/`)
5. سیاست حریم خصوصی: `https://moallemyar-three.vercel.app/privacy.html`
6. **ارسال برای بازبینی**

> حجم آپلود APK به بازار هم حدود ۶۰–۹۰ مگابایت است؛ اگر اینترنت سهمیه‌ای داری، این را در نظر بگیر.

---

## اگر اجرا خطا داد

| خطا در صفحهٔ Actions | معنی و راه‌حل |
|---|---|
| `npm ci can only install packages when your package.json and package-lock.json are in sync` | فایل `package-lock.json` در مخزن قدیمی است؛ بگو تا به‌روزش کنم و push کنم. |
| `keystore was tampered with, or password was incorrect` | یکی از Secretهای رمز/alias غلط است؛ `KEYSTORE_PASSWORD` و `KEY_PASSWORD` و `KEY_ALIAS` را بازبینی کن. |
| `Invalid base64` یا `cannot open release.keystore` | مقدار `KEYSTORE_BASE64` ناقص کپی شده؛ دوباره فرمان PowerShell را بزن و کل متن را در Secret بگذار. |
| `SDK location not found` / `ndk not found` | قدم «نصب اجزای لازم Android SDK» در ورک‌فلو باید سبز باشد؛ اگر قرمز شد، متن خطا را بفرست. |
| `The workflow is not valid` | در مرحلهٔ کپی، متن کامل نشده؛ فایل را دوباره از نشانی Raw کپی کن. |
| `waiting for a runner` طولانی | صف گیت‌هاب شلوغ است؛ ۱۰ دقیقه صبر کن یا دوباره Run بزن. |

هر خطایی دیدی، **متن همان مرحلهٔ قرمز** را برایم بفرست تا دقیق بگویم چه کنم.
