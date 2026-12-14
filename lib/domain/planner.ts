/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق تجاری «برنامه‌ریز شخصی» (پلنر معلم) — خالص و مستقل از رابط کاربری.
 * همهٔ توابع همان محاسبات قبلیِ داخل صفحه را انجام می‌دهند؛ فقط از UI جدا شده‌اند.
 */
import type { PlannerPriority, PlannerStatus, PlannerTask } from '../model/types';

export type PlannerFilter = 'all' | 'today' | 'week' | 'done';

export type PlannerCounts = { all: number; todo: number; doing: number; done: number; late: number };

const PRIORITY_RANK: Record<PlannerPriority, number> = { high: 0, medium: 1, low: 2 };

/** شمارش کلی کارها بر اساس وضعیت و عقب‌افتادگی */
export function plannerCounts(plans: PlannerTask[], today: string): PlannerCounts {
  return {
    all: plans.length,
    todo: plans.filter((p) => p.status === 'todo').length,
    doing: plans.filter((p) => p.status === 'doing').length,
    done: plans.filter((p) => p.status === 'done').length,
    late: plans.filter((p) => p.status !== 'done' && p.dueDate && p.dueDate < today).length,
  };
}

/**
 * فیلتر و ترتیب نمایش کارها:
 *  ۱) انجام‌نشده‌ها بالاتر از انجام‌شده‌ها
 *  ۲) اولویت بالا → متوسط → پایین
 *  ۳) تاریخ اجرا (کارهای بی‌تاریخ آخر)
 */
export function visiblePlannerTasks(plans: PlannerTask[], filter: PlannerFilter, today: string, weekEnd: string): PlannerTask[] {
  const base = plans.filter((p) => {
    if (filter === 'done') return p.status === 'done';
    if (filter === 'today') return p.status !== 'done' && ((p.dueDate && p.dueDate <= today) || p.startDate === today);
    if (filter === 'week') return p.status !== 'done' && ((p.dueDate && p.dueDate >= today && p.dueDate <= weekEnd) || (p.startDate && p.startDate >= today && p.startDate <= weekEnd));
    return true;
  });
  return [...base].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (b.status === 'done' && a.status !== 'done') return -1;
    const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (byPriority) return byPriority;
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  });
}

/** وضعیت بعدی در چرخهٔ «در انتظار → در حال اجرا → انجام‌شده» */
export function nextPlannerStatus(status: PlannerStatus): PlannerStatus {
  const order: PlannerStatus[] = ['todo', 'doing', 'done'];
  return order[(order.indexOf(status) + 1) % order.length];
}

/** برچسب متنی ارزیابی کار */
export function plannerEvalLabel(n: number): string {
  return n >= 5 ? 'عالی' : n === 4 ? 'خوب' : n === 3 ? 'متوسط' : n === 2 ? 'ضعیف' : n === 1 ? 'ناکافی' : 'ارزیابی نشده';
}

/**
 * افزودن یا ویرایش کار.
 * کار نو همیشه بالای فهرست قرار می‌گیرد و شناسه/زمان ساخت می‌گیرد (رفتار قبلی).
 */
export function upsertPlannerTask(
  plans: PlannerTask[],
  task: PlannerTask,
  newId: () => string,
  now: number = Date.now(),
): PlannerTask[] {
  const exists = plans.some((p) => p.id === task.id);
  return exists
    ? plans.map((p) => (p.id === task.id ? task : p))
    : [{ ...task, id: newId(), createdAt: now }, ...plans];
}

/** تغییر وضعیت یک کار در چرخهٔ وضعیت‌ها */
export function cyclePlannerStatus(plans: PlannerTask[], taskId: string, now: number = Date.now()): PlannerTask[] {
  return plans.map((p) =>
    p.id === taskId
      ? { ...p, status: nextPlannerStatus(p.status), doneAt: nextPlannerStatus(p.status) === 'done' ? now : undefined }
      : p,
  );
}

/** حذف یک کار */
export function removePlannerTask(plans: PlannerTask[], taskId: string): PlannerTask[] {
  return plans.filter((p) => p.id !== taskId);
}

/** گروه‌بندی کارها بر اساس اولویت به ترتیب بالا، متوسط، پایین (برای گزارش متنی) */
export function groupByPriority(tasks: PlannerTask[]): Record<PlannerPriority, PlannerTask[]> {
  return {
    high: tasks.filter((p) => p.priority === 'high'),
    medium: tasks.filter((p) => p.priority === 'medium'),
    low: tasks.filter((p) => p.priority === 'low'),
  };
}
