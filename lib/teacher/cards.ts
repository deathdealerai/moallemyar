/**
 * معلم‌یار — کارت‌های ساختاریافتهٔ خروجی دستیار (فاز ۳: ابزارهای A و B)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * پارسر خالص و بدون وابستگی روی متن خام پاسخ مدل:
 *  • «طرح درس»: سرفصل‌های ## (حداقل ۲ بخش) — الگویی که پرامپت قالبی می‌خواهد
 *  • «آزمون»: سؤال شماره‌دار با گزینه/پاسخ/بارم (حداقل ۲ سؤال و نشانهٔ سؤال‌بودن)
 * اگر ساختار کافی نبود null برمی‌گردد تا همان متن خام نمایش داده شود —
 * هیچ پاسخی به خاطر پارسر ناقص گم نمی‌شود.
 */
import { toEn } from '../persian';

export type CardSection = { heading: string; lines: string[] };

/** نوع کارت‌های بخش‌دار: طرح درس (درسی)، کاربرگ (C) و سند اداری (D) — یک رندر و یک چاپ مشترک */
export type SectionKind = 'lesson' | 'worksheet' | 'document';

export type LessonPlanCard = {
  kind: SectionKind;
  title: string;
  sections: CardSection[];
};

export type ExamQuestion = {
  /** شمارهٔ سؤال به‌صورت رشتهٔ لاتین («۱» → «1») */
  no: string;
  text: string;
  /** گزینه‌ها با نشانهٔ خودشان، مثلاً «الف) سه» */
  options: string[];
  answer?: string;
  score?: string;
};

export type AssessmentCard = {
  kind: 'exam';
  title: string;
  questions: ExamQuestion[];
  /** بخش‌های فرعی دیگر (مثلاً «## زمان») به‌جز پاسخ‌نامه */
  noteSections: CardSection[];
};

export type AiCard = LessonPlanCard | AssessmentCard;

const HEADING = /^#{1,4}\s+(.+)$/;
const Q_START = /^(\d{1,2})\s*[.)、]\s*(.*)$/;
const OPT_START = /^([آ-ی]{1,4}|[A-Da-d])\s*[).]\s+(.*)$/;
const INLINE_ANSWER = /^(پاسخ|جواب)\s*[:：]\s*(.*)$/;
const INLINE_SCORE = /^(بارم|نمره)\s*[:：]\s*(.*)$/;
const BULLET = /^[-•*]\s+/;

// خط‌های کارت هم باید بدون نشانه‌های مارک‌داون باشند؛ وگرنه ** روی صفحه می‌ماند
const MD_JUNK = /\*\*|__|`/g;
const MD_HEAD = /^#{1,6}\s*/;
const MD_RULE = /^\s*([-*_]\s*){3,}$/;
const cleanLine = (l: string): string =>
  (MD_RULE.test(l) ? '' : l.replace(BULLET, '').replace(MD_HEAD, '').replace(MD_JUNK, '').trim());

/** خط «الف) متن» یا «A. text»؟ — نشانه باید متنی کوتاه تا متوسط داشته باشد */
function optionOf(line: string): string | null {
  const m = line.match(OPT_START);
  if (!m || !m[2] || m[2].length < 1) return null;
  return line.trim();
}

/** عنوان کارت: سرفصل # یا اولین خط کوتاهِ غیرسؤالی */
function firstTitleFrom(lines: string[], fallback: string): string {
  for (const raw of lines) {
    const line = raw.trim();
    const h = line.match(HEADING);
    if (h && !/^#\s/.test(line) && !/پاسخ\s*نامه|پاسخ‌نامه/i.test(h[1]) && h[1].length <= 70) {
      return h[1].trim();
    }
  }
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || HEADING.test(line) || Q_START.test(toEn(line))) continue;
    const t = cleanLine(line);
    if (t && t.length <= 70) return t;
  }
  return fallback;
}

/** طرح درس/کاربرگ/سند: حداقل ۲ سرفصل ## با محتوا */
function parseLesson(lines: string[], kind: SectionKind = 'lesson'): LessonPlanCard | null {
  const sections: CardSection[] = [];
  let current: CardSection | null = null;
  let h1 = '';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const h = line.match(HEADING);
    if (h) {
      if (/^#\s/.test(line)) {
        if (!h1) h1 = h[1].trim();
        current = null;
        continue;
      }
      current = { heading: h[1].replace(MD_JUNK, '').replace(/\*\*/g, '').trim(), lines: [] };
      sections.push(current);
      continue;
    }
    if (!line) continue;
    const text = cleanLine(line);
    if (!text) continue;
    if (!current) {
      current = { heading: 'مقدمه', lines: [] };
      sections.push(current);
    }
    current.lines.push(text);
  }
  let real = sections.filter((s) => s.heading && s.lines.length > 0);
  if (real.length < 2) return null;
  const total = real.reduce((n, s) => n + s.lines.length, 0);
  if (total < 3) return null;
  let title = h1;
  // مقدمهٔ تک‌خطی و کوتاه = عنوان کارت (تکرار نمی‌شود)
  const intro = real[0];
  if (!title && intro && intro.heading === 'مقدمه' && intro.lines.length === 1 && intro.lines[0].length <= 70) {
    title = intro.lines[0];
    real = real.slice(1);
  }
  if (!title) title = firstTitleFrom(lines, real[0].heading);
  return { kind, title, sections: real };
}

/** آزمون: حداقل ۲ سؤال شماره‌دار و دست‌کم یک نشانهٔ سؤال‌بودن (گزینه/پاسخ/بارم/پاسخ‌نامه) */
function parseExam(lines: string[]): AssessmentCard | null {
  const questions: ExamQuestion[] = [];
  const noteSections: CardSection[] = [];
  const answerKeyLines: string[] = [];
  let title = '';
  let inAnswerKey = false;
  let seenHeading = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const h = line.match(HEADING);
    if (h) {
      seenHeading = true;
      if (/^#\s/.test(line)) {
        if (!title) title = h[1].trim();
        inAnswerKey = false;
        continue;
      }
      if (/پاسخ\s*نامه|پاسخ‌نامه|answer/i.test(h[1])) {
        inAnswerKey = true;
        continue;
      }
      inAnswerKey = false;
      noteSections.push({ heading: h[1].replace(MD_JUNK, '').trim(), lines: [] });
      continue;
    }

    const en = toEn(line);
    const q = en.match(Q_START);

    if (inAnswerKey) {
      if (q && q[2]) answerKeyLines.push(line);
      else {
        const note = noteSections[noteSections.length - 1];
        if (note) note.lines.push(cleanLine(line));
      }
      continue;
    }

    if (q && q[2]) {
      // برچسب نوع سؤال مثل «[تشریحی]» از متن نمایش حذف می‌شود
      const text = q[2].trim().replace(/^\[[^\]]*\]\s*/, '');
      if (text) { questions.push({ no: q[1], text, options: [] }); continue; }
    }

    const last = questions[questions.length - 1];
    if (last) {
      const opt = optionOf(line);
      if (opt) { last.options.push(opt); continue; }
      const a = line.match(INLINE_ANSWER);
      if (a && a[2]) { last.answer = a[2].trim(); continue; }
      const s = line.match(INLINE_SCORE);
      if (s && s[2]) { last.score = s[2].trim(); continue; }
      if (!last.options.length && !last.answer) {
        // ادامهٔ متن همان سؤال
        last.text = `${last.text} ${cleanLine(line)}`.trim();
        continue;
      }
      const note = noteSections[noteSections.length - 1];
      if (note) note.lines.push(cleanLine(line));
      continue;
    }

    // پیش از نخستین سؤال
    const note = noteSections[noteSections.length - 1];
    if (note) note.lines.push(cleanLine(line));
    else if (!title && !seenHeading && line.length <= 70) title = cleanLine(line);
  }

  // کلید پاسخ‌نامه → پاسخ سؤال متناظر
  for (const entry of answerKeyLines) {
    const m = toEn(entry).match(Q_START);
    if (!m) continue;
    const target = questions.find((x) => x.no === m[1]);
    if (target && m[2] && !target.answer) target.answer = m[2].trim();
  }

  if (questions.length < 2) return null;
  const hasSignals =
    questions.some((x) => x.options.length >= 2 || x.answer || x.score) || answerKeyLines.length >= 1;
  if (!hasSignals) return null;
  return {
    kind: 'exam',
    title: title || firstTitleFrom(lines, 'آزمون'),
    questions,
    noteSections: noteSections.filter((s) => s.lines.length > 0),
  };
}

/** نوع کارت بخش‌دار را از پرامپت معلم (یا در نبود پرامپت، از آغاز متن) می‌شناسد */
export function sectionKindOf(text: string, prompt?: string): SectionKind {
  const p = (prompt || '').trim();
  if (p.length >= 3) {
    // پرامپت معلم مرجع اول است — کلمات کلیدی ساده کافی‌اند
    if (/نامه|گزارش|صورت جلسه|صورت‌جلسه|اطلاعیه|پیش‌نویس|دعوتنامه|رخصت|مرخصی|لایحه|شکایت|اداری/.test(p)) return 'document';
    if (/کاربرگ|فلش|تمرین|داستان|A4|ورقه|کاربرگی/.test(p)) return 'worksheet';
    return 'lesson';
  }
  // بدون پرامپت: فقط عبارت‌های قوی و کم‌خطا از خود متن
  const head = text.slice(0, 240);
  if (/نامهٔ اداری|نامه اداری|گزارش رسمی|اطلاعیه رسمی|صورت جلسه|صورت‌جلسه/.test(head)) return 'document';
  if (/کاربرگ تمرینی|کاربرگ A4|فلش‌کارت/.test(head)) return 'worksheet';
  return 'lesson';
}

/** تشخیص کارت از متن خام پاسخ — در نبود ساختار کافی، null (نمایش متن خام) */
export function detectAiCard(text: string, prompt?: string): AiCard | null {
  const raw = (text || '').trim();
  if (!raw) return null;
  const lines = raw.split('\n');
  return parseExam(lines) || parseLesson(lines, sectionKindOf(raw, prompt));
}

/** بازنویسی کارت به متن markdown — برای ذخیره، کپی و پایداری رفت‌وبرگشت */
export function cardToMarkdown(card: AiCard): string {
  const out: string[] = [`# ${card.title}`];
  if (card.kind !== 'exam') {
    for (const s of card.sections) {
      out.push('', `## ${s.heading}`);
      for (const l of s.lines) out.push(`- ${l}`);
    }
    return out.join('\n');
  }
  for (const q of card.questions) {
    out.push('', `${q.no}. ${q.text}`);
    for (const o of q.options) out.push(`   ${o}`);
    if (q.answer) out.push(`   پاسخ: ${q.answer}`);
    if (q.score) out.push(`   بارم: ${q.score}`);
  }
  for (const s of card.noteSections) {
    out.push('', `## ${s.heading}`);
    for (const l of s.lines) out.push(`- ${l}`);
  }
  return out.join('\n');
}

/* ---------------- چاپ A4 (فاز ۴: ابزارهای C و D) ---------------- */

const escHtml = (s: string): string =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * سند کامل HTML برای چاپ در برگهٔ A4 (چاپ مرورگر با `@page { size: A4 }`).
 * همهٔ متن‌های کارت escape می‌شوند؛ مدل هیچ HTMLای وارد سند نمی‌شود.
 */
export function cardToPrintHtml(card: AiCard, meta?: { subject?: string; className?: string; date?: string }): string {
  const title = escHtml(card.title);
  const kindLabel = card.kind === 'exam' ? 'آزمون'
    : card.kind === 'worksheet' ? 'کاربرگ'
    : card.kind === 'document' ? 'سند اداری'
    : 'طرح درس';
  const bits: string[] = [];
  if (meta?.subject) bits.push(escHtml(meta.subject));
  if (meta?.className) bits.push(escHtml(meta.className));
  if (meta?.date) bits.push(escHtml(meta.date));
  const metaRow = bits.length ? `<p class="meta">${bits.join(' · ')}</p>` : '';

  let body = '';
  if (card.kind === 'exam') {
    body += '<ul class="qs">';
    for (const q of card.questions) {
      const opts = q.options.map((o) => `<li class="opt">${escHtml(o)}</li>`).join('');
      const ans = q.answer ? `<p class="ans">پاسخ: ${escHtml(q.answer)}</p>` : '';
      const score = q.score ? `<span class="score">بارم: ${escHtml(q.score)}</span>` : '';
      body += `<li class="q"><span class="qno">${escHtml(q.no)}.</span> ${escHtml(q.text)}${score}${opts ? `<ul class="opts">${opts}</ul>` : ''}${ans}</li>`;
    }
    body += '</ul>';
    for (const s of card.noteSections) {
      body += `<h2>${escHtml(s.heading)}</h2><ul>${s.lines.map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul>`;
    }
  } else {
    for (const s of card.sections) {
      body += `<h2>${escHtml(s.heading)}</h2><ul>${s.lines.map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul>`;
    }
  }

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} — معلم‌یار</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Vazirmatn','Iranian Sans','Noto Naskh Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif; color: #14213d; margin: 0; padding: 24px; line-height: 1.9; }
  @media print { body { padding: 0; } }
  h1 { font-size: 22px; margin: 0 0 4px; border-bottom: 3px solid #2b6cb0; padding-bottom: 8px; }
  .meta { color: #4a5568; font-size: 13px; margin: 4px 0 16px; }
  h2 { font-size: 16.5px; margin: 20px 0 8px; color: #2b6cb0; page-break-after: avoid; }
  ul { margin: 6px 0; padding-right: 22px; }
  li { margin: 5px 0; page-break-inside: avoid; }
  .qs { list-style: none; padding-right: 0; }
  .q { margin: 14px 0; }
  .qno { font-weight: 800; color: #2b6cb0; }
  .opts { list-style: none; padding-right: 18px; }
  .ans { background: #f0f7ff; border-right: 3px solid #2b6cb0; padding: 4px 10px; margin: 6px 0; border-radius: 6px; }
  .score { color: #718096; font-size: 12.5px; margin-right: 8px; }
  .foot { margin-top: 28px; padding-top: 10px; border-top: 1px solid #cbd5e0; color: #718096; font-size: 11.5px; }
</style>
</head>
<body>
<h1>${title}</h1>
${metaRow}
<p class="meta">${kindLabel} — ساخته‌شده با معلم‌یار</p>
${body}
<p class="foot">معلم‌یار — چاپ A4</p>
</body>
</html>`;
}
