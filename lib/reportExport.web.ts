import { loadXlsx } from './xlsxWorkbook';
import { appendPersianSheet, persianWorkbook } from './xlsxPersian';
import { reportHtml } from './reportHtml';
import type { ReportExportPayload, ReportExportResult } from './reportHtml';

export type { ReportExportPayload, ReportExportResult };

function downloadBlob(blob: Blob, fileName: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

/**
 * چاپ در وب بدون پاپ‌آپ: یک iframe هم‌مبدأ در همان صفحه ساخته می‌شود و
 * پنجرهٔ چاپ مرورگر از داخل آن باز می‌شود. مزیت‌ها:
 *  • مسدودکنندهٔ پاپ‌آپ هیچ نقشی ندارد (علت اصلی پیام «ساخت PDF ممکن نشد»).
 *  • با تپ کاربر یا بدون آن، یکسان کار می‌کند.
 *  • کاربر در پنجرهٔ چاپ گزینهٔ «ذخیره به‌صورت PDF» را دارد.
 */
function printHtmlViaIframe(html: string, waitMs = 420): Promise<'printed' | 'failed'> {
  return new Promise((resolve) => {
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.setAttribute('tabindex', '-1');
      iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;';
      document.body.appendChild(iframe);
      const win = iframe.contentWindow;
      const doc = win?.document;
      if (!win || !doc) {
        iframe.remove();
        resolve('failed');
        return;
      }
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try {
          win.focus();
          win.print();
          resolve('printed');
        } catch (e) {
          // eslint-disable-next-line no-console
          console.warn('[report-pdf] print failed:', String((e as Error)?.message || e));
          resolve('failed');
        }
        // پاک‌سازی دیرهنگام: چاپ در بعضی مرورگرها ناهمگام است
        setTimeout(() => iframe.remove(), 60_000);
      }, waitMs);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('[report-pdf] iframe failed:', String((e as Error)?.message || e));
      resolve('failed');
    }
  });
}

export async function exportReportPdf(payload: ReportExportPayload): Promise<ReportExportResult> {
  try {
    const viaIframe = await printHtmlViaIframe(reportHtml(payload));
    if (viaIframe === 'printed') return 'printed';
    // پشتیبان: پنجرهٔ تازه (اگر iframe به هر دلیلی از کار افتاد)
    const win = window.open('', '_blank');
    if (!win) return 'failed';
    win.opener = null;
    win.document.open();
    win.document.write(reportHtml(payload));
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch {} }, 350);
    return 'printed';
  } catch {
    return 'failed';
  }
}

export async function exportReportXlsx(payload: ReportExportPayload): Promise<ReportExportResult> {
  try {
    const XLSX = await loadXlsx();
    const wb = XLSX.utils.book_new();
    const summary = [
      ['گزارش عملکرد معلم', payload.title],
      ['کلاس', payload.className],
      ['پایه', payload.grade || ''],
      ['تاریخ', payload.date],
      ['دانش‌آموزان', payload.students.length],
      ['تحویل تکالیف', payload.homework.done],
      ['کل تکالیف', payload.homework.total],
      ['تعداد تکالیف', payload.homework.count],
    ];
    const attendance = [['وضعیت', 'تعداد'], ...Object.entries(payload.attendance).map(([k, v]) => [k, v])];
    const students = [['نام دانش‌آموز', 'میانگین'], ...payload.students.map((s) => [s.name, s.average ?? ''])];
    const weak = [['درس', 'میانگین', 'تعداد نمره'], ...payload.weakSubjects.map((w) => [w.subject, w.average, w.count])];
    appendPersianSheet(XLSX, wb, summary, 'خلاصه');
    appendPersianSheet(XLSX, wb, attendance, 'حضور');
    appendPersianSheet(XLSX, wb, students, 'دانش‌آموزان');
    appendPersianSheet(XLSX, wb, weak, 'نیازمند تقویت');
    persianWorkbook(wb);
    const b64 = XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true });
    const blob = new Blob([b64], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const name = `moallemyar-report-${payload.date.replace(/[^\d۰-۹]/g, '') || 'current'}.xlsx`;
    return downloadBlob(blob, name) ? 'saved' : 'failed';
  } catch {
    return 'failed';
  }
}
