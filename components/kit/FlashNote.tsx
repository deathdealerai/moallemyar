/**
 * معلم‌یار — FlashNote: بازخورد کوتاه با تیک ظریف
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * بعد از تأیید یک درخواست («طرح درس ذخیره شد ✓») یک تیک سبز ظریف
 * کنار پیام میآید؛ پیامهای غیر از تأیید آیکون راهنمای آبی فیروزهای می‌گیرند.
 * ورود نرم ۲۰۰ms (محو + کوتاه‌شدن) — بدون افکت سنگین.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { useTheme } from './hooks';
import { T } from './typography';

export function FlashNote({
  msg,
  size = 12.5,
  center = false,
  style,
}: {
  msg: string;
  size?: number;
  center?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [msg, anim]);
  if (!msg) return null;
  const ok = msg.includes('✓');
  return (
    <Animated.View
      accessibilityRole="alert"
      style={[
        {
          flexDirection: 'row-reverse',
          alignItems: 'center',
          gap: 5,
          justifyContent: center ? 'center' : 'flex-start',
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
        },
        style,
      ]}
    >
      <Ionicons
        name={ok ? 'checkmark-circle' : 'information-circle-outline'}
        size={15}
        color={ok ? theme.success : theme.primary}
        style={{ marginTop: -1 }}
      />
      <T size={size} weight="700" color={theme.primary} style={{ textAlign: center ? 'center' : 'right', flexShrink: 1 }}>
        {msg}
      </T>
    </Animated.View>
  );
}
