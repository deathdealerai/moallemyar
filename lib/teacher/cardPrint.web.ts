/**
 * معلم‌یار — چاپ کارت در برگهٔ A4 (وب)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * الگوی چاپ موجود پروژه را دنبال می‌کند (window.open + document.write + print)
 * با سند HTML که `cardToPrintHtml` می‌سازد — همهٔ متن‌ها escape شده‌اند.
 */
import { cardToPrintHtml, type AiCard } from './cards';

export function printCard(card: AiCard): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const win = window.open('', '_blank');
  if (!win) return; // مسدودکنندهٔ پنجره — معلم می‌تواند از Ctrl+P استفاده کند
  win.document.write(cardToPrintHtml(card));
  win.document.close();
  setTimeout(() => {
    try { win.print(); } catch { /* معلم می‌تواند دستی Ctrl+P بزند */ }
  }, 250);
}
