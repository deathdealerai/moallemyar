/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * نوار آفلاین سراسری (کار ۶۶)
 * ------------------------------------------------------------------
 * یک ردیف باریک و غیرمزاحم که فقط وقتی مرورگر آفلاین است نشان داده می‌شود.
 * پیام روشن می‌کند که داده‌های معلم محلی است و از دست نمی‌رود؛ دستیار هوشمند
 * تنها بخشی است که به اینترنت نیاز دارد.
 *
 * • داخل جریان چیدمان می‌نشیند (نه absolute) تا هیچ دکمه‌ای را نپوشاند.
 * • ارتفاعش با توکن‌های طراحی ساخته می‌شود و به «کاهش حرکت» احترام می‌گذارد.
 * • تشخیص آفلاین فقط روی وب است؛ در نیتیو رفتار برنامه تغییر نمی‌کند
 *   (خطای شبکه در همان لحظه با پیام فارسی خودش اعلام می‌شود).
 */
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, useTheme } from './ui';
import { R, SP } from '../lib/theme';

const isWeb = Platform.OS === 'web';

/** آیا مرورگر آفلاین است؟ (در نیتیو همیشه «آنلاین» فرض می‌شود) */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!isWeb || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const up = () => setOffline(false);
    const down = () => setOffline(true);
    setOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return offline;
}

export function OfflineBanner() {
  const theme = useTheme();
  const offline = useOffline();
  if (!offline) return null;
  return (
    <View
      role="alert"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel="اینترنت وصل نیست؛ کارهای معمول برنامه آفلاین انجام می‌شود"
      style={{
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SP.xs,
        paddingVertical: SP.xs,
        paddingHorizontal: SP.sm,
        borderRadius: R.sm,
        marginHorizontal: SP.md,
        marginTop: SP.xs,
        backgroundColor: theme.warning + '1F',
        borderWidth: 1,
        borderColor: theme.warning + '45',
      }}
    >
      <Ionicons name="cloud-offline-outline" size={15} color={theme.warning} />
      <T size={12} weight="700" color={theme.text} center>
        اینترنت وصل نیست — کارهای کلاس آفلاین ذخیره می‌شوند؛ تنها دستیار هوشمند به اینترنت نیاز دارد.
      </T>
    </View>
  );
}
