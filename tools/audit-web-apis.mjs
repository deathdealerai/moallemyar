// ممیزی: APIهای مرورگری که در نیتیو (هرمس/React Native) وجود ندارند.
// هر مورد همراه با این گزارش می‌شود که آیا در همان خط/فایل نگهبان وب هست یا نه.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['App.tsx', 'index.tsx', 'components', 'screens', 'lib'];
const RISKY = [
  ['window.addEventListener', /\bwindow\.(add|remove)EventListener\s*\(/],
  ['document.addEventListener', /\bdocument\.(add|remove)EventListener\s*\(/],
  ['document.*', /\bdocument\.(createElement|querySelector|getElementById|body|documentElement|cookie|execCommand|createElementNS)/],
  ['window.*', /\bwindow\.(location|history|open|matchMedia|getComputedStyle|print|confirm|alert|prompt|scrollTo|innerWidth|innerHeight|navigator|requestAnimationFrame)/],
  ['navigator.*', /\bnavigator\.(userAgent|onLine|share|clipboard|vibrate|mediaDevices|serviceWorker)/],
  ['localStorage', /\blocalStorage\b/],
  ['sessionStorage', /\bsessionStorage\b/],
  ['TextDecoder', /new\s+TextDecoder\b/],
  ['TextEncoder', /new\s+TextEncoder\b/],
  ['btoa/atob', /\b(btoa|atob)\s*\(/],
  ['URL.createObjectURL', /URL\.createObjectURL/],
  ['Blob/File', /\bnew\s+(Blob|File|FileReader)\b/],
  ['alert/confirm', /(?<![.\w])(alert|confirm|prompt)\s*\(/],
  ['indexedDB', /\bindexedDB\b/],
  ['matchMedia', /\bmatchMedia\b/],
  ['Observers', /\b(ResizeObserver|IntersectionObserver|MutationObserver)\b/],
  ['SpeechSynthesis', /SpeechSynthesisUtterance|webkitSpeechRecognition|speechSynthesis/],
  ['CustomEvent', /\bnew\s+CustomEvent\b/],
  ['Audio/Image ctor', /\bnew\s+(Audio|Image)\s*\(/],
];

const files = [];
const walk = (p) => {
  const st = statSync(p);
  if (st.isDirectory()) { for (const n of readdirSync(p)) walk(join(p, n)); return; }
  if (/\.(tsx?|jsx?)$/.test(p) && !/\.web\./.test(p) && !/\.d\.ts$/.test(p)) files.push(p);
};
for (const r of ROOTS) { try { walk(r); } catch {} }

const rows = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  const fileGuarded = /Platform\.OS\s*[!=]==\s*'web'|IS_WEB|isWeb|typeof\s+window\s*===\s*'undefined'/.test(src);
  lines.forEach((line, i) => {
    // خطوط توضیحی (// ، /* و ادامهٔ بلوک *) کد نیستند و نباید هشدار بدهند"
    if (/^\s*(\*|\/\*|\/\/)/.test(line)) return;
    for (const [name, re] of RISKY) {
      if (re.test(line)) {
        // نگهبان معتبر: شرط پلتفرم/typeof در همان فایل یا خط، یا دسترسی اختیاری
        // (?. یا ?.() که اگر شیء نبود خطا نمی‌دهد) یا بررسی موجودی در همان خط.
        const lineGuarded =
          /Platform\.OS\s*[!=]==\s*'web'|typeof\s+window|typeof\s+document|typeof\s+(btoa|atob|TextDecoder|TextEncoder|navigator|localStorage|speechSynthesis)/.test(line) ||
          /\?\./.test(line) ||
          /&&\s*\(?\s*(?:new\s+)?g?\.?\w*[Ss]peech/.test(line) ||
          /if\s*\(\s*!?\s*[\w.]*(speechSynthesis|SpeechSynthesisUtterance|localStorage)/.test(line);
        // نگهبان در چند خط بالاتر (مثل if (g?.speechSynthesis && ...) { try { … } })
        const lookback = lines.slice(Math.max(0, i - 6), i).join(' ');
        const nearGuard =
          /if\s*\([^)]*(speechSynthesis|SpeechSynthesisUtterance|localStorage|btoa|atob|TextDecoder|TextEncoder)[^)]*\)/.test(lookback) ||
          /try\s*\{/.test(lookback) && /if\s*\(/.test(lookback);
        const windowGuarded = fileGuarded || lineGuarded || nearGuard;
        rows.push({ file: f, line: i + 1, name, guarded: windowGuarded, text: line.trim().slice(0, 100) });
      }
    }
  });
}

const bad = rows.filter((r) => !r.guarded);
console.log(`پرونده‌های بررسی‌شده: ${files.length} · موارد مشکوک: ${rows.length} · بدون نگهبان: ${bad.length}`);
for (const r of bad) console.log(`  ⚠ ${r.file}:${r.line} [${r.name}] ${r.text}`);
const byName = {};
for (const r of rows) byName[r.name] = (byName[r.name] || 0) + 1;
if (bad.length) process.exitCode = 1;
console.log('نگهبان‌دار:', Object.entries(byName).map(([k, v]) => `${k}×${v}`).join(' · '));
