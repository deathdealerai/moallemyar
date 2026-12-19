/**
 * اسکلت انتظار صفحه — وقتی تکهٔ تنبل تازه دانلود می‌شود نمایش داده می‌شود.
 * ساده و بی‌انیمیشن است تا خودش هزینه‌ای به بارگذاری اضافه نکند.
 */
import React from 'react';
import { View } from 'react-native';
import { useTheme } from './ui';

export function ScreenSkeleton() {
  const theme = useTheme();
  const block = (h: number, w: string | number = '100%', r = 16) => (
    <View style={{ height: h, width: w as any, borderRadius: r, backgroundColor: theme.cardAlt, marginBottom: 10 }} />
  );
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, padding: 16 }} accessibilityLabel="در حال باز کردن صفحه">
      {block(96, '100%', 22)}
      {block(70)}
      {block(70)}
      {block(70)}
      <View style={{ flexDirection: 'row-reverse', gap: 10 }}>
        {block(76, '48%')}
        {block(76, '48%')}
      </View>
    </View>
  );
}
