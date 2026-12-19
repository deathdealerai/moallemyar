/**
 * بارگذاری صفحه‌ها — نسخهٔ پیش‌فرض/نیتیو
 * در اپ نصب‌شده همه‌چیز از قبل روی دستگاه است و تکه‌کردن باندل سودی ندارد؛
 * پس همان ایمپورت مستقیم (بدون React.lazy) استفاده می‌شود.
 * نسخهٔ وب در کنار همین فایل (`lazyScreens.web.tsx`) با import() تکه‌تکه می‌شود.
 */
export { MyClass } from '../screens/teacher/MyClass';
export { EdTools } from '../screens/teacher/EdTools';
export { AiAssistant } from '../screens/teacher/AiAssistant';
export { MoreTeacher } from '../screens/teacher/MoreTeacher';

export { Attendance } from '../screens/Attendance';
export { TeacherSchedule } from '../screens/teacher/TeacherSchedule';
export { Planner } from '../screens/Planner';
export { Calendar } from '../screens/Calendar';
export { Exams } from '../screens/Exams';
export { Meetings } from '../screens/Meetings';
export { Sms } from '../screens/Sms';
export { Settings } from '../screens/Settings';
export { People } from '../screens/People';
export { Growth } from '../screens/teacher/Growth';
export { Library } from '../screens/teacher/Library';
export { GradeBook } from '../screens/teacher/GradeBook';
export { Homework } from '../screens/teacher/Homework';
export { ParentComm } from '../screens/teacher/ParentComm';
export { Reports } from '../screens/teacher/Reports';
export { LessonPlans } from '../screens/teacher/LessonPlans';
export { ExamBuilder } from '../screens/teacher/ExamBuilder';
export { Profile } from '../screens/teacher/Profile';
export { About } from '../screens/teacher/About';

export function prefetchScreens(): void {}
