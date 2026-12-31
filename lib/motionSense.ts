/**
 * معلم‌یار — احترام به «کاهش حرکت» سیستم (کار ۶۱ / اسکیل Motion & Accessibility)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * استانداردها: WCAG 2.3.3 (Animation from Interactions) و تنظیمات iOS
 * (Reduce Motion) و اندروید (Remove animations). اگر کاربر حرکت را کم کرده،
 * همهٔ انیمیشن‌ها به «گذر فوری» تبدیل می‌شوند، نه حذف کامل بازخورد.
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

const IS_WEB = Platform.OS === 'web';

function webPrefersReduced(): boolean {
  try {
    const g = globalThis as any;
    return !!g?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  } catch {
    return false;
  }
}

/** آیا کاربر حرکت کم را انتخاب کرده است؟ (وب و نیتیو) */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(IS_WEB ? webPrefersReduced() : false);

  useEffect(() => {
    let alive = true;
    if (IS_WEB) {
      try {
        const g = globalThis as any;
        const mq = g?.matchMedia?.('(prefers-reduced-motion: reduce)');
        const onChange = () => alive && setReduced(!!mq?.matches);
        mq?.addEventListener?.('change', onChange);
        return () => {
          alive = false;
          mq?.removeEventListener?.('change', onChange);
        };
      } catch {
        return undefined;
      }
    }
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => alive && setReduced(!!v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => alive && setReduced(!!v));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

/**
 * مدت انیمیشن بر پایهٔ ترجیح کاربر: صفر = گذر فوری.
 * در تست‌ها هم می‌توان با MOALLEMYAR_REDUCED_MOTION=1 آن را اجبار کرد.
 */
export function motionDuration(ms: number, reduced: boolean): number {
  return reduced ? 0 : ms;
}
