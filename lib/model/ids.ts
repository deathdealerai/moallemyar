/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * شناسه‌ساز یکتا.
 * اولویت با crypto امن دستگاه/مرورگر است؛ در نبود آن روش قدیمی
 * (Math.random + زمان) به‌عنوان جایگزین به کار می‌رود.
 */
export const uid = (): string => {
  try {
    const c: any = (globalThis as any).crypto;
    if (c?.randomUUID) return c.randomUUID().replace(/-/g, '').slice(0, 12);
    if (c?.getRandomValues) {
      const b = new Uint8Array(8);
      c.getRandomValues(b);
      return Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
    }
  } catch {
    // ادامه با روش قدیمی
  }
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
};
