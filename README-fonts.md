# فونت‌های این پوشه

`App.tsx` این دو فونت را با `useFonts` بارگذاری می‌کند:

```ts
useFonts({ ...Ionicons.font, BTitr: require('./assets/fonts/BTitr.ttf'), Lalezar: require('./assets/fonts/Lalezar.ttf') })
```

## نقش فونت‌ها
| فونت | نقش | قاعده در `components/ui.tsx` |
|---|---|---|
| `BTitr` | تیتر و اعداد بزرگ | `size >= 17` یا `weight === '800'` |
| `Vazirmatn` (+Medium/Bold) | متن بدنهٔ فارسی | بقیهٔ موارد |
| `Lalezar` | لوگوی «مدیریار» در منو | فقط `Drawer` |

## وضعیت فایل‌های فعلی
- **`Lalezar.ttf`** ✅ فایل واقعی از پروژهٔ متن‌باز Lalezar (مجوز SIL OFL) — همان فونتی که در کد صدا زده می‌شود.
- **`Vazirmatn-{Regular,Medium,Bold}.ttf`** ✅ واقعی، مجوز SIL OFL — فونت بدنه
- **`BTitr.ttf`** ⚠️ **موقت** — برای این‌که بیلد بالا بیاید، کپی فونت Lalezar با نام BTitr گذاشته شده است.
  فونت اصلی «B Titr» مجوز آزاد ندارد و من نمی‌توانم دانلودش کنم. فایل اصلی خودت را جایگزین این فایل کن
  (همان نام `BTitr.ttf`) تا تیترها با فونت درست نمایش داده شوند.

⚠️ نکته: راهنمای `BUILD_GUIDE.md` از فونت «خوارزمی» (`Kharazmi.ttf`) حرف می‌زند، ولی کد این فونت را نمی‌خواهد.
فونت‌های واقعی این دو هستند: **B Titr** (تیتر) و **Lalezar** (متن/اعداد).
