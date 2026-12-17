import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import { parseStudentGrid, rowsToStudents, toEnDigits, ParsedStudent, Mapping } from './smartParse';
import { isOversizedImportFile, MAX_IMPORT_FILE_BYTES } from './security/fileLimits';
import { workbookToTextGrid } from './xlsxWorkbook';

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


export type PickResult = {
  students: ParsedStudent[];
  /** شبکهٔ متنی خام فایل (برای پیش‌نمایش و تغییر ترتیب نام) */
  grid: string[][];
  /** نام فایل انتخاب‌شده */
  fileName?: string;
  error?: 'cancel' | 'empty' | 'read' | 'unsupported' | 'too-large';
};

const WEB_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';

async function nativeFileSize(uri: string, reportedSize?: number): Promise<number | undefined> {
  if (typeof reportedSize === 'number') return reportedSize;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return 'size' in info && typeof info.size === 'number' ? info.size : undefined;
  } catch {
    return undefined;
  }
}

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
        if (isOversizedImportFile(f.size)) return finish({ students: [], grid: [], fileName: f.name, error: 'too-large' });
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
            workbookToTextGrid(new Uint8Array(buf), 'array')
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
    if (isOversizedImportFile(await nativeFileSize(asset.uri, asset.size))) {
      return { students: [], grid: [], fileName: name, error: 'too-large' };
    }
    if (isCsv) {
      const text = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' as any });
      const grid = csvTextToGrid(text);
      const students = rowsToStudents(grid);
      return { students, grid, fileName: name, error: students.length ? undefined : 'empty' };
    }
    const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
    const grid = await workbookToTextGrid(base64, 'base64');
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
