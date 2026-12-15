/**
 * آزمون فشار دستیار و تولید تصویر — ورودی‌های مرزی، پاسخ‌های مخدوش و خطاهای شبکه.
 * اجرا: npm run test:ai:hardening
 */
import assert from 'node:assert/strict';
import { isImageRequest, extractImageSubject, requestedImageFormat, expandImagePromptDetailed } from '../lib/teacher/imageGen';
import { buildInfographicContent, knownInfographicFor, parseInfographicResponse } from '../lib/teacher/infographic';
import { infographicFileName, svgDimensions, base64FromPngDataUri } from '../lib/teacher/infographicExportUtils';

type Check = { name: string; run: () => void | Promise<void> };
const checks: Check[] = [];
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
    return new Response(JSON.stringify({ choices: [{ message: { content: answer } }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await buildInfographicContent(request, { correction });
    assert.equal(result.items.length, 7);
    assert.equal(result.source, 'ai');
    const userPrompt = String(posted.messages.at(-1).content);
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
    return new Response(JSON.stringify({ choices: [{ message: { content: answer } }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await expandImagePromptDetailed(request, { correction });
    assert.equal(result.source, 'ai');
    assert.equal(result.subject, 'هفت خان رستم');
    assert.ok(result.prompt.includes('The Seven Labors of Rostam'));
    assert.ok(String(posted.messages.at(-1).content).includes(correction));
  } finally {
    globalThis.fetch = originalFetch;
  }

  globalThis.fetch = (async () => {
    const wrong = JSON.stringify({
      subject_fa: 'کلاس درس', subject_en: 'a classroom', format_en: 'poster',
      prompt_en: 'Create a poster showing a classroom with pencils, books, and generic school decorations.',
    });
    return new Response(JSON.stringify({ choices: [{ message: { content: wrong } }] }), { status: 200 });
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
  console.log(`\nآزمون سخت‌گیرانهٔ دستیار: ${passed}/${checks.length} موفق`);
  if (failed.length) {
    console.error(`ناموفق: ${failed.join(' · ')}`);
    process.exit(1);
  }
})();
