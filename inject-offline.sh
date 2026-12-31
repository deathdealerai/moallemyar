#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — تزریق قابلیت PWA و حالت آفلاین به خروجی وب
#
#  استفاده:
#     npx expo export --platform web --output-dir dist
#     bash inject-offline.sh            # یا: npm run build:web
#
#  چه کاری می‌کند:
#   ۱) پوشهٔ web/ (manifest + service worker + آیکون‌های PWA) را به dist/ کپی می‌کند
#   ۲) در dist/index.html تگ‌های manifest، theme-color، اپل و اسکریپت ثبت سرویس‌ورکر را اضافه می‌کند
#   ۳) زبان و جهت سند را روی فارسی/راست‌به‌چپ تنظیم می‌کند
#
#  این اسکریپت idempotent است؛ اجرای دوباره چیزی را خراب نمی‌کند.
# =============================================================================
set -euo pipefail

DIST="${1:-dist}"
SRC="web"

if [ ! -d "$DIST" ]; then
  echo "✗ پوشهٔ «$DIST» پیدا نشد. اول خروجی وب را بساز:"
  echo "    npx expo export --platform web --output-dir $DIST"
  exit 1
fi

if [ ! -f "$DIST/index.html" ]; then
  echo "✗ فایل $DIST/index.html موجود نیست. اکسپورت وب ناقص است."
  exit 1
fi

# --- آینهٔ فونت‌های expo (مسیر اصلی شامل node_modules است و برخی هاست‌ها آن را نادیده می‌گیرند)
if [ -d "$DIST/assets/node_modules" ]; then
  rm -rf "$DIST/assets/fonts-expo"
  mkdir -p "$DIST/assets/fonts-expo"
  cp -r "$DIST/assets/node_modules/." "$DIST/assets/fonts-expo/"
  echo "→ آینهٔ فونت‌های expo در assets/fonts-expo ساخته شد"
fi

echo "→ کپی دارایی‌های PWA از $SRC به $DIST"
mkdir -p "$DIST/icons"
cp "$SRC/manifest.webmanifest" "$DIST/manifest.webmanifest"
cp -r "$SRC"/icons/. "$DIST/icons/"

# صفحه‌های ایستای وب (سیاست حریم خصوصی) — برای بازبینی فروشگاه‌ها لازم است
for f in "$SRC"/*.html; do
  [ -f "$f" ] || continue
  cp "$f" "$DIST/$(basename "$f")"
  echo "→ صفحهٔ ایستا کپی شد: $(basename "$f")"
done

# فونت‌های WOFF2 (همان فونت کامل، فقط فشرده) — در وب همین‌ها بارگذاری می‌شوند
if [ -d "$SRC/fonts" ]; then
  mkdir -p "$DIST/fonts"
  cp -r "$SRC"/fonts/. "$DIST/fonts/"
  echo "→ فونت‌های WOFF2 کپی شدند ($(ls -1 "$SRC/fonts" | wc -l | tr -d ' ') فایل)"
fi

HTML="$DIST/index.html"

# ---------------------------------------------------------------------------
# باندل‌های هش‌دار همین بیلد را پیدا کن و داخل sw.js تزریق کن
# تا حالت آفلاین واقعاً کار کند (نه فقط پوستهٔ HTML)
# ---------------------------------------------------------------------------
# الف) باندل‌های اشاره‌شده در index.html
ASSETS=$(grep -oE '(src|href)="/[^"]+"' "$HTML" 2>/dev/null \
  | sed -E 's/^(src|href)="//; s/"$//' \
  | grep -E '^/(_expo|assets)/' || true)

# ب) فونت‌ها و تصاویر خود اپ (dist/assets/assets/**) — برای این‌که useFonts آفلاین هم حل شود
#    استثنا: icon.png (آیکون ۱۰۲۴px مخصوص فروشگاه/نیتیو) در وب هرگز رندر نمی‌شود و فقط
#    ۹۴۳KB بار نصب PWA را سنگین می‌کند — در precache نمی‌آید.
APP_ASSETS=$(cd "$DIST" && find assets/assets -type f ! -name 'icon.*' 2>/dev/null | sed 's|^|/|' || true)

# ب.۲) تکه‌کدهای تنبل (xlsx/pdf) هم پیش‌کش شوند تا «وارد کردن اطلاعات» آفلاین هم کار کند
LAZY_CHUNKS=$(cd "$DIST" && find _expo/static/js -type f -name '*.js' 2>/dev/null | sed 's|^|/|' || true)

# ج) فونت آیکون‌ها (Ionicons) که رابط به آن نیاز دارد
ICON_FONT=$(cd "$DIST" && find assets -type f -name 'Ionicons*.ttf' 2>/dev/null | sed 's|^|/|' || true)

# د) فونت‌های متن برنامه (WOFF2) — آفلاین هم باید درست بنویسند
TEXT_FONTS=$(cd "$DIST" && find fonts -type f -name '*.woff2' 2>/dev/null | sed 's|^|/|' || true)

ASSETS=$(printf '%s\n%s\n%s\n%s\n%s\n' "$ASSETS" "$LAZY_CHUNKS" "$APP_ASSETS" "$ICON_FONT" "$TEXT_FONTS" | sed '/^$/d' | sort -u)
if [ -z "${ASSETS:-}" ]; then
  ASSET_JS='[]'
  echo "  ⚠ هیچ باندلی در index.html پیدا نشد (اکسپورت ناقص؟)"
else
  ASSET_JS=$(printf '%s\n' "$ASSETS" | sed 's/.*/"&"/' | paste -sd, -)
  ASSET_JS="[$ASSET_JS]"
  echo "  • $(printf '%s\n' "$ASSETS" | wc -l | tr -d ' ') باندل برای پیش‌کش ثبت شد"
fi
# نسخهٔ کش: از version.json (یا app.json) — با هر انتشار عوض می‌شود
SW_VERSION="moallemyar-v3"
if [ -f "$DIST/version.json" ]; then
  V_NAME=$(python3 -c "import json;print(json.load(open('$DIST/version.json')).get('version',''))" 2>/dev/null || true)
  V_CODE=$(python3 -c "import json;print(json.load(open('$DIST/version.json')).get('versionCode',''))" 2>/dev/null || true)
  if [ -n "$V_NAME" ]; then SW_VERSION="moallemyar-$V_NAME${V_CODE:+-$V_CODE}"; fi
fi
echo "→ نسخهٔ کش سرویس‌ورکر: $SW_VERSION"
sed -e "s|__BUILD_ASSETS__|$ASSET_JS|" -e "s|__SW_VERSION__|$SW_VERSION|" "$SRC/sw.js" > "$DIST/sw.js"

# اگر قبلاً تزریق شده، تگ‌های قدیمی را پاک کن تا تکراری نشوند
if grep -q 'MOALLEMYAR-PWA-START' "$HTML" 2>/dev/null; then
  echo "→ تزریق قبلی پاک می‌شود"
  sed -i.bak '/MOALLEMYAR-PWA-START/,/MOALLEMYAR-PWA-END/d' "$HTML"
fi

echo "→ تزریق تگ‌های PWA در index.html"
BLOCK='    <!-- MOALLEMYAR-PWA-START -->\n    <link rel="manifest" href="/manifest.webmanifest" />\n    <meta name="theme-color" content="#4F7B7E" />\n    <meta name="application-name" content="معلم‌یار" />\n    <meta name="apple-mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />\n    <meta name="apple-mobile-web-app-title" content="معلم‌یار" />\n    <meta name="mobile-web-app-capable" content="yes" />\n    <link rel="apple-touch-icon" href="/icons/v4/apple-touch-icon.png" />\n    <link rel="icon" type="image/png" sizes="192x192" href="/icons/v4/icon-192.png" />\n    <link rel="icon" type="image/png" sizes="32x32" href="/icons/v4/icon-32.png" />\n    <link rel="icon" type="image/png" sizes="16x16" href="/icons/v4/icon-16.png" />
    <!-- پردهٔ شروع وب: تا وقتی React بالا بیاید، لوگوی تازه دیده می‌شود (نه صفحهٔ سفید) -->
    <style>
      #moallemyar-boot{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#F5F4FB;z-index:9}
      #moallemyar-boot img{width:132px;height:132px;border-radius:30px;box-shadow:0 10px 30px rgba(72,121,125,.28);animation:moallemyar-pop .5s ease-out both}
      #moallemyar-boot span{font-family:Vazirmatn,system-ui,sans-serif;font-size:15px;font-weight:700;color:#48797D}
      @keyframes moallemyar-pop{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:scale(1)}}
      #root:not(:empty) ~ #moallemyar-boot{display:none}
    </style>\n    <script>\n      if ("serviceWorker" in navigator) {\n        window.addEventListener("load", function () {\n          navigator.serviceWorker.register("/sw.js").catch(function (e) {\n            console.warn("ثبت سرویس‌ورکر ناموفق بود:", e);\n          });\n        });\n      }\n    </script>\n    <style>\n      /* فونت‌های برنامه — فایل کامل WOFF2 (بدون حذف گلیف) */\n      @font-face { font-family: 'Vazirmatn'; src: url('/fonts/Vazirmatn.woff2') format('woff2'); font-weight: 400; font-display: swap; }\n      @font-face { font-family: 'VazirmatnMedium'; src: url('/fonts/VazirmatnMedium.woff2') format('woff2'); font-weight: 500; font-display: swap; }\n      @font-face { font-family: 'VazirmatnBold'; src: url('/fonts/VazirmatnBold.woff2') format('woff2'); font-weight: 700 800; font-display: swap; }\n      @font-face { font-family: 'BNazanin'; src: url('/fonts/BNazanin.woff2') format('woff2'); font-weight: 400; font-display: swap; }\n      @font-face { font-family: 'BTitr'; src: url('/fonts/BTitr.woff2') format('woff2'); font-weight: 400; font-display: swap; }\n      @font-face { font-family: 'Lalezar'; src: url('/fonts/Lalezar.woff2') format('woff2'); font-weight: 400 900; font-display: swap; }\n    </style>\n    <style id="moallemyar-a11y">\n      /* دسترس‌پذیری و ریزه‌کاری رندر (نسخهٔ ۱٫۱٫۲۰) */\n      /* ۱) حلقهٔ فوکوس واضح برای پیمایش با کیبورد — WCAG 2.4.7 */\n      :focus-visible { outline: 2px solid #2FA39C; outline-offset: 2px; }\n      [role=\"tab\"]:focus-visible, [role=\"button\"]:focus-visible, button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #2FA39C; outline-offset: 3px; border-radius: 10px; }\n      /* ۲) احترام به «کاهش حرکت» سیستم — WCAG 2.3.3 */\n      @media (prefers-reduced-motion: reduce) {\n        *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }\n      }\n      /* ۳) بدون فلاش آبی لمس و رندر خواناتر فارسی */\n      * { -webkit-tap-highlight-color: transparent; }\n      html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }\n      body { -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }\n    </style>\n    <!-- MOALLEMYAR-PWA-END -->'

# درج بلوک پیش از </head>
awk -v block="$BLOCK" '{ if ($0 ~ /<\/head>/) { print block } print }' "$HTML" > "$HTML.tmp"
mv "$HTML.tmp" "$HTML"

# پردهٔ شروع (لوگوی تازه) پیش از </body> — با بالا آمدن React خودش کنار می‌رود
BOOT='    <div id="moallemyar-boot"><img src="/icons/v4/icon-192.png" alt="معلم‌یار" /><span>معلم‌یار — دستیار هوشمند معلم</span></div>\n    <script>(function(){var b=document.getElementById("moallemyar-boot");if(!b)return;var t=setInterval(function(){var r=document.getElementById("root");if(r&&r.childElementCount){b.parentNode&&b.parentNode.removeChild(b);clearInterval(t);}},60);setTimeout(function(){b&&b.parentNode&&b.parentNode.removeChild(b);clearInterval(t);},9000);})();</script>'
if ! grep -q 'id="moallemyar-boot"' "$HTML"; then
  awk -v block="$BOOT" '{ if ($0 ~ /<\/body>/) { print block } print }' "$HTML" > "$HTML.tmp"
  mv "$HTML.tmp" "$HTML"
fi

# زبان سند: فارسی
# مهم: dir="rtl" را عمداً تنظیم نمی‌کنیم.
#   کل رابط با flexDirection:'row-reverse' راست‌به‌چپ پیاده شده است.
#   اگر dir=rtl روی <html> بگذاریم، مرورگر همان چیدمان را دوباره آینه می‌کند
#   و نتیجه برعکس می‌شود (منو و نوار تب‌ها جابه‌جا می‌شوند).
sed -i.bak 's/<html lang="[^"]*"/<html lang="fa"/; s/<html\([^l]*\)>/<html lang="fa"\1>/' "$HTML"
grep -q '<html lang="fa"' "$HTML" || sed -i.bak 's/<html/<html lang="fa"/' "$HTML"

rm -f "$HTML.bak"

# --- فایل نسخه (برای اطلاع‌رسانی به‌روزرسانی در نسخه‌های نصب‌شده)
if [ -f "$SRC/version.json" ]; then
  cp "$SRC/version.json" "$DIST/version.json"
  APP_VER=$(node -p "require('./app.json').expo.version" 2>/dev/null || echo "")
  FILE_VER=$(node -p "require('./$SRC/version.json').version" 2>/dev/null || echo "")
  if [ -n "$APP_VER" ] && [ -n "$FILE_VER" ] && [ "$APP_VER" != "$FILE_VER" ]; then
    echo "⚠ نسخهٔ فایل version.json ($FILE_VER) با app.json ($APP_VER) یکی نیست"
  fi
  echo "→ version.json در خروجی گذاشته شد"
fi

# سلامت‌سنجی
ok=1
for f in "$DIST/manifest.webmanifest" "$DIST/sw.js" "$DIST/version.json" "$DIST/privacy.html" "$DIST/icons/v4/icon-192.png" "$DIST/icons/v4/icon-512.png" "$DIST/icons/v4/maskable-512.png"; do
  [ -f "$f" ] || { echo "✗ نبود: $f"; ok=0; }
done
grep -q 'manifest.webmanifest' "$HTML" || { echo "✗ لینک manifest در index.html نیست"; ok=0; }
grep -q 'serviceWorker.register' "$HTML" || { echo "✗ ثبت سرویس‌ورکر در index.html نیست"; ok=0; }

if [ "$ok" = "1" ]; then
  echo "✓ PWA آماده است — خروجی در $DIST/"
  echo "  • manifest.webmanifest + sw.js + ۴ آیکون"
  echo "  • index.html: زبان fa، theme-color، ثبت سرویس‌ورکر"
  echo "  آزمایش محلی: npx serve $DIST"
else
  echo "✗ تزریق ناقص بود (موارد بالا را ببین)"
  exit 1
fi
