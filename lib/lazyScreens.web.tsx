/**
 * بارگذاری تنبل (کد-تقسیم) صفحه‌ها — نسخهٔ وب
 * صفحهٔ خانه و پوستهٔ اپ در باندل اصلی می‌مانند تا اولین رنگ سریع باشد؛ بقیهٔ صفحه‌ها
 * به‌صورت تکه‌های جدا (chunk) بارگذاری می‌شوند و service worker همه را پیش‌کش می‌کند
 * (پس حالت آفلاین دست‌نخورده می‌ماند).
 */
import React from 'react';

export const MyClass = React.lazy(() => import('../screens/teacher/MyClass').then((m) => ({ default: m.MyClass })));
export const EdTools = React.lazy(() => import('../screens/teacher/EdTools').then((m) => ({ default: m.EdTools })));
export const AiAssistant = React.lazy(() => import('../screens/teacher/AiAssistant').then((m) => ({ default: m.AiAssistant })));
export const MoreTeacher = React.lazy(() => import('../screens/teacher/MoreTeacher').then((m) => ({ default: m.MoreTeacher })));

export const Attendance = React.lazy(() => import('../screens/Attendance').then((m) => ({ default: m.Attendance })));
export const TeacherSchedule = React.lazy(() => import('../screens/teacher/TeacherSchedule').then((m) => ({ default: m.TeacherSchedule })));
export const Planner = React.lazy(() => import('../screens/Planner').then((m) => ({ default: m.Planner })));
export const Calendar = React.lazy(() => import('../screens/Calendar').then((m) => ({ default: m.Calendar })));
export const Exams = React.lazy(() => import('../screens/Exams').then((m) => ({ default: m.Exams })));
export const Meetings = React.lazy(() => import('../screens/Meetings').then((m) => ({ default: m.Meetings })));
export const Sms = React.lazy(() => import('../screens/Sms').then((m) => ({ default: m.Sms })));
export const Settings = React.lazy(() => import('../screens/Settings').then((m) => ({ default: m.Settings })));
export const People = React.lazy(() => import('../screens/People').then((m) => ({ default: m.People })));
export const Growth = React.lazy(() => import('../screens/teacher/Growth').then((m) => ({ default: m.Growth })));
export const Library = React.lazy(() => import('../screens/teacher/Library').then((m) => ({ default: m.Library })));
export const GradeBook = React.lazy(() => import('../screens/teacher/GradeBook').then((m) => ({ default: m.GradeBook })));
export const Homework = React.lazy(() => import('../screens/teacher/Homework').then((m) => ({ default: m.Homework })));
export const ParentComm = React.lazy(() => import('../screens/teacher/ParentComm').then((m) => ({ default: m.ParentComm })));
export const Reports = React.lazy(() => import('../screens/teacher/Reports').then((m) => ({ default: m.Reports })));
export const LessonPlans = React.lazy(() => import('../screens/teacher/LessonPlans').then((m) => ({ default: m.LessonPlans })));
export const ExamBuilder = React.lazy(() => import('../screens/teacher/ExamBuilder').then((m) => ({ default: m.ExamBuilder })));
export const Profile = React.lazy(() => import('../screens/teacher/Profile').then((m) => ({ default: m.Profile })));
export const About = React.lazy(() => import('../screens/teacher/About').then((m) => ({ default: m.About })));

/**
 * پیش‌بارگذاری محتاطانه: نه در بارگذاری اول (تا LCP و پهنای‌باند شلوغ نشود)،
 * بلکه در نخستین تعامل کاربر یا بعد از ۸ ثانیه بیکاری. ترتیب: تکه‌های کوچک، بعد سنگین‌ها.
 */
let prefetchStarted = false;
export function prefetchScreens(): void {
  if (prefetchStarted || typeof window === 'undefined') return;
  prefetchStarted = true;

  const warm = () => {
    // تب‌ها و دو مسیر پرکاربرد روزمره (کلاس‌ها و حضور و غیاب) اول از همه
    void import('../screens/teacher/MyClass');
    void import('../screens/teacher/EdTools');
    void import('../screens/teacher/MoreTeacher');
    void import('../screens/People');
    void import('../screens/Attendance');
    // سنگین‌ترین تکه آخر از همه؛ اگر کاربر همان‌جا برود، Suspense اسکلت نشان می‌دهد
    const idle: (cb: () => void) => void =
      typeof (globalThis as any).requestIdleCallback === 'function'
        ? (cb) => (globalThis as any).requestIdleCallback(cb, { timeout: 6000 })
        : (cb) => setTimeout(cb, 2500);
    idle(() => void import('../screens/teacher/AiAssistant'));
  };

  const once = () => {
    window.removeEventListener('pointerdown', once);
    window.removeEventListener('keydown', once);
    window.removeEventListener('scroll', once);
    warm();
  };
  window.addEventListener('pointerdown', once, { passive: true });
  window.addEventListener('keydown', once, { passive: true });
  window.addEventListener('scroll', once, { passive: true });
  setTimeout(once, 8000);
}
