import type { DataShape } from './model/types';

export type DailyClinicStep = {
  id: 'attendance' | 'homework' | 'schedule';
  title: string;
  subtitle: string;
  done: boolean;
};

export function dailyClinicSteps(data: Pick<DataShape, 'classes' | 'attendance' | 'homework' | 'teacherSchedule'>, today: string): DailyClinicStep[] {
  const classes = data.classes || [];
  const attendance = data.attendance?.[today] || {};
  const attendanceDone = classes.length === 0
    ? true
    : classes.every((cls) => cls.students.length === 0 || !!attendance[cls.id]);

  const homeworkDone = (data.homework || []).every((item) =>
    item.dueDate < today ||
    (item.deliveredIds?.length || 0) >= (classes.find((cls) => cls.id === item.classId)?.students.length || 0),
  );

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
      subtitle: homeworkDone ? 'تکلیف عقب‌افتادهٔ فعلی ندارید' : 'پیگیری تحویل تکالیف امروز',
      done: homeworkDone,
    },
    {
      id: 'schedule',
      title: 'برنامه امروز تکمیل شد',
      subtitle: (data.teacherSchedule || []).length ? 'برنامهٔ هفتگی در دسترس است' : 'تکمیل زنگ‌ها و کلاس‌های امروز',
      done: (data.teacherSchedule || []).length > 0,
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
