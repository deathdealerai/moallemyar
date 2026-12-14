/* آزمون رگرسیون: استخراج PDF + تشخیص هوشمند ستون‌ها (Node) */
import fs from 'fs';
import * as XLSX from 'xlsx';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { buildRows, TextItem } from '../lib/pdfLayout';
import { parseStudentGrid } from '../lib/smartParse';
import { rowsToStudents } from '../lib/smartParse';

let fail = 0;
const eq = (label: string, got: any, want: any) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) console.log('  ✅', label);
  else { fail++; console.log('  ❌', label, '\n     got :', g, '\n     want:', w); }
};

async function rowsOf(file: string): Promise<string[][]> {
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await (pdfjs as any).getDocument({ data, useWorkerFetch: false, isEvalSupported: false, verbosity: 0 }).promise;
  const rows: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc: any = await page.getTextContent();
    const items: TextItem[] = (tc.items as any[])
      .filter((it) => typeof it?.str === 'string')
      .map((it) => ({ str: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, w: it.width || 0, h: Math.abs(it.height || 10) || 10 }));
    rows.push(...buildRows(items));
  }
  return rows;
}

const pick = (s: any[]) => s.map((x) => [x.name, x.fatherName, x.nationalId, x.parentPhone, x.birthDate]);

(async () => {
  console.log('\n— PDF ۱: نام و نام خانوادگی یکجا');
  const r1 = parseStudentGrid(await rowsOf('/home/user/test-students.pdf'));
  eq('سه دانش‌آموز با همهٔ فیلدها', pick(r1.students), [
    ['علی رضایی', 'حسن', '0012345678', '09121234567', '1390-02-15'],
    ['محمد احمدی', 'محمود', '0012345679', '09121234568', '1390-05-03'],
    ['زهرا کریمی', 'رضا', '0012345680', '09121234569', '1390-11-20'],
  ]);

  console.log('\n— PDF ۲: نام خانوادگی ستون اول');
  const rows2 = await rowsOf('/home/user/test-pdf-familyfirst.pdf');
  const r2 = parseStudentGrid(rows2);
  eq('ترتیب نام درست شد (نام + خانوادگی)', r2.students.map((s) => s.name), ['علی رضایی', 'محمد احمدی', 'زهرا کریمی']);
  eq('تلفن با +98 و فاصله', r2.students.map((s) => s.parentPhone), ['09121234567', '09121234568', '09121234569']);
  eq('تاریخ‌های 1390/5/3 و فارسی', r2.students.map((s) => s.birthDate), ['1390-02-15', '1390-05-03', '1390-11-20']);
  const r2b = parseStudentGrid(rows2, { familyFirst: true });
  eq('کلید «خانوادگی + نام»', r2b.students.map((s) => s.name), ['رضایی علی', 'احمدی محمد', 'کریمی زهرا']);

  console.log('\n— PDF ۳: بدون سرستون');
  const r3 = parseStudentGrid(await rowsOf('/home/user/test-pdf-noheader.pdf'));
  eq('حدس از داده‌ها', pick(r3.students), [
    ['محمدجواد فرهادی', 'اکبر', '0023456781', '09130000011', '1391-03-07'],
    ['علیرضا قاسمی', 'ناصر', '0023456782', '09130000012', '1391-09-12'],
    ['دانیال حیدری', 'کریم', '0023456783', '09130000013', '1391-12-01'],
  ]);

  console.log('\n— PDF ۴: سرستون غیرمعمول + اعداد فارسی + سطر جمع');
  const r4 = parseStudentGrid(await rowsOf('/home/user/test-pdf-odd.pdf'));
  eq('شهرت/اسم کوچک/شناسه ملی', pick(r4.students), [
    ['سید طاها موسوی', 'جواد', '0034567891', '09121112233', '1390-01-05'],
    ['سام نجفی', 'بهرام', '0034567892', '09121112244', '1390-07-22'],
    ['کیان اسدی', 'مسعود', '0034567893', '09121112255', '1390-10-10'],
  ]);

  console.log('\n— اکسل (test-students.xlsx)');
  const wb = XLSX.read(new Uint8Array(fs.readFileSync('/home/user/test-students.xlsx')), { type: 'array', raw: false });
  const grid: string[][] = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], { header: 1, blankrows: false, defval: '' });
    for (const r of rows) grid.push((r || []).map((c: any) => String(c ?? '')));
  }
  const rx = parseStudentGrid(grid);
  eq('همان نتیجه با اکسل', rx.students.map((s) => s.name), ['علی رضایی', 'محمد احمدی', 'زهرا کریمی', 'امیر حسینی']);
  eq('نام پدر/کد ملی از اکسل', rx.students.map((s) => s.fatherName), ['حسن', 'محمود', 'رضا', 'جواد']);

  console.log('\n— CSV خانوادگی‌اول (بدون سرستون)');
  const csvRows = [['1', 'حسینی', 'امیر علی', 'قاسم', '1122334455', '09351112233', '1392/03/08']];
  const rc = parseStudentGrid(csvRows);
  eq('حدس ستون‌ها از داده (خانوادگی اول)', pick(rc.students), [['امیر علی حسینی', 'قاسم', '1122334455', '09351112233', '1392-03-08']]);

  // ---- PDF واقعی: فونت subset با ToUnicode خراب (متن درست فقط در ActualText) ----
  console.log('\n— PDF واقعی (ActualText)');
  {
    const { extractPdfRows } = await import('../lib/pdfx.web');
    const bytes = new Uint8Array(fs.readFileSync('/home/user/moallemyar/test/fixtures/real-7a.pdf'));
    const rows = await extractPdfRows(bytes);
    const flat = rows.map((r) => r.join(' ')).join(' | ');
    eq('متن فارسی سالم خوانده شد', flat.includes('وزارت آموزش و پرورش') && flat.includes('ملاحظات'), true);
    const r = parseStudentGrid(rows);
    eq('۲۲ دانش‌آموز', r.students.length, 22);
    eq('نام خانوادگی‑اول درست شد', r.students[0]?.name, 'محمد احمدی دوقزلو');
    eq('نام پدر', r.students[0]?.fatherName, 'هومان');
    eq('پانویس حذف شد', r.students.some((x) => /امضا|تاریخ|خوب|ندارد/.test(x.name)), false);
  }

  console.log(fail === 0 ? '\n🎉 همهٔ آزمون‌ها موفق' : `\n❌ ${fail} آزمون ناموفق`);
  process.exit(fail === 0 ? 0 : 1);
})();
