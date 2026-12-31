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
import { repairClassName } from '../../lib/domain/classDetect';
import { platformKeys } from './keys';
import { hasJunkGlyphs } from './garbled';

export type StudentsCsvOk = {
  ok: true;
  csv: string;
  /** نام کلاس/پایه که از سند خوانده شد (اگر خوانا بود) */
  className?: string;
  /** شعبه/الف‌ب که از سند خوانده شد (اگر خوانا بود) */
  section?: string;
  engine?: string;
  model?: string;
};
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
  'سرستون دقیق: نام,نام خانوادگی,نام پدر,کد دانش‌آموزی,کد ملی,تلفن,تاریخ تولد',
  'قواعد سخت:',
  '1) هیچ متنی جز CSV نده؛ بدون توضیح، بدون جملهٔ معرفی، بدون فنس کد ```.',
  '2) هر ردیف یک دانش‌آموز است؛ ستون ناموجود خالی بماند.',
  '3) اعداد لاتین شوند: کد ملی ۱۰ رقمی، تلفن ۱۱ رقم با 09، تاریخ مثل 1403/01/15.',
  '3b) «کد دانش‌آموزی» (کد مدرسه/دفتر آمار/شمارهٔ دانش‌آموزی) با «کد ملی» یکی نیست: هر کدام را در ستون خودش بگذار.',
  '    اگر سند فقط کد دانش‌آموزی دارد، فقط ستون «کد دانش‌آموزی» را پر کن و «کد ملی» را خالی بگذار (و برعکس).',
  '4) نام و نام خانوادگی را از هم جدا کن و هر کدام را در ستون خودش بگذار: «نام» = نام کوچک، «نام خانوادگی» = فامیل. اگر جدا نشدند همه در «نام» بگذار و «نام خانوادگی» را خالی کن.',
  '4b) در جدول مدرسه ستون «نام خانوادگی و نام» اول فامیل را می‌نویسد و بعد نام کوچک؛ پس «اسعدی رضا» یعنی نام خانوادگی = اسعدی و نام = رضا. ترتیب سند را معکوس نکن و فامیل را در ستون «نام» نگذار. فامیل چندبخشی را کامل و یک‌جا در «نام خانوادگی» بنویس (رحیمی رضایی، شش بلوکی، حسین بیگی، عاطف فر، احمدی دوقزلو، ایوبیان خوش). «سید/سیده» جزء نام کوچک است («سیدامیرحسین»).',
  '4c) هرچه در ستون نام نوشته شده کامل بیاور و هیچ واژه‌ای را حذف نکن؛ ولی واژهٔ ساختگی اضافه نکن — هر واژه باید در همان سلول دیده شود.',
  '5) جدول را با توجه به جایگاه سرستون‌ها بخوان؛ شماره ردیف، جمع، امضا و متن سربرگ را دانش‌آموز حساب نکن.',
  '6) فقط اطلاعاتی را بنویس که در سند دیده می‌شود؛ حدس نزن و نام‌ها را ترجمه یا اصلاح نکن.',
  '7) اگر سند اصلاً فهرست دانش‌آموز نیست یا متنی خوانده نمیشود، فقط بنویس: NO_STUDENTS',
  '8) اگر متن سند به‌هم‌ریخته و ناخوانا بود (حروف نامربوط یا جایگزین‌شده)، هیچ نامی حدس نزن و فقط بنویس: NO_STUDENTS',
  '9) نام کلاس و شعبهٔ سند: پیش از جدول، یک خط بده به این شکل دقیق: CLASS: <نام کلاس> | <شعبه>',
  '   نمونه: CLASS: هفتم ۱ | الف — اگر شعبه در سند نبود: CLASS: هفتم ۱ | -  — اگر هیچ کلاسی در سند نبود: CLASS: -',
  '   بعد از همین یک خط، جدول CSV را بیاور. هیچ خط دیگری جز CLASS و CSV ننویس.',
].join('\n');

const NO_STUDENTS = 'NO_STUDENTS';
const NO_STUDENTS_RE = new RegExp(`(^|\\s)${NO_STUDENTS}(\\s|$)`);

/** خط سربرگ کلاس که مدل پیش از جدول می‌دهد: «CLASS: هفتم ۱ | الف» */
const CLASS_LINE_RE = /^[ \t]*(?:CLASS|کلاس|کلاس\/شعبه)[ \t]*[:：][ \t]*(.+?)[ \t]*$/gim;

export type StudentsDocMeta = { className?: string; section?: string };

function cleanMetaPart(value: string): string {
  // فقط برچسب («کلاس:»، «شعبه:») برداشته می‌شود؛ خودِ نام دست‌نخورده می‌ماند
  // تا «پایهٔ نهم ب» به «نهم ب» تبدیل نشود.
  return repairClassName(
    String(value || '')
    .replace(/^\s*(کلاس|شعبه)\s*[:：]\s*/, '')
    .replace(/^\s*(کلاس|شعبه)\s+/, '')
    .replace(/^[-—–]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60),
  );
}

/**
 * جدا کردن «نام کلاس/شعبه» از خروجی مدل.
 * مدل موظف است یک خط `CLASS: ... | ...` پیش از CSV بدهد؛ اگر نداد، هیچ چیز
 * حدس زده نمی‌شود و بقیهٔ متن مثل قبل به CSV تبدیل می‌شود.
 */
export function parseClassMeta(raw: string): { meta: StudentsDocMeta; rest: string } {
  let className = '';
  let section = '';
  const rest = String(raw || '').replace(CLASS_LINE_RE, (_full: string, value: string) => {
    // جداکننده‌های رایج: | ، , ؛ ; — – - و حتی بدون جداکننده («کلاس: نهم ب شعبه: ۲»)
    const parts = String(value)
      .split(/[|،,;؛—–]|\s-\s/)
      .map((x) => x.trim())
      .filter(Boolean);
    for (const part of parts) {
      const isSection = /^\s*شعبه/.test(part);
      const cleaned = cleanMetaPart(part);
      if (!cleaned) continue;
      if (isSection) {
        if (!section) section = cleaned;
      } else if (!className) {
        className = cleaned;
      } else if (!section) {
        section = cleaned;
      }
    }
    return '';
  });
  return { meta: { ...(className ? { className } : {}), ...(section ? { section } : {}) }, rest };
}

/** خروجی مدل → CSV سالم + کلاس/شعبهٔ خوانده‌شده */
export function parseStudentsDoc(raw: string): { csv: string | null } & StudentsDocMeta {
  const { meta, rest } = parseClassMeta(raw);
  return { ...meta, csv: normalizeStudentsCsv(rest) };
}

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

/**
 * آیا CSV برگشته «ناقص/مشکوک» است؟ (در این حالت مدل دقیق‌تر هم امتحان می‌شود)
 * نشانه‌ها: ردیف بی‌نام، کد نامعتبر، یا نبود نام خانوادگی.
 * عمداً سخت‌گیر نیست تا مسیر سریع (~۲ثانیه) در حالت عادی حفظ شود.
 */
export function looksWeakStudentsCsv(csv: string): boolean {
  const rows = String(csv || '')
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(/[,;\t\u060c]/).map((c) => c.trim()))
    .filter((r) => r.some(Boolean));
  if (!rows.length) return true;
  let bad = 0;
  for (const r of rows) {
    const first = r[0] || '';
    const last = r[1] || '';
    const nid = (r[3] || '').replace(/\D/g, '');
    const noName = !first || !last;
    const sillyNid = nid !== '' && (nid.length < 9 || nid.length > 10);
    // نامی که گلیف جانشین/خصوصی دارد یعنی متن مبنا خراب بوده؛ قابل قبول نیست
    const junkName = hasJunkGlyphs(first) || hasJunkGlyphs(last) || hasJunkGlyphs(r[2] || '');
    if (noName || sillyNid || junkName) bad++;
  }
  return bad / rows.length > 0.2;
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
    const parsed = parseStudentsDoc(res.text);
    if (!parsed.csv) {
      return { ok: false, code: 'no-students', message: 'متن سند خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ سند فهرست کلاس را بفرست.' };
    }
    return {
      ok: true,
      csv: parsed.csv,
      engine: res.engine,
      ...(res.modelUsed ? { model: res.modelUsed } : {}),
      ...(parsed.className ? { className: parsed.className } : {}),
      ...(parsed.section ? { section: parsed.section } : {}),
    };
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
  kind: 'image' | 'pdf' = mime === 'application/pdf' ? 'pdf' : 'image',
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

  // ترتیب مدل‌ها: اول مدل سریع (flash-lite روی جدول‌های مدرسه در ~۲ثانیه همان
  // نتیجهٔ مدل سنگین را می‌دهد) و اگر خروجی ناقص بود مدل دقیق‌تر (۳٫۷-flash).
  const models: readonly string[] = kind === 'pdf'
    ? ['gemini-3.1-flash-lite', 'gemini-3.7-flash', ...GEMINI_MODEL_PREFERENCE]
    : GEMINI_MODEL_PREFERENCE;
  // بودجهٔ زمانی: مدل دقیق ۴۰ثانیه، مدل سریع ۱۲ثانیه و سقف کل ۵۴ثانیه
  // (کمتر از maxDuration=60 تابع سرور) تا همیشه برای پشتیبان جا بماند.
  const startedAt = Date.now();
  const deadline = startedAt + (kind === 'pdf' ? 54_000 : 60_000);
  const capFor = (index: number) => (kind === 'pdf' && index > 0 ? 40_000 : 12_000);

  outer: for (const key of keys) {
    if (Date.now() > deadline) break;
    for (let mi = 0; mi < models.length; mi++) {
      const model = models[mi];
      const remaining = deadline - Date.now();
      if (remaining <= 2_000) break outer;
      const budget = Math.min(remaining, capFor(mi));
      try {
        const res = await fetch(`${GEMINI_BASE}/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          signal: AbortSignal.timeout(budget),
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
        if (res.status === 401 || res.status === 403) {
          keyErr = { ok: false, code: 'key', message: remoteErrorFa('key') };
          break outer; // کلید نامعتبر → کلید بعدی
        }
        if (res.status === 400) {
          // درخواست نامعتبر برای این مدل (مثلاً PDF پذیرفته نشد) → مدل بعدی
          keyErr = { ok: false, code: 'key', message: remoteErrorFa('key') };
          continue;
        }
        if (!res.ok) {
          // خطای موقت سرور (5xx) → مدل بعدی
          unknownErr = { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
          continue;
        }
        const j = await res.json();
        const parts = j?.candidates?.[0]?.content?.parts;
        const text = Array.isArray(parts)
          ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
          : '';
        if (NO_STUDENTS_RE.test(text.replace(/^```[a-zA-Z]*\n?/, '').trim())) {
          return { ok: false, code: 'no-students', message: `${documentLabel} خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ نسخهٔ واضح‌تری از فهرست کلاس انتخاب کن.` };
        }
        const parsed = parseStudentsDoc(text);
        const csv = parsed.csv;
        const meta = {
          ...(parsed.className ? { className: parsed.className } : {}),
          ...(parsed.section ? { section: parsed.section } : {}),
        };
        // خروجی سالم → تمام؛ خروجی ناقص/مشکوک → مدل دقیق‌تر هم امتحان شود
        if (csv && !looksWeakStudentsCsv(csv)) return { ok: true, csv, model, ...meta };
        if (csv) unknownErr = { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
        unknownErr = { ok: false, code: 'no-students', message: `${documentLabel} خوانده شد اما دانش‌آموزی در آن پیدا نشد؛ نسخهٔ واضح‌تری از فهرست کلاس انتخاب کن.` };
        break; // پاسخ رسید ولی به درد نخورد → کلید بعدی
      } catch {
        // شبکه/سقف زمانی این مدل → مدل بعدی
        unknownErr = { ok: false, code: 'network', message: remoteErrorFa('network') };
        continue;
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
  return imageToCsv(base64, 'application/pdf', fileName, opts, 'pdf');
}
