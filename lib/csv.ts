import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { parseStudentGrid, rowsToStudents, toEnDigits, ParsedStudent, Mapping } from './smartParse';
import { isOversizedImportFile } from './security/fileLimits';
import { isSpreadsheetFile } from './fileTypes';
import { workbookToTextGrid } from './xlsxWorkbook';
import { createUtf8Decoder } from './utf8';
import { decodePersianText } from './textEncoding';

export type { ParsedStudent, Mapping };
export { rowsToStudents, toEnDigits };
export { parseStudentGrid };
export { isSpreadsheetFile };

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

/** آیا PDF است؟ (مسیر آنلاین: استخراج متن سمت سرور) */
const isPdfFile = (name: string, mime?: string): boolean =>
  /\.pdf$/i.test(name || '') || /pdf/i.test(mime || '');

/** آیا Word (.docx) است؟ (مسیر آنلاین: استخراج متن از ZIP سند سمت سرور) */
const isDocxFile = (name: string, mime?: string): boolean =>
  /\.docx$/i.test(name || '') || /wordprocessingml/i.test(mime || '');

/** آیا عکس متن است؟ (مسیر آنلاین: خواندن متن از تصویر) */
const isImageFile = (name: string, mime?: string): boolean =>
  /^image\/(png|jpe?g|webp|heic|heif)$/i.test(mime || '') || /\.(png|jpe?g|webp|heic)$/i.test(name || '');

/** سقف base64 برای PDF معادل ۳MB بایت (قرارداد سرور) */
const PDF_UPLOAD_B64_MAX = Math.ceil((3_000_000 * 4) / 3) + 32;
/** سقف base64 عکس فشرده‌شده (قرارداد سرور) */
const UPLOAD_B64_MAX = Math.ceil((700_000 * 4) / 3) + 32;

/** base64 → Uint8Array (برای رمزگشایی درست متن فایل‌های متنی) */
function base64ToBytes(b64: string): Uint8Array {
  try {
    const bin = typeof atob === 'function' ? atob(b64) : '';
    if (!bin) return new Uint8Array(0);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return new Uint8Array(0);
  }
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)) as unknown as number[]);
  }
  return typeof btoa === 'function' ? btoa(bin) : '';
}

/**
 * عکس را برای ارسال آماده میکند: کوچک‌ترین ابعاد مناسب + JPEG فشرده تا زیر سقف ۷۰۰KB.
 * (گامها از بدون تغییرِ ابعاد شروع میشوند؛ عکسِ کوچک دستنخورده میماند.)
 */
async function fitImageForUpload(uri: string): Promise<{ data: string } | { error: 'read' | 'too-large' }> {
  const steps: Array<{ w?: number; q: number }> = [
    { q: 0.85 },
    { w: 1440, q: 0.72 },
    { w: 1120, q: 0.62 },
    { w: 880, q: 0.55 },
  ];
  let last = '';
  for (const s of steps) {
    try {
      const actions: ImageManipulator.Action[] = s.w ? [{ resize: { width: s.w } }] : [];
      const shot = await ImageManipulator.manipulateAsync(uri, actions, {
        compress: s.q,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      });
      if (shot.base64) {
        last = shot.base64;
        if (last.length <= UPLOAD_B64_MAX) return { data: last };
      }
    } catch {
      break;
    }
  }
  return last ? { error: 'too-large' } : { error: 'read' };
}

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
  /** PDF/عکس انتخاب‌شده — باید از طریق /api/ai/import خوانده شود (مسیر آنلاین) */
  upload?: { fileName: string; mime: string; data: string };
  error?: 'cancel' | 'empty' | 'read' | 'unsupported' | 'too-large';
};

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const WEB_ACCEPT =
  '.xlsx,.xls,.csv,.pdf,.docx,image/*,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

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
 * انتخاب فایل فهرست دانش‌آموزان از حافظهٔ دستگاه:
 *  Excel/CSV محلی خوانده می‌شوند؛ PDF و عکس متن برای خواندن آنلاین (upload)
 *  به /api/ai/import میروند. Word و فایلهای دیگر ورودی نیستند.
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
        const isXlsx = isSpreadsheetFile(f.name, f.type);
        const isPdf = isPdfFile(f.name, f.type);
        const isDocx = isDocxFile(f.name, f.type);
        const isImage = isImageFile(f.name, f.type);
        if (!isCsv && !isXlsx && !isPdf && !isDocx && !isImage) return finish({ students: [], grid: [], fileName: f.name, error: 'unsupported' });
        if (isOversizedImportFile(f.size)) return finish({ students: [], grid: [], fileName: f.name, error: 'too-large' });

        // Word (.docx): مثل PDF، زیر ۳MB → base64 برای استخراج متن سمت سرور
        if (isDocx) {
          if (f.size > 3_000_000) return finish({ students: [], grid: [], fileName: f.name, error: 'too-large' });
          const reader = new FileReader();
          reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
          reader.onload = () => {
            const data = arrayBufferToBase64(reader.result as ArrayBuffer);
            if (!data) return finish({ students: [], grid: [], error: 'read' });
            finish({ students: [], grid: [], fileName: f.name, upload: { fileName: f.name, mime: DOCX_MIME, data } });
          };
          reader.readAsArrayBuffer(f);
          return;
        }

        // PDF: زیر ۳MB → base64 برای استخراج متن/خواندن تصویری سمت سرور
        if (isPdf) {
          if (f.size > 3_000_000) return finish({ students: [], grid: [], fileName: f.name, error: 'too-large' });
          const reader = new FileReader();
          reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
          reader.onload = () => {
            const data = arrayBufferToBase64(reader.result as ArrayBuffer);
            if (!data) return finish({ students: [], grid: [], error: 'read' });
            finish({ students: [], grid: [], fileName: f.name, upload: { fileName: f.name, mime: 'application/pdf', data } });
          };
          reader.readAsArrayBuffer(f);
          return;
        }

        // عکس: کوچک‌سازی/فشرده‌سازی تا زیر سقف، سپس ارسال برای خواندن متن
        if (isImage) {
          let uri = '';
          try { uri = URL.createObjectURL(f); } catch { return finish({ students: [], grid: [], error: 'read' }); }
          fitImageForUpload(uri)
            .then((fit) => {
              try { URL.revokeObjectURL(uri); } catch {}
              if ('error' in fit) return finish({ students: [], grid: [], fileName: f.name, error: fit.error });
              finish({ students: [], grid: [], fileName: f.name, upload: { fileName: f.name, mime: 'image/jpeg', data: fit.data } });
            })
            .catch(() => {
              try { URL.revokeObjectURL(uri); } catch {}
              finish({ students: [], grid: [], fileName: f.name, error: 'read' });
            });
          return;
        }

        const reader = new FileReader();
        reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
        reader.onload = () => {
          try {
            const buf = reader.result as ArrayBuffer;
            if (isCsv) {
              // رمزگذاری درست: UTF-8/UTF-16/Windows-1256 (CSV اکسل فارسی)
              const grid = csvTextToGrid(decodePersianText(new Uint8Array(buf)));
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
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'application/pdf',
        DOCX_MIME,
        'image/*',
      ],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.length) return { students: [], grid: [], error: 'cancel' };
    const asset = res.assets[0];
    const name = asset.name || '';
    const mime = asset.mimeType || '';
    const isCsv = isTextFile(name, mime);
    const isXlsx = isSpreadsheetFile(name, mime);
    const isPdf = isPdfFile(name, mime);
    const isDocx = isDocxFile(name, mime);
    const isImage = isImageFile(name, mime);
    if (!isCsv && !isXlsx && !isPdf && !isDocx && !isImage) return { students: [], grid: [], fileName: name, error: 'unsupported' };
    const size = await nativeFileSize(asset.uri, asset.size);
    if (isOversizedImportFile(size)) return { students: [], grid: [], fileName: name, error: 'too-large' };

    if (isDocx) {
      if (typeof size === 'number' && size > 3_000_000) return { students: [], grid: [], fileName: name, error: 'too-large' };
      const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
      if (!b64) return { students: [], grid: [], error: 'read' };
      if (b64.length > PDF_UPLOAD_B64_MAX) return { students: [], grid: [], fileName: name, error: 'too-large' };
      return { students: [], grid: [], fileName: name, upload: { fileName: name, mime: DOCX_MIME, data: b64 } };
    }
    if (isPdf) {
      if (typeof size === 'number' && size > 3_000_000) return { students: [], grid: [], fileName: name, error: 'too-large' };
      const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
      if (!b64) return { students: [], grid: [], error: 'read' };
      if (b64.length > PDF_UPLOAD_B64_MAX) return { students: [], grid: [], fileName: name, error: 'too-large' };
      return { students: [], grid: [], fileName: name, upload: { fileName: name, mime: 'application/pdf', data: b64 } };
    }
    if (isImage) {
      const fit = await fitImageForUpload(asset.uri);
      if ('error' in fit) return { students: [], grid: [], fileName: name, error: fit.error };
      return { students: [], grid: [], fileName: name, upload: { fileName: name, mime: 'image/jpeg', data: fit.data } };
    }
    if (isCsv) {
      // بایت‌ها خوانده و با رمزگذاری درست (UTF-8/UTF-16/1256) رمزگشایی می‌شوند
      const rawB64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
      const bytes = base64ToBytes(rawB64);
      const text = bytes.length ? decodePersianText(bytes) : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' as any });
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
