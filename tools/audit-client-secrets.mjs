/**
 * معلم‌یار — نگهبان «هیچ راز و هیچ نام مدلی در باندل کلاینت» (کار ۶۳)
 * اجرا: node tools/audit-client-secrets.mjs [dist]
 *
 * چرا؟ چرخهٔ کلید رایگان سمت سرور است. اگر روزی کسی نشانی فید کلید یا خودِ کلید
 * را داخل کد کلاینت بگذارد، با یک بار باز کردن سایت لو می‌رود. این گیت در
 * `npm run verify` اجرا می‌شود و انتشار را متوقف می‌کند.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] || 'dist';
const SRC_DIRS = ['lib', 'components', 'screens', 'App.tsx', 'index.tsx'];

/** الگوهای ممنوع در باندل کلاینت */
const FORBIDDEN = [
  { re: /moallemyar-keys\.vercel\.app/i, why: 'نشانی فید کلید مشترک' },
  { re: /\bAIza[0-9A-Za-z_-]{30,}/, why: 'کلید Google' },
  { re: /\bAQ\.[0-9A-Za-z_-]{20,}/, why: 'کلید Google (AQ)' },
  { re: /\bgsk_[0-9A-Za-z]{30,}/, why: 'کلید Groq' },
  { re: /\bsk-[A-Za-z0-9]{32,}/, why: 'کلید OpenAI-سازگار' },
  { re: /GEMINI_API_KEYS|GROQ_API_KEYS|KEYS_FEED_TOKEN/, why: 'نام متغیر محیطی محرمانه' },
];

function walk(dir, out = []) {
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = path.join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full, out);
    else if (/\.(js|mjs|html|json|css|map|txt)$/i.test(name)) out.push(full);
  }
  return out;
}

const problems = [];
let scanned = 0;
let bytes = 0;

for (const file of walk(ROOT)) {
  let body = '';
  try {
    body = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  scanned += 1;
  bytes += body.length;
  for (const rule of FORBIDDEN) {
    const m = body.match(rule.re);
    if (m) problems.push(`${file}: ${rule.why} → «${String(m[0]).slice(0, 12)}…»`);
  }
}

// کد منبع هم بررسی می‌شود: نشانی فید کلید فقط باید در server/ باشد
for (const target of SRC_DIRS) {
  for (const file of walk(target)) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const body = readFileSync(file, 'utf8');
    if (/moallemyar-keys\.vercel\.app/i.test(body)) problems.push(`${file}: نشانی فید کلید در کد کلاینت`);
    if (/\bAIza[0-9A-Za-z_-]{30,}|\bgsk_[0-9A-Za-z]{30,}/.test(body)) problems.push(`${file}: کلید واقعی در کد کلاینت`);
  }
}

console.log(`— نگهبان راز کلاینت —\nفایل‌های اسکن‌شده: ${scanned} (${Math.round(bytes / 1024)}KB) از «${ROOT}» + کد کلاینت`);
if (problems.length) {
  console.log('❌ موارد ممنوع:');
  for (const p of problems.slice(0, 20)) console.log('   • ' + p);
  process.exitCode = 1;
} else {
  console.log('✅ هیچ کلید، نشانی فید یا نام متغیر محرمانه‌ای در کلاینت نیست.');
}
