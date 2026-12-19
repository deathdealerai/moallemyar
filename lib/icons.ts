/**
 * تنها فونت آیکونِ استفاده‌شده در برنامه.
 * ایمپورت مستقیم از مسیر Ionicons باعث می‌شود بقیهٔ فونت‌های @expo/vector-icons
 * (MaterialCommunityIcons، FontAwesome و … حدود ۳٫۶ مگابایت) در باندل نیایند.
 *
 * آیکون‌ها تزئینی‌اند (متن یا aria-label کنارشان هست)؛ پس aria-hidden می‌گیرند تا
 * نویسهٔ فونت در متن دیده‌شده نشمارد و نام دسترس‌پذیر دکمه‌ها با متن دیده‌شده یکی بماند.
 */
import * as React from 'react';
import ExpoIonicons from '@expo/vector-icons/Ionicons';

const Base: any = ExpoIonicons;

function IoniconsBase(props: any) {
  return React.createElement(Base, { ...({ 'aria-hidden': true } as any), ...props });
}

export const Ionicons: typeof Base = Object.assign(IoniconsBase, {
  font: Base.font,
  glyphMap: Base.glyphMap,
  getImageSource: Base.getImageSource,
  loadFont: Base.loadFont,
}) as any;
