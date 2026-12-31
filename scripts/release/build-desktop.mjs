#!/usr/bin/env node
/**
 * معلم‌یار — آماده‌سازی بستهٔ ویندوز (کار ۵۹/بند ۶)
 * باندل وب را داخل پوستهٔ Electron می‌گذارد تا نصب‌کنندهٔ ویندوز از همان کد ساخته شود.
 * استفاده: npm run build:web && node scripts/release/build-desktop.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const target = path.join(root, 'desktop/web');

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('❌ dist/index.html نیست؛ اول «npm run build:web» را اجرا کن.');
  process.exit(1);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.cpSync(dist, target, { recursive: true });

const version = JSON.parse(fs.readFileSync(path.join(root, 'web/version.json'), 'utf8'));
const entry = path.join(target, 'index.html');
const html = fs.readFileSync(entry, 'utf8');
// نسخه در بستهٔ دسکتاپ هم از همان منبع می‌آید (هم‌ترازی چهار پلتفرم)
fs.writeFileSync(
  path.join(target, 'version.json'),
  JSON.stringify({ platform: 'windows', version: version.version, versionCode: version.versionCode }, null, 2) + '\n',
);

const files = fs.readdirSync(target, { recursive: true }).length;
console.log(`✅ باندل وب برای ویندوز کپی شد → desktop/web (${files} مورد، نسخه ${version.version} / ${version.versionCode})`);
console.log(`   index.html: ${(html.length / 1024).toFixed(0)}KB`);
