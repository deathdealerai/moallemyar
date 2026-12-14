/* آزمون مسیر بومی (بدون DOM/Hermes) — شبیه‌سازی نبودِ TextDecoder/structuredClone */
const g: any = globalThis;
delete g.TextDecoder;
delete g.TextEncoder;
delete g.structuredClone;
delete g.DOMMatrix;
delete g.Path2D;
delete g.ImageData;
delete (Promise as any).withResolvers;

import fs from 'fs';
import { extractPdfRows } from '../lib/pdfx'; // نسخهٔ بومی (همان که در اندروید/iOS اجرا می‌شود)
import { parseStudentGrid } from '../lib/smartParse';

(async () => {
  const data = new Uint8Array(fs.readFileSync('/home/user/test-pdf-familyfirst.pdf'));
  const rows = await extractPdfRows(data);
  console.log('ردیف‌های استخراج‌شدهٔ بومی:', JSON.stringify(rows.slice(0, 3)));
  const res = parseStudentGrid(rows);
  console.log('نام‌ها:', res.students.map((s) => s.name).join(' | '));
  console.log('نقش ستون‌ها:', res.mapping.roles.join(','));
  const ok = res.students.length === 3 && res.students[0].name === 'علی رضایی' && res.students[2].parentPhone === '09121234569';
  console.log(ok ? '✅ مسیر بومی درست کار می‌کند' : '❌ مسیر بومی مشکل دارد');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('❌ خطای مسیر بومی:', e?.message || e); process.exit(1); });
