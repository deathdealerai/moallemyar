/**
 * معلم‌یار — ترجمهٔ پرامپت فارسی به انگلیسی پیش از تصویرسازی (کار ۵۹)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا: موتورهای تصویر، پرامپت فارسی را نمی‌فهمند و تصویرِ بی‌ربط می‌سازند.
 * آزمون ۲۳ آذر: پرامپت فارسی → «مرد در استادیوم»، همان درخواست به انگلیسی →
 * نمودار درست چرخهٔ آب. پس پیش از فراخوانی موتور، یک ترجمهٔ ارزان انجام می‌شود
 * و **هر دو** (انگلیسی + متن اصلی برای حفظ جزئیات) به موتور می‌رود.
 *
 * بدون کلید هم امن است: ترجمه شکست بخورد، همان پرامپت اصلی می‌رود.
 */
import { GEMINI_BASE } from '../../lib/teacher/aiRemote';
import { platformKeys } from './keys';

const TRANSLATE_MODEL = 'gemini-3.1-flash-lite';
const MAX_PROMPT = 1200;

/** آیا متن فارسی/عربی است؟ (برای صرف‌نظر از ترجمه در پرامپت انگلیسی) */
export function needsTranslation(text: string): boolean {
  const persian = (String(text || '').match(/[\u0600-\u06FF]/g) || []).length;
  const letters = (String(text || '').match(/[A-Za-z\u0600-\u06FF]/g) || []).length;
  return letters > 0 && persian / letters > 0.15;
}

const SYSTEM = [
  'Translate the user text into a short English image-generation prompt.',
  'Keep every concrete detail: subject, objects, labels, style, colors, audience, numbers.',
  'Do not add commentary, quotes or explanations — output one line of English only.',
  'The text may be Persian; never leave Persian words in the answer.',
].join(' ');

/**
 * ترجمهٔ پرامپت به انگلیسی.
 * @returns متن انگلیسی یا null اگر کلید نبود/خطا داد (در این حالت پرامپت اصلی می‌رود)
 */
export async function translatePromptToEnglish(prompt: string, userKey?: string): Promise<string | null> {
  const text = String(prompt || '').trim().slice(0, MAX_PROMPT);
  if (!text || !needsTranslation(text)) return null;
  const keys = userKey ? [userKey, ...(await platformKeys('gemini'))] : await platformKeys('gemini');
  for (const key of keys.slice(0, 3)) {
    try {
      const res = await fetch(`${GEMINI_BASE}/${TRANSLATE_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { maxOutputTokens: 256, temperature: 0.1 },
        }),
      });
      if (!res.ok) continue;
      const j = (await res.json()) as any;
      const parts = j?.candidates?.[0]?.content?.parts;
      const out = Array.isArray(parts) ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('').trim() : '';
      const clean = out.replace(/^```[a-z]*\n?|```$/g, '').replace(/^["'«]|["'»]$/g, '').replace(/\s+/g, ' ').trim();
      if (!clean) continue;
      if (/[\u0600-\u06FF]/.test(clean)) continue; // ترجمهٔ نیمه‌کاره پذیرفته نمی‌شود
      return clean.slice(0, MAX_PROMPT);
    } catch {
      /* کلید/شبکهٔ همین کلید شکست خورد → کلید بعدی */
    }
  }
  return null;
}

/** ترکیب نهایی پرامپت موتور: انگلیسی برای فهم + متن اصلی برای حفظ جزئیات */
export function buildEnginePrompt(original: string, english: string | null): string {
  if (!english) return original;
  return `${english}\n(Original request: ${String(original).slice(0, 600)})`;
}
