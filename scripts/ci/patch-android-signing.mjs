#!/usr/bin/env node
/**
 * امضای release با کلید بازار — بعد از `expo prebuild`
 *
 * `expo prebuild` فایل android/app/build.gradle را از قالب تازه می‌سازد و
 * امضای release را به debug.keystore برمی‌گرداند. این اسکریپت یک
 * signingConfig با نام release اضافه می‌کند که مقادیرش را از متغیرهای محیطی
 * می‌خواند (کلید هرگز در فایل نمی‌نشیند)، و buildTypes.release را به آن وصل
 * می‌کند.
 *
 * متغیرهای محیطی:
 *   MOALLEMYAR_STORE_FILE      مسیر نسبی فایل کلید داخل android/app
 *   MOALLEMYAR_STORE_PASSWORD  رمز انبار کلید
 *   MOALLEMYAR_KEY_ALIAS       نام کلید
 *   MOALLEMYAR_KEY_PASSWORD    رمز کلید
 *
 * اجرا:  node scripts/ci/patch-android-signing.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const GRADLE = 'android/app/build.gradle';

if (!existsSync(GRADLE)) {
  console.error(`✖ ${GRADLE} پیدا نشد — اول expo prebuild را اجرا کن.`);
  process.exit(1);
}

let src = readFileSync(GRADLE, 'utf8');

/** پیدا کردن انتهای بلوکی که با «name {» شروع شده (شمارش آکولاد) */
function blockEnd(text, startIdx) {
  let depth = 0;
  for (let i = startIdx; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// ۱) بلوک signingConfigs را پیدا کن
const scIdx = src.indexOf('signingConfigs {');
if (scIdx < 0) {
  console.error('✖ بلوک signingConfigs در build.gradle نیست.');
  process.exit(1);
}
const scEnd = blockEnd(src, src.indexOf('{', scIdx));
if (scEnd < 0) {
  console.error('✖ پایان بلوک signingConfigs پیدا نشد.');
  process.exit(1);
}

const releaseConfig = `
        // کلید امضای بازار — از متغیرهای محیطی (GitHub Secrets)
        release {
            def storePath = System.getenv("MOALLEMYAR_STORE_FILE")
            if (storePath != null && !storePath.isEmpty()) {
                storeFile file(storePath)
                storePassword System.getenv("MOALLEMYAR_STORE_PASSWORD")
                keyAlias System.getenv("MOALLEMYAR_KEY_ALIAS")
                keyPassword System.getenv("MOALLEMYAR_KEY_PASSWORD")
            }
        }
`;

const scBody = src.slice(scIdx, scEnd);
let newScBody = scBody;
if (!/release\s*\{/.test(scBody)) {
  // scBody بدون آکولاد پایانیِ signingConfigs است، پس انتهای آن جای درست است
  newScBody = scBody.replace(/\s*$/, '') + '\n' + releaseConfig;
} else {
  // اگر از قبل هست، محتوایش را با نسخهٔ محیطی جایگزین کن
  const rIdx = scBody.indexOf('release {');
  const rEnd = blockEnd(scBody, scBody.indexOf('{', rIdx));
  newScBody = scBody.slice(0, rIdx) + releaseConfig.trimStart().replace(/\n$/, '') + scBody.slice(rEnd + 1);
}
src = src.slice(0, scIdx) + newScBody + src.slice(scEnd); // آکولاد پایانیِ signingConfigs حفظ می‌شود

// ۲) buildTypes.release باید با این کلید امضا شود (نه debug)
const btIdx = src.indexOf('buildTypes {');
if (btIdx < 0) {
  console.error('✖ بلوک buildTypes نیست.');
  process.exit(1);
}
const btEnd = blockEnd(src, src.indexOf('{', btIdx));
const btBody = src.slice(btIdx, btEnd);
const relIdx = btBody.indexOf('release {');
if (relIdx < 0) {
  console.error('✖ بلوک release در buildTypes نیست.');
  process.exit(1);
}
const relEnd = blockEnd(btBody, btBody.indexOf('{', relIdx));
let relBody = btBody.slice(relIdx, relEnd + 1);
relBody = relBody.replace(
  /\n?\s*signingConfig\s+signingConfigs\.\w+/,
  '\n            // امضا با کلید بازار در صورت وجود متغیرهای محیطی\n            signingConfig System.getenv("MOALLEMYAR_STORE_FILE") != null ? signingConfigs.release : signingConfigs.debug',
);
if (!/signingConfig .*signingConfigs\.release/.test(relBody)) {
  relBody = relBody.replace(/release \{/, 'release {\n            signingConfig signingConfigs.release');
}
const newBtBody = btBody.slice(0, relIdx) + relBody + btBody.slice(relEnd + 1);
src = src.slice(0, btIdx) + newBtBody + src.slice(btEnd);

writeFileSync(GRADLE, src, 'utf8');

const checks = [
  ['signingConfigs با release', /signingConfigs[\s\S]*?release\s*\{/.test(src)],
  ['متغیر محیطی کلید', src.includes('MOALLEMYAR_STORE_FILE')],
  ['release با کلید بازار', /signingConfig .*signingConfigs\.release/.test(src)],
];
for (const [label, ok] of checks) console.log(`${ok ? '✔' : '✖'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
console.log('✔ امضای release به کلید بازار وصل شد.');
