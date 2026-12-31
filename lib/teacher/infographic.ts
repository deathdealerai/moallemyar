/**
 * تولید اینفوگرافیک‌های فارسیِ خوانا به‌صورت برداری.
 * متنِ دقیق را از تصویرساز متن‌به‌تصویر نمی‌خواهیم؛ چون معمولاً نوشتهٔ فارسی را خراب می‌کند.
 */
import { askAI } from './aiClient';
import type { RemoteErr } from './aiRemote';
import { extractImageSubject } from './imageGen';
import { toEn, toFa } from '../persian';
import { FONT_STACK, wrapToWidth, type TextFace } from './infographicText';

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

export const INFOGRAPHIC_WIDTH = 900;
/** ارتفاع کارت هر بند و فاصلهٔ بین بندها */
export const INFOGRAPHIC_ROW_HEIGHT = 160;
export const INFOGRAPHIC_TOP_HEIGHT = 236;
export const INFOGRAPHIC_FOOTER_HEIGHT = 96;

/** یک منبع حقیقت برای ارتفاع SVG و نسبت نمایش در برنامه */
export function infographicDimensions(itemCount: number): { width: number; height: number } {
  const safeCount = Math.max(1, Math.min(12, Math.floor(Number(itemCount) || 1)));
  return {
    width: INFOGRAPHIC_WIDTH,
    height: INFOGRAPHIC_TOP_HEIGHT + safeCount * INFOGRAPHIC_ROW_HEIGHT + INFOGRAPHIC_FOOTER_HEIGHT,
  };
}

/* ---------------------------------------------------------------- چیدمان */
/** ستون‌های چیدمان — همهٔ متن‌ها از سمت راست شروع می‌شوند (RTL) */
export const LAYOUT = {
  cardLeft: 52,
  cardRight: 848,
  /** لبهٔ راست متن: از این ایکس به سمت چپ نوشته می‌شود */
  textRight: 756,
  /** لبهٔ چپ متن: عرض مجاز متن */
  textLeft: 268,
  railCenter: 806,
  chipLeft: 84,
  chipWidth: 150,
  chipHeight: 54,
} as const;

/** عرض مجاز متن = فاصلهٔ لبهٔ راست تا لبهٔ چپ */
export const TEXT_MAX_WIDTH = LAYOUT.textRight - LAYOUT.textLeft;

const xml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

/** متن RTL: با anchor=start و direction=rtl، نقطهٔ شروع همان لبهٔ راست است */
function rtlText(opts: {
  x: number;
  y: number;
  text: string;
  size: number;
  face: TextFace;
  fill: string;
  weight?: number;
  anchor?: 'start' | 'middle';
}): string {
  const anchor = opts.anchor || 'start';
  const weight = opts.weight ? ` font-weight="${opts.weight}"` : '';
  return `<text x="${opts.x}" y="${opts.y}" text-anchor="${anchor}" direction="rtl" unicode-bidi="plaintext" font-family="${FONT_STACK[opts.face]}" font-size="${opts.size}"${weight} fill="${opts.fill}">${xml(opts.text)}</text>`;
}

const STAGE_COLORS = ['#C2415D', '#C97B2B', '#7B4FB0', '#1E7F7A', '#3B6FA8', '#B8517E', '#8A6220', '#4E7A3A'];

/** SVG راست‌به‌چپِ مستقل؛ نوشته‌ها با فونت‌های برند و داخل کادر خودشان رسم می‌شوند. */
export function buildInfographicSvg(data: InfographicContent): string {
  const items = data.items.slice(0, 12);
  const { width, height } = infographicDimensions(items.length);
  const rowHeight = INFOGRAPHIC_ROW_HEIGHT;
  const top = INFOGRAPHIC_TOP_HEIGHT;
  const footerHeight = INFOGRAPHIC_FOOTER_HEIGHT;

  // ---- سربرگ
  const titleLines = wrapToWidth(data.title, 700, 44, 'title', 2);
  const titleSize = titleLines.length > 1 ? 36 : 44;
  const titleSvg = titleLines
    .map((line, i) =>
      rtlText({
        x: width / 2,
        y: (titleLines.length > 1 ? 104 : 116) + i * (titleSize + 10),
        text: line,
        size: titleSize,
        face: 'title',
        fill: '#FFFFFF',
        anchor: 'middle',
      }),
    )
    .join('');
  const subtitleLines = wrapToWidth(data.subtitle || 'خلاصهٔ تصویری برای یادگیری و مرور', 660, 20, 'body', 2);
  const subtitleSvg = subtitleLines
    .map((line, i) =>
      rtlText({
        x: width / 2,
        y: (subtitleLines.length > 1 ? 176 : 182) + i * 24,
        text: line,
        size: 20,
        face: 'body',
        fill: '#EFE3FA',
        anchor: 'middle',
      }),
    )
    .join('');

  // ---- بندها
  const rows = items.map((item, index) => {
    const y = top + index * rowHeight;
    const color = STAGE_COLORS[index % STAGE_COLORS.length];
    const titleLinesItem = wrapToWidth(item.title, TEXT_MAX_WIDTH, 25, 'title', 2);
    const detailLines = wrapToWidth(item.detail, TEXT_MAX_WIDTH, 18, 'body', 3);
    const titleTop = y + (detailLines.length > 2 ? 56 : 62);
    const detailTop = titleTop + (titleLinesItem.length > 1 ? 52 : 34);

    const titleSvgItem = titleLinesItem
      .map((line, i) =>
        rtlText({
          x: LAYOUT.textRight,
          y: titleTop + i * 32,
          text: line,
          size: titleLinesItem.length > 1 ? 22 : 25,
          face: 'title',
          fill: '#2B2440',
        }),
      )
      .join('');
    const detailSvg = detailLines
      .map((line, i) =>
        rtlText({ x: LAYOUT.textRight, y: detailTop + i * 25, text: line, size: 18, face: 'body', fill: '#4E4759' }),
      )
      .join('');

    // سمت چپ کارت: شمارهٔ شبح‌وار (بدون متن؛ پس هرگز سرریز نمی‌کند) + حلقهٔ رنگ
    const ghost = toFa(index + 1);
    const ghostSvg = `
        <rect x="${LAYOUT.chipLeft}" y="${y + 44}" width="84" height="72" rx="22" fill="${color}" opacity="0.1"/>
        <rect x="${LAYOUT.chipLeft}" y="${y + 44}" width="84" height="72" rx="22" fill="none" stroke="${color}" stroke-width="2" opacity="0.25"/>
        <text x="${LAYOUT.chipLeft + 42}" y="${y + 94}" text-anchor="middle" font-family="${FONT_STACK.title}" font-size="36" fill="${color}">${xml(ghost)}</text>
        <rect x="${LAYOUT.chipLeft + 18}" y="${y + 128}" width="48" height="3" rx="1.5" fill="${color}" opacity="0.45"/>`;

    return `
      <g>
        <rect x="${LAYOUT.cardLeft + 2}" y="${y + 12}" width="${LAYOUT.cardRight - LAYOUT.cardLeft}" height="140" rx="26" fill="#000" opacity="0.035"/>
        <rect x="${LAYOUT.cardLeft}" y="${y + 8}" width="${LAYOUT.cardRight - LAYOUT.cardLeft}" height="140" rx="26" fill="#FFFFFF" stroke="#EADFD2" stroke-width="2"/>
        <rect x="${LAYOUT.cardRight - 8}" y="${y + 30}" width="7" height="96" rx="3.5" fill="${color}"/>
        <rect x="${LAYOUT.cardLeft + 26}" y="${y + 8}" width="${LAYOUT.cardRight - LAYOUT.cardLeft - 52}" height="3" rx="1.5" fill="${color}" opacity="0.18"/>
        <circle cx="${LAYOUT.railCenter}" cy="${y + 78}" r="27" fill="${color}"/>
        <text x="${LAYOUT.railCenter}" y="${y + 87}" text-anchor="middle" font-family="${FONT_STACK.title}" font-size="22" fill="#FFFFFF">${xml(toFa(index + 1))}</text>
        ${ghostSvg}
        ${titleSvgItem}
        ${detailSvg}
      </g>`;
  }).join('\n');

  // ---- پانویس
  const footLines = wrapToWidth(data.footer || 'خلاصهٔ تصویری • آمادهٔ مرور در کلاس', width - 220, 16, 'body', 1);
  const footSvg = footLines
    .map((line) =>
      rtlText({
        x: width / 2,
        y: top + items.length * rowHeight + 52,
        text: line,
        size: 16,
        face: 'body',
        fill: '#584A6B',
        anchor: 'middle',
      }),
    )
    .join('');

  const railTop = top + 78;
  const railBottom = top + (items.length - 1) * rowHeight + 78;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="اینفوگرافیک ${xml(data.title)}">
  <defs>
    <linearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#33204A"/><stop offset="0.55" stop-color="#5B3E86"/><stop offset="1" stop-color="#1E6F6A"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFD88B"/><stop offset="1" stop-color="#F0A94F"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="2.2" fill="#FFFFFF" opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="#F7F2EA"/>
  <rect x="0" y="0" width="${width}" height="216" fill="url(#hero)"/>
  <rect x="0" y="0" width="${width}" height="216" fill="url(#dots)"/>
  <circle cx="86" cy="42" r="120" fill="#FFFFFF" opacity="0.05"/>
  <circle cx="828" cy="188" r="150" fill="#FFFFFF" opacity="0.045"/>
  <path d="M0 200 Q225 228 450 204 T900 204 V236 H0Z" fill="#F7F2EA"/>
  <rect x="330" y="22" width="240" height="32" rx="16" fill="#FFFFFF" opacity="0.16"/>
  ${rtlText({ x: width / 2, y: 44, text: 'روایت تصویری • معلم‌یار', size: 16, face: 'body', fill: '#FFEFD2', anchor: 'middle' })}
  ${titleSvg}
  <rect x="${width / 2 - 44}" y="150" width="88" height="4" rx="2" fill="url(#gold)"/>
  ${subtitleSvg}
  ${items.length > 1 ? `<line x1="${LAYOUT.railCenter}" y1="${railTop}" x2="${LAYOUT.railCenter}" y2="${railBottom}" stroke="#DDD0BE" stroke-width="4" stroke-dasharray="6 8"/>` : ''}
  ${rows}
  <rect x="${LAYOUT.cardLeft}" y="${top + items.length * rowHeight + 24}" width="${LAYOUT.cardRight - LAYOUT.cardLeft}" height="${footerHeight - 42}" rx="20" fill="#EFE7F6"/>
  <circle cx="${width / 2 - 190}" cy="${top + items.length * rowHeight + 51}" r="5" fill="#7B4FB0" opacity="0.55"/>
  ${footSvg}
</svg>`;
}
