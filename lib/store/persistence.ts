/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * کلیدها و عملیات پایهٔ ذخیره‌سازی بخش‌بخشی.
 * هر بخش داده کلید جدا دارد تا یک بخش بزرگ، ذخیرهٔ بقیه را گروگان نگیرد.
 */
import { loadJSON, loadRaw, saveJSONStrict, saveJSON } from '../storage';
import type { DataShape } from '../model/types';

const DATA_PREFIX = 'moallemyar.v1.';
const LEGACY_KEY = 'moallemyar.data.v1';
const THEME_KEY = 'moallemyar.theme.v1';
/** کلیدهایی که جدا ذخیره می‌شوند (بقیهٔ کلیدهای DataShape خودکار پوشش داده می‌شوند) */
const SECTION_KEYS = [
  'classes', 'attendance', 'schedule', 'schedulePeriods', 'teacherSchedule', 'teacherSchedulePeriods', 'academicYears', 'academicYear',
  'exams', 'meetings', 'events', 'sms', 'documents',
  'calendarSettings', 'plans', 'moduleOrder', 'homeQuick', 'profile',
  'grades', 'homework', 'portfolio', 'lessonPlans', 'questions', 'teacherExams',
  'hiddenLibraryIds',
  'sampleIds',
] as const;

const sectionKey = (k: string) => DATA_PREFIX + k;

export { DATA_PREFIX, LEGACY_KEY, THEME_KEY, SECTION_KEYS, sectionKey };

/** خواندن همهٔ بخش‌ها؛ فقط بخش‌هایی که واقعاً ذخیره شده‌اند برمی‌گردند */
export async function loadStoredSections(): Promise<Record<string, unknown>> {
  const pairs = await Promise.all(
    SECTION_KEYS.map(async (k) => [k, await loadJSON<any>(sectionKey(k), undefined)] as const),
  );
  const loaded: Record<string, unknown> = {};
  pairs.forEach(([k, v]) => {
    if (v !== undefined) loaded[k] = v;
  });
  return loaded;
}

/** آیا کاربر هیچ بخش ذخیره‌شده‌ای دارد؟ */
export const hasStoredSections = (loaded: Record<string, unknown>): boolean => Object.keys(loaded).length > 0;

/** خواندن دادهٔ نسخهٔ قدیمی (یک blob بزرگ) */
export async function loadLegacyBlob(): Promise<string | null> {
  return loadRaw(LEGACY_KEY);
}

/** نوشتن همهٔ بخش‌ها (مهاجرت و نصب تازه) */
export async function writeAllSections(data: DataShape): Promise<void> {
  await Promise.all(SECTION_KEYS.map((k) => saveJSONStrict(sectionKey(k), (data as any)[k])));
}

/** نوشتن بی‌درنگ همهٔ بخش‌ها (بازنشانی) */
export function writeAllSectionsNow(data: DataShape): void {
  SECTION_KEYS.forEach((k) => void saveJSON(sectionKey(k), (data as any)[k], 0));
}

/** نوشتن فقط بخش‌هایی که تغییر کرده‌اند */
export function writeChangedSections(prev: DataShape, next: DataShape): void {
  SECTION_KEYS.forEach((k) => {
    if ((next as any)[k] !== (prev as any)[k]) void saveJSON(sectionKey(k), (next as any)[k]);
  });
}
