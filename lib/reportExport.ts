import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { loadXlsx } from './xlsxWorkbook';
import { appendPersianSheet, persianWorkbook } from './xlsxPersian';
import { toFa } from './persian';

export type ReportExportPayload = {
  title: string;
  className: string;
  grade?: string;
  date: string;
  students: Array<{ name: string; average: number | null }>;
  attendance: Record<string, number>;
  homework: { done: number; total: number; count: number };
  weakSubjects: Array<{ subject: string; average: number; count: number }>;
  declineStudents: string[];
  footer: string;
};

export type ReportExportResult = 'saved' | 'shared' | 'printed' | 'failed';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function reportHtml(payload: ReportExportPayload): string {
  const attendance = [
    ['حاضر', payload.attendance.present || 0, '#16A34A'],
    ['تأخیر', payload.attendance.late || 0, '#D97706'],
    ['غایب', payload.attendance.absent || 0, '#DC2626'],
    ['موجه', payload.attendance.excused || 0, '#CA8A04'],
    ['غیرموجه', payload.attendance.unexcused || 0, '#991B1B'],
  ] as Array<[string, number, string]>;
  const maxAttendance = Math.max(1, ...attendance.map((x) => x[1]));
  const homeworkPercent = payload.homework.total ? Math.round(payload.homework.done / payload.homework.total * 100) : 0;
  const maxStudent = Math.max(1, ...payload.students.map((s) => s.average ?? 0));

  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
    @page { size: A4 portrait; margin: 14mm; } body{font-family:'Vazirmatn','Iranian Sans','Noto Naskh Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif;color:#14292B;margin:0}
    h1{font-size:22px;margin:0 0 6px} h2{font-size:16px;margin:18px 0 8px} .muted{color:#667;font-size:12px}
    .header{border-bottom:3px solid #17837D;padding-bottom:10px;margin-bottom:16px}.card{border:1px solid #DDE8E6;border-radius:12px;padding:12px;margin:8px 0}
    .row{display:flex;flex-direction:row-reverse;align-items:center;gap:8px;margin:7px 0}.label{width:72px;font-size:12px}.bar{flex:1;height:12px;background:#EEF4F3;border-radius:999px;overflow:hidden}.fill{height:100%;border-radius:999px}
    table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #E5ECEA;padding:7px;text-align:right}.metric{font-size:20px;font-weight:800;color:#17837D}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  </style></head><body><div class="header"><h1>${escapeHtml(payload.title)}</h1><div class="muted">${escapeHtml(payload.className)}${payload.grade ? ` — پایهٔ ${escapeHtml(payload.grade)}` : ''} · ${escapeHtml(payload.date)}</div></div>
  <div class="grid"><div class="card"><div class="muted">دانش‌آموزان</div><div class="metric">${toFa(payload.students.length)}</div></div><div class="card"><div class="muted">تحویل تکالیف</div><div class="metric">${toFa(homeworkPercent)}٪</div></div><div class="card"><div class="muted">تکلیف‌های ثبت‌شده</div><div class="metric">${toFa(payload.homework.count)}</div></div></div>
  <h2>خلاصهٔ حضور و غیاب</h2><div class="card">${attendance.map(([label, value, color]) => `<div class="row"><div class="label">${label}</div><div class="bar"><div class="fill" style="width:${Math.round(value / maxAttendance * 100)}%;background:${color}"></div></div><strong>${toFa(value)}</strong></div>`).join('')}</div>
  <h2>تحویل تکالیف</h2><div class="card"><div class="row"><div class="label">${toFa(payload.homework.done)} از ${toFa(payload.homework.total)}</div><div class="bar"><div class="fill" style="width:${homeworkPercent}%;background:#17837D"></div></div><strong>${toFa(homeworkPercent)}٪</strong></div></div>
  <h2>میانگین دانش‌آموزان</h2><div class="card">${payload.students.length ? payload.students.map((s) => {
    const width = s.average == null ? 0 : Math.round(s.average / maxStudent * 100);
    return `<div class="row"><div class="label">${escapeHtml(s.name)}</div><div class="bar"><div class="fill" style="width:${width}%;background:#17837D"></div></div><strong>${s.average == null ? '—' : toFa(s.average.toFixed(1))}</strong></div>`;
  }).join('') : '<div class="muted">نمرهٔ عددی ثبت نشده است.</div>'}</div>
  <h2>مباحث نیازمند تقویت</h2><div class="card">${payload.weakSubjects.length ? `<table><thead><tr><th>درس</th><th>میانگین</th><th>تعداد نمره</th></tr></thead><tbody>${payload.weakSubjects.map((w) => `<tr><td>${escapeHtml(w.subject)}</td><td>${toFa(w.average.toFixed(1))}</td><td>${toFa(w.count)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">با دادهٔ موجود درس ضعیفی دیده نمی‌شود.</div>'}</div>
  ${payload.declineStudents.length ? `<h2>روند نزولی اخیر</h2><div class="card">${payload.declineStudents.map((name) => escapeHtml(name)).join('، ')}</div>` : ''}
  <div class="muted" style="margin-top:18px;white-space:pre-line">${escapeHtml(payload.footer)}</div></body></html>`;
}

export async function exportReportPdf(payload: ReportExportPayload): Promise<ReportExportResult> {
  try {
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
