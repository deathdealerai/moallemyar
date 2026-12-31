#!/usr/bin/env node
/**
 * معلم‌یار — نگهبان هم‌ترازی نسخه در همهٔ پلتفرم‌ها (کار ۵۹/بند ۶)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا: هر آپدیت باید هم‌زمان در اندروید، iOS، ویندوز و وب‌اپ بیاید. اگر یکی از
 * این محل‌ها عقب بماند، کاربر نسخهٔ قدیمی می‌بیند (رخداد واقعی ۱٫۱٫۸ تا ۱٫۱٫۱۳).
 *
 * استفاده:
 *   node tools/release/version-sync.mjs            # فقط بررسی
 *   node tools/release/version-sync.mjs 1.1.24 37  # نوشتن در همهٔ محل‌ها
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, s) => fs.writeFileSync(path.join(ROOT, p), s);

export function readVersions() {
  const app = JSON.parse(read('app.json')).expo;
  const gradle = read('android/app/build.gradle');
  const gradleCode = Number((gradle.match(/versionCode\s+(\d+)/) || [])[1] || NaN);
  const gradleName = (gradle.match(/versionName\s+"([^"]*)"/) || [])[1] || '';
  const appVersionTs = (read('lib/updates.ts').match(/export const APP_VERSION = '([^']*)'/) || [])[1] || '';
  const webVersion = JSON.parse(read('web/version.json'));
  const pkg = JSON.parse(read('package.json'));
  const hasDesktop = fs.existsSync(path.join(ROOT, 'desktop/package.json'));
  const desktop = hasDesktop ? JSON.parse(read('desktop/package.json')) : null;
  return {
    'app.json · expo.version': app.version,
    'app.json · expo.android.versionCode': app.android && app.android.versionCode,
    'app.json · expo.ios.buildNumber': app.ios && app.ios.buildNumber,
    'android/app/build.gradle · versionName': gradleName,
    'android/app/build.gradle · versionCode': gradleCode,
    'lib/updates.ts · APP_VERSION': appVersionTs,
    'web/version.json · version': webVersion.version,
    'web/version.json · versionCode': webVersion.versionCode,
    'package.json · version': pkg.version,
    ...(desktop ? { 'desktop/package.json · version': desktop.version } : {}),
  };
}

export function checkVersions(v = readVersions()) {
  const names = [
    'app.json · expo.version',
    'android/app/build.gradle · versionName',
    'lib/updates.ts · APP_VERSION',
    'web/version.json · version',
    'package.json · version',
    'desktop/package.json · version',
  ].filter((k) => k in v);
  const codes = [
    'app.json · expo.android.versionCode',
    'app.json · expo.ios.buildNumber',
    'android/app/build.gradle · versionCode',
    'web/version.json · versionCode',
  ].filter((k) => k in v);
  const nameSet = new Set(names.map((k) => String(v[k])));
  const codeSet = new Set(codes.map((k) => String(v[k])));
  const problems = [];
  if (nameSet.size !== 1) problems.push('نام نسخه ناهم‌تراز: ' + names.map((k) => `${k}=${v[k]}`).join('، '));
  if (codeSet.size !== 1) problems.push('کد نسخه ناهم‌تراز: ' + codes.map((k) => `${k}=${v[k]}`).join('، '));
  for (const k of [...names, ...codes]) {
    const val = v[k];
    if (val === undefined || val === null || val === '' || (typeof val === 'number' && Number.isNaN(val))) {
      problems.push(`محل نسخه خالی/نامعتبر: ${k}`);
    }
  }
  return { ok: problems.length === 0, name: [...nameSet][0], code: [...codeSet][0], problems, map: v };
}

export function applyVersions(name, code) {
  const app = JSON.parse(read('app.json'));
  app.expo.version = name;
  app.expo.android.versionCode = Number(code);
  app.expo.ios.buildNumber = String(code);
  write('app.json', JSON.stringify(app, null, 2) + '\n');

  let gradle = read('android/app/build.gradle');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${name}"`);
  write('android/app/build.gradle', gradle);

  const upd = read('lib/updates.ts');
  write('lib/updates.ts', upd.replace(/(export const APP_VERSION = ')[^']*(')/, `$1${name}$2`));

  const web = JSON.parse(read('web/version.json'));
  web.version = name;
  web.versionCode = Number(code);
  write('web/version.json', JSON.stringify(web, null, 2) + '\n');

  const pkg = JSON.parse(read('package.json'));
  pkg.version = name;
  write('package.json', JSON.stringify(pkg, null, 2) + '\n');

  if (fs.existsSync(path.join(ROOT, 'desktop/package.json'))) {
    const d = JSON.parse(read('desktop/package.json'));
    d.version = name;
    write('desktop/package.json', JSON.stringify(d, null, 2) + '\n');
  }
}

if (process.argv[1] && process.argv[1].endsWith('version-sync.mjs')) {
  const [name, code] = process.argv.slice(2);
  if (name && code) {
    applyVersions(name, Number(code));
    console.log(`✅ نسخه در همهٔ محل‌ها نوشته شد: ${name} / ${code}`);
  }
  const res = checkVersions();
  for (const [k, v] of Object.entries(res.map)) console.log(`${res.ok ? '✔' : '✖'} ${k} = ${v}`);
  if (!res.ok) {
    console.error('\n' + res.problems.join('\n'));
    process.exit(1);
  }
  console.log(`\n✅ همهٔ محل‌های نسخه هم‌ترازند: ${res.name} (کد ${res.code})`);
}
