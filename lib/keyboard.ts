/**
 * ارتفاع کیبورد، برای صفحه‌هایی که باکس ورودی‌شان به پایین صفحه چسبیده است.
 *
 * چرا لازم شد (رخداد ۱٫۱٫۱۲ روی گوشی):
 * در اندروید ۱۵ حالت «edge-to-edge» اجباری است و `adjustResize` دیگر پنجرهٔ
 * برنامه را کوچک نمی‌کند. برای همین در صفحهٔ دستیار، باکس ورودی که با
 * `position: absolute; bottom: …` به پایین چسبیده بود زیر کیبورد می‌رفت و
 * کاربر نمی‌توانست متن خودش را ببیند.
 *
 * راه‌حل: ارتفاع کیبورد را از رخدادهای خود React Native می‌گیریم و معادل
 * adjustResize را دستی اعمال می‌کنیم (کوچک‌کردن ناحیهٔ محتوا).
 */
import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

import { heightFromKeyboardEvent } from './keyboardMath';

export { heightFromKeyboardEvent };

/** ارتفاع فعلی کیبورد (۰ = بسته). روی وب همیشه ۰ است. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: any) => setHeight(heightFromKeyboardEvent(e));
    const onHide = () => setHeight(0);

    const showSub = Keyboard.addListener(showEvt, onShow);
    const hideSub = Keyboard.addListener(hideEvt, onHide);

    // اگر هنگام بازگشت از پس‌زمینه کیبورد از قبل باز باشد، رخدادی نمی‌آید
    try {
      const m = (Keyboard as any).metrics?.();
      if (m && typeof m.height === 'number' && m.height > 0) setHeight(Math.round(m.height));
    } catch {
      /* بی‌اهمیت */
    }

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return height;
}
