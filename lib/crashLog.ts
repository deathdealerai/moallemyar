/**
 * خواندن/پاک‌کردن گزارش خطای مرگبارِ اجرای قبلی.
 *
 * فایل `last-crash.txt` را افزونهٔ نیتیو (scripts/plugins/withCrashLogger.js) در
 * پوشهٔ داخلی برنامه می‌نویسد؛ همان پوشه‌ای که expo-file-system به‌عنوان
 * documentDirectory می‌شناسد. اگر برنامه به‌دلیل خطای جاوا/کاتلین بسته شود،
 * دفعهٔ بعد متن خطا روی صفحه نمایش داده می‌شود.
 */
const FILE = 'last-crash.txt';
const BOOT = 'boot.log';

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

/** نشانگر مرحله از سمت جاوااسکریپت — در boot.log کنار نشانگرهای نیتیو نوشته می‌شود */
export async function appendBootLog(stage: string): Promise<void> {
  try {
    const FS = await fs();
    const dir: string | undefined = FS?.documentDirectory;
    if (!FS || !dir) return;
    const line = `${new Date().toISOString().slice(11, 23)} js:${stage}\n`;
    await FS.writeAsStringAsync(dir + BOOT, line, { encoding: 'utf8', append: true } as any);
  } catch {
    /* بی‌اهمیت */
  }
}

/** آخرین نشانگرهای مرحله (برای نمایش کنار گزارش خطا) */
export async function readBootLog(maxLines = 12): Promise<string | null> {
  try {
    const FS = await fs();
    const dir: string | undefined = FS?.documentDirectory;
    if (!FS || !dir) return null;
    // اول نشانگرهای اجرای پیشین (همانی که ممکن است مرده باشد)، بعد اجرای جاری
    for (const name of ['boot.prev.log', BOOT]) {
      const info = await FS.getInfoAsync(dir + name);
      if (!info?.exists) continue;
      const text: string = await FS.readAsStringAsync(dir + name);
      const lines = String(text || '').trim().split('\n').filter(Boolean);
      if (lines.length) return lines.slice(-maxLines).join('\n');
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearBootLog(): Promise<void> {
  try {
    const FS = await fs();
    const dir: string | undefined = FS?.documentDirectory;
    if (!FS || !dir) return;
    for (const name of [BOOT, 'boot.prev.log']) {
      const info = await FS.getInfoAsync(dir + name);
      if (info?.exists) await FS.deleteAsync(dir + name, { idempotent: true });
    }
  } catch {
    /* بی‌اهمیت */
  }
}
