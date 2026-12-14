#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — نصب هر دو ورک‌فلوی گیت‌هاب در مسیر درست
#
#  چرا؟ توکنِ محیط توسعهٔ فعلی مجوز «workflow» ندارد و اجازهٔ push فایل‌های
#  داخل .github/workflows/ را نمی‌دهد. از داخل GitHub Codespaces (یا روی
#  رایانهٔ خودت با حساب خودت) این محدودیت وجود ندارد.
#
#  استفاده (داخل Codespaces یا رایانهٔ خودت):
#     bash tools/install-workflows.sh
#     git add -A && git commit -m "ورک‌فلوهای گیت‌هاب" && git push
# =============================================================================
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
mkdir -p .github/workflows

install_one() { # $1 = منبع، $2 = مقصد
  [ -f "$1" ] || { echo "  ✗ منبع پیدا نشد: $1"; return 1; }
  grep -q '^jobs:' "$1" || { echo "  ✗ فایل ناقص است: $1"; return 1; }
  cp "$1" "$2"
  echo "  ✓ $2 ($(wc -l < "$2") خط)"
}

echo "نصب ورک‌فلوها:"
install_one "BAZAAR-WORKFLOW-pending.yml" ".github/workflows/bazaar-apk.yml"
install_one "tools/ci-build.src.yml"       ".github/workflows/build.yml" || true

echo
echo "قدم بعدی:"
echo "  git add -A && git commit -m 'ورک‌فلوهای گیت‌هاب' && git push"
echo "  سپس: GitHub → Actions → «APK کافه‌بازار» → Run workflow"
