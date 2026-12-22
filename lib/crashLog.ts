/**
 * خواندن/پاک‌کردن گزارش خطای مرگبارِ اجرای قبلی.
 *
 * فایل `last-crash.txt` را افزونهٔ نیتیو (scripts/plugins/withCrashLogger.js) در
 * پوشهٔ داخلی برنامه می‌نویسد؛ همان پوشه‌ای که expo-file-system به‌عنوان
 * documentDirectory می‌شناسد. اگر برنامه به‌دلیل خطای جاوا/کاتلین بسته شود،
 * دفعهٔ بعد متن خطا روی صفحه نمایش داده می‌شود.
 */
const FILE = 'last-crash.txt';

async function fs(): Promise<any | null> {
  try {
    const mod: any = await import('expo-file-system/legacy');
    return mod;
  } catch {
    return null;
  }
}

export async function readCrashLog(): Promise<string | null> {
  try {
    const FS = await fs();
    const dir: string | undefined = FS?.documentDirectory;
    if (!FS || !dir) return null;
    const info = await FS.getInfoAsync(dir + FILE);
    if (!info?.exists) return null;
    const text: string = await FS.readAsStringAsync(dir + FILE);
    return text && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function clearCrashLog(): Promise<void> {
  try {
    const FS = await fs();
    const dir: string | undefined = FS?.documentDirectory;
    if (!FS || !dir) return;
    const info = await FS.getInfoAsync(dir + FILE);
    if (info?.exists) await FS.deleteAsync(dir + FILE, { idempotent: true });
  } catch {
    /* بی‌اهمیت */
  }
}
