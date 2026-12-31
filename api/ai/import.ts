/**
 * معلم‌یار — POST /api/ai/import (ورود فهرست دانش‌آموزان از PDF یا عکس)
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * ورودی: { fileName, mime, data(base64), userGeminiKey? }
 *  • PDF: extractText سمت سرور (فارسی/هگز/ToUnicode) ← تبدیل به CSV با زنجیرهٔ موتورها
 *  • عکس: خواندن متن با Gemini ورودی تصویری ← CSV
 * خروجی: پاسخ JSON با csv آمادهٔ همان مسیر قبلی csvTextToGrid → rowsToStudents.
 * کلیدها فقط سمت سرور؛ نرخ هر IP مثل بقیهٔ مسیرهای AI کنترل میشود.
 */
import { checkKey } from '../../server/ai/validate';
import { rateLimit } from '../../server/ai/rateLimit';
import { clientIpFrom } from '../../server/ai/clientIp';
import { checkOrigin } from '../../server/ai/originGuard';
import { extractText, MAX_ATTACH_BYTES } from '../../server/ai/extract';
import { docxToText, looksLikeZip } from '../../server/ai/docx';
import { textToCsv, imageToCsv, pdfToCsv, type StudentsCsvResult } from '../../server/ai/studentsDoc';
import { inspectDocText } from '../../server/ai/garbled';
import { platformKeys } from '../../server/ai/keys';

type Req = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
};
type Res = {
  status(code: number): Res;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
};

/** سقف PDF تا ۳MB؛ رشتهٔ base64 آن زیر محدودیت بدنهٔ Vercel می‌ماند. */
export const MAX_STUDENT_PDF_BYTES = 3_000_000;

/** مهلت تابع سرور (ثانیه) — خواندن جدول فارسی با مدل بینایی چند ده ثانیه می‌برد. */
export const maxDuration = 60;

/**
 * پیام صادقانه برای سندِ «به‌ظاهر متنی» که متن درونی‌اش خراب است.
 * کاربرگ دبیر و دفتر آمار با فونت‌های قدیمی ذخیره می‌شوند و استخراج متنشان
 * گلیف‌های جانشین می‌دهد؛ در چنین حالتی فهرست بی‌معنا نشان دادن، بدترین کار است.
 */
const GARBLED_MSG =
  'متن درونی این سند با فونت غیراستاندارد ذخیره شده و نام‌ها قابل اتکا نیست؛ از همان صفحهٔ فهرست عکس بگیر و همان عکس را بفرست (PDF تایپ‌شده هم اگر متنش سالم باشد مستقیم خوانده می‌شود).';
const DATA_MAX_CHARS = Math.ceil((MAX_STUDENT_PDF_BYTES * 4) / 3) + 128;

const EXTRACT_MSG: Record<string, string> = {
  'too-large': 'فایل PDF بزرگ‌تر از حد مجاز است (حداکثر ۳ مگابایت).',
  unsupported: 'این فایل PDF نیست؛ برای ورود از سند، PDF یا عکس متن بفرست.',
  'no-text': 'متنی در PDF پیدا نشد (احتمالاً اسکن/تصویری است)؛ از عکسِ همان صفحه استفاده کن.',
  garbled: GARBLED_MSG,
};

function clientIp(req: Req): string {
  return clientIpFrom(req.headers);
}

function sendResult(res: Res, out: StudentsCsvResult, source: 'pdf' | 'image' | 'docx'): void {
  if (out.ok) {
    res.status(200).json({
      ok: true,
      csv: out.csv,
      source,
      ...(out.className ? { className: out.className } : {}),
      ...(out.section ? { section: out.section } : {}),
      ...(out.engine ? { engine: out.engine } : {}),
      ...(out.model ? { model: out.model } : {}),
    });
    return;
  }
  const status = out.code === 'limit' ? 429 : 400;
  res.status(status).json({
    ok: false,
    code: out.code,
    message: out.message,
    ...(out.retryAfterSec ? { retryAfterSec: out.retryAfterSec } : {}),
  });
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const method = req.method || 'GET';
  if (method === 'OPTIONS') {
    res.status(204).json({});
    return;
  }
  if (method !== 'POST') {
    res.status(405).json({ ok: false, code: 'unknown', message: 'فقط درخواست POST پذیرفته می‌شود.' });
    return;
  }

  const origin = checkOrigin(req.headers);
  if (!origin.ok) {
    res.status(403).json({ ok: false, code: 'unknown', message: 'این مبدأ مجاز نیست.' });
    return;
  }

  const rl = rateLimit(clientIp(req));
  if (!rl.ok) {
    res.status(429).json({ ok: false, code: 'limit', message: 'درخواست‌ها زیاد شده است؛ کمی بعد دوباره تلاش کن.', retryAfterSec: rl.retryAfterSec });
    return;
  }

  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const fileName = typeof b.fileName === 'string' ? b.fileName.trim().slice(0, 200) : '';
  const mime = typeof b.mime === 'string' ? b.mime.trim().slice(0, 100) : '';
  const data = typeof b.data === 'string' ? b.data : '';
  const keyErrors: string[] = [];
  const userGeminiKey = checkKey(b.userGeminiKey, 'userGeminiKey', keyErrors);

  if (!fileName || !data || keyErrors.length) {
    res.status(400).json({
      ok: false,
      code: 'unknown',
      message: !fileName || !data
        ? 'فایل به درستی نرسید؛ دوباره انتخاب کن.'
        : 'درخواست نامعتبر است.',
    });
    return;
  }

  const isPdf = /\.pdf$/i.test(fileName) || /pdf/i.test(mime);
  const isDocx = /\.docx$/i.test(fileName) || /wordprocessingml/i.test(mime);
  const imageMime = /^image\/(png|jpe?g|webp|heic|heif)$/i.test(mime) ? mime : '';
  if (data.length > DATA_MAX_CHARS) {
    res.status(400).json({
      ok: false,
      code: 'too-large',
      message: isPdf || isDocx ? EXTRACT_MSG['too-large'] : 'عکس برای ارسال بزرگ‌تر از حد مجاز است؛ دوباره انتخابش کن.',
    });
    return;
  }
  if (!isPdf && !isDocx && !imageMime) {
    res.status(400).json({
      ok: false,
      code: 'unknown',
      message: 'برای ورود از سند، PDF، Word (.docx) یا عکس متن (PNG/JPEG/WebP) بفرست؛ XLSX/CSV همان مسیر قبلی را دارد.',
    });
    return;
  }

  const bytes = Buffer.from(data, 'base64');
  if (!bytes.length) {
    res.status(400).json({ ok: false, code: 'unknown', message: 'محتوای فایل قابل خواندن نیست؛ دوباره پیوست کن.' });
    return;
  }
  // PDF ناقص/جعلی همین‌جا رد شود تا سهمیهٔ هوش مصنوعی مصرف نشود و پیام گویا باشد
  if (isPdf && !bytes.subarray(0, 5).toString('latin1').startsWith('%PDF')) {
    res.status(400).json({ ok: false, code: 'unsupported', message: 'این فایل PDF معتبر نیست؛ خودِ فایل PDF را دوباره انتخاب کن.' });
    return;
  }

  // Word هم مثل PDF ساختارمند است؛ همان سقف ۳MB را دارد
  const maxBytes = isPdf || isDocx ? MAX_STUDENT_PDF_BYTES : MAX_ATTACH_BYTES;
  if (bytes.length > maxBytes) {
    res.status(400).json({
      ok: false,
      code: 'too-large',
      message: isPdf ? EXTRACT_MSG['too-large'] : 'عکس برای ارسال بزرگ‌تر از حد مجاز است؛ نسخهٔ کوچک‌تری انتخاب کن.',
    });
    return;
  }

  if (isDocx) {
    if (!looksLikeZip(bytes)) {
      res.status(400).json({ ok: false, code: 'unsupported', message: 'این فایل Word معتبر نیست؛ فایل .docx اصلی را انتخاب کن (فایل‌های قدیمی .doc پشتیبانی نمی‌شوند).' });
      return;
    }
    const doc = extractText(new Uint8Array(bytes), fileName, mime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', MAX_STUDENT_PDF_BYTES);
    if (!doc.ok) {
      res.status(400).json({ ok: false, code: doc.code, message: EXTRACT_MSG[doc.code] || 'متنی در فایل Word پیدا نشد.' });
      return;
    }
    if (inspectDocText(doc.text).garbled) {
      res.status(400).json({ ok: false, code: 'garbled', message: GARBLED_MSG });
      return;
    }
    const out = await textToCsv(doc.text + (doc.truncated ? '\n(ادامهٔ سند حذف شد)' : ''), fileName, userGeminiKey ? { userGeminiKey } : {});
    sendResult(res, out, 'docx');
    return;
  }

  if (isPdf) {
    // ۱) مسیر بینایی (اول): خودِ PDF به مدل بینایی می‌رود. جدول‌های مدرسه‌ای با
    //    فونت‌های قدیمی (ToUnicode ناقص/گلیف‌های contextual) در متن استخراجی
    //    خراب می‌شوند و نام‌ها و ترتیب ستون‌ها را به‌هم می‌ریزند؛ مدل بینایی
    //    همان صفحه را درست می‌خواند. بدون کلید Gemini این مرحله رد می‌شود.
    let visionErr: StudentsCsvResult | null = null;
    if (userGeminiKey || (await platformKeys('gemini')).length) {
      const visual = await pdfToCsv(data, fileName, userGeminiKey ? { userGeminiKey } : {});
      if (visual.ok) {
        sendResult(res, visual, 'pdf');
        return;
      }
      visionErr = visual;
    }

    // ۲) مسیر متن (پشتیبان): استخراج داخلی PDF + زنجیرهٔ موتورهای متنی
    const extracted = extractText(new Uint8Array(bytes), fileName, mime, MAX_STUDENT_PDF_BYTES);
    if (!extracted.ok) {
      // خطای قطعی (فایل PDF نیست) گویاتر از خطای موقت سرویس است؛
      // ولی «متنی نیست» یعنی سند اسکن‌شده، و آن‌جا خطای مسیر بینایی معنا دارد.
      if (visionErr && extracted.code !== 'unsupported') {
        sendResult(res, visionErr, 'pdf');
        return;
      }
      res.status(400).json({ ok: false, code: extracted.code, message: EXTRACT_MSG[extracted.code] || EXTRACT_MSG['no-text'] });
      return;
    }
    // ۳) دروازهٔ کیفیت متن: متنِ گلیف‌جانشین هرگز به مدل نمی‌رود.
    //    تجربهٔ کار ۵۸: همین متن خراب بود که «نام‌های شماتیک» به کاربر می‌داد.
    const health = inspectDocText(extracted.text);
    if (health.garbled) {
      if (visionErr) {
        sendResult(res, visionErr, 'pdf');
        return;
      }
      res.status(400).json({ ok: false, code: 'garbled', message: GARBLED_MSG });
      return;
    }
    const out = await textToCsv(
      extracted.text + (extracted.truncated ? '\n(ادامهٔ سند حذف شد)' : ''),
      fileName,
      userGeminiKey ? { userGeminiKey } : {},
    );
    // اگر متن هم به نتیجه نرسید، خطای مسیر بینایی گویاتر است
    sendResult(res, out.ok ? out : (visionErr || out), 'pdf');
    return;
  }

  const out = await imageToCsv(data, imageMime, fileName, userGeminiKey ? { userGeminiKey } : {});
  sendResult(res, out, 'image');
}
