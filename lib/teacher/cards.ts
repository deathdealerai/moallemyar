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

export type LessonPlanCard = {
  kind: 'lesson';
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

const cleanLine = (l: string): string => l.replace(BULLET, '').trim();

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

/** طرح درس: حداقل ۲ سرفصل ## با محتوا */
function parseLesson(lines: string[]): LessonPlanCard | null {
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
      current = { heading: h[1].trim(), lines: [] };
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
  return { kind: 'lesson', title, sections: real };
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
      noteSections.push({ heading: h[1].trim(), lines: [] });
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

/** تشخیص کارت از متن خام پاسخ — در نبود ساختار کافی، null (نمایش متن خام) */
export function detectAiCard(text: string): AiCard | null {
  const raw = (text || '').trim();
  if (!raw) return null;
  const lines = raw.split('\n');
  return parseExam(lines) || parseLesson(lines);
}

/** بازنویسی کارت به متن markdown — برای ذخیره، کپی و پایداری رفت‌وبرگشت */
export function cardToMarkdown(card: AiCard): string {
  const out: string[] = [`# ${card.title}`];
  if (card.kind === 'lesson') {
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
