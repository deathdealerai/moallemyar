# دامنهٔ اختصاصی + APK + انتشار یک‌مرحله‌ای — معلم‌یار

سه کاری که در این نسخه اضافه شد، همه به‌صورت اسکریپت آماده‌اند:

| کار | فرمان | چه چیزی لازم دارد |
|---|---|---|
| **انتشار یک‌مرحله‌ای** | `bash deploy.sh` | `VERCEL_TOKEN` |
| **دامنهٔ اختصاصی** | `bash scripts/setup-domain.sh moallemyar.ir` | `VERCEL_TOKEN` + دسترسی DNS |
| **APK اندروید** | `bash scripts/apk.sh` | `EXPO_TOKEN` |
| همه با هم | `bash deploy.sh --domain moallemyar.ir --apk` | هر دو کلید |

---

## ۰) آماده‌سازی کلیدها (یک‌بار)

```bash
cd moallemyar
cp .deploy.env.example .deploy.env
chmod 600 .deploy.env
```

داخل `.deploy.env`:

```
VERCEL_TOKEN=توکن-ورسل            # https://vercel.com/account/tokens
VERCEL_PROJECT=moallemyar
PRODUCTION_DOMAIN=moallemyar.ir     # بعد از خرید/تصمیم پر کن
EXPO_TOKEN=توکن-اکسپو             # https://expo.dev/settings/access-tokens
```

> `.deploy.env` در `.gitignore` است و هرگز در بسته‌های تحویلی قرار نمی‌گیرد.

---

## ۱) انتشار یک‌مرحله‌ای — `deploy.sh`

چه کاری می‌کند (هفت گام، با گزارش رنگی و فایل لاگ در `logs/`):

1. **بررسی تایپ** — `tsc --noEmit`؛ اگر خطا باشد انتشار متوقف می‌شود.
2. **بیلد وب** — `expo export` + `inject-offline.sh` (manifest، سرویس‌ورکر، آیکون‌ها).
3. **آماده‌سازی `site/`** — کپی خروجی + `vercel.json` ایستا (بدون build سمت Vercel، پس سریع و قطعی).
4. **انتشار** — `vercel deploy --prod`؛ `.vercel` قبلی پاک می‌شود تا پروژهٔ ناخواسته ساخته نشود.
5. **بررسی زنده** — ۷ مسیر کلیدی (`/`، manifest، `sw.js` و چهار آیکون v2) باید ۲۰۰ بدهند.
6. **سنجش حاشیهٔ آیکون** — همان فایل منتشرشده با PIL اندازه‌گیری می‌شود؛ باید **۰٪** باشد، وگرنه هشدار می‌دهد.
7. **پوستر و QR** — اگر دامنه بدهی، پوستر/استوری/PDF/300dpi با **QR دامنهٔ نهایی** بازتولید می‌شود (+ `--apk` برای ساخت APK).

```bash
bash deploy.sh                          # بیلد + انتشار + بررسی
bash deploy.sh --domain moallemyar.ir     # + پوستر/QR با دامنهٔ نهایی
bash deploy.sh --dry-run                # همه‌چیز به‌جز آپلود (تست محلی با سرور موقت)
bash deploy.sh --skip-typecheck --no-poster
```

---

## ۲) دامنهٔ اختصاصی

### ۲-۱ انتخاب و خرید
- `.ir` از **nic.ir** یا نمایندگی‌های مجاز؛ `.com`/`.app` از هر ثبت‌کننده‌ای (Namecheap، Cloudflare، …).
- پیشنهادها به ترتیب اولویت: `moallemyar.ir` · `moallemyar-edu.ir` · `moallemyar.app`
- ⚠️ **وضعیت فعلی `moallemyar.ir`:** همین حالا یک رکورد A دارد (`5.61.30.202` — میزبان ایرانی) و از بیرون
  پاسخ HTTP نمی‌دهد. اگر دامنه مال تو است، آن رکورد قدیمی/پارک را **حذف** کن؛ اگر مال تو نیست، دامنهٔ دیگری بردار.

### ۲-۲ وصل‌کردن (دو راه)

**راه الف — رکوردهای DNS (ساده و سریع)**

| نام | نوع | مقدار | TTL |
|---|---|---|---|
| `@` | A | `76.76.21.21` | 3600 / Auto |
| `www` | CNAME | `cname.vercel-dns.com` | 3600 / Auto |

**راه ب — نیم‌سرور (کل مدیریت با Vercel)**

```
ns1.vercel-dns.com
ns2.vercel-dns.com
```

با این راه، Vercel خودش رکوردهای A/CNAME/www و گواهی SSL را می‌سازد و تمدید می‌کند — پیشنهاد من برای شروع.
در `.ir` تغییر DNS معمولاً **۱۵ دقیقه تا ۲۴ ساعت** طول می‌کشد.

### ۲-۳ فرمان‌ها

```bash
bash scripts/setup-domain.sh moallemyar.ir          # افزودن دامنه + چاپ رکوردهای DNS
bash scripts/setup-domain.sh moallemyar.ir --www    # دامنهٔ اصلی www (به ریشه ریدایرکت می‌شود)
bash scripts/setup-domain.sh --list               # دامنه‌های پروژه و وضعیت تأیید
bash scripts/setup-domain.sh moallemyar.ir --check  # بررسی DNS + کد HTTP/SSL بعد از انتشار
```

بعد از Verified شدن دامنه، **یک بار** این را بزن تا همه‌چیز با دامنهٔ نهایی هم‌راستا شود:

```bash
bash deploy.sh --domain moallemyar.ir
```

خروجی: انتشار تازه + **پوستر/استوری/PDF/PNG با QR دامنهٔ نهایی** در `poster/`.

### ۲-۴ چه چیزهایی خودکار با دامنهٔ نهایی به‌روز می‌شوند؟

| مورد | وضعیت |
|---|---|
| پوستر، استوری، PDF A4/A3، PNG 300dpi (QR + متن زیر QR) | ✅ با `deploy.sh --domain` |
| آدرس اپ/PWA | ✅ همان دامنه، بدون کار اضافه (مسیرهای نسبی) |
| `manifest` و `sw.js` | ✅ نسبی؛ نیازی به تغییر نیست |
| APK موجود روی گوشی | ❌ آیکون و نام بسته ثابت است؛ آدرس وب فقط برای «اشتراک‌گذاری» استفاده می‌شود |

---

## ۳) APK اندروید — `scripts/apk.sh`

```bash
bash scripts/apk.sh                # APK تست (پروفایل preview) + دانلود خودکار در builds/
bash scripts/apk.sh --aab          # AAB برای گوگل‌پلی (production)
bash scripts/apk.sh --no-wait      # فقط صف بندی
bash scripts/apk.sh --download-only
```

- پروژهٔ EAS ثبت‌شده: `552f0665-e30d-4f11-9ea9-97bc22a22809` · بستهٔ `ir.moallemaneha.moallemyar` · نسخهٔ ۱٫۰٫۱
- **بدون توکن؟** کد را روی GitHub بگذار؛ `.github/workflows` آماده است و با Secret `EXPO_TOKEN` خودش APK می‌سازد
  (راهنما: `PUSH-TO-GITHUB.md`).
- **محلی؟** `npx expo prebuild --platform android --clean && cd android && ./gradlew assembleRelease`
  (JDK 17 + Android SDK). در این محیط Android SDK نیست، پس بیلد ابری تنها راه است.

> آیکون تمام‌لبهٔ v2 **فقط** با بیلد تازه داخل APK می‌رود؛ APK قدیمی روی گوشی همان آیکون قبلی را نشان می‌دهد.

---

## ۴) روال روزمرهٔ «هر تغییر»

```bash
# بعد از هر تغییر در کد:
bash deploy.sh --domain moallemyar.ir
```

یا با گیت هوک ساده (اختیاری):

```bash
cat > .git/hooks/pre-push <<'HOOK'
#!/bin/sh
bash deploy.sh --domain moallemyar.ir || exit 1
HOOK
chmod +x .git/hooks/pre-push
```

---

## ۵) چک‌لیست تحویل دامنه

- [ ] دامنه خریداری/تأیید شد و مالکیت DNS در دسترس است
- [ ] رکورد A (`76.76.21.21`) یا NS ونرکل ثبت شد
- [ ] `setup-domain.sh <domain>` اجرا و دامنه **Verified** شد
- [ ] `https://<domain>/` با قفل سبز باز می‌شود (SSL خودکار)
- [ ] `--check` کد ۲۰۰ برای دامنه و `www` می‌دهد
- [ ] `deploy.sh --domain <domain>` اجرا شد و QR پوسترها دامنهٔ نهایی را نشان می‌دهد
- [ ] QR را با گوشی اسکن کردم و همان دامنه باز شد
- [ ] توکن‌های Vercel/Expo بعد از کار **باطل/بازتولید** شدند
