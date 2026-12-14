#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — وصل‌کردن دامنهٔ اختصاصی به پروژهٔ Vercel
#
#  استفاده:
#     bash scripts/setup-domain.sh moallemyar.ir
#     bash scripts/setup-domain.sh moallemyar.ir --www      # دامنهٔ اصلی www
#     bash scripts/setup-domain.sh --list                 # دامنه‌های فعلی پروژه
#     bash scripts/setup-domain.sh moallemyar.ir --check    # فقط بررسی DNS/SSL
#
#  کلید: VERCEL_TOKEN (یا در .deploy.env)
#  کارهایی که می‌کند:
#     ۱) دامنه را به پروژه اضافه می‌کند (vercel domains add)
#     ۲) رکوردهای DNS لازم را چاپ می‌کند (A / CNAME / NS)
#     ۳) www را هم اضافه و به دامنهٔ اصلی ریدایرکت می‌کند
#     ۴) پس از انتشار DNS، وضعیت تأیید و SSL را گزارش می‌دهد
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -f .deploy.env ]; then set -a; . ./.deploy.env; set +a; fi
VERCEL_PROJECT="${VERCEL_PROJECT:-moallemyar}"

B=$'\033[1m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; DIM=$'\033[2m'; N=$'\033[0m'
ok() { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
die() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; exit 1; }
say() { printf '  %s\n' "$*"; }

DOMAIN=""; WITH_WWW=0; MODE="setup"
for a in "$@"; do
  case "$a" in
    --www) WITH_WWW=1 ;;
    --list) MODE="list" ;;
    --check) MODE="check" ;;
    -*) die "آرگومان ناشناخته: $a" ;;
    *) DOMAIN="$a" ;;
  esac
done
DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN%/}"

[ -n "${VERCEL_TOKEN:-}" ] || die "VERCEL_TOKEN تنظیم نشده (در .deploy.env یا محیط)."

# ---------- CLI محلی -----------------------------------------------------------
VERCEL_BIN="${HOME}/.local/share/moallemyar-cli/node_modules/.bin/vercel"
if [ ! -x "$VERCEL_BIN" ]; then
  VERCEL_BIN="$(command -v vercel || true)"
fi
if [ -z "$VERCEL_BIN" ]; then
  say "نصب CLI محلی…"
  mkdir -p "${HOME}/.local/share/moallemyar-cli"
  npm install --prefix "${HOME}/.local/share/moallemyar-cli" vercel --no-audit --no-fund --loglevel=error >/dev/null
  VERCEL_BIN="${HOME}/.local/share/moallemyar-cli/node_modules/.bin/vercel"
fi
V() { "$VERCEL_BIN" "$@" --token="$VERCEL_TOKEN"; }

# ---------- حالت فهرست ---------------------------------------------------------
if [ "$MODE" = "list" ]; then
  printf '%sدامنه‌های پروژهٔ %s%s\n' "$B" "$VERCEL_PROJECT" "$N"
  V domains ls "$VERCEL_PROJECT" 2>/dev/null || V domains ls || die "فهرست دامنه‌ها خوانده نشد"
  exit 0
fi
[ -n "$DOMAIN" ] || die "دامنه را بده: bash scripts/setup-domain.sh moallemyar.ir"

WWW="www.$DOMAIN"
APEX_IP="76.76.21.21"
CNAME="cname.vercel-dns.com"

# ---------- بررسی DNS ----------------------------------------------------------
dns_report() {
  printf '\n%sوضعیت DNS فعلی%s\n' "$B" "$N"
  python3 - "$DOMAIN" "$WWW" <<'PY'
import socket, sys
for host in sys.argv[1:]:
    try:
        ips = sorted({ai[4][0] for ai in socket.getaddrinfo(host, 443)})
        print(f"  {host:28s} → {', '.join(ips)}")
    except Exception:
        print(f"  {host:28s} → (بدون رکورد)")
PY
}

if [ "$MODE" = "check" ]; then
  dns_report
  printf '\n%sبررسی HTTP/SSL%s\n' "$B" "$N"
  for h in "$DOMAIN" "$WWW"; do
    code="$(curl -s -o /dev/null -w '%{http_code}' -m 20 "https://$h/" || echo 000)"
    printf '  https://%-26s → %s\n' "$h" "$code"
  done
  exit 0
fi

# ---------- ۱) افزودن دامنه ----------------------------------------------------
printf '\n%s[۱] افزودن دامنه به پروژه%s\n' "$C$B" "$N"
if V domains add "$DOMAIN" "$VERCEL_PROJECT" 2>&1 | tee /tmp/vd-add.log | tail -5; then
  ok "$DOMAIN به $VERCEL_PROJECT اضافه شد"
else
  if grep -qi "already" /tmp/vd-add.log; then warn "از قبل اضافه شده بود"; else warn "افزودن دامنه پیام خطا داد (بالا را ببین)"; fi
fi
# اطمینان از اینکه دامنه به آخرین استقرار production اشاره کند
V alias set "$DOMAIN" "$VERCEL_PROJECT".vercel.app >/dev/null 2>&1 && ok "alias روی production تنظیم شد" \
  || warn "alias تنظیم نشد (اگر دامنه تازه است طبیعی است؛ بعد از انتشار دوباره اجرا کن)"

if [ "$WITH_WWW" -eq 1 ]; then
  V domains add "$WWW" "$VERCEL_PROJECT" >/dev/null 2>&1 && ok "$WWW اضافه شد" || warn "$WWW اضافه نشد"
fi

# ---------- ۲) دستور رکوردهای DNS --------------------------------------------
cat <<TXT

$(printf '%s[۲] رکوردهای DNS را در پنل ثبت‌کنندهٔ دامنه (nic.ir / ثبت‌کننده) ثبت کن%s' "$C$B" "$N")

  ┌────────────────────┬──────────┬─────────────────────────────┬──────────────┐
  │ نام (Name)         │ نوع      │ مقدار (Value)               │ TTL          │
  ├────────────────────┼──────────┼─────────────────────────────┼──────────────┤
  │ @                  │ A        │ $APEX_IP              │ 3600 / Auto  │
  │ www                │ CNAME    │ $CNAME               │ 3600 / Auto  │
TXT
if [ "$WITH_WWW" -eq 0 ]; then
  printf '  %s│ (اختیاری) www      │ CNAME    │ %s               │ 3600         │%s\n' "$DIM" "$CNAME" "$N"
fi
cat <<TXT
  └────────────────────┴──────────┴─────────────────────────────┴──────────────┘

  $(printf '%sراه جایگزین (ساده‌تر، کلZone):%s' "$B" "$N") نیم‌سرور (NS) دامنه را بده به:
       ns1.vercel-dns.com
       ns2.vercel-dns.com
     → بعد از آن Vercel خودش همهٔ رکوردها (A/CNAME/www/SSL) را مدیریت می‌کند.

  $(printf '%sنکته برای .ir:%s' "$B" "$N") تغییر DNS در nic.ir معمولاً ۱۵ دقیقه تا ۲۴ ساعت طول می‌کشد؛
  اگر ثبت‌کننده‌ات «رکورد A برای @» را قبول نکرد، از NS بالا استفاده کن.
  رکوردهای A/CNAME قبلی (مثل پارک‌شده روی هاست ایرانی) را حذف کن، وگرنه پیکربندی متناقض می‌شود.

TXT

# ---------- ۳) بررسی بعد از انتشار DNS ---------------------------------------
printf '%s[۳] بعد از انتشار DNS%s\n' "$C$B" "$N"
say "این دستور را چند دقیقه بعد اجرا کن تا تأیید Vercel و SSL را ببینی:"
say "    bash scripts/setup-domain.sh $DOMAIN --check"
say "    bash scripts/setup-domain.sh --list"
say "وقتی دامنه Verified شد، انتشار با بازتولید QR:"
say "    bash deploy.sh --domain $DOMAIN"
printf '\n'
