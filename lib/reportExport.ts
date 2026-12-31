import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { reportHtml } from './reportHtml';
export type { ReportExportPayload, ReportExportResult } from './reportHtml';
import type { ReportExportPayload, ReportExportResult } from './reportHtml';
import { loadXlsx } from './xlsxWorkbook';
import { appendPersianSheet, persianWorkbook } from './xlsxPersian';

export async function exportReportPdf(payload: ReportExportPayload): Promise<ReportExportResult> {
  try {
    // وب/PWA: expo-print در مرورگر PDF نمی‌سازد؛ همان پنجرهٔ چاپ مرورگر
    // («Save as PDF») درست کار می‌کند و نیاز به هیچ وابستگی تازه‌ای ندارد.
    if (Platform.OS === 'web') {
      const g = globalThis as any;
      if (!g?.window?.open || !g?.document) return 'failed';
      const win = g.window.open('', '_blank');
      if (!win) return 'failed'; // پاپ‌آپ مسدود شده
      win.document.open();
      win.document.write(reportHtml(payload));
      win.document.close();
      win.focus();
      await new Promise((resolve) => setTimeout(resolve, 350));
      win.print();
      return 'printed';
    }
    const { uri } = await Print.printToFileAsync({ html: reportHtml(payload) });
    const available = await Sharing.isAvailableAsync();
    if (available) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'اشتراک‌گذاری گزارش معلم', UTI: 'com.adobe.pdf' });
      return 'shared';
    }
    return 'saved';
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
    // همهٔ شیت‌ها راست‌به‌چپ با عرض ستون متناسب با متن فارسی
    appendPersianSheet(XLSX, wb, summary, 'خلاصه');
    appendPersianSheet(XLSX, wb, attendance, 'حضور');
    appendPersianSheet(XLSX, wb, students, 'دانش‌آموزان');
    appendPersianSheet(XLSX, wb, weak, 'نیازمند تقویت');
    persianWorkbook(wb);
    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx', compression: true });
    const fileName = `moallemyar-report-${payload.date.replace(/[^\d۰-۹]/g, '') || 'current'}.xlsx`;
    const uri = `${FileSystem.cacheDirectory || ''}${fileName}`;
    await FileSystem.writeAsStringAsync(uri, base64, { encoding: (FileSystem as any).EncodingType?.Base64 ?? 'base64' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: 'اشتراک‌گذاری گزارش Excel' });
      return 'shared';
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}
