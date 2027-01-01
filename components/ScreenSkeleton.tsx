/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * اسکلت انتظار صفحه — وقتی تکهٔ تنبل تازه دانلود می‌شود نمایش داده می‌شود.
 * ------------------------------------------------------------------
 * کار ۶۶: به‌جای یک اسکلت عمومی، شکل هر صفحه هم‌خوان با محتوای نهایی است تا
 * هنگام سوار شدن صفحه، چیدمان نپرد. ساده و بی‌انیمیشن می‌ماند تا خودش هزینه‌ای
 * به بارگذاری اضافه نکند (و «کاهش حرکت» هم بی‌نیاز از استثنا شود).
 */
import React from 'react';
import { View } from 'react-native';
import { useTheme } from './ui';
import { R, SP } from '../lib/theme';

export type SkeletonVariant = 'list' | 'cards' | 'form' | 'chat';

/** یک بلوک خاکستری هم‌اندازهٔ محتوای واقعی */
function Block({ h, w = '100%', r = R.md, color, style }: { h: number; w?: number | string; r?: number; color: string; style?: any }) {
  return <View style={[{ height: h, width: w as any, borderRadius: r, backgroundColor: color, marginBottom: SP.xs }, style]} />;
}

export function ScreenSkeleton({ variant = 'cards' }: { variant?: SkeletonVariant }) {
  const theme = useTheme();
  const c = theme.cardAlt;
  const rows = (n: number, h: number) => Array.from({ length: n }).map((_, i) => <Block key={i} h={h} color={c} />);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, padding: SP.md }} accessibilityLabel="در حال باز کردن صفحه">
      {variant === 'list' && (
        <>
          <Block h={44} w="45%" r={R.sm} color={c} />
          {rows(6, 64)}
        </>
      )}

      {variant === 'cards' && (
        <>
          <Block h={96} r={R.xl} color={c} />
          {rows(3, 70)}
          <View style={{ flexDirection: 'row-reverse', gap: SP.xs }}>
            <Block h={76} w="48%" color={c} />
            <Block h={76} w="48%" color={c} />
          </View>
        </>
      )}

      {variant === 'form' && (
        <>
          <Block h={56} r={R.sm} color={c} />
          <Block h={56} r={R.sm} color={c} />
          <Block h={96} r={R.md} color={c} />
          <Block h={56} r={R.sm} color={c} />
          <Block h={44} w="60%" r={R.pill} color={c} style={{ marginTop: SP.xs }} />
        </>
      )}

      {variant === 'chat' && (
        <>
          <Block h={72} w="78%" r={R.md} color={c} style={{ alignSelf: 'flex-end' }} />
          <Block h={52} w="62%" r={R.md} color={c} style={{ alignSelf: 'flex-start' }} />
          <Block h={96} w="86%" r={R.md} color={c} style={{ alignSelf: 'flex-end' }} />
          <Block h={54} r={R.pill} color={c} style={{ marginTop: 'auto' }} />
        </>
      )}
    </View>
  );
}
