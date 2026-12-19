/**
 * معلم‌یار — تبدیل سند دانش‌آموزان (PDF یا عکس) به CSV برای «وارد کردن اطلاعات»
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 *  • PDF متنی: extractText و سپس زنجیرهٔ موتورهای چت؛ PDF اسکن‌شده یا ناموفق
 *    با ورودی تصویری Gemini بازخوانی می‌شود.
 *  • عکس/PDF تصویری: خواندن متن فقط با Gemini ورودی تصویری (inlineData) — کلید از
 *    env سرور یا کلید شخصی معلم؛ بدون هیچ وابستگی جدید و بدون کلید در مرورگر.
 *  • خروجی هر دو مسیر یکسان است: CSV سخت‌گیرانه که از همان مسیر قبلیِ
 *    csvTextToGrid → rowsToStudents → پیش‌نمایش/ادغام عبور میکند.
 */
import { askTeacherAI, GEMINI_BASE, GEMINI_MODEL_PREFERENCE } from '../../lib/teacher/aiRemote';
import { remoteErrorFa, type RemoteErr } from '../../lib/teacher/aiErrors';
import { looksLikeHeaderCell, rowsToStudents } from '../../lib/smartParse';
import { platformKeys } from './keys';

export type StudentsCsvOk = { ok: true; csv: string; engine?: string; model?: string };
export type StudentsCsvErr = {
  ok: false;
  code: 'no-students' | RemoteErr['code'];
  message: string;
  retryAfterSec?: number;
};
export type StudentsCsvResult = StudentsCsvOk | StudentsCsvErr;

/** پرامپت سخت‌گیرانهٔ تبدیل به CSV — خروجی فقط سرستون و ردیف، بدون هیچ متن دیگر */
export const CSV_SYSTEM = [
  'تو مبدل فهرست دانش‌آموزانِ سند یا تصویر به CSV هستی. خروجی فقط و فقط یک جدول CSV است:',
  'سرستون دقیق: نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد',
  'قواعد سخت:',
  '1) هیچ متنی جز CSV نده؛ بدون توضیح، بدون جملهٔ معرفی، بدون فنس کد ```.',
  '2) هر ردیف یک دانش‌آموز است؛ ستون ناموجود خالی بماند.',
  '3) اعداد لاتین شوند: کد ملی ۱۰ رقمی، تلفن ۱۱ رقم با 09، تاریخ مثل 1403/01/15.',
  '4) نام و نام خانوادگی را از هم جدا کن؛ اگر جدا نشدند همه در «نام» بگذار و «نام خانوادگی» را خالی کن.',
  '5) جدول را با توجه به جایگاه سرستون‌ها بخوان؛ شماره ردیف، جمع، امضا و متن سربرگ را دانش‌آموز حساب نکن.',
  '6) فقط اطلاعاتی را بنویس که در سند دیده می‌شود؛ حدس نزن و نام‌ها را ترجمه یا اصلاح نکن.',
  '7) اگر سند اصلاً فهرست دانش‌آموز نیست یا متنی خوانده نمیشود، فقط بنویس: NO_STUDENTS',
].join('\n');

const NO_STUDENTS = 'NO_STUDENTS';
const NO_STUDENTS_RE = new RegExp(`(^|\\s)${NO_STUDENTS}(\\s|$)`);

const dedupe = (a: string[], b: string[]) => [...new Set([...a, ...b])].slice(0, 8);

function splitCells(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && /[,;\t\u060c]/.test(ch)) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * پاکسازی خروجی مدل: حذف فنس کد و جملات اضافه، پیدا کردن سرستون،
 * نگه داشتن فقط ردیفهای جدولی. خروجی null یعنی فهرست دانش‌آموزی در کار نیست.
 */
export function normalizeStudentsCsv(raw: string): string | null {
  let s = String(raw || '').replace(/\r\n?/g, '\n').trim();
  if (!s) return null;
  s = s.replace(/^```[a-zA-Z]*\n/, '').replace(/\n?```$/, '').trim();
  if (NO_STUDENTS_RE.test(s)) return null;
  const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;

  // اگر مدل قبل/بعد CSV توضیح داده: از ردیف سرستون (یا اولین ردیف جدولی) شروع کن
  const headerIdx = lines.findIndex(
    (l) => splitCells(l).filter((c) => looksLikeHeaderCell(c)).length >= 2,
  );
  let use = (headerIdx >= 0 ? lines.slice(headerIdx) : lines).filter((l) => splitCells(l).length >= 2);
  if (!use.length) return null;
  // فقط سرستون بدون هیچ ردیف داده ← فهرستی در کار نیست
  if (headerIdx >= 0 && use.length < 2) return null;
  if (headerIdx < 0 && use.length === 1 && splitCells(use[0]).filter((c) => looksLikeHeaderCell(c)).length >= 2) {
    return null;
  }
  const csv = use.slice(0, 501).join('\n');
  if (!rowsToStudents(use.slice(0, 501).map(splitCells)).length) return null;
  return csv; // سقف ۵۰۰ دانش‌آموز در هر ورود
}

function errFromRemote(e: RemoteErr): StudentsCsvErr {
  return { ok: false, code: e.code, message: e.message, ...(e.retryAfterSec ? { retryAfterSec: e.retryAfterSec } : {}) };
}

/** متن استخراجشده از PDF → CSV با همان زنجیرهٔ موتورهای چت */
export async function textToCsv(
  docText: string,
  fileName: string,
  opts?: { userGeminiKey?: string },
): Promise<StudentsCsvResult> {
  try {
    const geminiKeys = opts?.userGeminiKey
      ? dedupe([opts.userGeminiKey], await platformKeys('gemini'))
      : await platformKeys('gemini');
    const groqKeys = await platformKeys('groq');
    const res = await askTeacherAI([{ role: 'user', content: `فهرست دانش‌آموزان از سند «${fileName}»:\n${docText}` }], {
      apiKeys: geminiKeys,
      groqKeys,
      systemPrompt: CSV_SYSTEM,
    });
    if (!res.ok) return errFromRemote(res);
    const csv = normalizeStudentsCsv(res.text);
    if (!csv) {
      return { ok: false, code: 'no-students', message: 'متن سند خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ سند فهرست کلاس را بفرست.' };
    }
    return { ok: true, csv, engine: res.engine, ...(res.modelUsed ? { model: res.modelUsed } : {}) };
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  }
}

/** عکس/PDF تصویری → CSV با Gemini inlineData؛ کلید فقط سمت سرور */
export async function imageToCsv(
  base64: string,
  mime: string,
  fileName: string,
  opts?: { userGeminiKey?: string },
): Promise<StudentsCsvResult> {
  const documentLabel = mime === 'application/pdf' ? 'PDF' : 'تصویر';
  const keys = opts?.userGeminiKey
    ? dedupe([opts.userGeminiKey], await platformKeys('gemini'))
    : await platformKeys('gemini');
  if (!keys.length) {
    return {
      ok: false,
      code: 'key',
      message: `خواندن ${documentLabel} به کلید Gemini نیاز دارد؛ در تنظیمات دستیار کلید اضافه کن یا بعداً دوباره تلاش کن.`,
    };
  }

  let limitErr: StudentsCsvErr | null = null;
  let keyErr: StudentsCsvErr | null = null;
  let unknownErr: StudentsCsvErr = { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };

  for (const key of keys) {
    for (const model of GEMINI_MODEL_PREFERENCE) {
      try {
        const res = await fetch(`${GEMINI_BASE}/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: CSV_SYSTEM }] },
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: mime, data: base64 } },
                  { text: `فهرست دانش‌آموزانِ ${documentLabel} «${fileName}» را به CSV تبدیل کن.` },
                ],
              },
            ],
            generationConfig: { maxOutputTokens: 4096 },
          }),
        });
        if (res.status === 404) continue; // مدل منقضی برای این کلید → مدل بعدی
        if (res.status === 429) {
          const ra = Number(res.headers.get('Retry-After') || 0);
          limitErr = { ok: false, code: 'limit', message: remoteErrorFa('limit', ra), ...(ra > 0 ? { retryAfterSec: ra } : {}) };
          break; // این کلید سهمیهاش پر است → کلید بعدی
        }
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          keyErr = { ok: false, code: 'key', message: remoteErrorFa('key') };
          break; // کلید نامعتبر → کلید بعدی
        }
        if (!res.ok) {
          unknownErr = { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
          break;
        }
        const j = await res.json();
        const parts = j?.candidates?.[0]?.content?.parts;
        const text = Array.isArray(parts)
          ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
          : '';
        if (NO_STUDENTS_RE.test(text.replace(/^```[a-zA-Z]*\n?/, '').trim())) {
          return { ok: false, code: 'no-students', message: `${documentLabel} خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ نسخهٔ واضح‌تری از فهرست کلاس انتخاب کن.` };
        }
        const csv = normalizeStudentsCsv(text);
        if (csv) return { ok: true, csv, model };
        unknownErr = { ok: false, code: 'no-students', message: `${documentLabel} خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ نسخهٔ واضح‌تری از فهرست کلاس انتخاب کن.` };
        break; // پاسخ رسید ولی به درد نخورد → کلید بعدی
      } catch {
        unknownErr = { ok: false, code: 'network', message: remoteErrorFa('network') };
        break;
      }
    }
  }
  return limitErr || keyErr || unknownErr;
}

/** OCR تصویری برای PDF اسکن‌شده یا جدولی که استخراج متن آن قابل اتکا نیست. */
export function pdfToCsv(
  base64: string,
  fileName: string,
  opts?: { userGeminiKey?: string },
): Promise<StudentsCsvResult> {
  return imageToCsv(base64, 'application/pdf', fileName, opts);
}
