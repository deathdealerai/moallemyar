#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — نصب ورک‌فلوی «APK کافه‌بازار» در مسیر درست
#
#  چرا این اسکریپت؟ توکن فعلی گیت‌هاب مجوز «workflow» ندارد و اجازهٔ push
#  فایل‌های داخل .github/workflows/ را نمی‌دهد. اما از داخل Codespaces یا
#  روی رایانهٔ خودت (با حساب خودت) این محدودیت وجود ندارد.
#
#  استفاده:
#     bash tools/install-workflow.sh
#     git add -A && git commit -m "ورک‌فلو ساخت APK بازار" && git push
#
#  بعد از push: GitHub → Actions → «APK کافه‌بازار» → Run workflow
# =============================================================================
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/BAZAAR-WORKFLOW-pending.yml"
DST="$ROOT/.github/workflows/bazaar-apk.yml"

[ -f "$SRC" ] || { echo "✗ فایل منبع پیدا نشد: $SRC" >&2; exit 1; }
mkdir -p "$(dirname "$DST")"
grep -q '^jobs:' "$SRC" || { echo "✗ فایل منبع ناقص است (jobs پیدا نشد)" >&2; exit 1; }
cp "$SRC" "$DST"
LINES=$(wc -l < "$DST")
echo "✓ ورک‌فلو نصب شد: .github/workflows/bazaar-apk.yml ($LINES خط)"
echo
echo "قدم بعدی:"
echo "  git add -A && git commit -m 'ورک‌فلو ساخت APK بازار' && git push"
echo "  سپس: GitHub → Actions → «APK کافه‌بازار» → Run workflow"
