/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { Text, TextStyle, StyleProp, StyleSheet } from 'react-native';
import { useTheme, useFontScale } from './hooks';
import { lineHeightFor, snapType } from '../../lib/design/tokens';

export type FontFace = 'auto' | 'title' | 'body' | 'nazanin' | 'lalezar';

export function fontFamilyFor(size: number, weight: '400' | '500' | '600' | '700' | '800', face: FontFace = 'auto') {
  if (face === 'lalezar') return 'Lalezar';
  if (face === 'title') return 'BTitr';
  if (face === 'nazanin') return 'BNazanin';
  if (face === 'body') return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
  // auto: فونت نمایشی فقط برای تیترهای واقعاً درشت؛ ریزتیترها و برچسب‌ها با Vazirmatn خواناترند.
  const isTitle = size >= 22 && weight === '800';
  if (isTitle) return 'BTitr';
  return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
}

export function T(props: { children: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; center?: boolean; numberOfLines?: number; face?: FontFace; selectable?: boolean } & Record<string, any>) {
  const theme = useTheme();
  const scale = useFontScale();
  const { children, style, size = 15, weight = '400', color, center, numberOfLines, face = 'auto', selectable, ...rest } = props as any;
  // خانوادهٔ فونت بر اساس اندازهٔ پایه انتخاب می‌شود تا با بزرگ‌کردن متن، تیترها بدنه نشوند
  // عددهای خالص (۱۹، ۶، ۳٫۵) هرگز با فونت نمایشی BTitr نوشته نمی‌شوند؛
  // ارقام BTitr خط‌دار و تزئینی‌اند و در داشبورد ناخوانا می‌شوند.
  const bare = typeof children === 'string' || typeof children === 'number' ? String(children).trim() : '';
  const numericOnly = !!bare && /^[\d۰-۹٠-٩][\d۰-۹٠-٩.,٪%\s:+-]*$/.test(bare);
  const fontFamily = numericOnly
    ? (weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold')
    : fontFamilyFor(size, weight, face);
  const flat = StyleSheet.flatten(style as any) as TextStyle | undefined;
  // کار ۵۵ — مقیاس تایپوگرافی مُدولار: هر اندازه به نزدیک‌ترین پلهٔ مجاز چسبانده می‌شود
  // (۱۲/۱۴/۱۶/۱۸/۲۱/۲۴/۲۸/۳۳/۴۰). کف مطلق ۱۲px است، پس هیچ متنی ریزتر از آن رندر نمی‌شود.
  const fontSize = snapType(size * scale);
  // اگر کامپوننت سطر خودش را ندهد، سطر از توکن می‌آید (۱٫۵ برای متن، ۱٫۳ برای تیتر)
  const lineHeight = typeof flat?.lineHeight === 'number' ? flat.lineHeight * scale : lineHeightFor(fontSize);
  return (
    <Text
      {...rest}
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        {
          fontFamily,
          fontSize,
          lineHeight,
          // وزن واقعی از خود فایل فونت می‌آید؛ وزن مصنوعی خاموش می‌ماند تا فارسی خراب نشود
          fontWeight: 'normal',
          color: color ?? theme.text,
          textAlign: center ? 'center' : 'right',
          writingDirection: 'rtl',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
