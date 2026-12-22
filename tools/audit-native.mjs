// ممیزی الگوهای «روی وب کار می‌کند، روی گوشی کرش می‌کند».
// درس‌گرفته از کرش‌های واقعی: aria-selected رشته‌ای (String→Boolean cast)
// و APIهای مرورگری که در هرمز/React Native نیستند.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['App.tsx', 'index.tsx', 'components', 'screens', 'lib'];
const files = [];
const walk = (p) => {
  const st = statSync(p);
  if (st.isDirectory()) { for (const n of readdirSync(p)) walk(join(p, n)); return; }
  if (/\.(tsx?)$/.test(p) && !/\.web\./.test(p) && !/\.d\.ts$/.test(p)) files.push(p);
};
for (const r of ROOTS) { try { walk(r); } catch {} }

const problems = [];
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('//') || line.startsWith('*')) return;
    // ۱) aria-* با مقدار رشته‌ای: در نیتیو به Boolean/Number کست می‌شود و کرش می‌دهد
    const aria = line.match(/aria-([a-z]+)\s*=\s*\{([^}]*)\}/);
    if (aria && /'[^']*'|"[^"]*"/.test(aria[2])) {
      const val = aria[2];
      const onlyTernaryStrings = /\?/.test(val);
      if (aria[1] === 'label' || aria[1] === 'value' || aria[1] === 'hint' || aria[1] === 'role' || aria[1] === 'labelledby' || aria[1] === 'description') {
        // aria-label/value/hint رشته‌ای درست است
      } else if (!onlyTernaryStrings || /:\s*'true'|:\s*'false'/.test(val)) {
        problems.push({ f, i: i + 1, kind: 'aria-* رشته‌ای', text: line.slice(0, 110) });
      }
    }
    // ۲) accessibilityState با مقدار رشته‌ای
    if (/accessibilityState\s*=\s*\{\{/.test(line) && /:\s*'(true|false|mixed)'/.test(line)) {
      problems.push({ f, i: i + 1, kind: 'accessibilityState رشته‌ای', text: line.slice(0, 110) });
    }
    // ۳) افزودن مستقیم TextDecoder/TextEncoder (در هرمز نیست)
    if (/new\s+(TextDecoder|TextEncoder)\s*\(/.test(line) && !/typeof\s+(TextDecoder|TextEncoder)/.test(line)) {
      problems.push({ f, i: i + 1, kind: 'TextDecoder/Encoder بدون نگهبان', text: line.slice(0, 110) });
    }
  });
}

console.log(`پرونده‌ها: ${files.length} · مشکل: ${problems.length}`);
for (const p of problems) console.log(`  ⚠ ${p.f}:${p.i} [${p.kind}] ${p.text}`);
if (problems.length) process.exitCode = 1;
