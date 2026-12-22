#!/usr/bin/env node
/**
 * بررسی سلامت منابع Kotlin پیش از بیلد.
 *
 * چرا؟ افزونهٔ withCrashLogger کد Kotlin را از یک رشتهٔ JS می‌سازد؛ اگر `\n` به
 * اشتباه به خط واقعی تبدیل شود، Gradle در نیمهٔ بیلد با «Syntax error: Expecting '\"'»
 * می‌شکند و ۱۰ دقیقه وقت هدر می‌رود. این بررسی، این خطا را در چند ثانیه می‌گیرد.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = 'android/app/src/main/java';
if (!fs.existsSync(root)) {
  console.log('• پوشهٔ java پیدا نشد؛ رد می‌شود.');
  process.exit(0);
}

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.kt') || e.name.endsWith('.java')) files.push(p);
  }
})(root);

const problems = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    // نقل‌قول‌های غیرفرار: باید زوج باشند (رشتهٔ باز نشده در انتهای خط = خطا)
    const quotes = (line.match(/(?<!\\)"/g) || []).length;
    if (quotes % 2 !== 0) problems.push(`${f}:${i + 1} → ${line.trim().slice(0, 120)}`);
  });
}

if (problems.length) {
  console.error('✖ رشتهٔ ناتمام در منابع Kotlin/Java:');
  for (const p of problems.slice(0, 20)) console.error('  ' + p);
  process.exit(1);
}
console.log(`✔ ${files.length} فایل Kotlin/Java سالم است.`);
