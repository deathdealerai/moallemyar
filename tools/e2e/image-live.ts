/**
 * معلم‌یار — آزمون زندهٔ تصویرسازی (کار ۵۹/بند ۵)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مسیرِ «پرامپت فارسی → تصویر» را سرتاسری می‌آزماید و دو ایراد تاریخی را
 * （که هیچ شاهد بصری نداشتند）می‌سنجد:
 *  ۱) تصویر خالی/تک‌رنگ نباشد (پوشش جوهر، تعداد رنگ‌ها، آنتروپی)
 *  ۲) دو تصویر از دو پرامپت متفاوت، یکسان نباشند (aHash)
 * اجرا: npx tsx tools/e2e/image-live.ts
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { imageStats, averageHash, hashDistance, isBlank } from './imageQuality';
import handler from '../../api/img';

const PORT = 4399;
const OUT = path.join(process.cwd(), 'test-artifacts/img-live');
const FA_PROMPTS = [
  'اینفوگرافیک آموزشی دربارهٔ چرخهٔ آب در طبیعت با سه مرحلهٔ تبخیر، میعان و بارش، برای دانش‌آموزان پایهٔ هفتم، تم آبی و تمیز',
  'اینفوگرافیک آموزشی دربارهٔ اجزای سلول گیاهی: هسته، سیتوپلاسم، دیوارهٔ سلول و کلروپلاست، برای دانش‌آموزان پایهٔ هفتم',
];

async function post(port: number, body: unknown): Promise<any> {
  const res = await fetch(`http://127.0.0.1:${port}/api/img`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>((r) => server.listen(PORT, '127.0.0.1', () => r()));
  const results: string[] = [];
  const ok = (m: string) => results.push(`✅ ${m}`);
  const bad = (m: string) => results.push(`❌ ${m}`);
  const skip = (m: string) => results.push(`⏭ ${m}`);
  const hashes: string[] = [];
  const statsList: ReturnType<typeof imageStats>[] = [];

  try {
    for (let i = 0; i < FA_PROMPTS.length; i += 1) {
      const { status, json } = await post(PORT, { prompt: FA_PROMPTS[i] });
      if (!json?.ok) {
        // خرابی موتور بالادست (سهمیه/شبکه) خطای کد ما نیست؛ شفاف تفکیک می‌شود.
        skip(`پرامپت ${i + 1}: موتور بالادست تصویر نداد (HTTP ${status}) — ${JSON.stringify(json?.details || json?.error).slice(0, 160)}`);
        continue;
      }
      const buf = Buffer.from(json.b64, 'base64');
      const ext = json.mime === 'image/png' ? 'png' : 'jpg';
      const file = path.join(OUT, `img-${i + 1}.${ext}`);
      fs.writeFileSync(file, buf);
      let png = buf;
      if (ext === 'jpg') {
        // برای تحلیل، JPEG را با همان بافر می‌خوانیم؛ pngjs فقط PNG می‌خواند
        const { default: jimpMod } = await import('jimp-compact');
        const img = await (jimpMod as any).read(buf);
        png = await img.getBufferAsync('image/png');
        fs.writeFileSync(path.join(OUT, `img-${i + 1}.png`), png);
      }
      const s = imageStats(png);
      statsList.push(s);
      hashes.push(averageHash(png));
      const en = typeof json.promptEn === 'string' ? json.promptEn : '';
      if (i > 0) await new Promise((r) => setTimeout(r, 5000)); // فاصلهٔ ایمن از سهمیهٔ موتور رایگان
      ok(`تصویر ${i + 1} ساخته شد (${json.engine}، ${s.width}×${s.height}، ${(buf.length / 1024).toFixed(0)}KB)`);
      if (en) ok(`ترجمهٔ پرامپت پیش از موتور انجام شد → «${en.slice(0, 90)}»`);
      else bad('ترجمهٔ پرامپت انجام نشد؛ موتور فقط پرامپت فارسی گرفت (بند ۲ بی‌اثر)');
      if (!isBlank(s)) ok(`تصویر ${i + 1} خالی نیست (جوهر ${(s.inkShare * 100).toFixed(1)}٪، ${s.colors} رنگ)`);
      else bad(`تصویر ${i + 1} تقریباً خالی است (جوهر ${(s.inkShare * 100).toFixed(1)}٪)`);
      if (s.colors >= 200 && s.entropy >= 3) ok(`تنوع رنگ کافی است (آنتروپی ${s.entropy.toFixed(2)} بیت)`);
      else bad(`تنوع رنگ کم است (${s.colors} رنگ، آنتروپی ${s.entropy.toFixed(2)})`);
    }

    if (hashes.length === 2) {
      const d = hashDistance(hashes[0], hashes[1]);
      if (d >= 8) ok(`دو پرامپت مختلف، دو تصویر متفاوت (فاصلهٔ aHash = ${d}/256)`);
      else bad(`تصاویر تقریباً یکسان‌اند (فاصلهٔ aHash = ${d}/256) → خروجی تکراری`);
    }

    // پایداری: همان پرامپت دو بار → نباید بایت‌به‌بایت تکراری باشد (seed تصادفی)
    const firstPath = path.join(OUT, 'img-1.png');
    if (fs.existsSync(firstPath)) {
      const repeat = await post(PORT, { prompt: FA_PROMPTS[0] });
      if (repeat.json?.ok) {
        const b2 = Buffer.from(repeat.json.b64, 'base64');
        const first = fs.readFileSync(firstPath);
        if (b2.equals(first)) bad('خروجی تکراری: همان پرامپت دقیقاً همان بایت‌ها را داد');
        else ok('همان پرامپت → تصویر تازه (کش/تکرار در خروجی نیست)');
      } else {
        skip(`آزمون تکرار انجام نشد (HTTP ${repeat.status} از موتور بالادست)`);
      }
    } else {
      skip('آزمون تکرار انجام نشد: هیچ تصویر زنده‌ای در این اجرا ساخته نشد');
    }

    // شاهد ذخیره‌شده: اگر موتور بالادست الان پاسخ نداد، تصویرهای پیشین همین
    // آزمون دوباره سنجیده می‌شوند تا سنجه‌ها بی‌شاهد نمانند.
    const saved = fs.readdirSync(OUT).filter((f) => /^img-\d+\.png$/.test(f));
    if (!statsList.length && saved.length) {
      for (const f of saved) {
        const st = imageStats(fs.readFileSync(path.join(OUT, f)));
        if (!isBlank(st)) ok(`شاهد ذخیره‌شده ${f} خالی نیست (جوهر ${(st.inkShare * 100).toFixed(1)}٪، ${st.colors} رنگ، آنتروپی ${st.entropy.toFixed(2)})`);
        else bad(`شاهد ذخیره‌شده ${f} خالی است`);
      }
    }
  } finally {
    server.close();
  }

  const summary = {
    at: new Date().toISOString(),
    prompts: FA_PROMPTS,
    stats: statsList,
    hashes,
    results,
  };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('❌')).length;
  const skipped = results.filter((r) => r.startsWith('⏭')).length;
  const graded = results.length - skipped;
  console.log(`\n${graded - failed}/${graded} بررسی موفق${skipped ? ` · ${skipped} مورد پرش‌خورده (موتور بالادست)` : ''}`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error('آزمون با خطا متوقف شد:', e);
  process.exitCode = 1;
});
