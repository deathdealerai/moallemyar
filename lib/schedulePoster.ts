import { ScheduleItem } from './store';
import { toFa, weekDayNameOfKey, shortDateLabel, todayKeyJ } from './persian';

/** روزهای هفتهٔ کاری مدرسه (شنبه تا پنجشنبه) */
export const WEEK_DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه'];

export type PosterCell = { period: number; subject: string; className: string; room: string; teacher: string };
export type PosterColumn = { day: number; title: string; cells: PosterCell[] };
export type PosterData = {
  title: string;
  subtitle: string;
  school: string;
  teacherName: string;
  year: string;
  columns: PosterColumn[];
  periods: number[];
  footer: string;
};

/** دادهٔ پوستر برنامهٔ کلاسی را از داده‌های ذخیره‌شده می‌سازد */
export function buildPosterData(args: {
  schedule: ScheduleItem[];
  year: string;
  school: string;
  teacherName: string;
  onlyDay?: number;
  /** محدودکردن پوستر به یک کلاس (جدول هفتگی هر کلاس) */
  onlyClass?: { classId?: string; className?: string };
}): PosterData {
  const { schedule, year, school, teacherName, onlyDay, onlyClass } = args;
  const items = schedule
    .filter((s) => (s.year || year) === year)
    .filter((s) => {
      if (!onlyClass) return true;
      if (s.classId && onlyClass.classId) return s.classId === onlyClass.classId;
      return !!onlyClass.className && s.className === onlyClass.className;
    });
  const days = typeof onlyDay === 'number' ? [onlyDay] : WEEK_DAYS.map((_, i) => i);

  const columns: PosterColumn[] = days.map((d) => ({
    day: d,
    title: WEEK_DAYS[d] || '',
    cells: items
      .filter((s) => s.day === d)
      .sort((a, b) => a.period - b.period)
      .map((s) => ({ period: s.period, subject: s.subject, className: s.className, room: s.room || '', teacher: s.teacher || '' })),
  }));

  const maxPeriod = Math.max(6, ...items.map((s) => s.period || 0));
  const periods: number[] = [];
  for (let p = 1; p <= maxPeriod; p++) periods.push(p);

  return {
    title: 'برنامهٔ کلاسی',
    subtitle: `${onlyClass?.className ? `${onlyClass.className} — ` : ''}${typeof onlyDay === 'number' ? `روز ${WEEK_DAYS[onlyDay]}` : 'هفتگی'}`,
    school: school || '',
    teacherName: teacherName || '',
    year,
    columns,
    periods,
    footer: 'ساخته‌شده با معلم‌یار — دستیار هوشمند معلم',
  };
}

const esc = (s: string) =>
  String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** HTML راست‌به‌چپ و آمادهٔ چاپ — برای PDF بومی (expo-print) و چاپ مرورگر */
export function buildPosterHtml(d: PosterData): string {
  const head = `
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Vazirmatn', 'Tahoma', 'DejaVu Sans', sans-serif; direction: rtl; margin: 0; color: #1B2559; background: #fff; }
    .wrap { padding: 6px 4px 10px; }
    .brandbar { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #4F7B7E; padding-bottom: 8px; margin-bottom: 12px; }
    .brand { font-size: 15px; font-weight: 800; color: #4F7B7E; }
    .brand small { display: block; font-size: 10px; font-weight: 500; color: #6B7280; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { font-size: 11px; color: #6B7280; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #CFDFDF; padding: 5px 6px; vertical-align: middle; font-size: 10px; }
    th { background: #4F7B7E; color: #fff; font-size: 10.5px; }
    th.period { width: 46px; background: #3A5E61; }
    td.period { background: #EFF4F4; text-align: center; font-weight: 800; color: #4F7B7E; font-size: 12px; }
    .subject { font-weight: 800; font-size: 11px; }
    .meta { color: #6B7280; font-size: 8.8px; margin-top: 2px; }
    .empty { color: #C4C4D4; }
    .foot { margin-top: 12px; display: flex; justify-content: space-between; font-size: 9px; color: #8A8AA3; }
  </style>`;

  const header = `
    <div class="brandbar">
      <div class="brand"><img src="/icons/v4/icon-192.png" alt="معلم‌یار" style="width:34px;height:34px;border-radius:8px;vertical-align:middle;margin-left:8px">معلم‌یار<small>دستیار هوشمند معلم</small></div>
      <div style="text-align:left;font-size:10px;color:#6B7280;line-height:1.7">
        <div>${esc(d.school)}</div>
        <div>${d.teacherName ? 'معلم: ' + esc(d.teacherName) : ''}</div>
      </div>
    </div>
    <h1>${esc(d.title)} <span style="font-size:12px;color:#4F7B7E">(${esc(d.subtitle)})</span></h1>
    <div class="sub">سال تحصیلی ${toFa(d.year)}</div>`;

  const dayHead = d.columns.map((c) => `<th>${esc(c.title)}</th>`).join('');
  const body = d.periods
    .map((p) => {
      const cells = d.columns
        .map((c) => {
          const cell = c.cells.find((x) => x.period === p);
          if (!cell) return `<td class="empty">—</td>`;
          const meta = [cell.className, cell.room ? `کلاس ${cell.room}` : '', cell.teacher].filter(Boolean).join(' • ');
          return `<td><div class="subject">${esc(cell.subject)}</div>${meta ? `<div class="meta">${esc(meta)}</div>` : ''}</td>`;
        })
        .join('');
      return `<tr><td class="period">زنگ ${toFa(p)}</td>${cells}</tr>`;
    })
    .join('');

  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${esc(d.title)} — ${toFa(d.year)}</title>${head}</head>
  <body><div class="wrap">
    ${header}
    <table><thead><tr><th class="period">زنگ</th>${dayHead}</tr></thead><tbody>${body}</tbody></table>
    <div class="foot"><span>${esc(d.footer)}</span><span>تاریخ چاپ: ${esc(weekDayNameOfKey(todayKeyJ()))} ${esc(shortDateLabel(todayKeyJ()))}</span></div>
  </div></body></html>`;
}

/** گزارش متنی برنامهٔ کلاسی برای اشتراک‌گذاری در پیام‌رسان‌ها */
export function buildPosterText(d: PosterData): string {
  const lines: string[] = [];
  lines.push(`📚 ${d.title} (${d.subtitle})`);
  if (d.school) lines.push(`🏫 ${d.school}`);
  lines.push(`📅 سال تحصیلی ${toFa(d.year)}`);
  lines.push('');
  d.columns.forEach((c) => {
    lines.push(`▫️ ${c.title}`);
    if (!c.cells.length) {
      lines.push('   — برنامه‌ای ثبت نشده');
    } else {
      c.cells.forEach((cell) => {
        const meta = [cell.className, cell.room ? `کلاس ${cell.room}` : '', cell.teacher].filter(Boolean).join(' • ');
        lines.push(`   زنگ ${toFa(cell.period)}: ${cell.subject}${meta ? ` — ${meta}` : ''}`);
      });
    }
    lines.push('');
  });
  lines.push(d.footer);
  return lines.join('\n');
}
