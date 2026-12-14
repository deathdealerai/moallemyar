/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق «تهیهٔ گزارش حضور و غیاب» — خالص و مستقل از رابط کاربری.
 *
 * خروجی برای اشتراک‌گذاری در پیام‌رسان‌ها به متن فارسی تبدیل می‌شود.
 * ساختار داده همان attendance[dateKey][classId][studentId] = status است.
 */
import type { AttendStatus, AttendanceDay } from '../model/types';
import { toGregorian, toJalali, jalaliKey, jMonths, jMonthLength, weekDayNameOfKey, parseKey, toFa } from '../persian';

export type AttendanceState = Record<string, AttendanceDay>;
export type RangeMode = 'day' | 'week' | 'month' | 'custom';

export type ReportRange = { from: string; to: string };

export type ClassLike = { id: string; name: string; studentIds: string[] };

export type StatusCounts = { present: number; absent: number; late: number; excused: number; unexcused: number };

export type ClassSummary = StatusCounts & {
  classId: string;
  className: string;
  /** تعداد ثبت‌شده‌ها در بازه */
  recorded: number;
  /** تعداد کلِ انتظار (دانش‌آموز × روزهای دارای ثبت) */
  expected: number;
  /** درصد حضور از ثبت‌شده‌ها */
  presentPercent: number;
};

export type AttendanceSummary = {
  from: string;
  to: string;
  /** تعداد روزهای تقویمی بازه */
  days: number;
  /** روزهایی که دست‌کم یک ثبت دارند */
  recordedDays: number;
  totals: StatusCounts & { recorded: number; presentPercent: number };
  classes: ClassSummary[];
};

/* ------------------------------ ابزار تاریخ ------------------------------ */

/** کلید شمسی → Date میلادی (نیمه‌شب محلی) */
function keyToDate(key: string): Date {
  const [y, m, d] = parseKey(key);
  const [gy, gm, gd] = toGregorian(y, m, d);
  return new Date(gy, gm - 1, gd);
}

/** Date میلادی → کلید شمسی */
function dateToKey(date: Date): string {
  const [y, m, d] = toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jalaliKey(y, m, d);
}

/** کلید شمسی + چند روز */
export function addDaysToKey(key: string, days: number): string {
  const dt = keyToDate(key);
  dt.setDate(dt.getDate() + days);
  return dateToKey(dt);
}

/** شمارهٔ روز هفته با شنبه = ۰ */
export function weekIndex(key: string): number {
  const jsDay = keyToDate(key).getDay(); // ۰ = یکشنبه
  return (jsDay + 1) % 7; // شنبه = ۰
}

/** همهٔ کلیدهای روز از from تا to (شامل هر دو سر) */
export function dateKeysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 1000) {
    out.push(cur);
    cur = addDaysToKey(cur, 1);
    guard++;
  }
  return out;
}

/** بازهٔ گزارش بر پایهٔ حالت (روز/هفته/ماه/بازهٔ دلخواه) */
export function rangeFor(mode: RangeMode, anchor: string, to?: string): ReportRange {
  const [y, m] = parseKey(anchor);
  if (mode === 'day') return { from: anchor, to: anchor };
  if (mode === 'week') {
    const start = addDaysToKey(anchor, -weekIndex(anchor));
    return { from: start, to: addDaysToKey(start, 6) };
  }
  if (mode === 'month') {
    return { from: jalaliKey(y, m, 1), to: jalaliKey(y, m, jMonthLength(y, m)) };
  }
  return to && to >= anchor ? { from: anchor, to } : { from: anchor, to: anchor };
}

/** برچسب فارسی بازه برای گزارش */
export function rangeLabel(range: ReportRange, mode?: RangeMode): string {
  // RLM در ابتدای برچسب، تا مرورگر ترتیب عدد/ماه را به‌هم نریزد
  const rlm = '\u200F';
  const [fy, fm, fd] = parseKey(range.from);
  const [ty, tm, td] = parseKey(range.to);
  if (range.from === range.to) return `${rlm}${weekDayNameOfKey(range.from)} ${toFa(fd)} ${jMonths[fm - 1]} ${toFa(fy)}`;
  if (mode === 'month' && fy === ty && fm === tm) return `${rlm}${jMonths[fm - 1]} ${toFa(fy)}`;
  if (fy === ty && fm === tm) return `${rlm}${toFa(fd)} تا ${toFa(td)} ${jMonths[fm - 1]} ${toFa(fy)}`;
  if (fy === ty) return `${rlm}${toFa(fd)} ${jMonths[fm - 1]} تا ${toFa(td)} ${jMonths[tm - 1]} ${toFa(fy)}`;
  return `${rlm}${toFa(fd)} ${jMonths[fm - 1]} ${toFa(fy)} تا ${toFa(td)} ${jMonths[tm - 1]} ${toFa(ty)}`;
}

/* ------------------------------ محاسبه ------------------------------ */

const EMPTY: StatusCounts = { present: 0, absent: 0, late: 0, excused: 0, unexcused: 0 };

function percent(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

/** خلاصهٔ آماری بازه برای همهٔ کلاس‌ها */
export function summarizeAttendance(state: AttendanceState, range: ReportRange, classes: ClassLike[]): AttendanceSummary {
  const keys = dateKeysBetween(range.from, range.to);
  const recordedDays = keys.filter((k) => {
    const day = state[k];
    return !!day && Object.keys(day).some((cid) => Object.keys(day[cid] || {}).length > 0);
  }).length;

  const rows: ClassSummary[] = classes.map((cls) => {
    const counts: StatusCounts = { ...EMPTY };
    let recorded = 0;
    let daysWithRecord = 0;
    keys.forEach((k) => {
      const rec = state[k]?.[cls.id];
      if (!rec) return;
      const values = Object.entries(rec).filter(([sid]) => cls.studentIds.length === 0 || cls.studentIds.includes(sid));
      if (values.length === 0) return;
      daysWithRecord++;
      values.forEach(([, st]) => {
        if (st === 'present' || st === 'absent' || st === 'late' || st === 'excused' || st === 'unexcused') {
          counts[st]++;
          recorded++;
        }
      });
    });
    return {
      classId: cls.id,
      className: cls.name,
      ...counts,
      recorded,
      expected: cls.studentIds.length * daysWithRecord,
      presentPercent: percent(counts.present, recorded),
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.present,
      absent: acc.absent + r.absent,
      late: acc.late + r.late,
      excused: acc.excused + r.excused,
      unexcused: acc.unexcused + r.unexcused,
      recorded: acc.recorded + r.recorded,
    }),
    { ...EMPTY, recorded: 0 },
  );

  return {
    from: range.from,
    to: range.to,
    days: keys.length,
    recordedDays,
    totals: { ...totals, presentPercent: percent(totals.present, totals.recorded) },
    classes: rows,
  };
}

/** متن آمادهٔ اشتراک‌گذاری گزارش */
export function buildAttendanceReportText(summary: AttendanceSummary, opts: { school?: string; teacherName?: string; mode?: RangeMode } = {}): string {
  const p = (n: number) => toFa(n);
  const lines: string[] = [];
  lines.push('📋 گزارش حضور و غیاب معلم‌یار');
  if (opts.school) lines.push(`🏫 ${opts.school}`);
  if (opts.teacherName) lines.push(`👤 معلم: ${opts.teacherName}`);
  lines.push(`🗓 بازه: ${rangeLabel({ from: summary.from, to: summary.to }, opts.mode)}`);
  lines.push(`📆 روزهای دارای ثبت: ${p(summary.recordedDays)} از ${p(summary.days)}`);
  lines.push('———————————————');
  summary.classes.forEach((c) => {
    if (c.recorded === 0) {
      lines.push(`▪️ ${c.className}: ثبتی ندارد`);
      return;
    }
    lines.push(`▪️ ${c.className} — ثبت‌شده ${p(c.recorded)}`);
    lines.push(`   ✅ حاضر ${p(c.present)} · ⛔️ غایب ${p(c.absent)} · ⏰ تأخیر ${p(c.late)}${c.excused ? ` · 🟡 موجه ${p(c.excused)}` : ''}${c.unexcused ? ` · 🔴 غیرموجه ${p(c.unexcused)}` : ''}`);
    lines.push(`   📊 حضور ${p(c.presentPercent)}٪`);
  });
  const t = summary.totals;
  lines.push('———————————————');
  lines.push('🏫 مجموع مدرسه');
  lines.push(`✅ حاضر ${p(t.present)} · ⛔️ غایب ${p(t.absent)} · ⏰ تأخیر ${p(t.late)}${t.excused ? ` · 🟡 موجه ${p(t.excused)}` : ''}${t.unexcused ? ` · 🔴 غیرموجه ${p(t.unexcused)}` : ''}`);
  lines.push(`📊 درصد حضور: ${p(t.presentPercent)}٪`);
  if (t.recorded === 0) lines.push('⚠️ در این بازه هیچ حضوری ثبت نشده است.');
  lines.push('');
  lines.push('معلم‌یار — دستیار هوشمند معلمان ایران');
  lines.push('طراحی و توسعه: مهدی همتی علمدارلو ©');
  return lines.join('\n');
}
