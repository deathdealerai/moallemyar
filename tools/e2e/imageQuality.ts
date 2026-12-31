/**
 * معلم‌یار — سنجهٔ کیفیت تصویر خروجی (کار ۵۹/بند ۵)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * دو خرابی‌ای که تا امروز هیچ شاهد خودکاری نداشت:
 *  • تصویر خالی/تک‌رنگ (موتور چیزی نساخته و صفحهٔ سفید داده)
 *  • تصویر تکراری (همان خروجی برای پرامپت‌های مختلف = کش/خطای موتور)
 * این ماژول فقط با بافر PNG کار می‌کند و هیچ وابستگی‌ای به اپ ندارد.
 */
import { PNG } from 'pngjs';

export type ImageStats = {
  width: number;
  height: number;
  /** سهم پیکسل‌های غیرسفید (روشنایی < 245) */
  inkShare: number;
  /** تعداد رنگ یکتا */
  colors: number;
  /** آنتروپی هیستوگرام رنگ (بیت) */
  entropy: number;
  /** میانگین روشنایی ۰..۲۵۵ */
  meanLuma: number;
};

export function imageStats(buf: Buffer): ImageStats {
  const png = PNG.sync.read(buf);
  const { width, height, data } = png;
  const hist = new Map<number, number>();
  let ink = 0;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    sum += lum;
    if (lum < 245) ink += 1;
    const key = (r << 16) | (g << 8) | b;
    hist.set(key, (hist.get(key) || 0) + 1);
  }
  const total = width * height || 1;
  let entropy = 0;
  for (const c of hist.values()) {
    const p = c / total;
    entropy -= p * Math.log2(p);
  }
  return { width, height, inkShare: ink / total, colors: hist.size, entropy, meanLuma: sum / total };
}

/** اثر انگشت ۱۶×۱۶ (aHash) برای تشخیص تکرار */
export function averageHash(buf: Buffer): string {
  const src = PNG.sync.read(buf);
  const { width, height, data } = src;
  const N = 16;
  const cells: number[] = [];
  for (let cy = 0; cy < N; cy += 1) {
    for (let cx = 0; cx < N; cx += 1) {
      const x0 = Math.floor((cx * width) / N), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * width) / N));
      const y0 = Math.floor((cy * height) / N), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * height) / N));
      let sum = 0, n = 0;
      for (let y = y0; y < y1 && y < height; y += 1) {
        for (let x = x0; x < x1 && x < width; x += 1) {
          const i = (y * width + x) * 4;
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          n += 1;
        }
      }
      cells.push(n ? sum / n : 0);
    }
  }
  const sorted = [...cells].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return cells.map((v) => (v >= median ? '1' : '0')).join('');
}

export function hashDistance(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  let d = 0;
  for (let i = 0; i < n; i += 1) if (a[i] !== b[i]) d += 1;
  return d;
}

/**
 * آستانه‌ها با سنجش واقعی انتخاب شده‌اند: تصویر واقعی ساخته‌شده در آزمون زنده
 * جوهر ۹۹٪ و ۵۳٬۰۰۰ رنگ داشت؛ صفحهٔ سفید ۰٪ و ۱ رنگ. آستانه‌ها میانهٔ امن‌اند.
 */
export const BLANK_INK_SHARE = 0.05;
export const WEAK_COLORS = 200;
export const DUPLICATE_DISTANCE = 8;

export function isBlank(stats: ImageStats): boolean {
  return stats.inkShare < BLANK_INK_SHARE || stats.colors < WEAK_COLORS;
}

export function isDuplicate(a: string, b: string): boolean {
  return hashDistance(a, b) < DUPLICATE_DISTANCE;
}
