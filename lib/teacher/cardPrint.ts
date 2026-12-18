/**
 * معلم‌یار — چاپ کارت (نسخهٔ غیر وب / stub)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چاپ مستقیم A4 فقط در وب ممکن است (پنجرهٔ چاپ مرورگر)؛
 * در موبایل همان خروجی متنی/اشتراک‌گذاری موجود کافی است.
 * @see cardPrint.web.ts
 */
import type { AiCard } from './cards';

export function printCard(_card: AiCard): void {
  // stub — دکمهٔ «چاپ A4» فقط در وب رندر می‌شود (Platform.OS === 'web')
}
