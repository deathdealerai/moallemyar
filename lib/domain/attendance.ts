/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق تجاری «حضور و غیاب» — خالص و مستقل از رابط کاربری.
 *
 * ساختار داده:  attendance[dateKey][classId][studentId] = status
 * توابع زیر همان تغییرات قبلیِ داخل صفحه را انجام می‌دهند، با این تفاوت که
 * شیء ورودی را تغییر نمی‌دهند و قابل تست‌اند.
 */
import type { AttendStatus, AttendanceDay } from '../model/types';

export type AttendanceState = Record<string, AttendanceDay>;

export type AttendanceCounts = { present: number; absent: number; late: number; excused: number; unexcused: number };

/** کلید روزِ یک کلاس (در صورت نبود، شیء خالی) */
export function classDay(state: AttendanceState, dateKey: string, classId: string): Record<string, AttendStatus> {
  return state[dateKey]?.[classId] || {};
}

/**
 * ثبت/تغییر وضعیت یک دانش‌آموز.
 * با toggle=true اگر وضعیت فعلی همان باشد، پاک می‌شود (رفتار دکمه‌های صفحه).
 */
export function setStatus(
  state: AttendanceState,
  dateKey: string,
  classId: string,
  studentId: string,
  status: AttendStatus,
  toggle = false,
): AttendanceState {
  const next: AttendanceState = { ...state };
  const day: AttendanceDay = { ...(next[dateKey] || {}) };
  const clsRec: Record<string, AttendStatus> = { ...(day[classId] || {}) };
  if (toggle && clsRec[studentId] === status) delete clsRec[studentId];
  else clsRec[studentId] = status;
  day[classId] = clsRec;
  next[dateKey] = day;
  return next;
}

/** ثبت یک وضعیت برای همهٔ دانش‌آموزان کلاس (دکمه‌های «همه حاضر» و مانند آن) */
export function markAll(
  state: AttendanceState,
  dateKey: string,
  classId: string,
  studentIds: string[],
  status: AttendStatus,
): AttendanceState {
  const next: AttendanceState = { ...state };
  const day: AttendanceDay = { ...(next[dateKey] || {}) };
  const clsRec: Record<string, AttendStatus> = {};
  studentIds.forEach((id) => (clsRec[id] = status));
  day[classId] = clsRec;
  next[dateKey] = day;
  return next;
}

/** شمارش وضعیت‌های ثبت‌شدهٔ یک کلاس در یک روز */
/** شمارش وضعیت‌ها — هر مقدار ناشناخته (مثل «موجه» در دادهٔ قدیمی) غایب شمرده می‌شود */
export function countStatuses(record: Record<string, AttendStatus>): AttendanceCounts {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0, unexcused: 0 };
  Object.values(record).forEach((s) => {
    if (s === 'present') counts.present += 1;
    else if (s === 'late') counts.late += 1;
    else if (s === 'excused') counts.excused += 1;
    else if (s === 'unexcused') counts.unexcused += 1;
    else counts.absent += 1; // «غایب» عمومی و رکوردهای قدیمی ناشناخته
  });
  return counts;
}

/** آیا این وضعیت جزو غیبت‌ها (هر نوع) است؟ */
export const isAbsenceStatus = (s?: string): boolean =>
  s === 'absent' || s === 'excused' || s === 'unexcused';

/** درصد حضور بر پایهٔ تعداد دانش‌آموزان کلاس (بدون تغییر در مبنا) */
export function presencePercent(record: Record<string, AttendStatus>, studentCount: number): number {
  if (!studentCount) return 0;
  const { present } = countStatuses(record);
  return Math.round((present / studentCount) * 100);
}

/* ------------------------------------------------------------------ */
/* خلاصهٔ حضور کل مدرسه در یک روز (برای نوار داشبورد)                  */
/* ------------------------------------------------------------------ */
export type SchoolDaySummary = {
  present: number;
  late: number;
  absent: number;     // غایب عمومی (رکوردهای قدیمی/نامشخص)
  excused: number;    // غیبت موجه
  unexcused: number;  // غیبت غیرموجه
  unmarked: number; // دانش‌آموزانی که وضعیتشان ثبت نشده
  total: number;
  percent: number;  // درصد حضور از کل دانش‌آموزان مدرسه
};

/**
 * آمار حضور کل مدرسه در یک روز.
 * مبنای درصد، «کل دانش‌آموزان مدرسه» است (نه فقط ثبت‌شده‌ها) تا جمع اعداد
 * همیشه با تعداد کل برابر باشد و معلم بتواند صحت آن را چک کند.
 * اگر به‌جای تعداد، فهرست شناسهٔ دانش‌آموزان داده شود، ثبت‌های دانش‌آموزان
 * حذف‌شده از کلاس در آمار شمرده نمی‌شوند.
 */
export function schoolDaySummary(
  state: AttendanceState,
  studentsByClass: Record<string, number | string[]>,
  dateKey: string,
): SchoolDaySummary {
  const day = state[dateKey] || {};
  let present = 0, late = 0, absent = 0, excused = 0, unexcused = 0, unmarked = 0, total = 0;
  Object.keys(studentsByClass).forEach((cid) => {
    const roster = studentsByClass[cid];
    const ids = Array.isArray(roster) ? new Set(roster) : null;
    const size = Array.isArray(roster) ? roster.length : roster;
    const rec = day[cid] || {};
    let marked = 0;
    Object.entries(rec).forEach(([studentId, st]) => {
      if (ids && !ids.has(studentId)) return; // دانش‌آموز حذف‌شده از کلاس
      marked += 1;
      if (st === 'present') present += 1;
      else if (st === 'late') late += 1;
      else if (st === 'excused') excused += 1;
      else if (st === 'unexcused') unexcused += 1;
      else absent += 1; // «غایب» عمومی و هر مقدار قدیمی
    });
    total += size;
    unmarked += Math.max(0, size - marked);
  });
  const percent = total ? Math.round((present / total) * 100) : 0;
  return { present, late, absent, excused, unexcused, unmarked, total, percent };
}

/* ------------------------------------------------------------------ */
/* تاریخچهٔ حضور و غیاب یک دانش‌آموز (با تاریخ، برای «سوابق»)          */
/* ------------------------------------------------------------------ */
export type StudentAttHistoryItem = { dateKey: string; status: AttendStatus; classId: string };

/**
 * همهٔ ثبت‌های غیبت/تأخیر یک دانش‌آموز به‌همراه تاریخ (نزولی).
 * چون حضور و غیاب با کلید روز ذخیره می‌شود، سابقه در همان روز می‌ماند و
 * هر روز که برنامه باز شود، غیبت‌های روزهای قبل در سوابق دانش‌آموز دیده می‌شود.
 */
export function studentAttendanceHistory(
  state: AttendanceState,
  studentId: string,
  opts: { onlyProblems?: boolean; limit?: number } = {},
): StudentAttHistoryItem[] {
  const { onlyProblems = true, limit = 0 } = opts;
  const out: StudentAttHistoryItem[] = [];
  Object.keys(state).forEach((dateKey) => {
    const day = state[dateKey] || {};
    Object.keys(day).forEach((classId) => {
      const st = day[classId]?.[studentId];
      if (!st) return;
      if (onlyProblems && st === 'present') return;
      out.push({ dateKey, status: st, classId });
    });
  });
  out.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return limit > 0 ? out.slice(0, limit) : out;
}
