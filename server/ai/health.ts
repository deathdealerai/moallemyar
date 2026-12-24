/**
 * معلم‌یار — وضعیت سرویس هوش مصنوعی (فقط «آماده/نیست»، بدون هیچ کلیدی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا؟ وقتی یک پلهٔ زنجیره بی‌صدا رد می‌شود، تشخیص بی‌مدرک حدس می‌شود.
 * این تابع فقط می‌گوید هر موتور کلید/env دارد یا نه — نه مقدار، نه طول، نه بخشی
 * از کلید. GET /api/ai/chat همین را برمی‌گرداند.
 */
import { EXTRA_PROVIDERS } from '../../lib/teacher/extraProviders';

function present(name: string): boolean {
  try {
    const v = process.env[name];
    return typeof v === 'string' && v.trim().length > 0;
  } catch {
    return false;
  }
}

export type EngineStatus = Record<string, boolean>;

/** فهرست موتورها و آماده‌بودنشان (بدون افشای هیچ بخشی از کلید) */
export function engineStatus(): EngineStatus {
  const list: EngineStatus = {
    gemini: present('GEMINI_API_KEYS'),
    groq: present('GROQ_API_KEYS'),
  };
  // فقط-کلید-شخصی‌ها (keyOnly) هیچ‌وقت پلهٔ پلتفرم نیستند؛ همیشه false
  for (const p of EXTRA_PROVIDERS) list[p.id] = !p.keyOnly && !!p.env && present(p.env);
  list.keyless = true; // موتور بدون کلید همیشه در دسترس است (وابسته به شبکه)
  return list;
}
