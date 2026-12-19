import type { DataShape } from './model/types';
import { homeworkIsComplete } from './domain/teacher';
import { teacherScheduleForDay, teacherScheduleSessionCount } from './domain/teacherSchedule';

export type DailyClinicStep = {
  id: 'attendance' | 'homework' | 'schedule';
  title: string;
  subtitle: string;
  done: boolean;
};

export function dailyClinicSteps(
  data: Pick<DataShape, 'classes' | 'attendance' | 'homework' | 'teacherSchedule' | 'academicYear'>,
  today: string,
  dayIndex: number,
): DailyClinicStep[] {
  const classes = data.classes || [];
  const attendance = data.attendance?.[today] || {};
  const validStatuses = new Set(['present', 'absent', 'late', 'excused', 'unexcused']);
  const attendanceDone = classes.every((cls) => {
    if (cls.students.length === 0) return true;
    const records = attendance[cls.id] || {};
    return cls.students.every((student) => validStatuses.has(records[student.id]));
  });

  const dueHomework = (data.homework || []).filter((item) => item.dueDate && item.dueDate <= today);
  const incompleteHomework = dueHomework.filter((item) => {
    const cls = classes.find((candidate) => candidate.id === item.classId);
    return !cls || !homeworkIsComplete(item, cls.students.length);
  });
  const homeworkDone = incompleteHomework.length === 0;

  const todaySchedule = teacherScheduleForDay(
    data.teacherSchedule,
    dayIndex,
    data.academicYear || '',
  );
  const scheduleDone = teacherScheduleSessionCount(todaySchedule) > 0;

  return [
    {
      id: 'attendance',
      title: 'حضور گرفته شد',
      subtitle: attendanceDone ? 'تمام کلاس‌های ثبت‌شده بررسی شدند' : 'ثبت حضور کلاس‌های امروز',
      done: attendanceDone,
    },
    {
      id: 'homework',
      title: 'تکالیف بررسی شد',
      subtitle: homeworkDone
        ? 'تکلیفِ سررسیدشده‌ای برای پیگیری نیست'
        : `${incompleteHomework.length} تکلیفِ سررسیدشده منتظر پیگیری است`,
      done: homeworkDone,
    },
    {
      id: 'schedule',
      title: 'برنامه امروز تکمیل شد',
      subtitle: scheduleDone ? 'زنگ‌های امروز در برنامه ثبت شده‌اند' : 'زنگ‌ها و کلاس‌های همین روز را ثبت کن',
      done: scheduleDone,
    },
  ];
}

export function todayPreparationPrompt(
  data: Pick<DataShape, 'classes' | 'teacherSchedule'>,
  dayIndex: number,
): string | null {
  const cells = (data.teacherSchedule || []).filter((c) => c.day === dayIndex && c.year);
  if (!cells.length) return null;
  const first = [...cells].sort((a, b) => a.period - b.period)[0];
  const assignments = first.split ? [first.first, first.second].filter(Boolean) : [first.first];
  const entry = assignments.find((a) => a && (a.className || a.subject));
  if (!entry) return null;
  const cls = (data.classes || []).find((c) => c.id === entry.classId || c.name === entry.className);
  const grade = cls?.grade ? `پایهٔ ${cls.grade}` : '';
  return `امروز اولین زنگ ${grade ? `${grade} ` : ''}${entry.subject ? `درس ${entry.subject}` : entry.className ? `کلاس ${entry.className}` : 'برنامهٔ امروز'} را داری؛ طرح درس، چند سؤال و کاربرگ آماده شود؟`;
}
