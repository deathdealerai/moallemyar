/**
 * مسیر‌یابی سبک برای وب — بدون افزودن expo-router.
 *
 * چرا؟ نقد تخصصی (بند ۵) درست می‌گفت: در نسخهٔ وب دکمهٔ «بازگشت» مرورگر
 * صفحه را کامل ترک می‌کرد و هیچ نشانی‌ای برای اشتراک‌گذاری یک صفحهٔ مشخص
 * وجود نداشت. با hash-routing:
 *   • هر حرکت داخل برنامه یک ورودی تاریخچه می‌سازد ⇒ دکمهٔ بازگشت مرورگر
 *     قدم‌به‌قدم داخل برنامه برمی‌گردد (نه خروج از سایت).
 *   • نشانی صفحه قابل کپی و اشتراک است:  /#/People  یا  /#/Checklist/cl1
 *   • بازخوانی صفحه (F5) همان صفحه را باز می‌کند.
 * بدون افزودن وابستگی جدید؛ فقط چند خط پارس/ساخت رشته.
 */

export type RouteEntry = { name: string; params?: any };
export type Route = { tab: number; stack: RouteEntry[] };

export const TAB_COUNT = 5;

/** صفحه‌هایی که از راه نشانی اجازهٔ باز شدن دارند (سفیدلیست) */
export const SCREEN_NAMES = [
  'Attendance', 'GradeBook', 'Homework', 'LessonPlans', 'ExamBuilder',
  'Exams', 'Schedule', 'TeacherSchedule', 'Calendar', 'Planner', 'Library', 'ParentComm',
  'Sms', 'Meetings', 'People', 'Documents', 'Reports', 'Profile', 'Growth', 'Settings', 'About',
] as const;

const ID_PARAMS = new Set<string>();

export function toHash(route: Route): string {
  const tab = Math.min(TAB_COUNT - 1, Math.max(0, route.tab | 0));
  if (!route.stack.length) return `#/tab/${tab}`;
  const parts: string[] = [];
  route.stack.forEach((e) => {
    parts.push(encodeURIComponent(e.name));
    const id = e.params && e.params.id != null ? String(e.params.id) : '';
    if (id) parts.push(encodeURIComponent(id));
  });
  return `#/${parts.join('/')}`;
}

export function parseHash(hash: string): Route | null {
  const raw = String(hash || '').replace(/^#\/?/, '').trim();
  if (!raw) return { tab: 0, stack: [] };
  const parts = raw.split('/').filter((p) => p.length > 0);
  if (!parts.length) return { tab: 0, stack: [] };
  if (parts[0] === 'tab') {
    const n = Number(parts[1]);
    return { tab: Number.isFinite(n) ? Math.min(TAB_COUNT - 1, Math.max(0, n)) : 0, stack: [] };
  }
  const stack: RouteEntry[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    let name = '';
    try {
      name = decodeURIComponent(parts[i]);
    } catch {
      return null;
    }
    if (!(SCREEN_NAMES as readonly string[]).includes(name)) return null;
    const idRaw = parts[i + 1];
    const entry: RouteEntry = { name };
    if (idRaw) {
      try {
        entry.params = { id: decodeURIComponent(idRaw) };
      } catch {
        return null;
      }
    }
    if (ID_PARAMS.has(name) && !entry.params?.id) return null;
    stack.push(entry);
  }
  return { tab: 0, stack };
}
