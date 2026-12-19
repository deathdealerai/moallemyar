import { loadXlsx } from './xlsxWorkbook';
import type { ReportExportPayload, ReportExportResult } from './reportExport';
import { reportHtml } from './reportExport';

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

export async function exportReportPdf(payload: ReportExportPayload): Promise<ReportExportResult> {
  try {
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
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'خلاصه');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(attendance), 'حضور');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(students), 'دانش‌آموزان');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(weak), 'نیازمند تقویت');
    const b64 = XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true });
    const blob = new Blob([b64], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const name = `moallemyar-report-${payload.date.replace(/[^\d۰-۹]/g, '') || 'current'}.xlsx`;
    return downloadBlob(blob, name) ? 'saved' : 'failed';
  } catch {
    return 'failed';
  }
}
