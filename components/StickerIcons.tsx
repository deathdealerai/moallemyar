/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * دو آیکون اختصاصی برنامه به شکل «خطی/برداری» تا با بقیهٔ آیکون‌ها هم‌خانواده
 * باشند و با تغییر تم، رنگشان هم عوض شود (درخواست کاربر در ۱٫۰٫۱۲).
 *
 * قبلاً این دو، تصویر PNG رنگی بودند؛ تصویر ثابت با تم هماهنگ نمی‌شد.
 * حالا با SVG و رنگ تم رسم می‌شوند: هر تمی که انتخاب شود، همان رنگ را می‌گیرند.
 */
import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

/** شیپور (بلندگو) — آیکون «سخن بزرگان» در داشبورد */
export function IconHorn({ size = 22, color = '#6C4BE0', strokeWidth = 1.7 }: { size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* بدنهٔ شیپور */}
      <Path
        d="M3.9 9.9h2.6l8.2-4.7v13.6l-8.2-4.7H3.9z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* دستهٔ زیر شیپور */}
      <Path d="M7.4 14.4v2.9h2.7" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
      {/* موج‌های صدا */}
      <Path d="M17.4 9.4c.8.8 1.3 1.6 1.3 2.6s-.5 1.8-1.3 2.6" stroke={color} strokeWidth={strokeWidth * 0.85} strokeLinecap="round" />
      <Path d="M19.6 7.4c1.3 1.3 2 2.8 2 4.6s-.7 3.3-2 4.6" stroke={color} strokeWidth={strokeWidth * 0.7} strokeLinecap="round" opacity={0.65} />
    </Svg>
  );
}

/**
 * ساختمان مدرسه — آیکون اختصاصی
 *
 * نسخهٔ ۱٫۰٫۱۳: کف دست حذف شد و خودِ ساختمان مدرسه با همان زبان تصویری
 * آیکون‌های همسایه (clipboard / people / cart) کشیده شد: خطی، بدون رنگ ثابت،
 * با ضخامت و گردی هم‌اندازه؛ پس با تغییر تم، دقیقاً مثل بقیه رنگ عوض می‌کند.
 */
export function IconSchoolBuilding({ size = 22, color = '#6C4BE0', strokeWidth = 1.7 }: { size?: number; color?: string; strokeWidth?: number }) {
  /** زیر ۲۰ پیکسل پنجره‌ها حذف می‌شوند تا آیکون شلوغ نشود؛ سقف، درِ ورودی و پرچم می‌مانند */
  const tiny = size < 20;
  const sw = strokeWidth;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* پرچم مدرسه روی سقف */}
      <Path d="M12 6V1.9" stroke={color} strokeWidth={sw * 0.95} strokeLinecap="round" />
      <Path d="M12 2.1h3.3l-1 1.2 1 1.2H12z" fill={color} />
      {/* سقف پهن و کم‌شیب (نشانهٔ ساختمان آموزشی) */}
      <Path d="M3.4 10.6 12 5.7l8.6 4.9" stroke={color} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
      {/* بدنه */}
      <Path d="M5.3 10.9v8.6h13.4v-8.6" stroke={color} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
      {/* درِ ورودی */}
      <Path d="M10.3 19.5v-3.9a1.7 1.7 0 0 1 3.4 0v3.9" stroke={color} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
      {/* پنجره‌ها */}
      {!tiny && (
        <>
          <Path d="M7.6 12.7h1.7v1.7H7.6z" stroke={color} strokeWidth={sw * 0.8} strokeLinejoin="round" />
          <Path d="M14.7 12.7h1.7v1.7h-1.7z" stroke={color} strokeWidth={sw * 0.8} strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

/** نام قدیمی برای سازگاری با دادهٔ ذخیره‌شده ('school-on-hand') */
export const IconSchoolOnHand = IconSchoolBuilding;
