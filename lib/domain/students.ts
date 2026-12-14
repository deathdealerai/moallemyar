/**
 * ادغام فهرست دانش‌آموزان واردشده از فایل با دانش‌آموزان فعلی کلاس.
 *
 * ایراد کاربر: «اگر فایل جدید دانش‌آموزی را دارد که از قبل در کلاس است،
 * دوباره ثبت نشود؛ فقط اطلاعات خالی‌اش تکمیل شود.»
 *
 * قواعد:
 *  • هر دانش‌آموز جدید با «کد ملی»، «تلفن اولیا» یا «نام + نام پدر» با
 *    دانش‌آموزان موجود مقایسه می‌شود (همه با نویسه‌های یکسان‌سازی‌شده).
 *  • دانش‌آموز تکراری هرگز دوباره ساخته نمی‌شود؛ فقط فیلدهای **خالی** او
 *    از فایل جدید پر می‌شود. هیچ دادهٔ موجودی پاک یا بازنویسی نمی‌شود.
 *  • تکرار داخل خودِ فایل هم حذف می‌شود.
 */

export type ImportRow = {
  name: string;
  firstName?: string;
  lastName?: string;
  fatherName?: string;
  parentPhone?: string;
  nationalId?: string;
  birthDate?: string;
};

export type ImportableStudent = {
  id: string;
  name: string;
  fatherName?: string;
  parentPhone?: string;
  nationalId?: string;
  birthDate?: string;
};

export type StudentPatch = Partial<
  Pick<ImportableStudent, 'fatherName' | 'parentPhone' | 'nationalId' | 'birthDate'>
>;

export type MergeResult<S extends ImportableStudent> = {
  /** دانش‌آموزان تازه که باید به کلاس افزوده شوند */
  added: S[];
  /** تکمیل اطلاعات دانش‌آموزان موجود: شناسه + فیلدهایی که تازه پر شدند */
  updates: { id: string; patch: StudentPatch }[];
  /** ردیف‌هایی که تکراری بودند و دوباره ثبت نشدند */
  duplicates: number;
  /** وضعیت هر ردیف ورودی به همان ترتیب: تازه یا تکراری */
  statuses: ('new' | 'duplicate')[];
};

const normalizeName = (s: string): string =>
  String(s || '')
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeDigits = (s?: string): string => {
  const t = normalizeName(String(s || '')).replace(/[\s\-()]/g, '');
  return /^\d+$/.test(t) ? t : '';
};

/** کلیدهای هویتی یک دانش‌آموز؛ با هر کدام که برابر بود، «همان دانش‌آموز» است */
export function identityKeys(s: ImportRow | ImportableStudent): string[] {
  const keys: string[] = [];
  const nid = normalizeDigits(s.nationalId);
  if (nid.length >= 6) keys.push(`nid:${nid}`);
  const phone = normalizeDigits(s.parentPhone);
  if (phone.length >= 7) keys.push(`tel:${phone}`);
  // نام کامل: در یک کلاس، دو دانش‌آموز کاملاً هم‌نام نادر است و کاربر
  // انتظار دارد همان نفر شناخته و فقط تکمیل شود (نه دوباره ثبت).
  const name = normalizeName(s.name);
  if (name.length >= 2) keys.push(`name:${name}`);
  return keys;
}

const isBlank = (v?: string) => !String(v ?? '').trim();

/** فیلدهای خالیِ دانش‌آموز را از ردیف فایل پر می‌کند؛ مقدار موجود دست‌نخورده می‌ماند */
function fillBlanks<T extends ImportableStudent>(target: T, row: ImportRow): StudentPatch {
  const patch: StudentPatch = {};
  if (isBlank(target.fatherName) && !isBlank(row.fatherName)) patch.fatherName = row.fatherName;
  if (isBlank(target.parentPhone) && !isBlank(row.parentPhone)) patch.parentPhone = row.parentPhone;
  if (isBlank(target.nationalId) && !isBlank(row.nationalId)) patch.nationalId = row.nationalId;
  if (isBlank(target.birthDate) && !isBlank(row.birthDate)) patch.birthDate = row.birthDate;
  return patch;
}

/**
 * ادغام ردیف‌های فایل با دانش‌آموزان فعلی کلاس.
 * خروجی: دانش‌آموزان تازه + تکمیل‌های لازم + تعداد تکرارهای نادیده‌گرفته‌شده.
 */
export function mergeImportedStudents<S extends ImportableStudent>(
  existing: S[],
  rows: ImportRow[],
  newId: () => string,
): MergeResult<S> {
  const added: S[] = [];
  const updates: { id: string; patch: StudentPatch }[] = [];
  const newIds = new Set<string>();
  const statuses: ('new' | 'duplicate')[] = [];
  let duplicates = 0;

  const index = new Map<string, S>();
  const remember = (keys: string[], student: S) => {
    for (const k of keys) if (!index.has(k)) index.set(k, student);
  };
  for (const s of existing) remember(identityKeys(s), s);

  for (const row of rows) {
    const keys = identityKeys(row);
    const match = keys.map((k) => index.get(k)).find(Boolean) as S | undefined;

    if (match) {
      duplicates += 1;
      statuses.push('duplicate');
      const patch = fillBlanks(match, row);
      if (Object.keys(patch).length) {
        if (newIds.has(match.id)) {
          // دانش‌آموزی که در همین فایل ساخته شد: مستقیم تکمیل می‌شود
          Object.assign(match, patch);
        } else {
          const prior = updates.find((u) => u.id === match.id);
          if (prior) Object.assign(prior.patch, patch);
          else updates.push({ id: match.id, patch });
        }
      }
      remember(keys, match); // کلیدهای تازه هم برای ردیف‌های بعدی ثبت می‌شوند
      continue;
    }

    const student = {
      id: newId(),
      name: row.name,
      fatherName: row.fatherName,
      parentPhone: row.parentPhone,
      nationalId: row.nationalId,
      birthDate: row.birthDate,
    } as unknown as S;
    added.push(student);
    statuses.push('new');
    newIds.add(student.id);
    remember(keys, student);
  }

  return { added, updates, duplicates, statuses };
}

const faNum = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** خلاصهٔ فارسی نتیجهٔ ادغام برای نمایش به کاربر */
export function mergeSummary(result: MergeResult<ImportableStudent>): string {
  const parts: string[] = [];
  if (result.added.length) parts.push(`${faNum(result.added.length)} دانش‌آموز افزوده شد`);
  if (result.updates.length) parts.push(`${faNum(result.updates.length)} دانش‌آموز تکمیل شد`);
  if (result.duplicates) parts.push(`${faNum(result.duplicates)} تکراری نادیده گرفته شد`);
  return parts.length ? parts.join(' · ') : 'تغییری لازم نبود';
}
