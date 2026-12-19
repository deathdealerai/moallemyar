/**
 * آزمون فشار دستیار و تولید تصویر — ورودی‌های مرزی، پاسخ‌های مخدوش و خطاهای شبکه.
 * اجرا: npm run test:ai:hardening
 */
import assert from 'node:assert/strict';
import { isImageRequest, extractImageSubject, requestedImageFormat, expandImagePromptDetailed } from '../lib/teacher/imageGen';
import { buildInfographicContent, knownInfographicFor, parseInfographicResponse, inspectInfographicResponse, INFOGRAPHIC_SYSTEM_PROMPT } from '../lib/teacher/infographic';
import { quickActionRows } from '../lib/domain/homeLayout';
import { generateTeacherAI } from '../lib/teacher/aiLocal';
import { infographicFileName, svgDimensions, base64FromPngDataUri } from '../lib/teacher/infographicExportUtils';

type Check = { name: string; run: () => void | Promise<void> };
const checks: Check[] = [];
let subcases = 0;
const check = (name: string, run: Check['run']) => checks.push({ name, run });

check('مرز نیت: فرمان تصویر خودکار می‌شود، پرسش دربارهٔ تصویر متن می‌ماند', () => {
  assert.equal(isImageRequest('هفت خان رستم را اینفوگرافیک کن'), true);
  assert.equal(isImageRequest('برایم یک پوستر دربارهٔ صرفه‌جویی آب بساز'), true);
  assert.equal(isImageRequest('create a flowchart about the water cycle'), true);
  assert.equal(isImageRequest('اینفوگرافیک چیست؟'), false);
  assert.equal(isImageRequest('تصویر صفحه را توضیح بده'), false);
  assert.equal(isImageRequest('چرخهٔ آب را در سه مرحله توضیح بده'), false);
});

check('استخراج سوژه: فعل و نام قالب حذف می‌شوند، اما نام خاص حفظ می‌شود', () => {
  assert.equal(extractImageSubject('هفت خان رستم را اینفوگرافیک کن'), 'هفت خان رستم');
  assert.equal(extractImageSubject('لطفاً اینفوگرافیکِ چرخهٔ آب بساز'), 'چرخهٔ آب');
  assert.equal(extractImageSubject('Create a poster about the water cycle'), 'water cycle');
  assert.equal(requestedImageFormat('هفت خان رستم را اینفوگرافیک کن'), 'infographic');
  assert.equal(requestedImageFormat('یک نقشه از ایران بساز'), 'map');
});

check('سوژهٔ دماوند: ده صورت فارسی/انگلیسی به یک نام خاص و fallback آفلاین می‌رسند', () => {
  const requests = [
    'اینفوگرافیک دماوند کوه',
    'اینفوگرافیک دربارهٔ کوه دماوند',
    'اینفوگرافیک درباره کوه دماوند',
    'کوه دماوند را اینفوگرافیک کن',
    'برایم یک اینفوگرافیک دربارهٔ دماوند بساز',
    'لطفاً اینفوگرافیک از دماوند بساز',
    'اینفوگرافیکِ دماوند کوه',
    'Create an infographic about Mount Damavand',
    'Draw an infographic about Damavand mountain',
    'Make an infographic of Damavand',
  ];
  for (const request of requests) {
    subcases += 1;
    assert.equal(isImageRequest(request), true, `فرمان تصویر رد شد: ${request}`);
    assert.equal(extractImageSubject(request), 'کوه دماوند', `سوژهٔ ناهماهنگ: ${request}`);
    assert.ok(knownInfographicFor(request), `fallback آفلاین پیدا نشد: ${request}`);
  }
  for (const request of [
    'پوشش گیاهی دماوند کوه را اینفوگرافیک کن',
    'اینفوگرافیک دماوند کوه را در پنج نکته بساز',
    'ارتفاع دماوند را در چهار گام نشان بده',
  ]) {
    subcases += 1;
    assert.equal(knownInfographicFor(request), null, `دانش‌نامهٔ عمومی نباید درخواست خاص را بپوشاند: ${request}`);
  }
});

check('تشخیص نیت: بیست عبارت توضیحی تصویر نمی‌سازند و بیست فرمان تصویری به تصویرساز می‌روند', () => {
  const textOnly = [
    'اینفوگرافیک چیست؟', 'دربارهٔ اینفوگرافیک در آموزش توضیح بده', 'پوستر آموزشی چه ویژگی‌هایی دارد؟',
    'برای پوستر یک متن توضیحی بنویس', 'تصویر صفحه را توصیف کن', 'نقاشی ایرانی را تحلیل کن',
    'What is an infographic?', 'Please describe the poster', 'Explain why a map is useful',
    'Describe the image in this lesson', 'تفاوت عکس و نقاشی چیست؟', 'دربارهٔ پوسترهای تاریخی بنویس',
    'چگونه یک اینفوگرافیک خوب طراحی می‌شود؟', 'نقشه چه کاربردی در جغرافیا دارد؟',
    'نمودار ستونی را برای دانش‌آموز توضیح بده', 'فلوچارت در برنامه‌نویسی چیست؟',
    'چند نمونه از پوسترهای محیط زیستی معرفی کن', 'یک گزارش دربارهٔ تصویرسازی بنویس',
    'چرخهٔ آب را در سه مرحله توضیح بده', 'Tell me how posters communicate ideas',
  ];
  const imageRequests = [
    'اینفوگرافیک دماوند کوه', 'اینفوگرافیک دربارهٔ چرخهٔ آب', 'هفت خان رستم را اینفوگرافیک کن',
    'برای نمایشگاه مدرسه یک پوستر دربارهٔ بازیافت بساز', 'عکس احمدشاه قاجار در حال فوتبال بازی کردن بساز',
    'درختان پاییزی را تصویرسازی کن', 'یک نقشه از ایران بساز', 'نمودار چرخهٔ آب را رسم کن',
    'برای درس علوم یک کاریکاتور از زنبور بکش', 'یک لوگو برای کتابخانهٔ مدرسه طراحی کن',
    'create an infographic about the water cycle', 'make a poster about recycling',
    'draw an illustration of a red fox', 'generate a map of Iran', 'design a logo for a school library',
    'create a flowchart about photosynthesis', 'make a chart about planets',
    'please draw a picture of a volcano', 'برای درس علوم تصویر یک آتشفشان بساز', 'یک فلوچارت از چرخهٔ آب بساز',
  ];
  for (const request of textOnly) { subcases += 1; assert.equal(isImageRequest(request), false, `پرسش متنی اشتباهاً تصویر شد: ${request}`); }
  for (const request of imageRequests) { subcases += 1; assert.equal(isImageRequest(request), true, `فرمان تصویری تشخیص داده نشد: ${request}`); }
});

check('اعتبارسنجی موضوع و شمارش: ۵۵ ترکیب عددی/فارسی/عربی و گام‌شمارِ منطقی', () => {
  const faDigits = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  const arDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  const wordNumbers: Record<number, string> = { 2: 'دو', 3: 'سه', 4: 'چهار', 5: 'پنج', 6: 'شش', 7: 'هفت', 8: 'هشت', 9: 'نه', 10: 'ده', 11: 'یازده', 12: 'دوازده' };
  const makeItems = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `گام ${i + 1}`, detail: `شرح کامل و مرتبط برای گام ${i + 1} در چرخهٔ آب.` }));
  for (let n = 2; n <= 12; n += 1) {
    for (const digits of [String(n), faDigits(n), arDigits(n)]) {
      subcases += 1;
      const request = `چرخهٔ آب را در ${digits} گام اینفوگرافیک کن`;
      assert.ok(parseInfographicResponse(JSON.stringify({ title: 'چرخهٔ آب', items: makeItems(n) }), request), `عدد ${digits} پذیرفته نشد`);
    }
    subcases += 1;
    const wrongCount = n === 2 ? 3 : n - 1;
    const mismatch = inspectInfographicResponse(JSON.stringify({ title: 'چرخهٔ آب', items: makeItems(wrongCount) }), `چرخهٔ آب را در ${n} گام اینفوگرافیک کن`);
    assert.deepEqual(mismatch, { ok: false, reason: 'count-mismatch' }, `تعداد ناهماهنگ ${n} رد نشد`);
    if (n >= 2) {
      subcases += 1;
      assert.ok(parseInfographicResponse(JSON.stringify({ title: 'چرخهٔ آب', items: makeItems(n) }), `چرخهٔ آب را در ${wordNumbers[n]} گام اینفوگرافیک کن`), `عدد نوشتاری ${wordNumbers[n]} پذیرفته نشد`);
    }
  }
});

check('متن فارسیِ تولید محلی: شش دسته درخواست خروجی کامل، بازبینی‌پذیر و عددی می‌دهند', () => {
  const prompts = [
    { prompt: 'برای پایهٔ پنجم علوم دربارهٔ آب ۳۰ دقیقه طرح درس بده', mode: 'lesson' },
    { prompt: 'یک آزمون ۵ سؤالی چهارگزینه‌ای ریاضی برای پایهٔ چهارم بساز', mode: 'quiz' },
    { prompt: 'به ولی مریم اطلاع بده که چند روز غیبت داشته', mode: 'parent' },
    { prompt: 'گزارش عملکرد کلاس را آماده کن', mode: 'writing' },
    { prompt: 'برای درس هنر یک کاربرگ دربارهٔ تقارن بساز', mode: 'content' },
    { prompt: 'افت تحصیلی و کم‌انگیزگی کلاس را تحلیل کن', mode: 'analysis' },
  ];
  for (const item of prompts) {
    subcases += 1;
    const result = generateTeacherAI(item.prompt, 'auto', { studentName: 'مریم' });
    assert.equal(result.mode, item.mode, `نیت نادرست: ${item.prompt}`);
    assert.ok(result.body.trim().length > 120, `خروجی کوتاه/خالی است: ${item.prompt}`);
    assert.ok(result.data.length >= 3 && result.nextSteps.length >= 2, `داده یا گام بعدی جا افتاد: ${item.prompt}`);
    assert.ok(!/undefined|NaN|null/.test(result.body), `مقدار برنامه‌نویسی وارد متن شد: ${item.prompt}`);
    assert.equal(result.needsReview, true, 'پیش‌نویس باید نیاز به بازبینی را حفظ کند');
  }
});

check('چیدمان شروع سریع: ۱۱ عرض موبایل و دسکتاپ همهٔ کارت‌ها را بدون حذف/تکرار نگه می‌دارند', async () => {
  const actions = ['حضور', 'برنامه', 'دستیار', 'کلاس‌ها', 'تکلیف', 'نمرات', 'کتابخانه', 'پیام'];
  for (const width of [320, 340, 360, 375, 390, 414, 430, 480, 520, 559]) {
    subcases += 1;
    const rows = quickActionRows(actions, width);
    assert.ok(rows.every((row) => row.length === 1), `باید تک‌ستونه باشد: ${width}px`);
    assert.deepEqual(rows.flat(), actions);
  }
  for (const width of [560, 600, 700, 820, 960, 1024, 1280, 1440]) {
    subcases += 1;
    const rows = quickActionRows(actions, width);
    assert.ok(rows.every((row) => row.length === 2), `باید دو ستونه باشد: ${width}px`);
    assert.deepEqual(rows.flat(), actions);
  }
  subcases += 1;
  assert.deepEqual(quickActionRows([], 390), []);
  assert.ok(quickActionRows(actions, Number.NaN).every((row) => row.length === 1), 'عرض نامعتبر باید امن و تک‌ستونه باشد');
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(src.includes('numberOfLines={2}') && src.includes('minWidth: 0'), 'قواعد متنِ کارت هنوز محدودیت دارند');
});

check('پاسخ محتوای اینفوگرافیک: موضوع/تعداد/کامل‌بودن سطرها را خصمانه اعتبارسنجی می‌کند', () => {
  const request = 'هفت خان رستم را اینفوگرافیک کن';
  const reference = knownInfographicFor(request)!;
  assert.ok(reference);
  const asJson = (patch: Partial<any> = {}) => JSON.stringify({ ...reference, ...patch });
  assert.ok(parseInfographicResponse(asJson(), request));
  assert.equal(parseInfographicResponse('{not-json', request), null);
  assert.equal(parseInfographicResponse(asJson({ title: 'مدرسه و کلاس' }), request), null, 'انحراف عنوان پذیرفته شد');
  assert.equal(parseInfographicResponse(asJson({ items: reference.items.slice(0, 6) }), request), null, 'کم‌شدن یک خان پذیرفته شد');
  assert.equal(parseInfographicResponse(asJson({ items: reference.items.map((x, i) => i ? x : { ...x, detail: 'x'.repeat(156) }) }), request), null, 'شرح بیش‌ازحد بلند پذیرفته شد');
  assert.equal(parseInfographicResponse(JSON.stringify({ title: reference.title, items: [{ title: 'خان', detail: '' }, ...reference.items.slice(1)] }), request), null, 'شرح خالی پذیرفته شد');
});

check('بازخورد اصلاحی واقعاً به موتور اینفوگرافیک می‌رسد و دادهٔ مرجع حفظ می‌شود', async () => {
  const originalFetch = globalThis.fetch;
  const request = 'هفت خان رستم را اینفوگرافیک کن';
  const reference = knownInfographicFor(request)!;
  const correction = 'برای خان سوم نام اژدها را روشن‌تر و متن را کوتاه‌تر کن';
  let posted: any;
  globalThis.fetch = (async (_url: any, init: any) => {
    posted = JSON.parse(init.body);
    const answer = JSON.stringify({
      title: reference.title,
      subtitle: 'هفت رویارویی رستم در روایت شاهنامه',
      items: reference.items,
      footer: reference.footer,
    });
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: answer })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  }) as typeof fetch;
  try {
    const result = await buildInfographicContent(request, { correction });
    assert.equal(result.items.length, 7);
    assert.equal(result.source, 'ai');
    const userPrompt = String(posted.turns.at(-1).content);
    assert.ok(userPrompt.includes(correction), 'بازخورد معلم از درخواست جا افتاد');
    assert.ok(userPrompt.includes('محتوای مرجع'), 'مرجع دانسته‌شده همراه اصلاحیه ارسال نشد');
    assert.ok(userPrompt.includes('خان هفتم؛ دیو سپید'), 'هفت خان مرجع ناقص ارسال شد');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

check('تبدیل پرامپت تصویر: درخواست فارسیِ دقیق پذیرفته و سوژه/قالب نامرتبط رد می‌شود', async () => {
  const originalFetch = globalThis.fetch;
  const request = 'هفت خان رستم را اینفوگرافیک کن';
  const correction = 'دیو سپید باید در خان هفتم باشد';
  let posted: any;
  globalThis.fetch = (async (_url: any, init: any) => {
    posted = JSON.parse(init.body);
    const answer = JSON.stringify({
      subject_fa: 'هفت خان رستم',
      subject_en: 'The Seven Labors of Rostam',
      format_en: 'infographic',
      prompt_en: 'Create a clear infographic about The Seven Labors of Rostam with seven distinct Persian story panels, accurate historic Persian motifs, and no unrelated school objects.',
    });
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: answer })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  }) as typeof fetch;
  try {
    const result = await expandImagePromptDetailed(request, { correction });
    assert.equal(result.source, 'ai');
    assert.equal(result.subject, 'هفت خان رستم');
    assert.ok(result.prompt.includes('The Seven Labors of Rostam'));
    assert.ok(String(posted.turns.at(-1).content).includes(correction));
  } finally {
    globalThis.fetch = originalFetch;
  }

  globalThis.fetch = (async () => {
    const wrong = JSON.stringify({
      subject_fa: 'کلاس درس', subject_en: 'a classroom', format_en: 'poster',
      prompt_en: 'Create a poster showing a classroom with pencils, books, and generic school decorations.',
    });
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: wrong })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  }) as typeof fetch;
  try {
    const result = await expandImagePromptDetailed(request);
    assert.equal(result.source, 'fallback', 'پاسخ با موضوع و قالب نادرست نباید پذیرفته شود');
    assert.ok(result.prompt.includes('هفت خان رستم'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

check('محدودسازی فایل و اندازهٔ SVG از مسیر خروجی نشت/فایل خطرناک جلوگیری می‌کند', () => {
  assert.equal(infographicFileName('../آزمون/اینفوگرافیک', 'PNG'), 'moallemyar-آزمون-اینفوگرافیک.png');
  assert.equal(infographicFileName('  ', 'png'), 'moallemyar-infographic.png');
  assert.deepEqual(svgDimensions('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1420" viewBox="0 0 900 1420">'), { width: 900, height: 1420 });
  assert.equal(svgDimensions('<svg width="999999" height="10">'), null);
  assert.equal(base64FromPngDataUri('data:image/png;base64,QUJD'), 'QUJD');
  assert.equal(base64FromPngDataUri('data:image/jpeg;base64,QUJD'), null);
});

check('ورودی دستیار: Enter ارسال می‌کند، Shift+Enter خط می‌سازد و حالت تصویر داخل composer است', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('submitBehavior="submit"'), 'حالت submit برای TextInput چندخطی تنظیم نشده');
  assert.ok(src.includes('onSubmitEditing={() => sendRef.current()}'), 'Enter به ارسال وصل نشده');
  assert.ok(src.includes('Shift+Enter: خط تازه'), 'روش درج خط تازه در رابط مشخص نیست');
  assert.ok(src.includes('setImageMode((v) => !v)'), 'انتخاب حالت تصویر داخل ورودی نیست');
  assert.ok(src.includes('const makeImage = imageMode || mode === \'image\''), 'حالت دستی و تشخیص خودکار به هم وصل نیستند');
});

check('کپی/اشتراک خروجی تصویری، PNG را منتقل می‌کند نه کپشن متنی', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  const exporter = readFileSync('lib/teacher/infographicExport.ts', 'utf8');
  assert.ok(src.includes("transferVisualOutput(m, 'copy')"));
  assert.ok(src.includes("transferVisualOutput(m, 'share')"));
  assert.ok(src.includes("transferVisualOutput(m, 'save')"));
  assert.ok(exporter.includes("'image/png'"), 'نوع فایل PNG برای کپی/اشتراک نیست');
  assert.ok(exporter.includes('Clipboard.setImageAsync'), 'در موبایل دادهٔ تصویری کپی نمی‌شود');
  assert.ok(exporter.includes('navigator') || exporter.includes('g.navigator'), 'مسیر اشتراک وب تعریف نشده');
  assert.ok(!src.includes('downloadInfographic(') && !src.includes('downloadImage('), 'مسیر دانلود قدیمی/وب‌تنها باقی مانده');
});

check('زنجیرهٔ رایگان: دامنه و کلید فقط سمت سرور — دادهٔ مشترک کلاینت پاک است', async () => {
  const { readFileSync } = await import('node:fs');
  const shared = readFileSync('lib/teacher/extraProviders.ts', 'utf8');
  assert.ok(!shared.includes('https://'), 'دامنهٔ خارجی در دادهٔ مشترک کلاینت نباید باشد');
  const remote = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(remote.includes('CLOUDFLARE_ACCOUNT_ID'), 'حساب Cloudflare فقط از env سرور خوانده شود');
  const client = readFileSync('lib/teacher/aiClient.ts', 'utf8');
  assert.ok(!/api\.cloudflare\.com|openrouter\.ai|generativelanguage/.test(client), 'کلاینت نباید دامنهٔ ارائه‌دهنده داشته باشد');
  const apiBase = readFileSync('lib/teacher/apiBase.ts', 'utf8');
  assert.ok(!/AIza|sk-|cfut_|Bearer/.test(apiBase), 'پایهٔ API نباید کلید یا توکن داشته باشد');
});

void (async () => {
  let passed = 0;
  const failed: string[] = [];
  for (const item of checks) {
    try {
      await item.run();
      passed += 1;
      console.log(`✅ ${item.name}`);
    } catch (error: any) {
      failed.push(item.name);
      console.error(`❌ ${item.name}\n   ${String(error?.message || error).split('\n')[0]}`);
    }
  }
  console.log(`\nآزمون سخت‌گیرانهٔ دستیار: ${passed}/${checks.length} موفق؛ ${subcases} زیرآزمون داده‌محور`);
  if (failed.length) {
    console.error(`ناموفق: ${failed.join(' · ')}`);
    process.exit(1);
  }
})();
