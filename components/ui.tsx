/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * کتابخانهٔ اجزای مشترک رابط کاربری (Barrel).
 * برای جلوگیری از شکستن importهای موجود، همین مسیر «components/ui»
 * نقطهٔ ورود همهٔ اجزا باقی می‌ماند:
 *
 *   kit/hooks.ts      → useTheme، useLayout
 *   kit/typography.tsx→ فونت و متن پایه (T)
 *   kit/layout.tsx    → Row، Card، SectionHeader، StatTile، ListRow، IconCircle، Pill، EmptyState
 *   kit/controls.tsx  → SearchField، Button، Field، FAB، SelectRow، Dropdown
 *   kit/overlays.tsx  → Sheet
 */
export { useTheme, useLayout } from './kit/hooks';
export { T } from './kit/typography';
export type { FontFace } from './kit/typography';
export { Card, SectionHeader, StatTile, ListRow, Row, IconCircle, Pill, EmptyState } from './kit/layout';
export { SearchField, Button, Field, FAB, SelectRow, Dropdown } from './kit/controls';
export { Sheet } from './kit/overlays';
export { FlashNote } from './kit/FlashNote';
