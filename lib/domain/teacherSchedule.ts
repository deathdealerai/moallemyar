/**
 * منطق خالص برنامهٔ هفتگی شخصی معلم.
 * این مدل جدا از schedule و schedulePeriods است؛ تغییر آن برنامهٔ کلاس‌های
 * نمای مدیر را دست‌نخورده می‌گذارد.
 */
import type { TeacherScheduleCell } from '../model/types';

export type TeacherScheduleRef = { day: number; period: number; year: string };

export function teacherScheduleCell(
  schedule: TeacherScheduleCell[] | undefined,
  ref: TeacherScheduleRef,
): TeacherScheduleCell | undefined {
  return (schedule || []).find((item) => item.day === ref.day && item.period === ref.period && (item.year || ref.year) === ref.year);
}

export function teacherScheduleForDay(
  schedule: TeacherScheduleCell[] | undefined,
  day: number,
  year: string,
): TeacherScheduleCell[] {
  return (schedule || [])
    .filter((item) => item.day === day && (item.year || year) === year)
    .sort((a, b) => a.period - b.period);
}

/** درج یا ویرایش یک خانهٔ برنامهٔ معلم؛ زنگ‌های مدیر تغییر نمی‌کنند. */
export function upsertTeacherScheduleCell(
  schedule: TeacherScheduleCell[] | undefined,
  cell: TeacherScheduleCell,
): TeacherScheduleCell[] {
  const current = schedule || [];
  const existing = teacherScheduleCell(current, cell);
  if (!existing) return [...current, cell];
  return current.map((item) => item.id === existing.id ? { ...cell, id: existing.id } : item);
}

export function clearTeacherScheduleCell(
  schedule: TeacherScheduleCell[] | undefined,
  ref: TeacherScheduleRef,
): TeacherScheduleCell[] {
  const current = schedule || [];
  const existing = teacherScheduleCell(current, ref);
  return existing ? current.filter((item) => item.id !== existing.id) : current;
}

export function clampTeacherPeriodCount(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.min(8, Math.max(1, Math.floor(value)));
}

function hasAssignment(cell: TeacherScheduleCell['first'] | undefined): boolean {
  return !!cell && [cell.className, cell.subject].some((value) => String(value || '').trim());
}

export function teacherScheduleSessionCount(cells: TeacherScheduleCell[]): number {
  return cells.reduce((sum, cell) => sum + (hasAssignment(cell.first) ? 1 : 0) + (cell.split && hasAssignment(cell.second) ? 1 : 0), 0);
}
