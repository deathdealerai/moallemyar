#!/usr/bin/env node
/**
 * معلم‌یار — ساخت دادهٔ «مناسبت‌ها و تعطیلات قمری» از منبع رسمی (کار ۶۰)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * منبع: وب‌سرویس holidayapi.ir که داده‌اش بر پایهٔ تقویم رسمی کشور و
 * وب‌سایت time.ir (مرکز تقویم مؤسسهٔ ژئوفیزیک دانشگاه تهران) است.
 * هر روز جداگانه خوانده می‌شود چون سرویس، فهرست سالانه نمی‌دهد.
 *
 * خروجی: lib/calendar/officialOccasions.ts (فقط روزهایی که مناسبت دارند)
 * اجرا: node tools/data/fetch-official-occasions.mjs 1404 1410
 *
 * «ممکن است تغییر کند»: تقویم رسمی هر سال تجدیدنظر می‌شود؛ اجرای دوبارهٔ همین
 * اسکریپت داده را تازه می‌کند و آزمون test/run.ts پوشش سال‌ها را بررسی می‌کند.
 */
import fs from 'node:fs';

const BASE = 'https://holidayapi.ir/jalali';
const [fromArg, toArg] = process.argv.slice(2);
const from = Number(fromArg || 1404);
const to = Number(toArg || 1410);
const CONCURRENCY = 8;

const pad = (n) => String(n).padStart(2, '0');

async function fetchDay(y, m, d) {
  const url = `${BASE}/${y}/${pad(m)}/${pad(d)}`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (res.status === 404) return null; // تاریخ ناموجود (ماه ۲۹/۳۰ روزه)
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      return json;
    } catch (e) {
      if (attempt === 2) {
        console.warn(`⚠ ${y}/${m}/${d}: ${e.message}`);
        return undefined; // نامعلوم — بعداً گزارش می‌شود
      }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return undefined;
}

async function main() {
  const out = {};
  let days = 0;
  let unknown = 0;
  for (let y = from; y <= to; y += 1) {
    out[y] = {};
    const jobs = [];
    for (let m = 1; m <= 12; m += 1) {
      for (let d = 1; d <= 31; d += 1) {
        if (d > 30 && m !== 12) continue;
        jobs.push({ m, d });
      }
    }
    let idx = 0;
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        while (idx < jobs.length) {
          const { m, d } = jobs[idx];
          idx += 1;
          const json = await fetchDay(y, m, d);
          if (json === undefined) { unknown += 1; continue; }
          if (!json) continue;
          days += 1;
          const events = (json.events || []).map((e) => ({
            title: String(e.description || '').replace(/\s+/g, ' ').trim(),
            holiday: !!e.is_holiday,
            religious: !!e.is_religious,
          })).filter((e) => e.title);
          if (!events.length) continue;
          out[y][`${pad(m)}-${pad(d)}`] = events;
        }
      }),
    );
    const count = Object.keys(out[y]).length;
    console.log(`سال ${y}: ${count} روز با مناسبت`);
  }

  const header = `/**
 * معلم‌یار — مناسبت‌ها و تعطیلات رسمی و قمری (دادهٔ تولیدشده — دستی ویرایش نکن)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * منبع: وب‌سرویس holidayapi.ir بر پایهٔ تقویم رسمی کشور (time.ir — مرکز تقویم
 * مؤسسهٔ ژئوفیزیک دانشگاه تهران). گرفتن دوباره: node tools/data/fetch-official-occasions.mjs
 * تاریخ تولید: ${new Date().toISOString().slice(0, 10)} — «ممکن است تغییر کند»
 *
 * holiday: تعطیل رسمی · religious: مناسبت قمری (تقویم هجری قمری)
 */
export type Occasion = { title: string; holiday: boolean; religious: boolean };
export const OCCASION_YEARS = [${Object.keys(out).join(', ')}] as const;
export const OCCASIONS: Record<number, Record<string, Occasion[]>> = ${JSON.stringify(out, null, 0)};
`;
  fs.mkdirSync('lib/calendar', { recursive: true });
  fs.writeFileSync('lib/calendar/officialOccasions.ts', header);
  console.log(`\n✅ ${Object.keys(out).length} سال، ${days} روز با مناسبت، ${unknown} روز نامعلوم`);
  console.log(`   حجم فایل: ${(fs.statSync('lib/calendar/officialOccasions.ts').size / 1024).toFixed(0)}KB`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
