/**
 * فیلتر سال تحصیلی (خالص و قابل تست)
 * رکوردی که فیلد year ندارد، به سال فعال نسبت داده می‌شود (سازگاری با دادهٔ قدیمی).
 */
export type Yearish = { year?: string };

export function inYear(rec: Yearish | null | undefined, year: string): boolean {
  return !!(rec && (rec.year || year) === year);
}

export function filterYear<T>(list: T[] | undefined, year: string): T[] {
  return (list || []).filter((r) => inYear(r as unknown as Yearish, year));
}
