/**
 * معلم‌یار — ارائه‌دهندههای AI افزوده، سمت سرور
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * دادهٔ ارائه‌دهندهها در lib/teacher/extraProviders (مشترک) است؛
 * اینجا فقط خواندن env سرور (کلید پلتفرم اختیاری هر ارائه‌دهنده) اضافه می‌شود.
 * بدون نمایش کلید به کلاینت — همان قرارداد GEMINI_API_KEYS/GROQ_API_KEYS.
 */
import { EXTRA_PROVIDERS, extraProvider, isExtraProviderId } from '../../lib/teacher/extraProviders';
import type { ExtraProvider, ExtraProviderId } from '../../lib/teacher/extraProviders';

export { EXTRA_PROVIDERS, extraProvider, isExtraProviderId };
export type { ExtraProvider, ExtraProviderId };

/** کلیدهای پلتفرم یک ارائه‌دهندهٔ افزوده از env سرور (اختیاری؛ خالی = فقط کلید شخصی معلم) */
export function envExtraKeys(id: ExtraProviderId): string[] {
  const prov = extraProvider(id);
  // فقط-کلید-شخصی (مثل SambaNova): هرگز کلید پلتفرم از env خوانده نمی‌شود
  if (!prov || prov.keyOnly || !prov.env) return [];
  let raw = '';
  try {
    const v = process.env[prov.env];
    raw = typeof v === 'string' ? v : '';
  } catch {
    raw = '';
  }
  return raw
    .split(/[,;\n]/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 20);
}
