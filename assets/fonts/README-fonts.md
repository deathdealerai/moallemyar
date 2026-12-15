# فونت‌های معلم‌یار

## فایل‌های استفاده‌شده

| خانواده | فایل دستگاه (TTF) | فایل وب (WOFF2) | کاربرد |
|---|---|---|---|
| B Nazanin | `borna-rayaneh/BNAZANIN.ttf` | `web/fonts/BNazanin.woff2` | فونت فارسیِ اختیاری؛ در مؤلفهٔ `T` با `face="nazanin"` |
| B Titr Bold | `borna-rayaneh/BTITRBD.ttf` | `web/fonts/BTitr.woff2` | تیترهای برنامه (`BTitr`) |
| Lalezar | `Lalezar.ttf` | `web/fonts/Lalezar.woff2` | نشان‌نوشت و موارد نمایشی |
| Vazirmatn | `Vazirmatn-{Regular,Medium,Bold}.ttf` | فایل‌های هم‌نام در `web/fonts/` | متن پیش‌فرض رابط |

هر دو خانوادهٔ Borna Rayaneh در اپ نیتیو با `useFonts` ثبت شده‌اند. در وب، `inject-offline.sh` آن‌ها را از پوشهٔ `web/fonts/` به خروجی PWA کپی و برای پیش‌کش آفلاین معرفی می‌کند. فونت B Titr فقط وزن Bold دارد؛ فایل TTF اصلی آن `BTITRBD.TTF` است. افزودن B Nazanin، ظاهر پیش‌فرض متن بدنه (Vazirmatn) را تغییر نمی‌دهد؛ برای استفادهٔ صریح، `T` از `face="nazanin"` پشتیبانی می‌کند.

## منبع و انتساب

هر دو فونت دارای اطلاعات داخلی © 2000 Borna Rayaneh هستند. مسیرهای رسمی آرشیو ناشر:

- B Nazanin: <https://www.bornaray.com/Content/downloads/fonts/BNAZANIN.rar>
- B Titr Bold: <https://www.bornaray.com/Content/downloads/fonts/BTITRBD.rar>
- وب‌سایت ناشر: <https://www.bornaray.com/>

فایل‌های TTF پروژه از نسخهٔ بایگانی‌شده در commit ثابت `2904afb` از مخزن `mohsen-1984/kelk` گرفته شده‌اند. یادداشت آن مخزن می‌گوید فایل‌ها بدون تغییر و با بایت‌های یکسان با آرشیوهای ناشر بررسی شده‌اند؛ به‌دلیل در دسترس نبودن دانلود مستقیم سایت ناشر هنگام آماده‌سازی، این محیط نتوانست مقایسهٔ مستقل hash با آرشیوهای رسمی را انجام دهد:

- <https://raw.githubusercontent.com/mohsen-1984/kelk/2904afb/lib/pdf-base64-ttf-fonts/borna-rayaneh/BNAZANIN.TTF>
- <https://raw.githubusercontent.com/mohsen-1984/kelk/2904afb/lib/pdf-base64-ttf-fonts/borna-rayaneh/BTITRBD.TTF>

SHA-256 فایل‌های TTF:

- `BNAZANIN.TTF`: `5643bd12e19a85b4a6261b44414191a0996e5e1e55d9489a4958977b4a5d1a73`
- `BTITRBD.TTF`: `e0aea96f27a513b6799b8d96b26895a8317ac3c61466e6465925d75e85f2b14a`

مجوز عمومیِ جداگانه‌ای در منابع بررسی‌شده پیدا نشد؛ استفاده و جاسازی در این پروژه با تأیید صاحب پروژه انجام می‌شود. این یادداشت مجوزی فراتر از همان اجازه ایجاد نمی‌کند. فایل‌های WOFF2 وب با تبدیل محلیِ همان TTFهای کامل ساخته شده‌اند؛ زیرمجموعه‌سازی گلیف انجام نشده است.

## مجوز فونت‌های دیگر

- Vazirmatn و Lalezar با مجوز SIL Open Font License (OFL) منتشر شده‌اند.
