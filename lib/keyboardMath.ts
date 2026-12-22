/**
 * محاسبهٔ خالص ارتفاع کیبورد — جدا از `react-native` تا در تست‌های Node
 * (بدون موتور نیتیو) هم قابل اجرا باشد.
 */
export function heightFromKeyboardEvent(e: any): number {
  const h = e?.endCoordinates?.height;
  if (typeof h !== 'number' || !isFinite(h) || h <= 0) return 0;
  return Math.round(h);
}
