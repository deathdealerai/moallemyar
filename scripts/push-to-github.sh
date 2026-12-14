#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — فرستادن کد به مخزن گیت‌هاب
#  مخزن: https://github.com/deathdealerai/moallemyar   (شاخهٔ main)
#
#  استفاده:
#     GITHUB_TOKEN=ghp_xxx bash scripts/push-to-github.sh
#     GITHUB_TOKEN=ghp_xxx bash scripts/push-to-github.sh --dry-run
#
#  توکن: GitHub → Settings → Developer settings → Personal access tokens →
#        Fine-grained token با دسترسی «Contents: Read and write» روی مخزن moallemyar
#
#  نکته: توکن فقط در URL موقت استفاده می‌شود و در پایان از .git/config پاک می‌شود.
# =============================================================================
set -euo pipefail

REPO_URL="https://github.com/deathdealerai/moallemyar.git"
BRANCH="main"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

B=$'\033[1m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; N=$'\033[0m'
ok() { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
die() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; exit 1; }
say() { printf '  %s\n' "$*"; }

DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1
[ -n "${GITHUB_TOKEN:-}" ] || die "GITHUB_TOKEN تنظیم نشده (PAT با دسترسی Contents: Read and write)."

# ---------- ۱) آماده‌سازی مخزن محلی ------------------------------------------
printf '\n%s[۱] آماده‌سازی مخزن محلی%s\n' "$C$B" "$N"
if [ ! -d .git ]; then
  say "git init در $ROOT"
  git init -q
fi
git config user.name  >/dev/null || git config user.name  "Moallemyar Release Bot"
git config user.email >/dev/null || git config user.email "dev@moallemyar.app"

# فایل‌های حساس هرگز نباید بروند
for f in .deploy.env .env secrets/google-service-account.json; do
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then die "فایل حساس $f در ایندکس است — اول حذفش کن"; fi
done
ok "بدون فایل حساس"

git add -A
if git diff --cached --quiet; then
  ok "چیزی برای کامیت نیست"
else
  git -c user.email=dev@moallemyar.app -c user.name="Moallemyar Release Bot" \
      commit -qm "معلم‌یار: به‌روزرسانی خودکار ($(date '+%Y-%m-%d %H:%M'))"
  ok "کامیت ساخته شد: $(git log -1 --pretty=%h\ %s)"
fi
git branch -M "$BRANCH"
ok "شاخه: $BRANCH · کامیت‌های محلی: $(git rev-list --count HEAD)"

# ---------- ۲) هم‌گام‌سازی با مخزن ------------------------------------------
printf '\n%s[۲] هم‌گام‌سازی با %s%s\n' "$C$B" "$REPO_URL" "$N"
git remote remove origin 2>/dev/null || true
git remote add origin "$REPO_URL"
AUTH_URL="https://x-access-token:${GITHUB_TOKEN}@github.com/deathdealerai/moallemyar.git"

if [ "$DRY" -eq 1 ]; then
  warn "dry-run: بدون fetch/push"
  git log --oneline -5
  exit 0
fi

git -c "http.extraheader=" fetch --prune "$AUTH_URL" "$BRANCH" 2>&1 | tail -3
if git rev-parse --verify "FETCH_HEAD" >/dev/null 2>&1; then
  if git merge-base --is-ancestor FETCH_HEAD HEAD; then
    ok "سریع‌جلو (fast-forward) — مخزن عقب‌تر است"
  elif git merge-base --is-ancestor HEAD FETCH_HEAD; then
    die "مخزن جلوتر از توست؛ اول pull کن: git pull --rebase origin $BRANCH"
  else
    warn "تاریخچه‌ها جدا شده‌اند — rebase لازم است"
  fi
fi

# ---------- ۳) push ------------------------------------------------------------
printf '\n%s[۳] push به GitHub%s\n' "$C$B" "$N"
BEFORE_SHA="$(git rev-parse HEAD)"
git push "$AUTH_URL" "HEAD:$BRANCH" 2>&1 | sed -e "s/${GITHUB_TOKEN}/***/g" | tail -6
ok "push انجام شد: ${BEFORE_SHA:0:8}"

# ---------- ۴) پاک‌کردن توکن از تنظیمات --------------------------------------
printf '\n%s[۴] پاک‌سازی%s\n' "$C$B" "$N"
git remote set-url origin "$REPO_URL"
sed -i "s|x-access-token:${GITHUB_TOKEN}@|x-access-token:***@|g" .git/config 2>/dev/null || true
ok "توکن از .git/config حذف شد"

printf '\n%sمخزن:%s https://github.com/deathdealerai/moallemyar/tree/%s\n' "$B" "$N" "$BRANCH"
printf '%sاکشن‌ها:%s https://github.com/deathdealerai/moallemyar/actions\n' "$B" "$N"
printf '%sیادآوری:%s توکن را در GitHub باطل/بازتولید کن (Settings → Developer settings).\n' "$Y" "$N"
