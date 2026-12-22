// ممیزی ایمپورت‌ها: هر ایمپورت بیرونی باید در package.json اعلام شده باشد
// (وگرنه روی نیتیو هنگام require می‌شکند) و هر ایمپورت داخلی باید واقعاً وجود داشته باشد.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const deps = new Set([...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})]);
const builtin = new Set(['react', 'react-native', 'expo', 'react-dom']);
const ROOTS = ['App.tsx', 'index.tsx', 'components', 'screens', 'lib'];
const files = [];
const walk = (p) => {
  const st = statSync(p);
  if (st.isDirectory()) { for (const n of readdirSync(p)) walk(join(p, n)); return; }
  if (/\.(tsx?|jsx?)$/.test(p)) files.push(p);
};
for (const r of ROOTS) { try { walk(r); } catch {} }

const missingDep = new Set();
const missingLocal = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n]*from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1] || m[2];
    if (!spec) continue;
    if (spec.startsWith('.')) {
      const base = resolve(dirname(f), spec);
      const ok = ['', '.ts', '.tsx', '.js', '.json', '/index.ts', '/index.tsx'].some((e) => existsSync(base + e));
      if (!ok) missingLocal.push(`${f} → ${spec}`);
      continue;
    }
    const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
    if (builtin.has(name) || deps.has(name) || name.startsWith('node:') || name === 'expo-file-system' || name === 'expo-modules-core') continue;
    // زیرمسیرهای داخل پکیج‌های اعلام‌شده (مثل expo-file-system/legacy) مجازند
    if ([...deps].some((d) => spec.startsWith(d + '/'))) continue;
    missingDep.add(`${name}  (${f})`);
  }
}

console.log(`پرونده‌ها: ${files.length}`);
console.log(`ایمپورت داخلی گم‌شده: ${missingLocal.length}`);
missingLocal.forEach((x) => console.log('  ⚠ ' + x));
console.log(`وابستگی اعلام‌نشده: ${missingDep.size}`);
[...missingDep].forEach((x) => console.log('  ⚠ ' + x));
if (missingLocal.length || missingDep.size) process.exitCode = 1;
