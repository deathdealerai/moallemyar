#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — ساخت APK/AAB اندروید با EAS
#
#  استفاده:
#     bash scripts/apk.sh                 # APK (پروفایل preview)
#     bash scripts/apk.sh --aab           # AAB برای گوگل‌پلی (پروفایل production)
#     bash scripts/apk.sh --no-wait       # فقط صف می‌کند، منتظر نمی‌ماند
#     bash scripts/apk.sh --download-only # فقط آخرین بیلد موفق را دانلود کن
#
#  کلید لازم: EXPO_TOKEN  →  https://expo.dev/settings/access-tokens
#  پروژهٔ EAS: 552f0665-e30d-4f11-9ea9-97bc22a22809  (ir.moallemaneha.moallemyar)
#
#  اگر EXPO_TOKEN نداری، دو راه دیگر:
#     ۱) کد را روی GitHub بگذار؛ .github/workflows آماده خودش APK می‌سازد (Secret: EXPO_TOKEN)
#     ۲) ساختمان محلی: npx expo prebuild --platform android && cd android && ./gradlew assembleRelease
#        (به JDK 17 + Android SDK نیاز دارد)
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
if [ -f .deploy.env ]; then set -a; . ./.deploy.env; set +a; fi

B=$'\033[1m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; DIM=$'\033[2m'; N=$'\033[0m'
ok() { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
die() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; exit 1; }
say() { printf '  %s\n' "$*"; }

PROFILE="preview"; WAIT=1; DOWNLOAD_ONLY=0
for a in "$@"; do
  case "$a" in
    --aab) PROFILE="production" ;;
    --profile=*) PROFILE="${a#*=}" ;;
    --no-wait) WAIT=0 ;;
    --download-only) DOWNLOAD_ONLY=1 ;;
    -h|--help) sed -n '2,22p' "${BASH_SOURCE[0]}" | sed 's/^#//'; exit 0 ;;
    *) die "آرگومان ناشناخته: $a" ;;
  esac
done

[ -f eas.json ] || die "eas.json نیست — از ریشهٔ پروژه اجرا کن."
[ -n "${EXPO_TOKEN:-}" ] || die "EXPO_TOKEN تنظیم نشده. از https://expo.dev/settings/access-tokens بساز و در .deploy.env بگذار."

EAS="npx --yes eas-cli@latest"

if [ "$DOWNLOAD_ONLY" -eq 0 ]; then
  printf '\n%s[۱] شناخت حساب EAS%s\n' "$C$B" "$N"
  EXPO_TOKEN="$EXPO_TOKEN" $EAS whoami || die "توکن معتبر نیست"
  ok "پروژه: $(python3 -c "import json;e=json.load(open('app.json'))['expo'];print(e['name'],e['version'],'·',e['android']['package'])")"

  printf '\n%s[۲] صف‌بندی بیلد اندروید (پروفایل %s)%s\n' "$C$B" "$PROFILE" "$N"
  # EAS برای بیلد ابری به مخزن گیت یا EAS_NO_VCS نیاز دارد
  export EAS_NO_VCS="${EAS_NO_VCS:-1}"
  export EXPO_TOKEN
  if [ "$WAIT" -eq 1 ]; then
    $EAS build -p android --profile "$PROFILE" --non-interactive
    ok "بیلد تمام شد"
  else
    $EAS build -p android --profile "$PROFILE" --non-interactive --no-wait
    warn "بیلد در صف است؛ بعداً با «bash scripts/apk.sh --download-only» دانلود کن"
    exit 0
  fi
fi

printf '\n%s[۳] دانلود آخرین خروجی موفق%s\n' "$C$B" "$N"
mkdir -p builds
JSON="$(EXPO_TOKEN="$EXPO_TOKEN" $EAS build:list -p android --limit 1 --status finished --non-interactive --json 2>/dev/null || echo '[]')"
URL="$(printf '%s' "$JSON" | python3 -c "
import json,sys
try: d=json.load(sys.stdin)
except Exception: d=[]
if isinstance(d,list) and d:
    a=d[0].get('artifacts',{}) or {}
    print(a.get('buildUrl') or a.get('applicationArchiveUrl') or '')
")"
if [ -n "$URL" ]; then
  EXT=apk; [ "$PROFILE" = "production" ] && EXT=aab
  OUT="builds/moallemyar-1.0.1-$PROFILE.$EXT"
  say "منبع: $URL"
  curl -sSL --retry 3 -o "$OUT" "$URL" && ok "ذخیره شد: $OUT ($(du -h "$OUT" | cut -f1))"
  say "نصب روی گوشی: فایل را منتقل کن و اجازهٔ «نصب از منابع نامشخص» بده."
else
  warn "خروجی دانلودی پیدا نشد. از داشبورد ببین: https://expo.dev/accounts/_/projects/moallemyar/builds"
fi

printf '\n%sیادآوری:%s آیکون داخل APK است؛ برای دیدن آیکون تمام‌لبهٔ v2 این بیلد تازه لازم بود.\n' "$DIM" "$N"
