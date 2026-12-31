/**
 * معلم‌یار — آزمون «ورود از سند» روی شش کاربرگ واقعی دبیر (کار ۶۰)
 * اجرا: npx tsx tools/e2e/doc-import-six.ts [--only 9a]
 *
 * چه چیزی سنجیده می‌شود (همان ایرادهایی که کاربر گزارش کرد):
 *  ۱) همهٔ دانش‌آموزان خوانده شوند (تعداد ردیف = تعداد ردیف سند)
 *  ۲) نام‌ها برعکس/تکه‌تکه نباشند (نشانهٔ خرابی: «اض ر»، «دمحم»، حروف جداجدا)
 *  ۳) کد ملی ۱۰ رقمی و کد دانش‌آموزی جدا از آن باشد
 *  ۴) کلاس/پایه از سربرگ سند خوانده شود
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import handler from '../../api/ai/import';

const PORT = 4400;
const OUT = path.join(process.cwd(), 'test-artifacts/doc-import');
const FILES = ['7a', '7b', '8a', '8b', '9a', '9b'];
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > -1 ? process.argv[onlyArg + 1] : '';

/** نشانه‌های خرابی متن بصری PDF */
const BROKEN = /(^|\s)(اض|د م ح م|هک|یلم|يملا|نوخا|\S{1}\s\S{1}\s\S{1}\s\S{1})/;

type Row = Record<string, string>;

function parseCsv(csv: string): { header: string[]; rows: Row[] } {
  const lines = csv.trim().split(/\r?\n/).filter((l) => l.trim());
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };
  const header = split(lines[0]);
  const rows = lines.slice(1).map((l) => {
    const cells = split(l);
    const r: Row = {};
    header.forEach((h, i) => { r[h] = cells[i] ?? ''; });
    return r;
  });
  return { header, rows };
}

async function post(name: string, buf: Buffer) {
  const body = JSON.stringify({
    fileName: `${name}.pdf`,
    mime: 'application/pdf',
    data: buf.toString('base64'),
  });
  const res = await fetch(`http://127.0.0.1:${PORT}/api/ai/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  return { status: res.status, json: (await res.json()) as any };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  // آداپتر کوچک Vercel→Node: بدنهٔ JSON و status()/json() را فراهم می‌کند
  const shim = (req: http.IncomingMessage, res: http.ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c as Buffer));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let body: any = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
      (req as any).body = body;
      const out = (status: number, obj: unknown) => {
        const text = JSON.stringify(obj);
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(text);
      };
      const r = res as any;
      r.status = (code: number) => ({ json: (obj: unknown) => out(code, obj) });
      r.json = (obj: unknown) => out(200, obj);
      void handler(req as any, res as any);
    });
  };
  const server = http.createServer(shim);
  await new Promise<void>((r) => server.listen(PORT, '127.0.0.1', () => r()));
  const report: any[] = [];
  try {
    for (const f of FILES) {
      if (only && f !== only) continue;
      const p = `/home/user/uploads/${f}.pdf`;
      if (!fs.existsSync(p)) { console.log(`⏭ ${f}: فایل نیست`); continue; }
      const t0 = Date.now();
      const { status, json } = await post(f, fs.readFileSync(p));
      const ms = Date.now() - t0;
      if (!json?.ok) {
        console.log(`❌ ${f}: HTTP ${status} — ${json?.code || ''} ${json?.message || ''}`);
        report.push({ file: f, ok: false, status, error: json });
        continue;
      }
      fs.writeFileSync(path.join(OUT, `${f}.csv`), json.csv);
      const { header, rows } = parseCsv(json.csv);
      const names = rows.map((r) => r['نام'] || r['نام دانش‌آموز'] || '').filter(Boolean);
      const families = rows.map((r) => r['نام خانوادگی'] || '').filter(Boolean);
      const broken = rows.filter((r) => Object.values(r).some((v) => BROKEN.test(String(v || ''))));
      const badNid = rows.filter((r) => {
        const nid = (r['کد ملی'] || '').replace(/\D/g, '');
        return nid && nid.length !== 10;
      });
      console.log(
        `${broken.length || badNid.length ? '❌' : '✅'} ${f}: ${rows.length} ردیف · ${names.length} نام · ` +
          `کلاس «${json.className || '—'}» پایه «${json.section || '—'}» · موتور ${json.source}/${json.engine || ''} · ${ms}ms`,
      );
      if (broken.length) console.log(`   ⚠ نام/متن خراب در ${broken.length} ردیف:`, broken.slice(0, 3).map((r) => r['نام'] + ' ' + r['نام خانوادگی']));
      if (badNid.length) console.log(`   ⚠ کد ملی غیر ۱۰ رقمی:`, badNid.slice(0, 3).map((r) => r['کد ملی']));
      console.log(`   سربرگ: [${header.join(' | ')}]`);
      console.log(`   سه ردیف اول:`, rows.slice(0, 3).map((r) => `${r['نام'] || ''} ${r['نام خانوادگی'] || ''} / ${r['نام پدر'] || ''} / ${r['کد ملی'] || ''} / ${r['کد دانش‌آموزی'] || ''}`));
      report.push({ file: f, ok: true, rows: rows.length, className: json.className, section: json.section, source: json.source, engine: json.engine, broken: broken.length, badNid: badNid.length, ms });
    }
  } finally {
    server.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log('\n— گزارش در test-artifacts/doc-import/report.json —');
}

main().catch((e) => { console.error('آزمون متوقف شد:', e); process.exitCode = 1; });
