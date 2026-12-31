import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View, ViewStyle, StyleProp, TextStyle, LayoutChangeEvent } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { toFa } from '../lib/persian';
import { T, useTheme } from './ui';
import { useReducedMotion, motionDuration } from '../lib/motionSense';

const IS_WEB = Platform.OS === 'web';
const NATIVE_DRIVER = !IS_WEB;

// ---------------------------------------------------------------- haptics
export type HapticStyle = 'light' | 'medium' | 'success' | 'warning';

export function useHaptics() {
  return useCallback(async (style: HapticStyle = 'light') => {
    if (IS_WEB) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Haptics = require('expo-haptics');
      if (style === 'success') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if (style === 'warning') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      else await Haptics.impactAsync(style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* haptics unavailable (web / sim) */
    }
  }, []);
}

// ---------------------------------------------------------------- tween
export function useTween(target: number, duration = 700) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf: any = null;
    const start = Date.now();
    if (raf) cancelAnimationFrame(raf);
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { if (raf) cancelAnimationFrame(raf); };
  }, [target, duration]);
  return value;
}

// ---------------------------------------------------------------- press feedback
type PressProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  haptic?: HapticStyle | null;
  scaleTo?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: any;
  /** برای ثبت در دفترچهٔ اهداف آموزش (نورافکن راهنما) */
  innerRef?: any;
};

export function PressableScale({ children, onPress, style, haptic = 'light', scaleTo = 0.965, disabled, accessibilityLabel, accessibilityRole = 'button', innerRef }: PressProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const haptics = useHaptics();

  const to = (v: number) => {
    if (reduced) {
      scale.setValue(1); // کاهش حرکت: هیچ فنری اجرا نمی‌شود، بازخورد فوری
      return;
    }
    Animated.spring(scale, { toValue: v, useNativeDriver: NATIVE_DRIVER, speed: 40, bounciness: 6 }).start();
  };

  return (
    <Pressable
      ref={innerRef}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={() => {
        if (haptic) haptics(haptic);
        onPress?.();
      }}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- screen transition
export function FadeSlide({ trigger, children, style, offset = 12 }: { trigger: string | number; children: React.ReactNode; style?: StyleProp<ViewStyle>; offset?: number }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const duration = motionDuration(240, reduced);
    if (!duration) {
      v.setValue(1); // گذر فوری
      return;
    }
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [trigger, v, reduced]);
  return (
    <Animated.View
      style={[
        { flex: 1 },
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------- stagger entrance
export function Stagger({ children, style, index = 0, step = 45, offset = 16 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; index?: number; step?: number; offset?: number }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const duration = motionDuration(380, reduced);
    const delay = motionDuration(Math.min(index * step, 420), reduced);
    if (!duration) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    Animated.timing(v, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [index, step, v, reduced]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------- animated number
export function CountUp({ value, size = 30, weight = '800', color, duration = 750, suffix = '' }: { value: number; size?: number; weight?: any; color?: string; duration?: number; suffix?: string }) {
  const v = useTween(value, duration);
  return <T size={size} weight={weight} color={color}>{toFa(Math.round(v))}{suffix ? ` ${suffix}` : ''}</T>;
}

// ---------------------------------------------------------------- skeleton
export function Skeleton({ width = '100%', height = 16, radius = 8, style }: { width?: number | string; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 620, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0.45, duration: 620, useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ width: width as any, height, borderRadius: radius, backgroundColor: theme.border, opacity: pulse }, style]} />;
}

// ---------------------------------------------------------------- progress ring
export function ProgressRing({
  size = 96,
  stroke = 11,
  progress,
  color,
  track,
  children,
}: {
  size?: number;
  stroke?: number;
  progress: number; // 0..1
  color: string;
  track: string;
  children?: React.ReactNode;
}) {
  const p = useTween(Math.max(0, Math.min(1, progress)), 900);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------- progress bar
export function ProgressBar({ progress, color, track, height = 8, radius = 6 }: { progress: number; color: string; track: string; height?: number; radius?: number }) {
  const p = useTween(Math.max(0, Math.min(1, progress)), 800);
  return (
    <View style={{ height, borderRadius: radius, backgroundColor: track, overflow: 'hidden', flexDirection: 'row-reverse' }}>
      <View style={{ width: `${p * 100}%`, height: '100%', borderRadius: radius, backgroundColor: color }} />
    </View>
  );
}

// ---------------------------------------------------------------- confetti
type Particle = { id: number; x: Animated.Value; y: Animated.Value; rot: Animated.Value; op: Animated.Value; color: string; size: number };

export function Confetti({ trigger, colors }: { trigger: number; colors?: string[] }) {
  const theme = useTheme();
  const palette = colors || [theme.primary, theme.accent, theme.success, theme.warning, '#F472B6'];
  const [parts, setParts] = useState<Particle[]>([]);
  const [w, setW] = useState(0);

  useEffect(() => {
    if (!trigger) return;
    const list: Particle[] = Array.from({ length: 20 }).map((_, i) => ({
      id: trigger * 100 + i,
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      rot: new Animated.Value(0),
      op: new Animated.Value(1),
      color: palette[i % palette.length],
      size: 5 + Math.round(Math.random() * 4),
    }));
    setParts(list);
    const anims = list.map((p) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 90 + Math.random() * 150;
      return Animated.parallel([
        Animated.timing(p.x, { toValue: Math.cos(angle) * dist, duration: 850, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(p.y, { toValue: Math.sin(angle) * dist - 190, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(p.rot, { toValue: 1, duration: 900, useNativeDriver: NATIVE_DRIVER }),
        Animated.sequence([Animated.delay(380), Animated.timing(p.op, { toValue: 0, duration: 480, useNativeDriver: NATIVE_DRIVER })]),
      ]);
    });
    Animated.parallel(anims).start(() => setParts([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  if (!parts.length) {
    return <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: 0 }} />;
  }

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {parts.map((p) => (
        <Animated.View
          key={p.id}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.size * 1.6,
            borderRadius: 4,
            backgroundColor: p.color,
            opacity: p.op,
            transform: [
              { translateX: p.x },
              { translateY: p.y },
              { rotate: p.rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${180 + Math.random() * 360}deg`] }) },
            ],
          }}
        />
      ))}
      <View style={{ width: w }} />
    </View>
  );
}

// ---------------------------------------------------------------- animated status circle
export function PopCircle({ active, children, style }: { active: boolean; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) return;
    Animated.sequence([
      Animated.timing(s, { toValue: 1.22, duration: 110, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(s, { toValue: 1, useNativeDriver: NATIVE_DRIVER, speed: 20, bounciness: 12 }),
    ]).start();
  }, [active, s]);
  return <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>;
}

export const motionStyles = { row: { flexDirection: 'row-reverse' as const } };
export type MotionTextStyle = TextStyle;
