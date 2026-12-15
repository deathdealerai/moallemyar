import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import { parseStudentGrid, rowsToStudents, toEnDigits, ParsedStudent, Mapping } from './smartParse';

export type { ParsedStudent, Mapping };
export { rowsToStudents, toEnDigits };
export { parseStudentGrid };

/** متن CSV/TSV (فایل یا چسبانده‌شده) را به شبکهٔ متنی تبدیل می‌کند */
export function csvTextToGrid(text: string): string[][] {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  return clean
    .split(/\r?\n/)
    .map((line) => splitCsvLine(line))
    .filter((r) => r.some((c) => String(c).trim()));
}

/** متن CSV/TSV چسبانده‌شده را به دانش‌آموز تبدیل می‌کند (سازگار با نسخهٔ قبل) */
export function parseStudents(text: string): ParsedStudent[] {
  return rowsToStudents(csvTextToGrid(text));
}

/** آیا این فایل متنی است (CSV/TSV/TXT) و باید با متن‌خوان خوانده شود؟ */
const isTextFile = (name: string, mime?: string): boolean =>
  /\.csv$/i.test(name || '') || /^(text\/csv|application\/csv)(?:;|$)/i.test(mime || '');

/** جداسازی سلول‌های CSV با احترام به نقل‌قول ("...") */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (!q && (ch === ',' || ch === ';' || ch === '\t' || ch === '\u060c')) {
      out.push(cur.trim()); cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/**
 * بارگذاری تنبل xlsx — نسخهٔ ۱٫۰٫۱۰
 * قبلاً xlsx به‌صورت ایمپورت ایستا در باندل اصلی بود و حجم اولیهٔ وب را
 * بالا می‌برد؛ حالا فقط هنگام خواندن فایل اکسل دانلود می‌شود.
 */
async function loadXLSX(): Promise<any> {
  const mod: any = await import('xlsx');
  return (mod as any).default || mod;
}

/** خواندن همهٔ شیت‌ها به‌صورت شبکهٔ متنی (برای تشخیص هوشمند ستون‌ها) */
async function workbookToGrid(data: any, type: 'array' | 'base64' | 'string'): Promise<string[][]> {
  const XLSX = await loadXLSX();
  const wb = XLSX.read(data, { type, cellDates: false, raw: false });
  const grid: string[][] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows: any[][] = (XLSX.utils as any).sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
    for (const r of rows) grid.push((r || []).map((c: any) => (c == null ? '' : String(c))));
  }
  return grid;
}

export type PickResult = {
  students: ParsedStudent[];
  /** شبکهٔ متنی خام فایل (برای پیش‌نمایش و تغییر ترتیب نام) */
  grid: string[][];
  /** نام فایل انتخاب‌شده */
  fileName?: string;
  error?: 'cancel' | 'empty' | 'read' | 'unsupported';
};

const WEB_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';

/**
 * انتخاب فایل XLSX یا CSV از حافظهٔ دستگاه و خواندن فهرست دانش‌آموزان.
 * PDF، Word و تصویر ورودی این مسیر نیستند.
 */
export async function pickStudentsFile(): Promise<PickResult> {
  // ---------- وب ----------
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') return { students: [], grid: [], error: 'unsupported' };
    return new Promise<PickResult>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = WEB_ACCEPT;
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const finish = (r: PickResult) => {
        if (settled) return;
        settled = true;
        try { input.remove(); } catch {}
        resolve(r);
      };
      input.onchange = () => {
        const f = input.files && input.files[0];
        if (!f) return finish({ students: [], grid: [], error: 'cancel' });
        const isCsv = isTextFile(f.name, f.type);
        const isXlsx = /\.xlsx$/i.test(f.name) || /spreadsheetml\.sheet/i.test(f.type);
        if (!isCsv && !isXlsx) return finish({ students: [], grid: [], fileName: f.name, error: 'unsupported' });
        const reader = new FileReader();
        reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
        reader.onload = () => {
          try {
            const buf = reader.result as ArrayBuffer;
            if (isCsv) {
              const grid = csvTextToGrid(new TextDecoder('utf-8').decode(new Uint8Array(buf)));
              const students = rowsToStudents(grid);
              finish({ students, grid, fileName: f.name, error: students.length ? undefined : 'empty' });
              return;
            }
            workbookToGrid(new Uint8Array(buf), 'array')
              .then((grid) => {
                const students = rowsToStudents(grid);
                finish({ students, grid, fileName: f.name, error: students.length ? undefined : 'empty' });
              })
              .catch(() => finish({ students: [], grid: [], error: 'read' }));
          } catch { finish({ students: [], grid: [], error: 'read' }); }
        };
        reader.readAsArrayBuffer(f);
      };
      input.click();
    });
  }

  // ---------- اندروید / iOS ----------
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.length) return { students: [], grid: [], error: 'cancel' };
    const asset = res.assets[0];
    const name = asset.name || '';
    const mime = asset.mimeType || '';
    const isCsv = isTextFile(name, mime);
    const isXlsx = /\.xlsx$/i.test(name) || /spreadsheetml\.sheet/i.test(mime);
    if (!isCsv && !isXlsx) return { students: [], grid: [], fileName: name, error: 'unsupported' };
    if (isCsv) {
      const text = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' as any });
      const grid = csvTextToGrid(text);
      const students = rowsToStudents(grid);
      return { students, grid, fileName: name, error: students.length ? undefined : 'empty' };
    }
    const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
    const grid = await workbookToGrid(base64, 'base64');
    const students = rowsToStudents(grid);
    return { students, grid, fileName: name, error: students.length ? undefined : 'empty' };
  } catch {
    return { students: [], grid: [], error: 'read' };
  }
}

/** انتخاب فایل روی همهٔ سکوها ممکن است */
export const canPickFile = true;

/** سازگاری با کدهای قبلی: خواندن فایل CSV */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsText(f, 'utf-8');
    };
    input.click();
  });
}
