#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — ساخت APK امضاشدهٔ کافه‌بازار (بدون EAS)
#
#  استفاده:
#     bash scripts/build-bazaar-apk.sh                 # arm64-v8a + armeabi-v7a (پیشنهادی)
#     bash scripts/build-bazaar-apk.sh --arm64-only    # فقط arm64 (سریع‌تر، سبک‌تر)
#     bash scripts/build-bazaar-apk.sh --abi=arm64-v8a,armeabi-v7a,x86_64
#
#  پیش‌نیاز (یک‌بار):
#     ۱) bash scripts/setup-android.sh        # نصب خودکار Android SDK
#     ۲) کلید امضا در مسیر keystore/moallemyar-release.keystore
#        (یا متغیرهای MOALLEMYAR_STORE_FILE / MOALLEMYAR_STORE_PASSWORD /
#         MOALLEMYAR_KEY_ALIAS / MOALLEMYAR_KEY_PASSWORD — یا فایل .deploy.env)
#
#  خروجی: dist-apk/moallemyar-<version>-bazaar.apk  (امضاشده و zipalign شده)
#
#  چرا این اسکریپت؟ سهمیهٔ بیلد ابری EAS تمام شده بود و بازار APK امضاشدهٔ
#  تازه می‌خواهد. اینجا همان کلیدی که همیشه استفاده می‌شود به کار می‌رود، پس
#  امضای نسخه‌های بعدی بازار هم یکسان می‌ماند.
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ABI="armeabi-v7a,arm64-v8a"
for a in "$@"; do
  case "$a" in
    --arm64-only) ABI="arm64-v8a" ;;
    --abi=*) ABI="${a#*=}" ;;
    -h|--help) sed -n '2,24p' "${BASH_SOURCE[0]}" | sed 's/^#//'; exit 0 ;;
    *) echo "آرگومان ناشناخته: $a" >&2; exit 1 ;;
  esac
done

G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; B=$'\033[1m'; N=$'\033[0m'
ok()  { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
inf() { printf '  %s›%s %s\n' "$Y" "$N" "$*"; }
die() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; exit 1; }

[ -f .deploy.env ] && { set -a; . ./.deploy.env; set +a; }
[ -f .env.android.sdk ] && { set -a; . ./.env.android.sdk; set +a; }

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/android-sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$ROOT/.gradle-home}"

VER="$(node -p "require('./app.json').expo.version")"
VCODE="$(node -p "require('./app.json').expo.android.versionCode")"
PKG="$(node -p "require('./app.json').expo.android.package")"
printf '\n%sمعلم‌یار %s (versionCode %s) — APK کافه‌بازار%s\n' "$B" "$VER" "$VCODE" "$N"

# ---------- ۰) پیش‌نیازها ------------------------------------------------------
[ -d "$ANDROID_HOME" ] || die "Android SDK پیدا نشد ($ANDROID_HOME). اول اجرا کن: bash scripts/setup-android.sh"
command -v java >/dev/null || die "Java (JDK 17+) نصب نیست"
[ -d node_modules ] || die "وابستگی‌ها نصب نیستند: npm install"

# ---------- ۱) کلید امضا -------------------------------------------------------
printf '\n%s[۱/۵] کلید امضا%s\n' "$B" "$N"
KS="${MOALLEMYAR_STORE_FILE:-}"
if [ -z "$KS" ]; then
  for c in "$ROOT/keystore/moallemyar-release.keystore" "$HOME/moallemyar-keystore/moallemyar-release.keystore" \
           "/home/user/moallemyar-keystore/moallemyar-release.keystore"; do
    [ -f "$c" ] && { KS="$c"; break; }
  done
fi
[ -n "$KS" ] && [ -f "$KS" ] || die "کلید امضا پیدا نشد. فایل moallemyar-release.keystore را در keystore/ بگذار (راهنما: store/bazaar/README.md → «کلید امضا»)"
export MOALLEMYAR_STORE_FILE="$KS"
ok "کلید: $KS"
inf "اثر انگشت کلید بازار (SHA256): 85:F0:26:3C:…:E2:D5"

# ---------- ۲) پروژهٔ اندروید ---------------------------------------------------
if [ ! -f android/app/build.gradle ]; then
  printf '\n%s[۲/۵] ساخت پوشهٔ اندروید از app.json (prebuild)%s\n' "$B" "$N"
  npx expo prebuild --platform android --no-install
  ok "android/ ساخته شد"
else
  printf '\n%s[۲/۵] پروژهٔ اندروید موجود است%s\n' "$B" "$N"
  ok "android/app/build.gradle"
fi

# هم‌گام‌کردن نسخه در build.gradle (بیلد محلی بدون prebuild هم درست باشد)
GRADLE_FILE=android/app/build.gradle
if grep -q 'versionCode ' "$GRADLE_FILE"; then
  sed -i.bak -E "s/versionCode [0-9]+/versionCode $VCODE/; s/versionName \"[^\"]+\"/versionName \"$VER\"/" "$GRADLE_FILE"
  rm -f "$GRADLE_FILE.bak"
  ok "versionCode=$VCODE و versionName=$VER هم‌گام شد"
fi
SDK_FWD="$(printf '%s' "$ANDROID_HOME" | sed 's|\\\\|/|g')"
echo "sdk.dir=$SDK_FWD" > android/local.properties

# ---------- ۳) ساخت ------------------------------------------------------------
printf '\n%s[۳/۵] کامپایل — چند دقیقه طول می‌کشد (ABI: %s)%s\n' "$B" "$ABI" "$N"
(cd android && ./gradlew :app:assembleRelease \
  -PreactNativeArchitectures="$ABI" \
  -Pandroid.enableMinifyInReleaseBuilds=true \
  --no-daemon --max-workers="${GRADLE_WORKERS:-2}" --console=plain)

APK_SRC="android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK_SRC" ] || die "خروجی APK پیدا نشد: $APK_SRC"

# ---------- ۴) zipalign و امضا -------------------------------------------------
printf '\n%s[۴/۵] مرتب‌سازی و بررسی امضا%s\n' "$B" "$N"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* 2>/dev/null | sort -V | tail -1)"
mkdir -p dist-apk
OUT="dist-apk/moallemyar-$VER-bazaar.apk"
cp "$APK_SRC" "$OUT"
if [ -x "$BT/zipalign" ]; then
  "$BT/zipalign" -f -p 4 "$OUT" "$OUT.aligned" && mv "$OUT.aligned" "$OUT"
  ok "zipalign انجام شد"
fi
if [ -x "$BT/apksigner" ]; then
  "$BT/apksigner" verify --print-certs "$OUT" | sed 's/^/     /' | head -6 || die "امضا معتبر نیست"
  ok "امضا معتبر است"
else
  inf "apksigner پیدا نشد؛ امضا را دستی بررسی کن"
fi
"$BT/aapt2" dump badging "$OUT" 2>/dev/null | grep -E "^package|sdkVersion" | sed 's/^/     /' || true

# ---------- ۵) گزارش ------------------------------------------------------------
SHA="$(sha256sum "$OUT" 2>/dev/null | cut -d' ' -f1 || shasum -a 256 "$OUT" | cut -d' ' -f1)"
SIZE="$(du -h "$OUT" | cut -f1)"
SUMMARY="dist-apk/SHA256-$VER.txt"
{
  echo "معلم‌یار $VER (versionCode $VCODE)"
  echo "بسته: $PKG"
  echo "تاریخ ساخت: $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
  echo "معماری‌ها: $ABI"
  echo "sha256: $SHA"
} > "$SUMMARY"

printf '\n%sآماده است%s\n' "$B$G" "$N"
printf '  فایل:  %s (%s)\n' "$OUT" "$SIZE"
printf '  بسته:  %s · نسخه %s (%s)\n' "$PKG" "$VER" "$VCODE"
printf '  sha256: %s\n' "$SHA"
printf '  بارگذاری: https://pishkhan.cafebazaar.ir\n'
printf '  قدم بعدی: store/bazaar/README.md → «گام‌های پنل بازار»\n\n'
