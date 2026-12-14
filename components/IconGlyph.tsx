/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * نمایش یک آیکون که یا «نام آیکون Ionicons» است یا «آیکون اختصاصی برنامه».
 * چرا؟ چند مورد در برنامه آیکون اختصاصی دارند (شیپور، مدرسه روی کف دست) ولی
 * بقیه از کتابخانهٔ آیکون می‌آیند. این کامپوننت هر دو را یکسان نشان می‌دهد و
 * رنگ تم را به همه می‌دهد تا با تغییر تم، همه با هم عوض شوند.
 */
import React from 'react';
import { Ionicons } from '../lib/icons';
import { useTheme } from './ui';
import { IconHorn, IconSchoolBuilding } from './StickerIcons';

/** نام‌هایی که آیکون اختصاصی (برداری) دارند — بقیه از Ionicons می‌آیند */
export const CUSTOM_ICONS = ['school-on-hand', 'school-building', 'megaphone'] as const;

export function isImageIcon(name?: string): boolean {
  return !!name && (CUSTOM_ICONS as readonly string[]).includes(name);
}

/** سازگاری با کد قبلی: هر نامی که آیکون اختصاصی دارد */
export const IMAGE_ICONS: Record<string, true> = {
  'school-on-hand': true,
  'school-building': true,
  megaphone: true,
};

export function IconGlyph({ name, size = 22, color, style }: { name: string; size?: number; color?: string; style?: any }) {
  const theme = useTheme();
  const tint = color || theme.primary;
  if (name === 'school-on-hand' || name === 'school-building') return <IconSchoolBuilding size={size} color={tint} />;
  if (name === 'megaphone') return <IconHorn size={size} color={tint} />;
  return <Ionicons name={name as any} size={size} color={tint} style={style} />;
}
