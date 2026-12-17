import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { decodeTransferText } from './dataTransferText';
import { makeTransferXlsxBase64, transferWorkbookToTables } from './dataTransferXlsx';
import { transferFormatFromName, type DataTransferFormat } from './dataTransferRules';
import { audioToDataUri, resolveAudioRef, saveAudioNote } from './audio';
import { joinAudioDataUri, splitAudioDataUri, type TransferMediaChunk } from './dataTransferMediaCore';
import { MAX_IMPORT_FILE_BYTES } from './security/fileLimits';
import {
  buildPortableRows,
  buildTransferJson,
  delimitedTextToGrid,
  parseExternalTables,
  parseTransferJson,
  portableTablesToData,
  portableRowsToCsv,
  type PortableTable,
  type TransferParseResult,
} from './dataTransferCore';

export type PickedTransferFile = { name: string; format: DataTransferFormat; bytes: Uint8Array };
export type TransferExportResult = { ok: boolean; fileName: string; location: string; error?: TransferErrorCode };
export type TransferErrorCode = 'cancel' | 'unsupported' | 'too-large' | 'unreadable' | 'unrecognized' | 'save-failed';

export class DataTransferError extends Error {
  code: TransferErrorCode;
  constructor(code: TransferErrorCode, message = code) {
    super(message);
    this.name = 'DataTransferError';
    this.code = code;
  }
}

export const MAX_TRANSFER_FILE_BYTES = MAX_IMPORT_FILE_BYTES;
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_MIME = 'text/csv;charset=utf-8';
const JSON_MIME = 'application/json;charset=utf-8';
const XLSX_MIME_EXPORT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function base64ToBytes(base64: string): Uint8Array {
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (typeof atob === 'function') {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Map<string, number>();
  for (let i = 0; i < chars.length; i++) lookup.set(chars[i], i);
  const out: number[] = [];
  let buffer = 0, bits = 0;
  for (const char of clean) {
    if (char === '=') break;
    const value = lookup.get(char);
    if (value === undefined) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return btoa(binary);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], hasB = i + 1 < bytes.length, hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0, c = hasC ? bytes[i + 2] : 0;
    out += chars[a >> 2];
    out += chars[((a & 3) << 4) | (b >> 4)];
    out += hasB ? chars[((b & 15) << 2) | (c >> 6)] : '=';
    out += hasC ? chars[c & 63] : '=';
  }
  return out;
}

function checkedFile(name: string, mime: string, bytes: Uint8Array): PickedTransferFile {
  if (bytes.byteLength > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
  const format = transferFormatFromName(name, mime);
  if (!format) throw new DataTransferError('unsupported');
  return { name: name || `import.${format}`, format, bytes };
}

/** انتخاب فقط JSON، XLSX یا CSV از فایل‌های همین دستگاه. */
export async function pickTransferFile(): Promise<PickedTransferFile | null> {
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') return null;
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,.xlsx,.csv,application/json,text/csv,' + XLSX_MIME;
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const finish = (value: PickedTransferFile | null, error?: unknown) => {
        if (settled) return;
        settled = true;
        try { input.remove(); } catch {}
        if (error) reject(error); else resolve(value);
      };
      input.addEventListener('cancel', () => finish(null), { once: true });
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return finish(null);
        try {
          if (file.size > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
          const bytes = new Uint8Array(await file.arrayBuffer());
          finish(checkedFile(file.name, file.type, bytes));
        } catch (error) { finish(null, error); }
      };
      input.click();
    });
  }

  try {
    const response = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/csv', XLSX_MIME],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (response.canceled || !response.assets?.length) return null;
    const asset = response.assets[0];
    if (typeof asset.size === 'number' && asset.size > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
    const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: (FileSystem as any).EncodingType?.Base64 ?? 'base64' });
    return checkedFile(asset.name || '', asset.mimeType || '', base64ToBytes(base64));
  } catch (error) {
    if (error instanceof DataTransferError) throw error;
    const name = String((error as any)?.name || '');
    if (name === 'Canceled' || name === 'AbortError') return null;
    throw new DataTransferError('unreadable');
  }
}

/** تبدیل فایل منتخب به دادهٔ موقت؛ هنوز چیزی در Store نوشته نمی‌شود. */
export async function parseTransferFile(file: PickedTransferFile): Promise<TransferParseResult> {
  if (file.bytes.byteLength > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
  if (file.format === 'json') {
    try { return parseTransferJson(decodeTransferText(file.bytes)); }
    catch (error) {
      if (String((error as any)?.message) === 'file-too-large') throw new DataTransferError('too-large');
      if (String((error as any)?.message) === 'json-invalid') throw new DataTransferError('unreadable');
      if (String((error as any)?.message) === 'json-not-moallemyar-data') throw new DataTransferError('unrecognized');
      throw error;
    }
  }
  let tables: PortableTable[];
  if (file.format === 'csv') {
    let grid: string[][];
    try { grid = delimitedTextToGrid(decodeTransferText(file.bytes)); }
    catch { throw new DataTransferError('unreadable'); }
    tables = [{ name: 'داده‌ها', grid }];
  } else {
    try { tables = await transferWorkbookToTables(file.bytes); }
    catch { throw new DataTransferError('unreadable'); }
  }
  if (!tables.length) throw new DataTransferError('unrecognized');
  const portable = portableTablesToData(tables);
  if (portable && portable.sections.length) return portable;
  const external = parseExternalTables(tables);
  if (external && external.sections.length) return external;
  throw new DataTransferError('unrecognized');
}

/** Include recorded audio bodies in portable files; a local file path alone is not portable. */
async function prepareTransferDataForExport(data: Record<string, any>): Promise<Record<string, any>> {
  const out: Record<string, any> = { ...(data || {}) };
  delete out.transferMedia;
  if (!Array.isArray(data?.meetings)) return out;
  const media: TransferMediaChunk[] = [];
  const meetings = await Promise.all(data.meetings.map(async (meeting: any, meetingIndex: number) => {
    if (!Array.isArray(meeting?.audioNotes)) return meeting;
    const audioNotes = await Promise.all(meeting.audioNotes.map(async (audio: any, audioIndex: number) => {
      if (!audio?.uri) return audio;
      try {
        const resolved = String(audio.uri).startsWith('data:') ? String(audio.uri) : await resolveAudioRef(audio.uri);
        const dataUri = resolved ? (resolved.startsWith('data:') ? resolved : await audioToDataUri(resolved)) : '';
        const transferId = `audio-${String(meeting.id || meetingIndex)}-${String(audio.id || audioIndex)}`;
        const chunks = dataUri ? splitAudioDataUri(transferId, String(meeting.id || ''), String(audio.id || ''), dataUri) : [];
        if (chunks.length) {
          media.push(...chunks);
          return { ...audio, uri: '', _transferAudioId: transferId };
        }
      } catch {}
      // Keep the original reference as a best-effort fallback when the local file is unavailable.
      return audio;
    }));
    return { ...meeting, audioNotes };
  }));
  out.meetings = meetings;
  if (media.length) out.transferMedia = media;
  return out;
}

/** Recreate locally stored audio after the user confirms import, then strip transport metadata. */
export async function restoreTransferMedia(data: Record<string, any>): Promise<{ data: Record<string, any>; warnings: string[] }> {
  const chunks = Array.isArray(data?.transferMedia) ? data.transferMedia : [];
  const warnings: string[] = [];
  const referenced = new Set<string>();
  for (const meeting of Array.isArray(data?.meetings) ? data.meetings : []) {
    for (const audio of Array.isArray(meeting?.audioNotes) ? meeting.audioNotes : []) {
      if (audio && typeof audio._transferAudioId === 'string' && audio._transferAudioId) referenced.add(audio._transferAudioId);
    }
  }
  const groups = new Map<string, TransferMediaChunk[]>();
  for (const raw of chunks) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !referenced.has(raw.id)) continue;
    const list = groups.get(raw.id) || [];
    list.push(raw as TransferMediaChunk);
    groups.set(raw.id, list);
  }
  const restored = new Map<string, string>();
  for (const [id, parts] of groups) {
    const joined = joinAudioDataUri(parts);
    if (!joined) { warnings.push('یک فایل صوتی ناقص بود و وارد نشد.'); continue; }
    try { restored.set(id, await saveAudioNote(joined.dataUri)); }
    catch { warnings.push('ذخیرهٔ یک فایل صوتی روی دستگاه ممکن نشد؛ متن و سایر داده‌ها وارد شدند.'); }
  }
  const clean: Record<string, any> = { ...(data || {}) };
  delete clean.transferMedia;
  if (Array.isArray(data?.meetings)) {
    clean.meetings = data.meetings.map((meeting: any) => {
      if (!Array.isArray(meeting?.audioNotes)) return meeting;
      return {
        ...meeting,
        audioNotes: meeting.audioNotes.map((audio: any) => {
          if (!audio || typeof audio !== 'object') return audio;
          const transferId = String(audio._transferAudioId || '');
          const { _transferAudioId, ...rest } = audio;
          const uri = transferId ? restored.get(transferId) : undefined;
          if (transferId && !uri && !rest.uri) warnings.push('ارجاع یک یادداشت صوتی در فایل وجود داشت، اما دادهٔ صوتی آن پیدا نشد.');
          return uri ? { ...rest, uri } : rest;
        }),
      };
    });
  }
  return { data: clean, warnings: [...new Set(warnings)] };
}

function byteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
  try { return unescape(encodeURIComponent(text)).length; } catch { return text.length * 2; }
}

function dataFileName(format: DataTransferFormat): string {
  const today = new Date().toISOString().slice(0, 10);
  return `moallemyar-data-${today}.${format}`;
}

function downloadOnWeb(fileName: string, content: string | Uint8Array, mime: string): boolean {
  try {
    const blob = new Blob([content as BlobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch { return false; }
}

async function shareNative(fileName: string, content: string | Uint8Array, mime: string, isBase64 = false): Promise<boolean> {
  try {
    const root = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!root) return false;
    const uri = root + fileName;
    const encoding = isBase64 ? ((FileSystem as any).EncodingType?.Base64 ?? 'base64') : ((FileSystem as any).EncodingType?.UTF8 ?? 'utf8');
    const value = isBase64 && content instanceof Uint8Array ? bytesToBase64(content) : content;
    await FileSystem.writeAsStringAsync(uri, value as string, { encoding });
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(uri, {
      mimeType: mime.split(';')[0],
      UTI: mime.includes('spreadsheetml') ? 'org.openxmlformats.spreadsheetml.sheet' : mime.includes('csv') ? 'public.comma-separated-values-text' : 'public.json',
      dialogTitle: `ذخیره یا ارسال ${fileName}`,
    });
    return true;
  } catch { return false; }
}

/** خروجی فایل کامل از تمام بخش‌های داده؛ XLSX راست‌به‌چپ و قابل‌بازکردن در Excel است. */
export async function exportTransferFile(data: Record<string, any>, format: DataTransferFormat): Promise<TransferExportResult> {
  const fileName = dataFileName(format);
  try {
    const portable = await prepareTransferDataForExport(data);
    if (format === 'json') {
      const content = buildTransferJson(portable);
      if (byteLength(content) > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
      const ok = Platform.OS === 'web'
        ? downloadOnWeb(fileName, content, JSON_MIME)
        : await shareNative(fileName, content, JSON_MIME);
      return { ok, fileName, location: Platform.OS === 'web' ? 'پوشهٔ دانلودها' : 'پوشهٔ فایل‌ها یا مقصد انتخابی' };
    }
    if (format === 'csv') {
      const content = portableRowsToCsv(buildPortableRows(portable));
      if (byteLength(content) > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
      const ok = Platform.OS === 'web'
        ? downloadOnWeb(fileName, content, CSV_MIME)
        : await shareNative(fileName, content, CSV_MIME);
      return { ok, fileName, location: Platform.OS === 'web' ? 'پوشهٔ دانلودها' : 'پوشهٔ فایل‌ها یا مقصد انتخابی' };
    }
    const base64 = await makeTransferXlsxBase64(portable);
    const bytes = base64ToBytes(base64);
    if (bytes.byteLength > MAX_TRANSFER_FILE_BYTES) throw new DataTransferError('too-large');
    const ok = Platform.OS === 'web'
      ? downloadOnWeb(fileName, bytes, XLSX_MIME_EXPORT)
      : await shareNative(fileName, base64, XLSX_MIME_EXPORT, true);
    return { ok, fileName, location: Platform.OS === 'web' ? 'پوشهٔ دانلودها' : 'پوشهٔ فایل‌ها یا مقصد انتخابی' };
  } catch (error) {
    return { ok: false, fileName, location: '', error: error instanceof DataTransferError ? error.code : 'save-failed' };
  }
}

export function transferErrorMessage(error: unknown): string {
  const code = error instanceof DataTransferError ? error.code : String((error as any)?.message || '');
  if (code === 'cancel') return 'انتخاب فایل لغو شد.';
  if (code === 'unsupported') return 'فقط فایل‌های JSON، XLSX و CSV قابل ورود هستند.';
  if (code === 'too-large' || code === 'file-too-large') return 'حجم فایل بیش از ۲۰ مگابایت است.';
  if (code === 'unreadable' || code === 'json-invalid') return 'فایل خوانده نشد؛ قالب یا محتوای آن را بررسی کن.';
  if (code === 'unrecognized' || code === 'json-not-moallemyar-data') return 'از این فایل دادهٔ قابل‌شناسی برای معلم‌یار پیدا نشد.';
  return 'انتقال فایل کامل نشد؛ دوباره تلاش کن.';
}
