/**
 * معلم‌یار — اکسل راست‌به‌چپ و فارسی (ورودی/خروجی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مسئلهٔ واقعی: اکسل خروجیِ ما چپ‌به‌راست باز می‌شد؛ ستون «نام» در سمت چپ
 * جدول می‌افتاد و متن فارسی برای معلم ناخوانا بود. این ماژول همهٔ شیت‌ها را
 * راست‌به‌چپ می‌کند، عرض ستون‌ها را با متن فارسی اندازه می‌گیرد و اعداد
 * فارسی را «متن» نگه می‌دارد تا اکسل آن‌ها را خراب نکند.
 */

export type AnySheet = Record<string, any>;
export type AnyWorkbook = Record<string, any>;

/** عرض ستون بر پایهٔ بلندترین سلول (فارسی = ۱٫۱ برابر، چون گلیف‌ها پهن‌ترند) */
export function persianColWidths(grid: any[][], opts: { min?: number; max?: number } = {}): { wch: number }[] {
  const min = opts.min ?? 8;
  const max = opts.max ?? 46;
  const cols = grid.reduce((m, row) => Math.max(m, (row || []).length), 0);
  const out: { wch: number }[] = [];
  for (let c = 0; c < cols; c++) {
    let longest = min;
    for (const row of grid) {
      const cell = row?.[c];
      if (cell == null) continue;
      const text = String(cell);
      // نویسه‌های پهن فارسی/عربی ≈ ۱٫۱ کاراکتر لاتین
      const fa = (text.match(/[\u0600-\u06FF]/g) || []).length;
      const width = Math.ceil((text.length - fa) + fa * 1.1);
      if (width > longest) longest = width;
    }
    out.push({ wch: Math.min(max, Math.max(min, longest + 2)) });
  }
  return out;
}

/** یک شیت را RTL و اندازه‌شده می‌کند (بدون تغییر داده) */
export function persianSheet(sheet: AnySheet, grid: any[][]): AnySheet {
  if (!sheet) return sheet;
  (sheet as any)['!rtl'] = true;
  try { (sheet as any)['!cols'] = persianColWidths(grid); } catch { /* عرض اختیاری است */ }
  return sheet;
}

/** کل کتاب کار را با نمای راست‌به‌چپ ذخیره می‌کند (اکسل نسخهٔ جدید) */
export function persianWorkbook(workbook: AnyWorkbook): AnyWorkbook {
  try {
    workbook.Workbook = { ...(workbook.Workbook || {}), Views: [{ RTL: true }] };
  } catch { /* نمای فایل اختیاری است */ }
  return workbook;
}

/**
 * آرایهٔ دوبعدی را به شیت فارسی تبدیل و اضافه می‌کند.
 * سلول‌های عددی (number) عدد می‌مانند؛ رشته‌های فارسی مثل «۱۹» متن می‌مانند
 * تا اکسل آن‌ها را به عدد لاتین تغییر ندهد.
 */
export function appendPersianSheet(XLSX: any, workbook: AnyWorkbook, grid: any[][], name: string): AnySheet {
  const sheet = XLSX.utils.aoa_to_sheet(grid);
  persianSheet(sheet, grid);
  XLSX.utils.book_append_sheet(workbook, sheet, name);
  return sheet;
}
