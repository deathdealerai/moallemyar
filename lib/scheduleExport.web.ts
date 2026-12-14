/**
 * خروجی و اشتراک‌گذاری برنامهٔ کلاسی — نسخهٔ وب
 * PDF با پنجرهٔ چاپ مرورگر (Save as PDF) و PNG با کشیدن مستقیم روی canvas ساخته می‌شود؛
 * سپس با Web Share API (به‌همراه فایل) در پیام‌رسان‌ها/شبکه‌ها به اشتراک گذاشته
 * یا در دستگاه دانلود می‌شود.
 */
import { buildPosterHtml, buildPosterText, PosterData } from './schedulePoster';
import { toFa } from './persian';

export type ExportResult = 'shared' | 'saved' | 'printed' | 'failed';
export type ExportMode = 'save' | 'share';

const FA_FONT = "'Vazirmatn', 'Tahoma', 'Iranian Sans', sans-serif";

/** ساخت PDF: پنجرهٔ چاپ مرورگر با استایل A4 افقی (کاربر «ذخیره به‌صورت PDF» را می‌زند) */
export async function exportSchedulePdf(data: PosterData, mode: ExportMode = 'save'): Promise<ExportResult> {
  try {
    const html = buildPosterHtml(data);
    const win = window.open('', '_blank');
    if (!win) {
      // پاپ‌آپ مسدود شده — فایل HTML را دانلود می‌کنیم تا کاربر خودش چاپ/ذخیره کند
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      downloadBlob(blob, 'moallemyar-schedule.html');
      return 'saved';
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      try { win.print(); } catch { /* کاربر می‌تواند دستی Ctrl+P بزند */ }
    }, 350);
    return 'printed';
  } catch {
    return 'failed';
  }
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** کشیدن پوستر روی canvas (فارسی راست‌به‌چپ با شکل‌گیری درست حروف) */
async function renderPosterCanvas(d: PosterData): Promise<HTMLCanvasElement> {
  // لوگوی برنامه برای سرصفحهٔ پوستر (اگر بارگذاری نشد، پوستر بدون لوگو ساخته می‌شود)
  const logoImg = await new Promise<HTMLImageElement | null>((res) => {
    try {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = '/icons/v4/icon-192.png';
    } catch { res(null); }
  });
  const W = 1400;
  const pad = 44;
  const headH = 150;
  const rowH = 62;
  const headerRowH = 54;
  const footH = 56;
  const tableH = headerRowH + d.periods.length * rowH;
  const H = pad + headH + tableH + footH + pad;

  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // پس‌زمینه
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // نوار سرصفحه
  ctx.fillStyle = '#EFF4F4';
  ctx.fillRect(0, 0, W, 108);
  ctx.fillStyle = '#4F7B7E';
  ctx.fillRect(0, 106, W, 4);

  // برند
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#4F7B7E';
  ctx.font = `800 30px ${FA_FONT}`;
  const right = W - pad;
  const brandW = ctx.measureText('معلم‌یار').width;
  ctx.fillText('معلم‌یار', right, 52);
  if (logoImg) {
    try { ctx.drawImage(logoImg, right - brandW - 72, 18, 62, 62); } catch { /* بدون لوگو ادامه بده */ }
  }
  ctx.fillStyle = '#8A8AA3';
  ctx.font = `500 16px ${FA_FONT}`;
  ctx.fillText('دستیار هوشمند معلم', right, 78);

  // مدرسه و معلم (چپ)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3A3A55';
  ctx.font = `700 18px ${FA_FONT}`;
  ctx.fillText(d.school || '', pad, 46);
  ctx.fillStyle = '#6B7280';
  ctx.font = `500 15px ${FA_FONT}`;
  if (d.teacherName) ctx.fillText(`معلم: ${d.teacherName}`, pad, 72);

  // عنوان
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1B2559';
  ctx.font = `800 34px ${FA_FONT}`;
  ctx.fillText(d.title, right, 152);
  const titleW = ctx.measureText(d.title).width;
  ctx.fillStyle = '#4F7B7E';
  ctx.font = `700 20px ${FA_FONT}`;
  ctx.fillText(`(${d.subtitle})`, right - titleW - 12, 152);
  ctx.fillStyle = '#6B7280';
  ctx.font = `500 17px ${FA_FONT}`;
  ctx.fillText(`سال تحصیلی ${d.year}`, right, 182);

  // جدول
  const tableTop = pad + headH;
  const nCols = d.columns.length + 1; // + ستون زنگ
  const periodW = 92;
  const colW = (W - pad * 2 - periodW) / d.columns.length;

  // سرصفحهٔ جدول
  ctx.fillStyle = '#4F7B7E';
  roundRect(ctx, pad, tableTop, W - pad * 2, headerRowH, 10, true);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 19px ${FA_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('زنگ', W - pad - periodW / 2, tableTop + headerRowH / 2);
  d.columns.forEach((c, i) => {
    const cx = W - pad - periodW - colW * i - colW / 2;
    ctx.fillText(c.title, cx, tableTop + headerRowH / 2);
  });

  // ردیف‌ها
  ctx.textBaseline = 'middle';
  d.periods.forEach((p, ri) => {
    const y = tableTop + headerRowH + ri * rowH;
    if (ri % 2 === 0) {
      ctx.fillStyle = '#FAFCFC';
      ctx.fillRect(pad, y, W - pad * 2, rowH);
    }
    // ستون زنگ
    ctx.fillStyle = '#EAF2F2';
    ctx.fillRect(W - pad - periodW, y + 3, periodW, rowH - 6);
    ctx.fillStyle = '#4F7B7E';
    ctx.font = `800 21px ${FA_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(toFa(p), W - pad - periodW / 2, y + rowH / 2);

    d.columns.forEach((c, i) => {
      const cell = c.cells.find((x) => x.period === p);
      const cx = W - pad - periodW - colW * i - colW / 2;
      if (!cell) {
        ctx.fillStyle = '#DADAe6';
        ctx.font = `500 16px ${FA_FONT}`;
        ctx.fillText('—', cx, y + rowH / 2);
        return;
      }
      ctx.fillStyle = '#1B2559';
      ctx.font = `800 17px ${FA_FONT}`;
      ctx.fillText(cell.subject, cx, y + rowH / 2 - 10);
      const meta = [cell.className, cell.room ? `کلاس ${cell.room}` : '', cell.teacher].filter(Boolean).join(' • ');
      if (meta) {
        ctx.fillStyle = '#6B7280';
        ctx.font = `500 13px ${FA_FONT}`;
        ctx.fillText(meta, cx, y + rowH / 2 + 12);
      }
    });

    // خط جداکننده
    ctx.strokeStyle = '#D9E6E6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, y + rowH);
    ctx.lineTo(W - pad, y + rowH);
    ctx.stroke();
  });

  // شبکهٔ عمودی
  ctx.strokeStyle = '#D9E6E6';
  for (let i = 1; i < nCols; i++) {
    const x = W - pad - periodW - colW * (i - 1);
    ctx.beginPath();
    ctx.moveTo(x, tableTop + headerRowH);
    ctx.lineTo(x, tableTop + tableH);
    ctx.stroke();
  }

  // پانویس
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8A8AA3';
  ctx.font = `500 14px ${FA_FONT}`;
  ctx.fillText(d.footer, right, H - pad + 4);
  ctx.textAlign = 'left';
  const today = new Date().toLocaleDateString('fa-IR');
  ctx.fillText(`تاریخ گزارش ${today}`, pad, H - pad + 4);

  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: boolean) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
}

/** ساخت تصویر PNG و اشتراک‌گذاری/دانلود آن */
export async function exportSchedulePng(data: PosterData, fileName: string, _ref?: any, mode: ExportMode = 'share'): Promise<ExportResult> {
  try {
    const canvas = await renderPosterCanvas(data);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    if (!blob) return 'failed';
    const name = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;

    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    const file = typeof File !== 'undefined' ? new File([blob], name, { type: 'image/png' }) : null;
    if (mode === 'share' && nav?.share && file && nav?.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'برنامهٔ کلاسی', text: buildPosterText(data) });
        return 'shared';
      } catch (e: any) {
        if (e?.name === 'AbortError') return 'shared';
        // اگر اشتراک فایل ممکن نشد، دانلود می‌کنیم
      }
    }
    downloadBlob(blob, name);
    return 'saved';
  } catch {
    return 'failed';
  }
}
