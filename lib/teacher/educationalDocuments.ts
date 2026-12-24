/** ساختار امنِ متن طرح درس و آزمون برای فایل‌های DOCX و چاپ PDF */
import type { TeacherExam, TeacherLessonPlan, TeacherQuestion } from '../model/types';
import { shortDateLabel, toFa } from '../persian';

export type EducationalBlockKind = 'title' | 'subtitle' | 'meta' | 'body' | 'section' | 'question' | 'option' | 'answer';
export type EducationalBlock = { kind: EducationalBlockKind; text: string; indent?: number; pageBreakBefore?: boolean };
export type EducationalDocument = { title: string; fileName: string; blocks: EducationalBlock[] };

function slug(value: string): string {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'document';
}

export function lessonPlanDocument(plan: TeacherLessonPlan): EducationalDocument {
  const title = plan.topic?.trim() ? `طرح درس ${plan.subject} — ${plan.topic}` : `طرح درس ${plan.subject}`;
  const blocks: EducationalBlock[] = [
    { kind: 'title', text: title },
    { kind: 'subtitle', text: `پایهٔ ${plan.grade || '—'} • ${plan.subject || 'درس نامشخص'}` },
    { kind: 'meta', text: `نوع طرح: ${plan.kind || 'روزانه'}${plan.dateKey ? ` • تاریخ: ${shortDateLabel(plan.dateKey)}` : ''}${plan.year ? ` • سال تحصیلی: ${toFa(plan.year)}` : ''}` },
  ];
  if (plan.topic?.trim()) blocks.push({ kind: 'meta', text: `موضوع: ${plan.topic.trim()}` });
  blocks.push({ kind: 'section', text: 'متن طرح درس' });
  blocks.push({ kind: 'body', text: String(plan.body || '').trim() || 'متنی ثبت نشده است.' });
  blocks.push({ kind: 'meta', text: 'تهیه‌شده با معلم‌یار' });
  return { title, fileName: `moallemyar-${slug(plan.topic || plan.subject)}-lesson`, blocks };
}

export function teacherExamDocument(
  exam: TeacherExam,
  questions: TeacherQuestion[],
  includeAnswers = false,
): EducationalDocument {
  const title = exam.title || `آزمون ${exam.subject}`;
  const blocks: EducationalBlock[] = [
    { kind: 'title', text: title },
    { kind: 'subtitle', text: `درس: ${exam.subject || '—'} • پایه: ${exam.grade || '—'}${exam.chapter ? ` • فصل: ${exam.chapter}` : ''}` },
    { kind: 'meta', text: `${exam.dateKey ? `تاریخ: ${shortDateLabel(exam.dateKey)}` : ''}${exam.durationMin ? ` • مدت: ${toFa(exam.durationMin)} دقیقه` : ''}${exam.year ? ` • سال تحصیلی: ${toFa(exam.year)}` : ''}`.replace(/^ • | • $/g, '') },
    { kind: 'meta', text: 'نام و نام خانوادگی: ........................................     کلاس: ........................' },
  ];
  const ordered = (exam.questionIds || [])
    .map((id) => questions.find((question) => question.id === id))
    .filter((question): question is TeacherQuestion => !!question);
  if (!ordered.length) blocks.push({ kind: 'body', text: 'برای این آزمون سؤال قابل‌دسترسی پیدا نشد.' });
  ordered.forEach((question, index) => {
    blocks.push({ kind: 'question', text: `${toFa(index + 1)}. ${question.text}${question.score != null ? `  (${toFa(question.score)} نمره)` : ''}` });
    (question.options || []).filter((option) => String(option || '').trim()).forEach((option, optionIndex) => {
      const letter = ['الف', 'ب', 'ج', 'د', 'هـ', 'و'][optionIndex] || toFa(optionIndex + 1);
      blocks.push({ kind: 'option', text: `${letter}) ${option}`, indent: 1 });
    });
    if (question.type === 'تشریحی' || question.type === 'پاسخ کوتاه') {
      blocks.push({ kind: 'body', text: '................................................................................................' });
    }
  });
  if (includeAnswers) {
    blocks.push({ kind: 'section', text: 'کلید پاسخ — ویژهٔ معلم', pageBreakBefore: true });
    ordered.forEach((question, index) => {
      blocks.push({ kind: 'answer', text: `${toFa(index + 1)}. ${question.answer?.trim() || 'پاسخ کلیدی ثبت نشده است.'}` });
    });
  }
  blocks.push({ kind: 'meta', text: 'تهیه‌شده با معلم‌یار' });
  return {
    title,
    fileName: `moallemyar-${slug(exam.title || exam.subject)}${includeAnswers ? '-teacher' : ''}-exam`,
    blocks,
  };
}

export function escapeEducationalHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function htmlBlock(block: EducationalBlock): string {
  const text = escapeEducationalHtml(block.text).replace(/\r?\n/g, '<br>');
  const pageBreak = block.pageBreakBefore ? ' style="break-before:page;page-break-before:always"' : '';
  if (block.kind === 'title') return `<h1${pageBreak}>${text}</h1>`;
  if (block.kind === 'section') return `<h2${pageBreak}>${text}</h2>`;
  if (block.kind === 'subtitle') return `<p class="subtitle"${pageBreak}>${text}</p>`;
  if (block.kind === 'meta') return `<p class="meta"${pageBreak}>${text}</p>`;
  if (block.kind === 'question') return `<p class="question"${pageBreak}>${text}</p>`;
  if (block.kind === 'option') return `<p class="option"${pageBreak}>${text}</p>`;
  if (block.kind === 'answer') return `<p class="answer"${pageBreak}>${text}</p>`;
  return `<p class="body"${pageBreak}>${text}</p>`;
}

export function educationalDocumentHtml(document: EducationalDocument): string {
  const content = document.blocks.map(htmlBlock).join('\n');
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeEducationalHtml(document.title)}</title>
<style>
@page{size:A4;margin:18mm 17mm}*{box-sizing:border-box}html,body{direction:rtl}body{font-family:'Vazirmatn','Iranian Sans','Noto Naskh Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif;color:#202739;font-size:12pt;line-height:1.95;margin:0}h1{font-size:20pt;color:#284b55;margin:0 0 8pt;text-align:center}h2{font-size:14pt;color:#284b55;border-bottom:1px solid #c6d8d6;padding-bottom:4pt;margin:18pt 0 7pt}.subtitle{text-align:center;font-weight:bold;margin:0 0 8pt}.meta{font-size:10pt;color:#566174;margin:4pt 0}.body{white-space:pre-wrap;margin:8pt 0}.question{font-weight:bold;margin:15pt 0 5pt;break-inside:avoid}.option{margin:3pt 16pt}.answer{margin:8pt 0}footer{margin-top:24pt;font-size:9pt;color:#73808f;text-align:center}@media screen{body{max-width:210mm;margin:20px auto;padding:20mm;background:#fff;box-shadow:0 2px 18px #0002}}
</style></head><body>${content}<footer>معلم‌یار — دستیار هوشمند معلم</footer></body></html>`;
}
