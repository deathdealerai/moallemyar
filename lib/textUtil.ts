/** یکسان‌سازی امن — اگر موتور جاوااسکریپت normalize نداشت، هم‌ارز ساده برمی‌گرداند */
export function safeNormalize(s: string): string {
  const t = String(s ?? '');
  try {
    const n = (t as any).normalize;
    if (typeof n === 'function') return t.normalize('NFKC');
  } catch {}
  return t;
}
