/**
 * تولید اینفوگرافیک‌های فارسیِ خوانا به‌صورت برداری.
 * متنِ دقیق را از تصویرساز متن‌به‌تصویر نمی‌خواهیم؛ چون معمولاً نوشتهٔ فارسی را خراب می‌کند.
 */
import { askAI } from './aiClient';
import type { RemoteErr } from './aiRemote';
import { extractImageSubject } from './imageGen';
import { toEn, toFa } from '../persian';

export type InfographicItem = { title: string; detail: string };
export type InfographicContent = {
  title: string;
  subtitle: string;
  items: InfographicItem[];
  source: 'verified-local' | 'ai';
  footer?: string;
};

const ROSTAM_SEVEN_KHANS: InfographicContent = {
  title: 'هفت خان رستم',
  subtitle: 'روایت رایج شاهنامه؛ از پاسبانی رخش تا شکست دیو سپید',
  source: 'verified-local',
  footer: 'بر پایهٔ روایت مشهور شاهنامه؛ جزئیات ممکن است در بازگویی‌ها اندکی تفاوت داشته باشد.',
  items: [
    { title: 'خان نخست؛ شیر', detail: 'رخش در غیاب رستم با شیر مهاجم می‌جنگد و جان او را نجات می‌دهد.' },
    { title: 'خان دوم؛ بیابان تشنه', detail: 'رستم از بیابان سوزان می‌گذرد و پس از تشنگی، چشمه‌ای برای نوشیدن می‌یابد.' },
    { title: 'خان سوم؛ اژدها', detail: 'رخش رستم را از خطر آگاه می‌کند؛ رستم اژدهای پنهان در تاریکی را از پا درمی‌آورد.' },
    { title: 'خان چهارم؛ زن جادوگر', detail: 'جادوگر در چهره‌ای فریبنده ظاهر می‌شود؛ رستم نیرنگ را درمی‌یابد و او را شکست می‌دهد.' },
    { title: 'خان پنجم؛ اولاد', detail: 'رستم اولادِ مرزبان را اسیر می‌کند و او را به راهنمایی تا دژ مازندران وامی‌دارد.' },
    { title: 'خان ششم؛ ارژنگ دیو', detail: 'رستم به اردوگاه دیوان می‌رسد و ارژنگ دیو را در نبردی سخت از پا درمی‌آورد.' },
    { title: 'خان هفتم؛ دیو سپید', detail: 'رستم دیو سپید را می‌کشد و با خونِ جگر او بیناییِ کاووس و سپاهیان را بازمی‌گرداند.' },
  ],
};

const DAMAVAND_INFOGRAPHIC: InfographicContent = {
  title: 'کوه دماوند',
  subtitle: 'بلندترین قلهٔ ایران در البرز؛ آتشفشانی با پیشینهٔ زمین‌شناختی کهن',
  source: 'verified-local',
  footer: 'منابع: Smithsonian GVP، Britannica و گزارش IUGS (۲۰۲۶).',
  items: [
    { title: 'ارتفاع بلندترین قلهٔ ایران', detail: 'ارتفاع دماوند در منابع مرجع حدود ۵٬۶۱۰ تا ۵٬۶۷۰ متر گزارش شده است.' },
    { title: 'جایگاه جغرافیایی', detail: 'دماوند در رشته‌کوه البرزِ شمال ایران و حدود ۶۸ کیلومتری شمال‌شرقی تهران قرار دارد.' },
    { title: 'آتشفشان چینه‌ای', detail: 'مخروط دماوند از جریان‌های گدازه و خاکستر آتشفشانی ساخته شده است.' },
    { title: 'پیشینهٔ زمین‌شناختی', detail: 'فعالیت آتشفشانی منطقه دست‌کم به ۱٫۸ میلیون سال پیش می‌رسد.' },
    { title: 'آخرین فوران شناخته‌شده', detail: 'آخرین فوران را حدود ۷٬۳۰۰ سال پیش برآورد می‌کنند؛ فوران تاریخیِ ثبت‌شده‌ای گزارش نشده است.' },
    { title: 'نشانه‌های گرمای زیرزمین', detail: 'فومرول‌های نزدیک قله و چشمه‌های آب‌گرمِ دامنه، نشانه‌های گرمای زمین‌گرمایی‌اند.' },
    { title: 'پیوند با شاهنامه', detail: 'در روایت مشهور شاهنامه، فریدون ضحاک را در دماوند به بند می‌کشد.' },
  ],
};

function normalizeFa(value: string): string {
  return (value || '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[\u064b-\u065f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function knownInfographicFor(request: string): InfographicContent | null {
  const t = normalizeFa(request).replace(/[!؟?.,،]/g, ' ');
  if (/هفت\s*خان\s*رستم|هفت\s*خانِ?\s*رستم|seven\s+labou?rs?\s+of\s+rostam/i.test(t)) {
    return { ...ROSTAM_SEVEN_KHANS, items: ROSTAM_SEVEN_KHANS.items.map((item) => ({ ...item })) };
  }

  // «اینفوگرافیک دماوند کوه» و «اینفوگرافیک دربارهٔ کوه دماوند» یک سوژه‌اند.
  // پاسخ مرجع را فقط برای درخواست کلی می‌دهیم؛ موضوع فرعی/تعداد صریح به مدل می‌رود.
  const subject = normalizeFa(extractImageSubject(request)).replace(/[!؟?.,،]/g, ' ').replace(/\s+/g, ' ').trim();
  const isDamavand = /^(?:(?:کوه\s+)?دماوند(?:\s+کوه)?|(?:mount(?:ain)?\s+)?(?:damavand|demavand)(?:\s+mount(?:ain)?)?)$/i.test(subject);
  if (isDamavand && requestedStepCount(request) === null) {
    return { ...DAMAVAND_INFOGRAPHIC, items: DAMAVAND_INFOGRAPHIC.items.map((item) => ({ ...item })) };
  }
  return null;
}

function requestedStepCount(request: string): number | null {
  const unit = '(?:مرحله|گام|خان|نکته|بخش|علت|راهکار|قدم|steps?|stages?|points?|tips?|labou?rs?|khans?)';
  const digits = toEn(request || '');
  const m = digits.match(new RegExp(`(?:^|\\s)(\\d{1,2})\\s*${unit}`, 'i'));
  if (m) return Number(m[1]);
  const words: Record<string, number> = {
    یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10, یازده: 11, دوازده: 12,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  };
  const w = normalizeFa(request).toLowerCase().match(new RegExp(`(?:^|\\s)(${Object.keys(words).join('|')})\\s*${unit}`, 'i'));
  return w ? words[w[1]] : null;
}

function parseJsonObject(raw: string): any | null {
  const cleaned = (raw || '').replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
}

export type InfographicRejectReason = 'invalid-json' | 'missing-title' | 'invalid-item-count' | 'incomplete-item' | 'detail-too-long' | 'topic-mismatch' | 'count-mismatch';
export type InfographicParseResult = { ok: true; content: InfographicContent } | { ok: false; reason: InfographicRejectReason };

/**
 * اعتبارسنجی قابل‌تشخیص برای آزمون‌ها و تلاش اصلاحی: دلیل ردشدن را از خطای شبکه جدا می‌کند.
 */
export function inspectInfographicResponse(raw: string, request: string): InfographicParseResult {
  const parsed = parseJsonObject(raw);
  if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'invalid-json' };
  const title = String(parsed.title || '').trim().slice(0, 56);
  const subtitle = String(parsed.subtitle || '').trim().slice(0, 120);
  const rawItems = Array.isArray(parsed.items) ? parsed.items : Array.isArray(parsed.steps) ? parsed.steps : [];
  if (!title) return { ok: false, reason: 'missing-title' };
  if (rawItems.length < 2 || rawItems.length > 12) return { ok: false, reason: 'invalid-item-count' };
  const items = rawItems.map((item: any) => ({
    title: String(item?.title || item?.label || '').trim().slice(0, 48),
    detail: String(item?.detail || item?.description || item?.body || '').trim(),
  }));
  if (items.some((item: InfographicItem) => !item.title || !item.detail)) return { ok: false, reason: 'incomplete-item' };
  if (items.some((item: InfographicItem) => item.detail.length > 155)) return { ok: false, reason: 'detail-too-long' };

  const subject = normalizeFa(extractImageSubject(request));
  const titleNormalized = normalizeFa(title);
  const damavandSubject = /^(?:(?:کوه\s+)?دماوند(?:\s+کوه)?|(?:mount(?:ain)?\s+)?(?:damavand|demavand)(?:\s+mount(?:ain)?)?)$/i.test(subject);
  const subjectMatches = damavandSubject
    ? /(?:دماوند|damavand|demavand)/i.test(titleNormalized)
    : (() => {
      const stop = new Set(['و', 'از', 'به', 'در', 'با', 'برای', 'را', 'روی', 'مراحل', 'مرحله', 'نکات', 'گامهای', 'گام‌های']);
      const words = subject.split(/[\s،,:؛\-]+/).filter((word) => word.length > 1 && !stop.has(word));
      return !words.length || words.every((word) => titleNormalized.includes(word));
    })();
  if (!subjectMatches) return { ok: false, reason: 'topic-mismatch' };

  const expectedCount = requestedStepCount(request);
  if (expectedCount !== null && items.length !== expectedCount) return { ok: false, reason: 'count-mismatch' };

  return {
    ok: true,
    content: {
      title,
      subtitle,
      items,
      source: 'ai',
      footer: String(parsed.footer || 'خلاصهٔ تصویری برای مرور و گفت‌وگوی کلاسی').trim().slice(0, 120),
    },
  };
}

export function parseInfographicResponse(raw: string, request: string): InfographicContent | null {
  const result = inspectInfographicResponse(raw, request);
  return result.ok ? result.content : null;
}

export const INFOGRAPHIC_SYSTEM_PROMPT = [
  'تو سازندهٔ محتوای بصریِ آموزشیِ فارسی در معلم‌یار هستی.',
  'فقط یک شیء JSON معتبر با کلیدهای title، subtitle، items و footer برگردان؛ هیچ مقدمه، Markdown، گام بعدی یا متن بیرون از JSON ننویس.',
  'موضوع و ترتیب خواسته‌شده را حفظ کن؛ هر ردیف یک عنوان کوتاه و یک جملهٔ روشن و مرتبط داشته باشد.',
  'واقعیت، عدد، تاریخ و روایت را جعل نکن؛ اگر اطلاعاتی را نمی‌دانی، آن را حذف کن یا در footer محدودیت را بگو.',
].join('\n');

export class InfographicContentError extends Error {
  readonly failure: 'ai-unavailable' | 'invalid-content';
  readonly remoteCode?: RemoteErr['code'];
  readonly validationReason?: InfographicRejectReason;

  constructor(failure: 'ai-unavailable' | 'invalid-content', details: { remoteCode?: RemoteErr['code']; validationReason?: InfographicRejectReason } = {}) {
    super(failure === 'ai-unavailable' ? 'infographic-content-unavailable' : 'infographic-content-unverified');
    this.name = 'InfographicContentError';
    this.failure = failure;
    this.remoteCode = details.remoteCode;
    this.validationReason = details.validationReason;
  }
}

function validationReasonFa(reason: InfographicRejectReason): string {
  const labels: Record<InfographicRejectReason, string> = {
    'invalid-json': 'ساختار JSON معتبر نبود',
    'missing-title': 'عنوان موضوع موجود نبود',
    'invalid-item-count': 'تعداد ردیف‌ها باید بین ۲ تا ۱۲ باشد',
    'incomplete-item': 'عنوان یا شرح یکی از ردیف‌ها ناقص بود',
    'detail-too-long': 'شرح یکی از ردیف‌ها از حد خوانا بلندتر بود',
    'topic-mismatch': 'عنوان با موضوع درخواستی هم‌خوان نبود',
    'count-mismatch': 'تعداد ردیف‌ها با تعداد درخواستی یکی نبود',
  };
  return labels[reason];
}

export async function buildInfographicContent(
  request: string,
  opts?: { correction?: string; signal?: AbortSignal; apiKeys?: string[]; groqKeys?: string[] },
): Promise<InfographicContent> {
  const req = (request || '').trim();
  if (!req) throw new Error('empty-infographic-request');
  const known = knownInfographicFor(req);
  const correction = (opts?.correction || '').trim().slice(0, 500);
  if (known && !correction) return known;

  const basePrompt = [
    'برای درخواست زیر یک اینفوگرافیک آموزشی دقیق و فارسی بساز.',
    'قالب دقیق: {"title":"عنوان موضوع","subtitle":"توضیح کوتاه","items":[{"title":"عنوان ردیف","detail":"یک جملهٔ واقعی و روشن"}],"footer":"یادداشت یا نام منبع، فقط اگر با اطمینان می‌دانی"}',
    'قواعد: موضوع اصلی در عنوان بماند؛ تعداد صریحِ گام/خان/نکته دقیقاً رعایت شود؛ در غیر این صورت ۴ تا ۷ ردیف مناسب بساز؛ تعداد مجاز ۲ تا ۱۲ است؛ ترتیب منطقی/زمانی رعایت شود؛ شرح هر ردیف یک جملهٔ کوتاه و کامل باشد؛ موضوع تزئینی یا متن عمومیِ بی‌ارتباط اضافه نکن؛ واقعیت علمی/تاریخی را حدس نزن.',
    correction ? `بازخورد اصلاحی معلم را دقیق اعمال کن: ${correction}` : '',
    known ? `محتوای مرجعِ تأییدشده برای بازبینی (دادهٔ تازه نساز و مراحل را حذف نکن): ${JSON.stringify(known.items)}` : '',
    `درخواست معلم: ${req.slice(0, 900)}`,
    `موضوعی که باید در عنوان بماند: ${extractImageSubject(req)}`,
  ].filter(Boolean).join('\n');

  const ask = (repair?: string) => askAI(
    [{ role: 'user', content: repair ? `${basePrompt}\n\nتلاش اصلاحی: پاسخ قبلی به این دلیل رد شد: ${repair}. از نو بساز و همهٔ معیارها را رعایت کن.` : basePrompt }],
    { signal: opts?.signal, timeoutMs: 35000, systemPrompt: INFOGRAPHIC_SYSTEM_PROMPT, userGeminiKey: opts?.apiKeys?.[0], userGroqKey: opts?.groqKeys?.[0] },
  );

  const first = await ask();
  if (!first.ok) throw new InfographicContentError('ai-unavailable', { remoteCode: first.code });
  let parsed = inspectInfographicResponse(first.text, req);
  if (parsed.ok) return parsed.content;

  // یک تلاش اصلاحی ساختاری؛ خطای شبکه/کلید را با «پاسخ نامعتبر» اشتباه نمی‌گیریم.
  const retry = await ask(validationReasonFa(parsed.reason));
  if (!retry.ok) throw new InfographicContentError('ai-unavailable', { remoteCode: retry.code });
  parsed = inspectInfographicResponse(retry.text, req);
  if (!parsed.ok) throw new InfographicContentError('invalid-content', { validationReason: parsed.reason });
  return parsed.content;
}

const xml = (s: string) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function wrapLine(value: string, max: number, maxLines = 2): string[] {
  const words = (value || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let word of words) {
    // حتی یک واژهٔ بلند هم از کادر بیرون نمی‌زند؛ در صورت نیاز در نقطهٔ امنِ نویسه‌ای می‌شکند.
    while (word.length > max) {
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, max));
      word = word.slice(max);
    }
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

export const INFOGRAPHIC_WIDTH = 900;
export const INFOGRAPHIC_ROW_HEIGHT = 158;
export const INFOGRAPHIC_TOP_HEIGHT = 228;
export const INFOGRAPHIC_FOOTER_HEIGHT = 86;

/** یک منبع حقیقت برای ارتفاع SVG و نسبت نمایش در برنامه */
export function infographicDimensions(itemCount: number): { width: number; height: number } {
  const safeCount = Math.max(1, Math.min(12, Math.floor(Number(itemCount) || 1)));
  return {
    width: INFOGRAPHIC_WIDTH,
    height: INFOGRAPHIC_TOP_HEIGHT + safeCount * INFOGRAPHIC_ROW_HEIGHT + INFOGRAPHIC_FOOTER_HEIGHT,
  };
}

/** SVG راست‌به‌چپِ مستقل؛ نوشته‌ها بعد از چیدمان برداری رسم می‌شوند و برخلاف مدل تصویر، خوانا می‌مانند. */
export function buildInfographicSvg(data: InfographicContent): string {
  const { width, height } = infographicDimensions(data.items.length);
  const rowHeight = INFOGRAPHIC_ROW_HEIGHT;
  const top = INFOGRAPHIC_TOP_HEIGHT;
  const footerHeight = INFOGRAPHIC_FOOTER_HEIGHT;
  const headerTitleLines = wrapLine(data.title, 34, 2);
  const headerTitle = headerTitleLines.map((line, index) => `<text x="450" y="${headerTitleLines.length > 1 ? 96 + index * 36 : 119}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="${headerTitleLines.length > 1 ? 36 : data.title.length > 21 ? 42 : 50}" font-weight="700" fill="#FFFFFF">${xml(line)}</text>`).join('');
  const stageColors = ['#C2415D', '#D47A34', '#8D59B8', '#368B8A', '#4278B8', '#C25383', '#9C6B28'];
  const rostamMarkers = ['رخش', 'بیابان', 'اژدها', 'جادوگر', 'اولاد', 'ارژنگ', 'دیو سپید'];
  const rows = data.items.map((item, index) => {
    const y = top + index * rowHeight;
    const color = stageColors[index % stageColors.length];
    const marker = data.source === 'verified-local' && data.title === ROSTAM_SEVEN_KHANS.title
      ? rostamMarkers[index]
      : item.title.split(/\s+/)[0].slice(0, 5);
    const titleLines = wrapLine(item.title, 29, 2);
    const titleText = titleLines.map((line, lineIndex) => `<text x="724" y="${y + (titleLines.length > 1 ? 43 + lineIndex * 26 : 58)}" text-anchor="end" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="${titleLines.length > 1 ? 23 : 27}" font-weight="700" fill="#2B2440">${xml(line)}</text>`).join('');
    const lines = wrapLine(item.detail, 56, 3);
    const detailStart = titleLines.length > 1 ? y + 93 : y + 84;
    const detail = lines.map((line, lineIndex) => `<text x="724" y="${detailStart + lineIndex * 23}" text-anchor="end" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="18" fill="#554E60">${xml(line)}</text>`).join('');
    return `
      <rect x="58" y="${y + 7}" width="784" height="142" rx="22" fill="#FFFFFF" stroke="#E8E1D8" stroke-width="2"/>
      <rect x="822" y="${y + 26}" width="9" height="104" rx="4.5" fill="${color}"/>
      <circle cx="785" cy="${y + 78}" r="28" fill="${color}"/>
      <text x="785" y="${y + 87}" text-anchor="middle" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="23" font-weight="700" fill="#FFFFFF">${xml(toFa(index + 1))}</text>
      <circle cx="125" cy="${y + 78}" r="31" fill="${color}" opacity="0.12"/>
      <text x="125" y="${y + 83}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="${marker.length > 5 ? 10 : 12}" font-weight="700" fill="${color}">${xml(marker)}</text>
      ${titleText}
      ${detail}`;
  }).join('\n');
  const subtitleLines = wrapLine(data.subtitle || 'خلاصهٔ تصویری برای یادگیری و مرور', 61, 2);
  const subtitle = subtitleLines.map((line, index) => `<text x="450" y="${subtitleLines.length > 1 ? 167 + index * 22 : 177}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="${subtitleLines.length > 1 ? 18 : 21}" fill="#F4ECFA">${xml(line)}</text>`).join('');
  const foot = xml((data.footer || 'خلاصهٔ تصویری • آمادهٔ مرور در کلاس').slice(0, 72));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="اینفوگرافیک ${xml(data.title)}">
    <defs>
      <linearGradient id="hero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3F255B"/><stop offset="1" stop-color="#7552A2"/></linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFD88B"/><stop offset="1" stop-color="#F3B95E"/></linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="#F8F5F0"/>
    <rect x="0" y="0" width="900" height="207" rx="0" fill="url(#hero)"/>
    <circle cx="78" cy="38" r="118" fill="#FFFFFF" opacity="0.045"/>
    <circle cx="846" cy="175" r="150" fill="#FFFFFF" opacity="0.045"/>
    <path d="M0 196 Q220 222 450 198 T900 198 V228 H0Z" fill="#F8F5F0"/>
    <rect x="344" y="24" width="212" height="34" rx="17" fill="#FFFFFF" opacity="0.14"/>
    <text x="450" y="47" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="17" fill="#FFF4D8">روایت تصویری • معلم‌یار</text>
    ${headerTitle}
    <rect x="407" y="148" width="86" height="4" rx="2" fill="url(#gold)"/>
    ${subtitle}
    <line x1="785" y1="${top + 78}" x2="785" y2="${top + (data.items.length - 1) * rowHeight + 78}" stroke="#D9CCB8" stroke-width="4" stroke-dasharray="7 9"/>
    ${rows}
    <rect x="58" y="${top + data.items.length * rowHeight + 13}" width="784" height="52" rx="18" fill="#EFE9F5"/>
    <text x="450" y="${top + data.items.length * rowHeight + 46}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="17" fill="#55446C">${foot}</text>
  </svg>`;
}
