#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — نصب خودکار ابزارهای ساخت اندروید (Android SDK)
#
#  چرا؟ برای ساخت APK به Android SDK و JDK نیاز است. این اسکریپت SDK را
#  خودش دانلود و نصب می‌کند تا لازم نباشد Android Studio را نصب کنی.
#
#  استفاده:
#     bash scripts/setup-android.sh              # نصب در ~/android-sdk
#     bash scripts/setup-android.sh --dir=/opt/sdk
#
#  پیش‌نیاز: JDK 17 یا 21  +  Node 20  +  حدود ۶ گیگابایت فضای خالی
#     • ویندوز: در «Git Bash» اجرا کن (یا از مسیر GitHub Actions استفاده کن)
#     • مک:   brew install openjdk@17
#     • لینوکس: sudo apt install openjdk−17-jdk
#
#  بعد از نصب:
#     bash scripts/build-bazaar-apk.sh
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/android-sdk}"
for a in "$@"; do
  case "$a" in
    --dir=*) SDK="${a#*=}" ;;
    -h|--help) sed -n '2,22p' "${BASH_SOURCE[0]}" | sed 's/^#//'; exit 0 ;;
    *) echo "آرگومان ناشناخته: $a" >&2; exit 1 ;;
  esac
done

G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; B=$'\033[1m'; N=$'\033[0m'
ok()  { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
bad() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; }
inf() { printf '  %s›%s %s\n' "$Y" "$N" "$*"; }

# نسخه‌ها — هم‌خوان با app.json / react-native (SDK 36 / NDK 27.1 / build-tools 36.0.0)
PLATFORM="platforms;android-36"
BUILD_TOOLS="build-tools;36.0.0"
NDK="ndk;27.1.12297006"
CMAKE="cmake;3.22.1"
CMDLINE_ZIP="commandlinetools-linux-11076708_latest.zip"
case "$(uname -s)" in
  Darwin) CMDLINE_ZIP="commandlinetools-mac-11076708_latest.zip" ;;
esac
CMDLINE_URL="https://dl.google.com/android/repository/$CMDLINE_ZIP"

printf '\n%sمعلم‌یار — آماده‌سازی Android SDK%s\n' "$B" "$N"
inf "مسیر نصب: $SDK"

# ---------- ۱) بررسی پیش‌نیازها -------------------------------------------------
printf '\n%s[۱/۴] بررسی پیش‌نیازها%s\n' "$B" "$N"
command -v node >/dev/null || { bad "Node نصب نیست (نسخهٔ ۲۰ یا بالاتر لازم است)"; exit 1; }
ok "Node $(node -v)"
if command -v java >/dev/null; then
  JV="$(java -version 2>&1 | head -1)"
  case "$JV" in
    *\"1.8\"*|*\"11\"*) bad "Java قدیمی است: $JV — JDK 17 یا 21 نصب کن"; exit 1 ;;
  esac
  ok "Java: $JV"
else
  bad "Java (JDK 17+) نصب نیست. مثال: brew install openjdk@17  یا  sudo apt install openjdk-17-jdk"
  exit 1
fi
command -v unzip >/dev/null || inf "توجه: unzip لازم است (apt install unzip / brew install unzip)"
[ -d node_modules ] && ok "وابستگی‌های npm موجود است" || inf "یادآوری: اول npm install را اجرا کن"

# ---------- ۲) دانلود cmdline-tools --------------------------------------------
printf '\n%s[۲/۴] ابزار خط فرمان گوگل%s\n' "$B" "$N"
if [ -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  ok "از قبل نصب است"
else
  mkdir -p "$SDK/cmdline-tools"
  tmpzip="${TMPDIR:-/tmp}/cmdline-tools.zip"
  inf "دانلود $CMDLINE_URL (حدود ۱۵۰ مگابایت)"
  curl -# -fL -o "$tmpzip" "$CMDLINE_URL"
  if command -v unzip >/dev/null; then
    unzip -q -o "$tmpzip" -d "$SDK/cmdline-tools"
  elif command -v tar >/dev/null; then
    # ویندوز ۱۰+ و مک: tar می‌تواند zip را باز کند (bsdtar)
    tar -xf "$tmpzip" -C "$SDK/cmdline-tools"
  elif command -v powershell >/dev/null; then
    powershell -NoProfile -Command "Expand-Archive -Force -Path '$(cygpath -w "$tmpzip")' -DestinationPath '$(cygpath -w "$SDK/cmdline-tools")'"
  else
    bad "برای باز کردن فایل zip به unzip یا tar نیاز است"; exit 1
  fi
  rm -f "$tmpzip"
  mv -f "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest" 2>/dev/null || true
  ok "نصب شد"
fi
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export PATH="$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$PATH"

# ---------- ۳) نصب بسته‌ها ------------------------------------------------------
printf '\n%s[۳/۴] نصب پلتفرم، ابزار بیلد و NDK (چند دقیقه، حدود ۳ گیگابایت)%s\n' "$B" "$N"
yes | sdkmanager --sdk_root="$SDK" --licenses >/dev/null 2>&1 || true
ok "مجوزها پذیرفته شد"
sdkmanager --sdk_root="$SDK" "platform-tools" "$PLATFORM" "$BUILD_TOOLS" "$NDK" "$CMAKE" | \
  grep -vE '^\s*$' | tail -3
ok "پلتفرم و NDK نصب شد"

# ---------- ۴) تنظیم مسیر برای Gradle -----------------------------------------
printf '\n%s[۴/۴] تنظیم پروژه%s\n' "$B" "$N"
mkdir -p "$ROOT/android"
# در فایل properties، بک‌اسلش ویندوز باید به اسلش تبدیل شود
SDK_FWD="$(printf '%s' "$SDK" | sed 's|\\\\|/|g')"
echo "sdk.dir=$SDK_FWD" > "$ROOT/android/local.properties"
ok "android/local.properties نوشته شد"
cat >> "$ROOT/.env.android.sdk" <<EOF
# این فایل را در .gitignore نگه دار (فقط مسیر محلی است)
export ANDROID_HOME="$SDK_FWD"
export ANDROID_SDK_ROOT="$SDK_FWD"
EOF
ok "مسیر در .env.android.sdk ثبت شد (برای اجرای بعدی: source .env.android.sdk)"

printf '\n%sآماده است%s — حالا بساز:\n' "$B$G" "$N"
printf '   source .env.android.sdk && bash scripts/build-bazaar-apk.sh\n'
printf '   راهنمای انتشار: store/bazaar/README.md\n\n'
