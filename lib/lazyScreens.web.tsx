/**
 * بارگذاری تنبل (کد-تقسیم) صفحه‌ها — نسخهٔ وب
 * صفحهٔ خانه و پوستهٔ اپ در باندل اصلی می‌مانند تا اولین رنگ سریع باشد؛ بقیهٔ صفحه‌ها
 * به‌صورت تکه‌های جدا (chunk) بارگذاری می‌شوند و service worker همه را پیش‌کش می‌کند
 * (پس حالت آفلاین دست‌نخورده می‌ماند).
 *
 * رفع باگ «Requiring unknown module» (رخداد ۱٫۱٫۱۲):
 * پیش‌تر هم `prefetchScreens` و هم `React.lazy` هر یک جداگانه `import()` همان
 * صفحه را صدا می‌زدند. دو بارگذاری هم‌زمانِ یک تکه در مترو وب، گاهی پیش از
 * ثبت ماژول `require` می‌شد و خطای «Requiring unknown module 611» در کنسول
 * می‌افتاد (غیرکشنده، ولی خطا). اکنون همهٔ مصرف‌کننده‌ها یک «قرار» (promise)
 * مشترک دارند؛ تکه دقیقاً یک بار درخواست می‌شود و در صورت شکست شبکه یک بار
 * دیگر تلاش می‌شود.
 */
import React from 'react';

type Loaded<T> = { mod: T; name: keyof T };

function makeLazy<T extends Record<string, any>>(
  factory: () => Promise<T>,
  name: keyof T,
): { Component: React.LazyExoticComponent<any>; preload: () => Promise<void> } {
  let shared: Promise<Loaded<T>> | null = null;

  const load = (): Promise<Loaded<T>> => {
    if (!shared) {
      shared = factory()
        .then((mod) => ({ mod, name }))
        .catch((err) => {
          // یک تلاش دوباره: قطعی موقت شبکه یا تکه‌ای که هنوز در کش نیست
          shared = null;
          throw err;
        });
    }
    return shared;
  };

  const Component = React.lazy(() => load().then(({ mod, name: n }) => ({ default: mod[n] })));

  const preload = (): Promise<void> =>
    load().then(
      () => undefined,
      () => undefined, // پیش‌بارگذاری هرگز خطا بالا نمی‌دهد
    );

  return { Component, preload };
}

const myClass = makeLazy(() => import('../screens/teacher/MyClass'), 'MyClass');
export const MyClass = myClass.Component;

const edTools = makeLazy(() => import('../screens/teacher/EdTools'), 'EdTools');
export const EdTools = edTools.Component;

const aiAssistant = makeLazy(() => import('../screens/teacher/AiAssistant'), 'AiAssistant');
export const AiAssistant = aiAssistant.Component;

const moreTeacher = makeLazy(() => import('../screens/teacher/MoreTeacher'), 'MoreTeacher');
export const MoreTeacher = moreTeacher.Component;

const attendance = makeLazy(() => import('../screens/Attendance'), 'Attendance');
export const Attendance = attendance.Component;

const teacherSchedule = makeLazy(() => import('../screens/teacher/TeacherSchedule'), 'TeacherSchedule');
export const TeacherSchedule = teacherSchedule.Component;

const planner = makeLazy(() => import('../screens/Planner'), 'Planner');
export const Planner = planner.Component;

const calendar = makeLazy(() => import('../screens/Calendar'), 'Calendar');
export const Calendar = calendar.Component;

const exams = makeLazy(() => import('../screens/Exams'), 'Exams');
export const Exams = exams.Component;

const meetings = makeLazy(() => import('../screens/Meetings'), 'Meetings');
export const Meetings = meetings.Component;

const sms = makeLazy(() => import('../screens/Sms'), 'Sms');
export const Sms = sms.Component;

const settings = makeLazy(() => import('../screens/Settings'), 'Settings');
export const Settings = settings.Component;

const people = makeLazy(() => import('../screens/People'), 'People');
export const People = people.Component;

const growth = makeLazy(() => import('../screens/teacher/Growth'), 'Growth');
export const Growth = growth.Component;

const library = makeLazy(() => import('../screens/teacher/Library'), 'Library');
export const Library = library.Component;

const gradeBook = makeLazy(() => import('../screens/teacher/GradeBook'), 'GradeBook');
export const GradeBook = gradeBook.Component;

const homework = makeLazy(() => import('../screens/teacher/Homework'), 'Homework');
export const Homework = homework.Component;

const parentComm = makeLazy(() => import('../screens/teacher/ParentComm'), 'ParentComm');
export const ParentComm = parentComm.Component;

const reports = makeLazy(() => import('../screens/teacher/Reports'), 'Reports');
export const Reports = reports.Component;

const lessonPlans = makeLazy(() => import('../screens/teacher/LessonPlans'), 'LessonPlans');
export const LessonPlans = lessonPlans.Component;

const examBuilder = makeLazy(() => import('../screens/teacher/ExamBuilder'), 'ExamBuilder');
export const ExamBuilder = examBuilder.Component;

const profile = makeLazy(() => import('../screens/teacher/Profile'), 'Profile');
export const Profile = profile.Component;

const about = makeLazy(() => import('../screens/teacher/About'), 'About');
export const About = about.Component;

/**
 * پیش‌بارگذاری محتاطانه: نه در بارگذاری اول (تا LCP و پهنای‌باند شلوغ نشود)،
 * بلکه در نخستین تعامل کاربر یا بعد از ۸ ثانیه بیکاری. ترتیب: تکه‌های کوچک، بعد سنگین‌ها.
 * از همان «قرار» مشترکِ React.lazy استفاده می‌کند تا هیچ تکه‌ای دو بار درخواست نشود.
 */
let prefetchStarted = false;
export function prefetchScreens(): void {
  if (prefetchStarted || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  prefetchStarted = true;

  const warm = () => {
    // تب‌ها و دو مسیر پرکاربرد روزمره (کلاس‌ها و حضور و غیاب) اول از همه
    void myClass.preload();
    void edTools.preload();
    void moreTeacher.preload();
    void people.preload();
    void attendance.preload();
    // سنگین‌ترین تکه آخر از همه؛ اگر کاربر همان‌جا برود، Suspense اسکلت نشان می‌دهد
    const idle: (cb: () => void) => void =
      typeof (globalThis as any).requestIdleCallback === 'function'
        ? (cb) => (globalThis as any).requestIdleCallback(cb, { timeout: 6000 })
        : (cb) => setTimeout(cb, 2500);
    idle(() => void aiAssistant.preload());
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
