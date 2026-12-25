import { stripDangerousKeys } from './security/backup';
import { toEn, toJalali, jalaliKey } from './persian';

export type SectionShape = 'array' | 'map' | 'single';
export type TransferSection = { key: string; label: string; shape: SectionShape };
export type PortableRow = {
  section: string;
  id: string;
  order: number;
  title: string;
  date: string;
  year: string;
  payload: string;
};
export type PortableTable = { name: string; grid: unknown[][] };
export type TransferParseResult = {
  data: Record<string, any>;
  sections: string[];
  warnings: string[];
  full: boolean;
};

export const TRANSFER_FORMAT = 'moallemyar-data-transfer';
export const TRANSFER_VERSION = 1;
export const TRANSFER_HEADERS = ['بخش', 'شناسه', 'ترتیب', 'عنوان', 'تاریخ', 'سال تحصیلی', 'دادهٔ کامل (JSON)'];

/** تمام بخش‌های ذخیره‌شدهٔ معلم‌یار؛ ترتیب، ترتیب برگه‌های فایل Excel را هم مشخص می‌کند. */
export const TRANSFER_SECTIONS: TransferSection[] = [
  { key: 'classes', label: 'کلاس‌ها', shape: 'array' },
  { key: 'attendance', label: 'حضور و غیاب', shape: 'map' },
  { key: 'schedule', label: 'برنامه هفتگی کلاس‌ها', shape: 'array' },
  { key: 'schedulePeriods', label: 'تعداد زنگ‌های کلاس‌ها', shape: 'map' },
  { key: 'teacherSchedule', label: 'برنامهٔ هفتگی معلم', shape: 'array' },
  { key: 'teacherSchedulePeriods', label: 'تعداد زنگ‌های برنامهٔ معلم', shape: 'single' },
  { key: 'academicYears', label: 'سال‌های تحصیلی', shape: 'array' },
  { key: 'academicYear', label: 'سال فعال', shape: 'single' },
  { key: 'exams', label: 'امتحان‌های تقویم', shape: 'array' },
  { key: 'meetings', label: 'جلسه‌ها', shape: 'array' },
  { key: 'events', label: 'رویدادها', shape: 'array' },
  { key: 'sms', label: 'قالب‌های پیامک', shape: 'array' },
  { key: 'documents', label: 'اسناد و بایگانی', shape: 'array' },
  { key: 'calendarSettings', label: 'تنظیمات تقویم', shape: 'single' },
  { key: 'plans', label: 'برنامه‌ریز', shape: 'array' },
  { key: 'grades', label: 'دفتر نمرات', shape: 'array' },
  { key: 'homework', label: 'تکالیف', shape: 'array' },
  { key: 'portfolio', label: 'پرونده حرفه‌ای', shape: 'array' },
  { key: 'lessonPlans', label: 'طرح درس', shape: 'array' },
  { key: 'questions', label: 'بانک سؤال', shape: 'array' },
  { key: 'teacherExams', label: 'آزمون‌ساز', shape: 'array' },
  { key: 'moduleOrder', label: 'ترتیب بخش‌ها', shape: 'single' },
  { key: 'homeQuick', label: 'میان‌برهای صفحه اصلی', shape: 'single' },
  { key: 'hiddenLibraryIds', label: 'منابع پنهان‌شدهٔ کتابخانه', shape: 'single' },
  { key: 'profile', label: 'پروفایل معلم', shape: 'single' },
  { key: 'sampleIds', label: 'شناسه داده‌های نمونه', shape: 'single' },
];

const SECTION_BY_KEY = new Map(TRANSFER_SECTIONS.map((s) => [s.key, s]));
const SECTION_BY_LABEL = new Map(TRANSFER_SECTIONS.map((s) => [normalizeHeader(s.label), s.key]));
const SECTION_ALIASES: Record<string, string> = {
  student: 'classes', students: 'classes', class: 'classes', کلاس: 'classes', دانشآموزان: 'classes',
  attendance: 'attendance', حضورغیاب: 'attendance',
  timetable: 'schedule', schedule: 'schedule', برنامهکلاسی: 'schedule', برنامههفتگی: 'schedule',
  teacherschedule: 'teacherSchedule', teachertimetable: 'teacherSchedule', برنامهمعلم: 'teacherSchedule', برنامههفتگیمعلم: 'teacherSchedule',
  teacherscheduleperiods: 'teacherSchedulePeriods', تعدادزنگهایبرنامهمعلم: 'teacherSchedulePeriods',
  planner: 'plans', tasks: 'plans', task: 'plans', برنامهریزی: 'plans', کارها: 'plans',
  lessonplan: 'lessonPlans', lessonplans: 'lessonPlans', طرحدرس: 'lessonPlans',
  question: 'questions', questions: 'questions', bank: 'questions', بانکسوال: 'questions',
  teacherexam: 'teacherExams', teacherexams: 'teacherExams', آزمونساز: 'teacherExams',
  homework: 'homework', تکلیف: 'homework', تکالیف: 'homework',
  grade: 'grades', grades: 'grades', نمره: 'grades', نمرات: 'grades',
  event: 'events', events: 'events', رویداد: 'events', رویدادها: 'events',
  meeting: 'meetings', meetings: 'meetings', جلسه: 'meetings', جلسات: 'meetings',
  exam: 'exams', exams: 'exams', امتحان: 'exams', امتحانات: 'exams',
  sms: 'sms', پیامک: 'sms', پیامکها: 'sms',
  document: 'documents', documents: 'documents', سند: 'documents', اسناد: 'documents', بایگانی: 'documents',
  portfolio: 'portfolio', رزومه: 'portfolio', پروندهحرفهای: 'portfolio',
};

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[\s_\-–—./\\:：،,؛;()\[\]{}«»"']/g, '');
}

export function resolveTransferSection(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (SECTION_BY_KEY.has(raw)) return raw;
  const n = normalizeHeader(raw);
  if (SECTION_BY_LABEL.has(n)) return SECTION_BY_LABEL.get(n)!;
  return SECTION_ALIASES[n] || null;
}

export function sectionMeta(key: string): TransferSection | undefined {
  return SECTION_BY_KEY.get(key);
}

const safeStringify = (value: unknown): string => {
  try { return JSON.stringify(value) ?? 'null'; } catch { return 'null'; }
};

function textOf(value: any): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function recordTitle(section: string, value: any): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (!value || typeof value !== 'object') return sectionMeta(section)?.label || section;
  const preferred = [
    'title', 'name', 'topic', 'text', 'student', 'subject', 'className', 'parent', 'teacherName', 'school',
  ];
  for (const key of preferred) {
    const v = value[key];
    if (typeof v === 'string' && v.trim()) return v.trim().slice(0, 180);
  }
  if (section === 'classes' && Array.isArray(value.students)) return `${value.name || 'کلاس'} — ${value.students.length} دانش‌آموز`;
  return sectionMeta(section)?.label || section;
}

function recordDate(value: any): string {
  if (!value || typeof value !== 'object') return '';
  return textOf(value.dateKey || value.dueDate || value.startDate || value.date || value.updated || value.createdAt);
}

function recordYear(value: any): string {
  if (!value || typeof value !== 'object') return '';
  return textOf(value.year || value.academicYear);
}

function rowsForSection(key: string, value: any, shape: SectionShape): PortableRow[] {
  const label = sectionMeta(key)?.label || key;
  const make = (record: any, id: string, order: number): PortableRow => ({
    section: key,
    id,
    order,
    title: recordTitle(key, record),
    date: recordDate(record),
    year: recordYear(record),
    payload: safeStringify(record),
  });
  if (shape === 'array') {
    if (!Array.isArray(value)) return [];
    return value.map((record, i) => make(record, textOf(record?.id) || String(i), i));
  }
  if (shape === 'map') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    return Object.entries(value).map(([id, record], i) => make(record, id, i));
  }
  return value === undefined ? [] : [make(value, key, 0)];
}

function shapeFor(key: string, value: any): SectionShape {
  return sectionMeta(key)?.shape || (Array.isArray(value) ? 'array' : value && typeof value === 'object' ? 'single' : 'single');
}

export function buildPortableRows(data: Record<string, any>, onlySection?: string): PortableRow[] {
  const keys = onlySection
    ? [onlySection]
    : [...TRANSFER_SECTIONS.map((s) => s.key), ...Object.keys(data || {}).filter((k) => !SECTION_BY_KEY.has(k) && !k.startsWith('_'))];
  const present: Record<string, SectionShape> = {};
  const rows: PortableRow[] = [];
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(data || {}, key)) continue;
    const value = data[key];
    const shape = shapeFor(key, value);
    present[key] = shape;
    rows.push(...rowsForSection(key, value, shape));
  }
  const manifest = {
    format: TRANSFER_FORMAT,
    version: TRANSFER_VERSION,
    sections: present,
  };
  return [{
    section: '__manifest__', id: '', order: 0, title: 'معلم‌یار', date: '', year: '', payload: safeStringify(manifest),
  }, ...rows];
}

const safeSpreadsheetCell = (value: unknown): string => {
  const s = textOf(value);
  return /^[\s]*[=+@-]/.test(s) ? `'${s}` : s;
};

const csvCell = (value: unknown): string => {
  const s = safeSpreadsheetCell(value);
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function portableRowCells(row: PortableRow[]): string[][] {
  return [
    TRANSFER_HEADERS,
    ...row.map((item) => [item.section, item.id, item.order, item.title, item.date, item.year, item.payload]
      .map((value) => safeSpreadsheetCell(value))),
  ];
}

export function portableRowsToCsv(rows: PortableRow[]): string {
  return `\ufeff${portableRowCells(rows).map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** فایل JSON قابل‌حمل؛ پوشش همهٔ فیلدها و سازگار با پشتیبان‌های قدیمی. */
export function buildTransferJson(data: Record<string, any>, exportedAt = new Date().toISOString()): string {
  return JSON.stringify({ format: TRANSFER_FORMAT, version: TRANSFER_VERSION, exportedAt, data }, null, 2);
}

/** CSV/TSV parser که نقل‌قول، جداکنندهٔ داخل متن، سطر چندخطی، BOM و CRLF را حفظ می‌کند. */
export function delimitedTextToGrid(input: string, delimiter?: string): string[][] {
  const text = String(input ?? '').replace(/^\ufeff/, '');
  const sep = delimiter || detectDelimiter(text);
  const grid: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
      continue;
    }
    if (ch === '"' && cell.length === 0) { quoted = true; continue; }
    if (ch === sep) { row.push(cell); cell = ''; continue; }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim())) grid.push(row);
      row = [];
      continue;
    }
    cell += ch;
  }
  if (quoted) throw new Error('csv-unclosed-quote');
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((v) => v.trim())) grid.push(row);
  }
  return grid;
}

function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] || '';
  const candidates = [',', ';', '\t', '؛'];
  let best = ',';
  let max = -1;
  for (const candidate of candidates) {
    let count = 0;
    let quoted = false;
    for (let i = 0; i < first.length; i++) {
      const ch = first[i];
      if (ch === '"') {
        if (quoted && first[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted && ch === candidate) count++;
    }
    if (count > max) { max = count; best = candidate; }
  }
  return best;
}

const HEADER_INDEX: Record<string, string[]> = {
  section: ['بخش', 'نوع داده', 'دسته', 'section', 'entity', 'نوع'],
  id: ['شناسه', 'کلید', 'id', 'key'],
  order: ['ترتیب', 'اندیس', 'index', 'order', 'ردیف'],
  title: ['عنوان', 'نام', 'title', 'name', 'خلاصه'],
  date: ['تاریخ', 'تاریخ شمسی', 'date', 'datekey', 'dueDate'],
  year: ['سال تحصیلی', 'سال', 'year', 'academicYear'],
  payload: ['داده کامل json', 'داده کامل (json)', 'داده json', 'payload', 'json', 'محتوای کامل'],
};

function findHeaderIndex(header: unknown[], role: keyof typeof HEADER_INDEX): number {
  const aliases = new Set(HEADER_INDEX[role].map(normalizeHeader));
  return header.findIndex((v) => aliases.has(normalizeHeader(v)));
}

function cellText(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString();
  if (value == null) return '';
  return String(value).trim();
}

function findHeaderRow(grid: unknown[][]): number {
  for (let i = 0; i < Math.min(grid.length, 12); i++) {
    const row = grid[i] || [];
    if (findHeaderIndex(row, 'payload') >= 0 && findHeaderIndex(row, 'section') >= 0) return i;
  }
  return -1;
}

function parseJsonCell(value: unknown): any {
  if (typeof value !== 'string') return value;
  const s = value.trim();
  if (!s) return undefined;
  const parsed = JSON.parse(s);
  return stripDangerousKeys(parsed);
}

function sectionShape(key: string, manifestShapes: Record<string, any>): SectionShape {
  const declared = manifestShapes[key];
  if (declared === 'array' || declared === 'map' || declared === 'single') return declared;
  return sectionMeta(key)?.shape || 'array';
}

export function portableTablesToData(tables: PortableTable[]): TransferParseResult | null {
  const warnings: string[] = [];
  const grouped = new Map<string, { id: string; order: number; payload: any }[]>();
  const present = new Set<string>();
  const manifestShapes: Record<string, any> = {};

  for (const table of tables) {
    const grid = (table.grid || []).map((r) => Array.isArray(r) ? r : []);
    if (!grid.length) continue;
    // برگهٔ راهنما در فایل‌های نسخهٔ ۱
    for (const row of grid.slice(0, 20)) {
      if (normalizeHeader(row[0]) === normalizeHeader('قالب') && String(row[1] || '') === TRANSFER_FORMAT) {
        present.add('__manifest__');
      }
      if (normalizeHeader(row[0]) === normalizeHeader('قالب') && String(row[1] || '').includes(TRANSFER_FORMAT)) {
        present.add('__manifest__');
      }
      if (normalizeHeader(row[0]) === normalizeHeader('بخش') && normalizeHeader(row[1]) === normalizeHeader('کلید') && normalizeHeader(row[2]) === normalizeHeader('ساختار')) {
        for (const metaRow of grid.slice(grid.indexOf(row) + 1)) {
          const key = String(metaRow[1] || '').trim();
          const shape = String(metaRow[2] || '').trim();
          if (key) { present.add(key); manifestShapes[key] = shape; }
        }
      }
    }

    const headerRowIndex = findHeaderRow(grid);
    if (headerRowIndex < 0) continue;
    const header = grid[headerRowIndex];
    const sectionIx = findHeaderIndex(header, 'section');
    const idIx = findHeaderIndex(header, 'id');
    const orderIx = findHeaderIndex(header, 'order');
    const payloadIx = findHeaderIndex(header, 'payload');
    const firstSection = table.name && !['راهنما', 'Guide', 'داده‌ها', 'Data'].includes(table.name)
      ? (resolveTransferSection(table.name) || table.name)
      : null;

    for (const row of grid.slice(headerRowIndex + 1)) {
      if (!row || !row.length) continue;
      const rawSection = sectionIx >= 0 ? cellText(row[sectionIx]) : '';
      const key = rawSection === '__manifest__' ? '__manifest__' : (resolveTransferSection(rawSection) || firstSection || rawSection);
      if (!key) continue;
      const rawPayload = row[payloadIx];
      if (key === '__manifest__') {
        try {
          const m = parseJsonCell(rawPayload);
          if (m?.format === TRANSFER_FORMAT && m.sections && typeof m.sections === 'object') {
            Object.assign(manifestShapes, m.sections);
            Object.keys(m.sections).forEach((k) => present.add(k));
            present.add('__manifest__');
          }
        } catch { warnings.push('ردیف شناسنامهٔ فایل قابل خواندن نبود.'); }
        continue;
      }
      if (payloadIx < 0 || rawPayload == null || String(rawPayload).trim() === '') continue;
      let payload: any;
      try { payload = parseJsonCell(rawPayload); }
      catch { warnings.push(`یک ردیف از بخش «${sectionMeta(key)?.label || key}» JSON معتبر نداشت و نادیده گرفته شد.`); continue; }
      const orderText = orderIx >= 0 ? cellText(row[orderIx]) : '';
      const id = idIx >= 0 ? cellText(row[idIx]) : '';
      const entries = grouped.get(key) || [];
      entries.push({ id, order: Number.isFinite(Number(orderText)) ? Number(orderText) : entries.length, payload });
      grouped.set(key, entries);
      present.add(key);
    }

    // برگهٔ خالیِ یک بخش هم یعنی آن بخش در فایل وجود دارد.
    if (firstSection && headerRowIndex >= 0) present.add(firstSection);
  }

  if (!present.size && !grouped.size) return null;
  present.delete('__manifest__');
  const data: Record<string, any> = {};
  for (const key of present) {
    const shape = sectionShape(key, manifestShapes);
    const entries = (grouped.get(key) || []).sort((a, b) => a.order - b.order);
    let value: any;
    if (shape === 'array') value = entries.map((e) => e.payload);
    else if (shape === 'map') {
      value = {};
      entries.forEach((e, i) => { value[e.id || String(i)] = e.payload; });
    } else if (entries.length) value = entries[0].payload;
    else continue;
    const clean = cleanImportedSection(key, value);
    if (clean !== undefined) data[key] = clean;
  }
  return { data, sections: [...present], warnings, full: false };
}

function stableValue(value: any): any {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, any> = {};
  Object.keys(value).filter((k) => !['year', 'academicYear', 'academicYears'].includes(k)).sort().forEach((k) => {
    if (k === 'id') return;
    out[k] = stableValue(value[k]);
  });
  return out;
}

function stableString(value: any): string {
  return safeStringify(stableValue(value));
}

function hashString(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function normalizedName(value: unknown): string {
  return normalizeHeader(value).replace(/[0-9\u06f0-\u06f9\u0660-\u0669]/g, '');
}

function mergeArray<T = any>(existing: T[], incoming: T[], section: string): { value: T[]; added: number; updated: number; skipped: number } {
  const out = (existing || []).map((x) => x);
  const indexById = new Map<string, number>();
  const indexBySig = new Map<string, number>();
  out.forEach((item: any, index) => {
    if (item && typeof item === 'object' && item.id != null && String(item.id)) indexById.set(String(item.id), index);
    const sig = stableString(item);
    if (sig) indexBySig.set(sig, index);
  });
  let added = 0, updated = 0, skipped = 0;
  for (const raw of incoming || []) {
    const item: any = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : raw;
    const id = item && typeof item === 'object' ? String(item.id || '') : '';
    const sig = stableString(item);
    const matched = id ? indexById.get(id) : indexBySig.get(sig);
    if (matched == null) {
      if (item && typeof item === 'object' && !Array.isArray(item) && !item.id) item.id = `${section}-import-${hashString(sig)}`;
      const nextIndex = out.length;
      out.push(item);
      if (item && typeof item === 'object' && item.id) indexById.set(String(item.id), nextIndex);
      indexBySig.set(sig, nextIndex);
      added++;
      continue;
    }
    const previous: any = out[matched];
    if (section === 'classes' && previous && item && typeof previous === 'object' && typeof item === 'object') {
      const students = mergeArray(previous.students || [], item.students || [], 'students').value;
      const merged = { ...previous, ...item, students };
      if (stableString(previous) === stableString(merged)) skipped++;
      else { out[matched] = merged; updated++; }
      continue;
    }
    if (section === 'meetings' && previous && item && typeof previous === 'object' && typeof item === 'object') {
      const merged: any = { ...previous, ...item };
      if (Array.isArray(previous.audioNotes) || Array.isArray(item.audioNotes)) {
        merged.audioNotes = mergeArray(previous.audioNotes || [], item.audioNotes || [], 'audioNotes').value;
      }
      if (stableString(previous) === stableString(merged)) skipped++;
      else { out[matched] = merged; updated++; }
      continue;
    }
    if (previous && item && typeof previous === 'object' && typeof item === 'object' && !Array.isArray(previous) && !Array.isArray(item)) {
      const merged = { ...previous, ...item };
      if (stableString(previous) === stableString(merged)) skipped++;
      else { out[matched] = merged; updated++; }
    } else if (stableString(previous) === sig) skipped++;
    else { out[matched] = item; updated++; }
  }
  return { value: out, added, updated, skipped };
}

function mergeMaps(existing: any, incoming: any): any {
  const out: Record<string, any> = existing && typeof existing === 'object' && !Array.isArray(existing) ? { ...existing } : {};
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return out;
  for (const [key, value] of Object.entries(incoming)) {
    const old = out[key];
    if (old && value && typeof old === 'object' && typeof value === 'object' && !Array.isArray(old) && !Array.isArray(value)) {
      // حضور و غیاب سه‌لایه است: روز ← کلاس ← دانش‌آموز؛ ادغام باید تا عمق آخر ادامه یابد.
      out[key] = mergeMaps(old, value);
    } else out[key] = value;
  }
  return out;
}

export type MergeResult = { data: Record<string, any>; added: number; updated: number; skipped: number; ignoredSections: string[] };

/**
 * Safe partial merge. It never filters by school year: imported entries from any
 * year are kept, while year metadata is excluded from duplicate detection.
 */
export function mergeImportedData(existing: Record<string, any>, incoming: Record<string, any>): MergeResult {
  const data: Record<string, any> = { ...(existing || {}) };
  let added = 0, updated = 0, skipped = 0;
  const ignoredSections: string[] = [];
  for (const [key, value] of Object.entries(incoming || {})) {
    if (key.startsWith('_') || ['academicYear', 'academicYears', 'sampleIds', 'transferMedia'].includes(key)) {
      ignoredSections.push(key);
      continue;
    }
    const shape = shapeFor(key, value);
    if (shape === 'array' && Array.isArray(value)) {
      const result = mergeArray(Array.isArray(data[key]) ? data[key] : [], value, key);
      data[key] = result.value;
      added += result.added; updated += result.updated; skipped += result.skipped;
    } else if (shape === 'map') {
      data[key] = mergeMaps(data[key], value);
      if (JSON.stringify(data[key]) === JSON.stringify(existing?.[key] ?? {})) skipped++;
      else updated++;
    } else if (key === 'calendarSettings' || key === 'profile') {
      data[key] = { ...(data[key] || {}), ...(value || {}) };
      if (JSON.stringify(data[key]) === JSON.stringify(existing?.[key] || {})) skipped++;
      else updated++;
    } else {
      data[key] = value;
      if (JSON.stringify(data[key]) === JSON.stringify(existing?.[key])) skipped++;
      else updated++;
    }
  }
  return { data, added, updated, skipped, ignoredSections };
}

export function countImportedRecords(data: Record<string, any>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (key.startsWith('_') || ['academicYear', 'academicYears', 'sampleIds', 'transferMedia'].includes(key)) continue;
    const shape = shapeFor(key, value);
    const count = shape === 'array' ? (Array.isArray(value) ? value.length : 0)
      : shape === 'map' ? (value && typeof value === 'object' ? Object.keys(value).length : 0)
        : value == null ? 0 : 1;
    if (count) out[key] = count;
  }
  return out;
}

function isRecord(value: any): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cleanImportedSection(key: string, value: any): any {
  if (key === 'teacherSchedulePeriods') {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(8, Math.max(1, Math.floor(n))) : undefined;
  }
  if (key === 'teacherSchedule') {
    if (!Array.isArray(value)) return undefined;
    const text = (v: any) => typeof v === 'string' ? v.trim().slice(0, 240) : '';
    const assignment = (raw: any) => {
      const source = isRecord(raw) ? raw : {};
      const classId = text(source.classId);
      return {
        school: text(source.school),
        className: text(source.className),
        ...(classId ? { classId } : {}),
        subject: text(source.subject),
        teacher: text(source.teacher),
      };
    };
    return value.filter(isRecord).map((cell: any, index: number) => {
      const day = Number(cell.day);
      const period = Number(cell.period);
      if (!Number.isInteger(day) || day < 0 || day > 5 || !Number.isInteger(period) || period < 1 || period > 8) return null;
      const first = assignment(cell.first);
      const second = assignment(cell.second);
      const hasSecond = Object.values(second).some((v) => String(v || '').trim());
      const split = cell.split === true || cell.split === 'true' || hasSecond;
      const id = text(cell.id) || `teacher-schedule-import-${hashString(stableString({ ...cell, index }))}`;
      return {
        id, day, period, year: text(cell.year), split, first,
        ...(split ? { second } : {}),
      };
    }).filter(Boolean);
  }
  if (key === 'academicYears') return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : undefined;
  if (key === 'academicYear') return typeof value === 'string' ? value : undefined;
  if (key === 'moduleOrder') return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : undefined;
  if (key === 'homeQuick') return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : undefined;
  if (key === 'hiddenLibraryIds') return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : undefined;
  if (key === 'calendarSettings' || key === 'sampleIds') return isRecord(value) ? value : undefined;
  if (key === 'profile') {
    if (!isRecord(value)) return undefined;
    return { ...value, ...(value.schools !== undefined ? { schools: Array.isArray(value.schools) ? value.schools.filter((v: any) => typeof v === 'string') : [] } : {}) };
  }
  if (key === 'classes') {
    if (!Array.isArray(value)) return undefined;
    return value.filter((c) => isRecord(c) && typeof c.name === 'string' && c.name.trim()).map((c) => ({
      ...c,
      id: c.id == null ? undefined : String(c.id),
      students: (Array.isArray(c.students) ? c.students : []).filter((s: any) => isRecord(s) && typeof s.name === 'string' && s.name.trim()).map((s: any) => ({
        ...s,
        id: s.id == null ? undefined : String(s.id),
        ...(s.records !== undefined ? { records: Array.isArray(s.records) ? s.records.filter(isRecord) : [] } : {}),
        ...(s.notes !== undefined ? { notes: Array.isArray(s.notes) ? s.notes.filter(isRecord) : [] } : {}),
        ...(s.flags !== undefined ? { flags: isRecord(s.flags) ? s.flags : {} } : {}),
      })),
    }));
  }
  if (key === 'attendance') {
    if (!isRecord(value)) return undefined;
    const out: Record<string, any> = {};
    for (const [date, classes] of Object.entries(value)) {
      if (!isRecord(classes)) continue;
      const cleanDay: Record<string, any> = {};
      for (const [classId, students] of Object.entries(classes)) {
        if (!isRecord(students)) continue;
        const cleanStudents: Record<string, string> = {};
        for (const [studentId, status] of Object.entries(students)) {
          if (['present', 'absent', 'late', 'excused', 'unexcused'].includes(String(status))) cleanStudents[studentId] = String(status);
        }
        if (Object.keys(cleanStudents).length) cleanDay[classId] = cleanStudents;
      }
      if (Object.keys(cleanDay).length) out[date] = cleanDay;
    }
    return out;
  }
  if (key === 'meetings') {
    if (!Array.isArray(value)) return undefined;
    return value.filter(isRecord).map((meeting) => ({
      ...meeting,
      ...(meeting.audioNotes !== undefined ? { audioNotes: Array.isArray(meeting.audioNotes) ? meeting.audioNotes.filter(isRecord) : [] } : {}),
    }));
  }
  if (key === 'documents') {
    if (!Array.isArray(value)) return undefined;
    return value.filter(isRecord).map((document) => ({
      ...document,
      sections: Array.isArray(document.sections) ? document.sections.filter(isRecord) : [],
    }));
  }
  if (key === 'questions') {
    if (!Array.isArray(value)) return undefined;
    return value.filter(isRecord).map((question) => ({
      ...question,
      ...(question.options !== undefined ? { options: Array.isArray(question.options) ? question.options.filter((option: any) => typeof option === 'string') : [] } : {}),
    }));
  }
  if (key === 'teacherExams') {
    if (!Array.isArray(value)) return undefined;
    return value.filter(isRecord).map((exam) => ({
      ...exam,
      questionIds: Array.isArray(exam.questionIds) ? exam.questionIds.filter((id: any) => typeof id === 'string') : [],
    }));
  }
  if (key === 'homework') {
    if (!Array.isArray(value)) return undefined;
    return value.filter(isRecord).map((homework) => ({
      ...homework,
      ...(homework.deliveredIds !== undefined ? { deliveredIds: Array.isArray(homework.deliveredIds) ? homework.deliveredIds.filter((id: any) => typeof id === 'string') : [] } : {}),
    }));
  }
  if (!sectionMeta(key)) return value;
  const shape = sectionMeta(key)!.shape;
  if (shape === 'array') return Array.isArray(value) ? value.filter(isRecord) : undefined;
  if (shape === 'map') return isRecord(value) ? value : undefined;
  if (shape === 'single') return value;
  return value;
}

export function parseTransferJson(text: string): TransferParseResult {
  const rawText = String(text || '').replace(/^\ufeff/, '');
  if (rawText.length > 20 * 1024 * 1024) throw new Error('file-too-large');
  let parsed: any;
  try { parsed = JSON.parse(rawText); }
  catch { throw new Error('json-invalid'); }
  parsed = stripDangerousKeys(parsed);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('json-invalid');
  const source = parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data) ? parsed.data : parsed;
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(source)) {
    if (['_app', '_savedAt', '_checksum', '_version', 'checksum', 'format', 'exportedAt'].includes(key)) continue;
    if (key === 'data' && source === parsed) continue;
    const normalized = cleanImportedSection(key, value);
    if (normalized === undefined) continue;
    clean[key] = normalized;
  }
  const known = Object.keys(clean).filter((k) => sectionMeta(k));
  if (!known.length) throw new Error('json-not-moallemyar-data');
  const full = Array.isArray(clean.classes) && clean.attendance && typeof clean.attendance === 'object';
  return { data: clean, sections: Object.keys(clean), warnings: [], full };
}

/** Date keys stay untouched here: Persian/Jalali content from old years is not filtered. */
export function isPortableFormatMarker(value: unknown): boolean {
  try { return JSON.parse(String(value || '')).format === TRANSFER_FORMAT; }
  catch { return false; }
}

const FIELD_ALIASES: Record<string, Record<string, string[]>> = {
  attendance: {
    dateKey: ['تاریخ', 'تاریخ شمسی', 'datekey', 'date'], classId: ['شناسه کلاس', 'classid'], className: ['کلاس', 'نام کلاس', 'classname'], studentId: ['شناسه دانش آموز', 'studentid'], student: ['نام دانش آموز', 'دانش آموز', 'student'], status: ['وضعیت حضور', 'وضعیت', 'status'],
  },
  classes: {
    id: ['شناسه کلاس', 'شناسه', 'id'], name: ['نام کلاس', 'کلاس', 'نام', 'class', 'classname'], grade: ['پایه', 'مقطع', 'grade'], students: ['دانش آموزان', 'فهرست دانش آموزان', 'نام دانش آموز', 'دانش آموز', 'studentname', 'students'],
  },
  schedule: {
    id: ['شناسه', 'id'], day: ['روز', 'نام روز', 'day'], period: ['زنگ', 'شماره زنگ', 'period'], subject: ['درس', 'subject'], className: ['کلاس', 'نام کلاس', 'classname'], classId: ['شناسه کلاس', 'classid'], room: ['کلاس درس', 'اتاق', 'room'], teacher: ['دبیر', 'معلم', 'teacher'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  teacherSchedule: {
    id: ['شناسه', 'id'], day: ['روز', 'نام روز', 'day'], period: ['زنگ', 'شماره زنگ', 'period'], year: ['سال تحصیلی', 'سال', 'year'], split: ['تقسیم', 'دو بخش', 'split'],
    school: ['مدرسه', 'نام مدرسه', 'school'], className: ['کلاس', 'نام کلاس', 'classname'], classId: ['شناسه کلاس', 'classid'], subject: ['درس', 'subject'], teacher: ['دبیر', 'معلم', 'teacher'],
    secondSchool: ['مدرسه بخش دوم', 'second school'], secondClassName: ['کلاس بخش دوم', 'second class'], secondSubject: ['درس بخش دوم', 'second subject'], secondTeacher: ['دبیر بخش دوم', 'second teacher'],
  },
  exams: {
    id: ['شناسه', 'id'], subject: ['درس', 'subject'], className: ['کلاس', 'نام کلاس', 'classname'], date: ['تاریخ', 'تاریخ آزمون', 'date'], time: ['ساعت', 'time'], type: ['نوع', 'نوع آزمون', 'type'], done: ['انجام شد', 'انجام شده', 'done'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  meetings: {
    id: ['شناسه', 'id'], parent: ['نام ولی', 'ولی', 'parent'], student: ['نام دانش آموز', 'دانش آموز', 'student'], className: ['کلاس', 'نام کلاس', 'classname'], scope: ['محدوده', 'scope'], date: ['تاریخ', 'date'], time: ['ساعت', 'time'], topic: ['موضوع', 'عنوان', 'topic'], done: ['انجام شد', 'انجام شده', 'done'], notes: ['یادداشت', 'شرح', 'notes'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  events: {
    id: ['شناسه', 'id'], dateKey: ['تاریخ', 'تاریخ شمسی', 'datekey', 'date'], title: ['عنوان', 'رویداد', 'title'], type: ['نوع', 'type'], time: ['ساعت', 'time'],
  },
  sms: { id: ['شناسه', 'id'], title: ['عنوان', 'title'], body: ['متن', 'متن پیام', 'body', 'message'] },
  documents: { id: ['شناسه', 'id'], title: ['عنوان', 'title'], category: ['دسته', 'دسته بندی', 'category'], updated: ['تاریخ به روزرسانی', 'تاریخ', 'updated'], summary: ['خلاصه', 'شرح', 'summary'], url: ['پیوند', 'نشانی', 'url'], sections: ['بخش ها', 'متن کامل', 'sections'] },
  plans: {
    id: ['شناسه', 'id'], title: ['عنوان کار', 'عنوان', 'کار', 'title'], note: ['یادداشت', 'شرح', 'note'], priority: ['اولویت', 'priority'], status: ['وضعیت', 'status'], startDate: ['تاریخ شروع', 'شروع', 'startdate'], dueDate: ['مهلت', 'تاریخ اجرا', 'تاریخ پایان', 'duedate'], assigneeId: ['شناسه مسئول', 'assigneeid'], assigneeName: ['مسئول', 'assignee'], rating: ['ارزیابی', 'امتیاز', 'rating'], evalNote: ['یادداشت ارزیابی', 'شرح ارزیابی', 'evalnote'], createdAt: ['زمان ایجاد', 'createdat'], doneAt: ['زمان انجام', 'doneat'],
  },
  grades: {
    id: ['شناسه', 'id'], studentId: ['شناسه دانش آموز', 'studentid'], classId: ['شناسه کلاس', 'classid'], subject: ['درس', 'subject'], kind: ['نوع ارزشیابی', 'نوع', 'kind'], value: ['نمره', 'ارزشیابی', 'value'], dateKey: ['تاریخ', 'تاریخ شمسی', 'datekey', 'date'], note: ['یادداشت', 'شرح', 'note'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  homework: {
    id: ['شناسه', 'id'], classId: ['شناسه کلاس', 'classid'], className: ['کلاس', 'نام کلاس', 'classname'], subject: ['درس', 'subject'], title: ['عنوان تکلیف', 'عنوان', 'title'], description: ['توضیحات', 'شرح', 'description'], dueDate: ['مهلت', 'مهلت تحویل', 'تاریخ', 'duedate'], deliveredIds: ['شناسه های تحویل', 'تحویل داده اند', 'deliveredids'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  portfolio: {
    id: ['شناسه', 'id'], category: ['دسته', 'دسته بندی', 'category'], title: ['عنوان', 'title'], dateKey: ['تاریخ', 'datekey', 'date'], note: ['یادداشت', 'شرح', 'note'], fileName: ['نام فایل', 'فایل', 'filename'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  lessonPlans: {
    id: ['شناسه', 'id'], grade: ['پایه', 'مقطع', 'grade'], subject: ['درس', 'subject'], topic: ['موضوع', 'فصل', 'topic'], kind: ['نوع طرح', 'نوع', 'kind'], body: ['متن طرح درس', 'متن', 'محتوا', 'body', 'content'], dateKey: ['تاریخ', 'تاریخ شمسی', 'datekey', 'date'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  questions: {
    id: ['شناسه', 'id'], grade: ['پایه', 'مقطع', 'grade'], subject: ['درس', 'subject'], chapter: ['فصل', 'موضوع', 'chapter'], type: ['نوع سؤال', 'نوع', 'type'], text: ['متن سؤال', 'سؤال', 'متن', 'text', 'question'], options: ['گزینه ها', 'گزینه ها json', 'options'], answer: ['پاسخ', 'پاسخ کلیدی', 'answer'], difficulty: ['دشواری', 'سطح دشواری', 'difficulty'], score: ['بارم', 'نمره', 'score'], year: ['سال تحصیلی', 'سال', 'year'],
  },
  teacherExams: {
    id: ['شناسه', 'id'], title: ['عنوان آزمون', 'عنوان', 'title'], grade: ['پایه', 'مقطع', 'grade'], subject: ['درس', 'subject'], chapter: ['فصل', 'موضوع', 'chapter'], classId: ['شناسه کلاس', 'classid'], dateKey: ['تاریخ', 'تاریخ آزمون', 'datekey', 'date'], durationMin: ['مدت دقیقه', 'مدت آزمون', 'زمان', 'durationmin'], questionIds: ['شناسه سوال ها', 'شناسه سؤال ها', 'questionids'], year: ['سال تحصیلی', 'سال', 'year'],
  },
};

function fieldIndex(headers: unknown[], aliases: string[]): number {
  const wanted = new Set(aliases.map(normalizeHeader));
  return headers.findIndex((h) => wanted.has(normalizeHeader(h)));
}

function inferExternalSection(grid: unknown[][], hint?: string | null): { section: string | null; headerIndex: number } {
  const explicit = resolveTransferSection(hint);
  let best: { section: string | null; headerIndex: number; score: number } = { section: explicit, headerIndex: -1, score: 0 };
  for (let i = 0; i < Math.min(grid.length, 10); i++) {
    const header = grid[i] || [];
    const declared = grid.slice(0, i).find((r) => normalizeHeader(r?.[0]) === normalizeHeader('نوع داده'));
    const declaredSection = declared ? resolveTransferSection(declared[1]) : null;
    const candidates = explicit ? [explicit] : declaredSection ? [declaredSection] : Object.keys(FIELD_ALIASES);
    for (const section of candidates) {
      const specs = FIELD_ALIASES[section];
      if (!specs) continue;
      const hits = Object.values(specs).filter((aliases) => fieldIndex(header, aliases) >= 0).length;
      const required = section === 'attendance' ? 3 : section === 'classes' ? 2 : 2;
      if (hits >= required && hits > best.score) best = { section, headerIndex: i, score: hits };
    }
  }
  return { section: best.section, headerIndex: best.headerIndex };
}

function asciiDigits(value: unknown): string {
  return toEn(String(value ?? '')).replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function dateToJalali(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return jalaliKey(...toJalali(value.getFullYear(), value.getMonth() + 1, value.getDate()));
  }
  const raw = asciiDigits(value).trim();
  if (!raw) return '';
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial >= 15000 && serial <= 100000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000));
      return jalaliKey(...toJalali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()));
    }
  }
  const m = raw.match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[T\s].*)?$/);
  if (!m) return raw;
  let y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  // ISO ترتیب سال-ماه-روز؛ فایل‌های فارسی روز/ماه/سال‌اند؛ قالب آمریکایی ماه/روز/سال هم تشخیص داده می‌شود.
  if (y < 1000) {
    const first = y, second = mo, year = d;
    y = year;
    if (first > 12 && second <= 12) { mo = second; d = first; }
    else if (second > 12 && first <= 12) { mo = first; d = second; }
    else { mo = second; d = first; }
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return raw;
  if (y >= 1700) return jalaliKey(...toJalali(y, mo, d));
  if (y >= 1200 && y <= 1600) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return raw;
}

function parseArrayCell(value: unknown): any[] {
  const raw = String(value ?? '').trim();
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) return parsed; } catch {}
  }
  return raw.split(/[\r\n|؛;،,]+/).map((s) => s.trim()).filter(Boolean);
}

function truthyCell(value: unknown): boolean {
  const v = normalizeHeader(value);
  return ['true', '1', 'yes', 'بله', 'انجامشد', 'انجامشده', 'تکمیل', 'کامل'].includes(v);
}

function normalizePriority(value: unknown): string {
  const v = normalizeHeader(value);
  if (['high', 'زیاد', 'بالا', 'فوری'].includes(v)) return 'high';
  if (['low', 'کم', 'پایین'].includes(v)) return 'low';
  return 'medium';
}

function normalizeStatus(value: unknown): string {
  const v = normalizeHeader(value);
  if (['doing', 'درحالاستخدام', 'درحالاجرا', 'درحالانجام'].includes(v)) return 'doing';
  if (['done', 'انجامشده', 'کامل', 'تکمیلشده'].includes(v)) return 'done';
  return 'todo';
}

function readFields(section: string, headers: unknown[], row: unknown[]): Record<string, any> {
  const specs = FIELD_ALIASES[section] || {};
  const out: Record<string, any> = {};
  for (const [key, aliases] of Object.entries(specs)) {
    const i = fieldIndex(headers, aliases);
    if (i < 0) continue;
    const value = row[i];
    if (value == null || String(value).trim() === '') continue;
    if (['date', 'dateKey', 'dueDate', 'startDate', 'updated'].includes(key)) out[key] = dateToJalali(value);
    else if (['options', 'questionIds', 'deliveredIds', 'sections', 'students'].includes(key)) out[key] = parseArrayCell(value);
    else if (['done', 'split'].includes(key)) out[key] = truthyCell(value);
    else if (key === 'priority') out[key] = normalizePriority(value);
    else if (key === 'status' && section === 'plans') out[key] = normalizeStatus(value);
    else if (['score', 'durationMin', 'period', 'day', 'rating', 'createdAt', 'doneAt'].includes(key)) {
      const numeric = asciiDigits(value).replace(/[^\d.+-]/g, '');
      const n = numeric ? Number(numeric) : Number.NaN;
      out[key] = Number.isFinite(n) ? n : value;
    } else out[key] = typeof value === 'string' ? value.trim() : value;
  }
  return out;
}

function externalRecord(section: string, headers: unknown[], row: unknown[], index: number): any | null {
  const v = readFields(section, headers, row);
  if (section === 'classes') {
    const name = v.name || v.className;
    if (!name) return null;
    const studentsValue = v.students || [];
    const students = studentsValue.map((s: any, i: number) => {
      if (typeof s === 'object' && s) return { ...s, id: String(s.id || `student-import-${hashString(stableString(s))}`) };
      const studentName = String(s).trim();
      return { id: `student-import-${hashString(normalizedName(studentName))}`, name: studentName };
    });
    const record: any = { id: v.id || `class-import-${hashString(normalizedName(`${name}|${v.grade || ''}`))}`, name, students };
    if (v.grade) record.grade = v.grade;
    return record;
  }
  if (section === 'lessonPlans') {
    if (!v.body && !v.topic) return null;
    return { id: v.id || `lesson-import-${hashString(stableString(v))}`, grade: v.grade || '', subject: v.subject || '', topic: v.topic || '', kind: v.kind || 'روزانه', body: v.body || '', dateKey: v.dateKey || '', year: v.year };
  }
  if (section === 'questions') {
    if (!v.text) return null;
    return { id: v.id || `question-import-${hashString(stableString(v))}`, grade: v.grade || '', subject: v.subject || '', chapter: v.chapter || '', type: v.type || 'تشریحی', text: v.text, options: v.options || [], answer: v.answer || '', difficulty: v.difficulty || 'متوسط', score: v.score ?? 1, year: v.year };
  }
  if (section === 'teacherExams') {
    if (!v.title) return null;
    return { id: v.id || `teacher-exam-import-${hashString(stableString(v))}`, title: v.title, grade: v.grade || '', subject: v.subject || '', chapter: v.chapter || '', classId: v.classId, dateKey: v.dateKey || '', durationMin: v.durationMin, questionIds: v.questionIds || [], year: v.year };
  }
  if (section === 'homework') {
    if (!v.title) return null;
    return { id: v.id || `homework-import-${hashString(stableString(v))}`, classId: v.classId || '', subject: v.subject || '', title: v.title, description: v.description || '', dueDate: v.dueDate || '', deliveredIds: v.deliveredIds || [], year: v.year, ...(v.className ? { className: v.className } : {}) };
  }
  if (section === 'plans') {
    if (!v.title) return null;
    return { id: v.id || `plan-import-${hashString(stableString(v))}`, title: v.title, note: v.note || '', priority: v.priority || 'medium', status: v.status || 'todo', startDate: v.startDate, dueDate: v.dueDate, assigneeId: v.assigneeId, assigneeName: v.assigneeName, rating: v.rating, evalNote: v.evalNote, createdAt: v.createdAt, doneAt: v.doneAt };
  }
  if (section === 'events') {
    if (!v.title || !v.dateKey) return null;
    const type = ['event', 'holiday', 'alarm'].includes(v.type) ? v.type : 'event';
    return { id: v.id || `event-import-${hashString(stableString(v))}`, dateKey: v.dateKey, title: v.title, type, time: v.time };
  }
  if (section === 'exams') {
    if (!v.subject && !v.date) return null;
    return { id: v.id || `exam-import-${hashString(stableString(v))}`, subject: v.subject || '', className: v.className || '', date: v.date || '', time: v.time || '', type: v.type || 'آزمون', done: !!v.done, year: v.year };
  }
  if (section === 'meetings') {
    if (!v.student && !v.parent && !v.topic) return null;
    const scope = v.scope === 'class' ? 'class' : 'student';
    return { id: v.id || `meeting-import-${hashString(stableString(v))}`, parent: v.parent || '', student: v.student || '', className: v.className || '', year: v.year, scope, date: v.date || '', time: v.time || '', topic: v.topic || '', done: !!v.done, notes: v.notes || '' };
  }
  if (section === 'sms') {
    if (!v.title && !v.body) return null;
    return { id: v.id || `sms-import-${hashString(stableString(v))}`, title: v.title || '', body: v.body || '' };
  }
  if (section === 'documents') {
    if (!v.title && !v.summary) return null;
    return { id: v.id || `document-import-${hashString(stableString(v))}`, title: v.title || '', category: v.category || 'عمومی', updated: v.updated || '', summary: v.summary || '', url: v.url || '', sections: Array.isArray(v.sections) ? v.sections : [] };
  }
  if (section === 'portfolio') {
    if (!v.title) return null;
    return { id: v.id || `portfolio-import-${hashString(stableString(v))}`, category: v.category || 'تولید محتوا', title: v.title, dateKey: v.dateKey, note: v.note, fileName: v.fileName, year: v.year };
  }
  if (section === 'grades') {
    if (!v.studentId && !v.value) return null;
    return { id: v.id || `grade-import-${hashString(stableString(v))}`, studentId: v.studentId || '', classId: v.classId || '', subject: v.subject || '', kind: v.kind || 'numeric', value: String(v.value || ''), dateKey: v.dateKey || '', note: v.note, year: v.year };
  }
  if (section === 'teacherSchedule') {
    const dayNames: Record<string, number> = { شنبه: 0, یکشنبه: 1, دوشنبه: 2, سهشنبه: 3, چهارشنبه: 4, پنجشنبه: 5 };
    const dayRaw = String(v.day ?? '').trim();
    const dayDigits = asciiDigits(dayRaw);
    const day = dayDigits && Number.isFinite(Number(dayDigits)) ? Number(dayDigits) : dayNames[dayRaw.replace(/\u200c/g, '')] ?? 0;
    const first = { school: v.school || '', className: v.className || '', classId: v.classId || undefined, subject: v.subject || '', teacher: v.teacher || '' };
    const second = { school: v.secondSchool || '', className: v.secondClassName || '', subject: v.secondSubject || '', teacher: v.secondTeacher || '' };
    const hasSecond = Object.values(second).some((x) => String(x || '').trim());
    if (!Object.values(first).some((x) => String(x || '').trim()) && !hasSecond) return null;
    return {
      id: v.id || `teacher-schedule-import-${hashString(stableString(v))}`,
      day: Math.min(5, Math.max(0, day)), period: Math.min(8, Math.max(1, Number(v.period) || 1)),
      year: v.year || '', split: !!v.split || hasSecond, first,
      ...(v.split || hasSecond ? { second } : {}),
    };
  }
  if (section === 'schedule') {
    if (!v.subject && !v.className) return null;
    const dayNames: Record<string, number> = { شنبه: 0, یکشنبه: 1, دوشنبه: 2, سهشنبه: 3, چهارشنبه: 4, پنجشنبه: 5 };
    const dayRaw = String(v.day ?? '').trim();
    const dayDigits = asciiDigits(dayRaw);
    const day = dayDigits && Number.isFinite(Number(dayDigits)) ? Number(dayDigits) : dayNames[dayRaw.replace(/\u200c/g, '')] ?? 0;
    return { id: v.id || `schedule-import-${hashString(stableString(v))}`, day, period: v.period || 1, subject: v.subject || '', className: v.className || '', classId: v.classId, room: v.room || '', teacher: v.teacher, year: v.year || '' };
  }
  return null;
}

/** Import a human-authored CSV or a spreadsheet sheet named for one data section. */
export function parseExternalTables(tables: PortableTable[], sectionHint?: string | null): TransferParseResult | null {
  const data: Record<string, any> = {};
  const warnings: string[] = [];
  const sections: string[] = [];
  for (const table of tables) {
    const grid = table.grid || [];
    const hint = resolveTransferSection(table.name) || resolveTransferSection(sectionHint);
    const inferred = inferExternalSection(grid, hint);
    const section = hint || inferred.section;
    if (!section || !FIELD_ALIASES[section]) continue;
    let headerIndex = inferred.headerIndex;
    let header: unknown[] = headerIndex >= 0 ? grid[headerIndex] || [] : [];
    if (headerIndex < 0) {
      for (let i = 0; i < Math.min(grid.length, 10); i++) {
        const candidate = grid[i] || [];
        const hits = Object.values(FIELD_ALIASES[section]).filter((aliases) => fieldIndex(candidate, aliases) >= 0).length;
        if (hits >= 2) { headerIndex = i; header = candidate; break; }
      }
    }
    if (headerIndex < 0) continue;
    const records = grid.slice(headerIndex + 1).filter((row) => row.some((v) => String(v ?? '').trim()));
    if (!records.length) { data[section] = data[section] || (sectionMeta(section)?.shape === 'map' ? {} : []); sections.push(section); continue; }

    if (section === 'attendance') {
      const dateIx = fieldIndex(header, FIELD_ALIASES.attendance.dateKey);
      const classIx = fieldIndex(header, FIELD_ALIASES.attendance.classId);
      const studentIx = fieldIndex(header, [...FIELD_ALIASES.attendance.studentId, ...FIELD_ALIASES.attendance.student]);
      const statusIx = fieldIndex(header, FIELD_ALIASES.attendance.status);
      const classNameIx = fieldIndex(header, FIELD_ALIASES.attendance.className);
      for (const row of records) {
        const date = dateToJalali(dateIx >= 0 ? row[dateIx] : '');
        const classKey = cellText(classIx >= 0 ? row[classIx] : classNameIx >= 0 ? row[classNameIx] : '');
        const studentKey = cellText(row[studentIx]);
        const statusRaw = normalizeHeader(row[statusIx]);
        const status = ({
          حاضر: 'present', present: 'present', غایب: 'absent', absent: 'absent', تأخیر: 'late', تاخیر: 'late', late: 'late',
          غیابموجه: 'excused', غیبتموجه: 'excused', excused: 'excused', غیابغیرموجه: 'unexcused', غیبتغیرموجه: 'unexcused', unexcused: 'unexcused',
        } as Record<string, string>)[statusRaw];
        if (!date || !classKey || !studentKey || !status) continue;
        data.attendance ||= {};
        data.attendance[date] ||= {};
        data.attendance[date][classKey] ||= {};
        data.attendance[date][classKey][studentKey] = status;
      }
      sections.push(section);
      continue;
    }

    if (section === 'classes') {
      // فهرست دانش‌آموزان معمولاً یک ردیف برای هر دانش‌آموز دارد؛ کلاس‌ها را بر اساس نام/شناسه گروه می‌کنیم.
      const classIx = fieldIndex(header, ['نام کلاس', 'class', 'classname', 'کلاس']);
      const studentIx = fieldIndex(header, ['نام دانش آموز', 'نام و نام خانوادگی', 'studentname', 'student', 'دانش آموز']);
      if (classIx >= 0 && studentIx >= 0 && classIx !== studentIx) {
        const grouped: Record<string, any> = {};
        const gradeIx = fieldIndex(header, FIELD_ALIASES.classes.grade);
        const classIdIx = fieldIndex(header, ['شناسه کلاس', 'classid']);
        const fatherIx = fieldIndex(header, ['نام پدر', 'father', 'fathername']);
        const phoneIx = fieldIndex(header, ['تلفن همراه', 'شماره همراه', 'موبایل', 'phone', 'mobile']);
        const nationalIx = fieldIndex(header, ['کد ملی', 'شناسه ملی', 'nationalid', 'nid']);
        const studentIdIx = fieldIndex(header, ['شناسه دانش آموز', 'شناسه دانش‌آموز', 'studentid']);
        records.forEach((row) => {
          const className = cellText(row[classIx]);
          const studentName = cellText(row[studentIx]);
          if (!className) return;
          const grade = gradeIx >= 0 ? cellText(row[gradeIx]) : '';
          const explicitClassId = classIdIx >= 0 ? cellText(row[classIdIx]) : '';
          const groupKey = normalizeHeader(`${explicitClassId || className}|${grade}`);
          const record = grouped[groupKey] ||= {
            id: explicitClassId || `class-import-${hashString(groupKey)}`, name: className, grade, students: [],
          };
          if (!studentName) return;
          const nationalId = nationalIx >= 0 ? cellText(row[nationalIx]) : '';
          const studentId = studentIdIx >= 0 ? cellText(row[studentIdIx]) : '';
          const fatherName = fatherIx >= 0 ? cellText(row[fatherIx]) : '';
          const parentPhone = phoneIx >= 0 ? cellText(row[phoneIx]) : '';
          const identity = studentId || nationalId || `${studentName}|${fatherName}|${className}`;
          const student: Record<string, any> = {
            id: studentId || `student-import-${hashString(normalizeHeader(identity))}`,
            name: studentName,
          };
          if (fatherName) student.fatherName = fatherName;
          if (parentPhone) student.parentPhone = parentPhone;
          if (nationalId) student.nationalId = nationalId;
          if (!record.students.some((s: any) => s.id === student.id)) record.students.push(student);
        });
        const groupedRows = Object.values(grouped);
        if (!groupedRows.length) { warnings.push(`از برگهٔ «${table.name || sectionMeta(section)?.label}» کلاس قابل‌استفاده‌ای پیدا نشد.`); continue; }
        data.classes = [...(data.classes || []), ...groupedRows];
        sections.push(section);
        continue;
      }
    }

    const parsed = records.map((row, i) => externalRecord(section, header, row, i)).filter(Boolean);
    if (!parsed.length) { warnings.push(`از برگهٔ «${table.name || sectionMeta(section)?.label}» رکورد قابل‌استفاده‌ای پیدا نشد.`); continue; }
    data[section] = sectionMeta(section)?.shape === 'map'
      ? mergeMaps(data[section], Object.fromEntries(parsed.map((item: any, i) => [String(item.id || i), item])))
      : [...(data[section] || []), ...parsed];
    sections.push(section);
  }
  if (!sections.length) return null;
  return { data, sections: [...new Set(sections)], warnings, full: false };
}
