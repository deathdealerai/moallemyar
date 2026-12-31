/**
 * ادغام فهرست دانش‌آموزان واردشده از فایل با دانش‌آموزان فعلی کلاس.
 *
 * ایراد کاربر: «اگر فایل جدید دانش‌آموزی را دارد که از قبل در کلاس است،
 * دوباره ثبت نشود؛ فقط اطلاعات خالی‌اش تکمیل شود.»
 *
 * قواعد:
 *  • تطبیق قطعی با «کد ملی» یا «نام کامل + نام پدر» انجام می‌شود.
 *    نام تنها فقط وقتی قابل استفاده است که در کلاس مبهم نباشد.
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
  studentCode?: string;
  nationalId?: string;
  birthDate?: string;
};

export type ImportableStudent = {
  id: string;
  name: string;
  fatherName?: string;
  parentPhone?: string;
  studentCode?: string;
  nationalId?: string;
  birthDate?: string;
};

export type StudentPatch = Partial<
  Pick<ImportableStudent, 'fatherName' | 'parentPhone' | 'studentCode' | 'nationalId' | 'birthDate'>
>;

export type MergeResult<S extends ImportableStudent> = {
  /** دانش‌آموزان تازه که باید به کلاس افزوده شوند */
  added: S[];
  /** تکمیل اطلاعات دانش‌آموزان موجود: شناسه + فیلدهایی که تازه پر شدند */
  updates: { id: string; patch: StudentPatch }[];
  /** ردیف‌هایی که تکراری بودند و دوباره ثبت نشدند */
  duplicates: number;
  /** تعداد ردیف‌هایی که به دلیل هم‌نامی و اطلاعات ناکافی قابل تشخیص نیستند */
  ambiguous: number;
  /** وضعیت هر ردیف ورودی به همان ترتیب */
  statuses: ('new' | 'duplicate' | 'ambiguous')[];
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
  if (nid.length === 10) keys.push(`nid:${nid}`);
  // کد دانش‌آموزی مدرسه هم شناسهٔ قطعی است (دفتر آمار) — ولی با کد ملی یکی نیست
  const code = normalizeDigits(s.studentCode);
  if (code.length >= 4) keys.push(`scode:${code}`);
  const name = normalizeName(s.name);
  const father = normalizeName(s.fatherName || '');
  if (name.length >= 2) {
    keys.push(father ? `person:${name}|${father}` : `name:${name}`);
  }
  return keys;
}

/**
 * شناسه‌های «قطعی» برای تشخیص تکرار در ثبت دستی.
 * عمداً از کلید «فقط نام» استفاده نمی‌شود: دو دانش‌آموز هم‌نام در یک کلاس
 * واقعی‌اند (دوقلو/نام مشابه) و نباید یکی از آن‌ها رد شود.
 */
export function strongIdentityKeys(s: ImportRow | ImportableStudent): string[] {
  return identityKeys(s).filter((k) => k.startsWith('nid:') || k.startsWith('scode:') || k.startsWith('person:'));
}

/**
 * دانش‌آموز تکراری در فهرست کلاس (یا null).
 * کاربرد: جلوگیری از ثبت دوباره با کلیک پیاپی روی «ذخیره» — پیش‌تر دوبار
 * کلیک سریع، دو رکورد یکسان می‌ساخت.
 */
export function findDuplicateStudent<T extends ImportableStudent>(
  students: readonly T[],
  candidate: ImportRow | ImportableStudent,
  excludeId?: string,
): T | null {
  const keys = new Set(strongIdentityKeys(candidate));
  if (!keys.size) return null;
  for (const st of students) {
    if (excludeId && (st as any).id === excludeId) continue;
    if (strongIdentityKeys(st).some((k) => keys.has(k))) return st;
  }
  return null;
}

const isBlank = (v?: string) => !String(v ?? '').trim();

/** فیلدهای خالیِ دانش‌آموز را از ردیف فایل پر می‌کند؛ مقدار موجود دست‌نخورده می‌ماند */
function fillBlanks<T extends ImportableStudent>(target: T, row: ImportRow): StudentPatch {
  const patch: StudentPatch = {};
  if (isBlank(target.fatherName) && !isBlank(row.fatherName)) patch.fatherName = row.fatherName;
  if (isBlank(target.parentPhone) && !isBlank(row.parentPhone)) patch.parentPhone = row.parentPhone;
  if (isBlank(target.studentCode) && !isBlank(row.studentCode)) patch.studentCode = row.studentCode;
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
  const statuses: ('new' | 'duplicate' | 'ambiguous')[] = [];
  let duplicates = 0;
  let ambiguous = 0;

  const index = new Map<string, S>();
  const nameIndex = new Map<string, S[]>();
  const remember = (student: S) => {
    for (const k of identityKeys(student)) if (!index.has(k)) index.set(k, student);
    const name = normalizeName(student.name);
    if (name.length >= 2) {
      const candidates = nameIndex.get(name) || [];
      if (!candidates.some((candidate) => candidate.id === student.id)) {
        nameIndex.set(name, [...candidates, student]);
      }
    }
  };
  for (const s of existing) remember(s);

  for (const row of rows) {
    const keys = identityKeys(row);
    let match = keys.map((k) => index.get(k)).find(Boolean) as S | undefined;
    const normalizedName = normalizeName(row.name);
    const sameName = nameIndex.get(normalizedName) || [];
    if (!match && normalizedName.length >= 2 && sameName.length) {
      const father = normalizeName(row.fatherName || '');
      if (father) {
        const fatherless = sameName.filter((student) => isBlank(student.fatherName));
        if (fatherless.length === 1) match = fatherless[0];
        else if (fatherless.length > 1) {
          ambiguous += 1;
          statuses.push('ambiguous');
          continue;
        }
      } else if (sameName.length === 1) {
        match = sameName[0];
      } else {
        // بدون نام پدر نمی‌توانیم با اطمینان یکی از هم‌نام‌ها را انتخاب کنیم.
        ambiguous += 1;
        statuses.push('ambiguous');
        continue;
      }
    }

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
      remember(match);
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
    remember(student);
  }

  return { added, updates, duplicates, ambiguous, statuses };
}

const faNum = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** خلاصهٔ فارسی نتیجهٔ ادغام برای نمایش به کاربر */
export function mergeSummary(result: MergeResult<ImportableStudent>): string {
  const parts: string[] = [];
  if (result.added.length) parts.push(`${faNum(result.added.length)} دانش‌آموز افزوده شد`);
  if (result.updates.length) parts.push(`${faNum(result.updates.length)} دانش‌آموز تکمیل شد`);
  if (result.duplicates) parts.push(`${faNum(result.duplicates)} تکراری نادیده گرفته شد`);
  if (result.ambiguous) parts.push(`${faNum(result.ambiguous)} مورد هم‌نام برای جلوگیری از ثبت اشتباه اضافه نشد`);
  return parts.length ? parts.join(' · ') : 'تغییری لازم نبود';
}
