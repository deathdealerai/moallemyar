/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق خالص «نسخه و به‌روزرسانی» — بدون شبکه و بدون پلتفرم (قابل تست).
 */
import { prepareExternalUrl } from '../security/urlPolicy';

export type UpdateInfo = { version: string; notes?: string; url?: string };

/** «1.2.3» → [1,2,3]؛ اگر ساختار درست نبود null */
export function parseVersion(v: string | undefined | null): number[] | null {
  const s = String(v || '').trim().replace(/^v/i, '');
  if (!/^\d+(\.\d+)*$/.test(s)) return null;
  return s.split('.').map((x) => Number(x));
}

/** مقایسهٔ دو نسخه: مثبت = a بزرگ‌تر، منفی = b بزرگ‌تر، صفر = برابر */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/** آیا نسخهٔ منتشرشده از نصب‌شده جدیدتر است؟ */
export function isNewerVersion(remote: string, current: string): boolean {
  return compareVersions(remote, current) > 0;
}

/** اعتبارسنجی محتوای فایل نسخه */
export function parseUpdateInfo(raw: unknown): UpdateInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const version = typeof obj.version === 'string' ? obj.version.trim() : '';
  if (!parseVersion(version)) return null;
  const notes = typeof obj.notes === 'string' ? obj.notes : undefined;
  const url = typeof obj.url === 'string' ? prepareExternalUrl(obj.url) || undefined : undefined;
  return { version, notes, url };
}

/** آیا باید برای این نسخه به کاربر اطلاع داده شود؟ */
export function shouldAnnounce(info: UpdateInfo | null, dismissed: string, current: string): boolean {
  if (!info) return false;
  if (!isNewerVersion(info.version, current)) return false;
  return dismissed !== info.version;
}
