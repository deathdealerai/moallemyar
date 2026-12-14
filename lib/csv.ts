import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
/**
 * pdf.js سنگین است؛ مثل xlsx فقط هنگام خواندن فایل PDF بارگذاری می‌شود
 * (نسخهٔ ۱٫۰٫۱۷: باندل اولیهٔ وب صدها کیلوبایت سبک‌تر شد).
 */
let pdfModule: Promise<typeof import('./pdfx')> | null = null;
const loadPdf = () => (pdfModule ??= import('./pdfx'));
const extractPdfRows = async (bytes: Uint8Array): Promise<string[][]> => (await loadPdf()).extractPdfRows(bytes);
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
  /\.(csv|tsv|txt)$/i.test(name || '') || /^text\//.test(mime || '');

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

function base64ToBytes(b64: string): Uint8Array {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Map<string, number>();
  for (let i = 0; i < chars.length; i++) lookup.set(chars[i], i);
  const out: number[] = [];
  let buffer = 0, bits = 0;
  for (const ch of clean) {
    if (ch === '=') break;
    const v = lookup.get(ch);
    if (v === undefined) continue;
    buffer = (buffer << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

export type PickResult = {
  students: ParsedStudent[];
  /** شبکهٔ متنی خام فایل (برای پیش‌نمایش و تغییر ترتیب نام) */
  grid: string[][];
  /** نام فایل انتخاب‌شده */
  fileName?: string;
  error?: 'cancel' | 'empty' | 'read' | 'unsupported' | 'pdf-unsupported';
};

const WEB_ACCEPT = '.xlsx,.xls,.csv,.txt,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain';

/**
 * انتخاب فایل اکسل از حافظهٔ دستگاه و خواندن اطلاعات دانش‌آموزان.
 * روی اندروید/iOS پنجرهٔ سیستم اجازهٔ دسترسی به فایل را از کاربر می‌گیرد (SAF/Files)،
 * روی وب از input فایل استفاده می‌شود.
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
        const reader = new FileReader();
        reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
        reader.onload = () => {
          try {
            const buf = reader.result as ArrayBuffer;
            const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
            if (isPdf) {
              extractPdfRows(new Uint8Array(buf))
                .then((rows) => {
                  const students = rowsToStudents(rows);
                  finish({ students, grid: rows, fileName: f.name, error: students.length ? undefined : 'empty' });
                })
                .catch(() => finish({ students: [], grid: [], error: 'pdf-unsupported' }));
              return;
            }
            if (isTextFile(f.name, f.type)) {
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
            return;
          } catch {
            finish({ students: [], grid: [], error: 'read' });
          }
        };
        reader.readAsArrayBuffer(f);
      };
      input.click();
    });
  }

  // ---------- اندروید / iOS ----------
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'text/comma-separated-values',
        'text/plain',
        'application/pdf',
        '*/*',
      ],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.length) return { students: [], grid: [], error: 'cancel' };
    const uri = res.assets[0].uri;
    const name = res.assets[0].name || '';
    const isPdf = /\.pdf$/i.test(name) || (res.assets[0].mimeType || '') === 'application/pdf';
    if (!isPdf && isTextFile(name, res.assets[0].mimeType || '')) {
      const text = await FileSystem.readAsStringAsync(uri, { encoding: 'utf8' as any });
      const grid = csvTextToGrid(text);
      const students = rowsToStudents(grid);
      return { students, grid, fileName: name, error: students.length ? undefined : 'empty' };
    }
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
    if (isPdf) {
      try {
        const rows = await extractPdfRows(base64ToBytes(base64));
        const students = rowsToStudents(rows);
        return { students, grid: rows, fileName: name, error: students.length ? undefined : 'empty' };
      } catch (e: any) {
        const msg = String(e?.message || e || '');
        return { students: [], grid: [], fileName: name, error: msg.includes('pdf-unsupported') ? 'pdf-unsupported' : 'unsupported' };
      }
    }
    const grid = await workbookToGrid(base64, 'base64');
    const students = rowsToStudents(grid);
    return { students, grid, fileName: name, error: students.length ? undefined : 'empty' };
  } catch {
    return { students: [], grid: [], error: 'read' };
  }
}

/** انتخاب فایل روی همهٔ سکوها ممکن است */
export const canPickFile = true;

/** سازگاری با کدهای قبلی: خواندن متن فایل (csv/txt) */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.txt,text/csv,text/plain';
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
