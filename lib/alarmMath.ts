/**
 * محاسبات خالص آلارم (بدون وابستگی به پلتفرم) — قابل تست در Node
 */
import type { CalEvent } from './store';
import { toGregorian, toEn } from './persian';

export const ALARM_HORIZON_DAYS = 90;
export const ALARM_MAX_SCHEDULED = 48;

/** «1405-09-20» + «08:30» → Date میلادی (null اگر نامعتبر باشد) */
export function alarmDate(dateKey: string, time: string): Date | null {
  try {
    const [jy, jm, jd] = String(dateKey).split('-').map((x) => parseInt(toEn(x), 10));
    const [hh, mm] = toEn(String(time || '00:00'))
      .replace(/[^\d:]/g, '')
      .split(':')
      .map((x) => parseInt(x, 10));
    if (!jy || !jm || !jd) return null;
    const [gy, gm, gd] = toGregorian(jy, jm, jd);
    const d = new Date(gy, gm - 1, gd, hh || 0, mm || 0, 0, 0);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/** آلارم‌های معتبر آیندهٔ تقویم، مرتب بر اساس زمان */
export function upcomingAlarms(
  events: CalEvent[],
  opts: { from?: Date; horizonDays?: number; max?: number } = {}
): { event: CalEvent; when: Date }[] {
  const from = opts.from || new Date();
  const horizon = (opts.horizonDays ?? ALARM_HORIZON_DAYS) * 86400000;
  const out: { event: CalEvent; when: Date }[] = [];
  (events || []).forEach((e) => {
    if (!e || e.type !== 'alarm' || !e.time) return;
    const when = alarmDate(e.dateKey, e.time);
    if (!when) return;
    const diff = when.getTime() - from.getTime();
    if (diff <= 0 || diff > horizon) return;
    out.push({ event: e, when });
  });
  out.sort((a, b) => a.when.getTime() - b.when.getTime());
  return out.slice(0, opts.max ?? ALARM_MAX_SCHEDULED);
}
