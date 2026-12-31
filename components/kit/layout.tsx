/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, StyleSheet, Animated, Platform, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { IconHorn, IconSchoolBuilding } from '../StickerIcons';
import { R, SP, cardShadow, isLightColor, readableOnTint } from '../../lib/theme';
import { useTheme } from './hooks';
import { T } from './typography';

export function Row({ children, style, gap = 10 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row-reverse', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Card({ children, style, onPress, onLongPress, delayLongPress, flat, accessibilityLabel, accessibilityHint }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** نگه‌داشتن طولانی (مثلاً حذف با ۳ ثانیه نگه‌داشتن) */
  onLongPress?: () => void;
  delayLongPress?: number;
  flat?: boolean;
  /** برچسب خوانده‌شدن با صفحه‌خوان */
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const theme = useTheme();
  const inner = (
    <View
      style={[
        {
          backgroundColor: theme.card,
          borderRadius: R.lg,
          padding: SP.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.border,
        },
        flat ? null : cardShadow(theme),
        style,
      ]}
    >
      {children}
    </View>
  );
  if (onPress || onLongPress) return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress ?? (onLongPress ? 3000 : undefined)}
      style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1, transform: [{ scale: pressed ? 0.995 : 1 }] })}
    >
      {inner}
    </Pressable>
  );
  return inner;
}

/* ----- سرتیتر بخش‌ها: یکسان در کل برنامه ----- */

export function SectionHeader({ title, subtitle, actionLabel, onAction, icon, style }: { title: string; subtitle?: string; actionLabel?: string; onAction?: () => void; icon?: any; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ marginTop: SP.xl, marginBottom: SP.md }, style]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          {icon ? (
            <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={icon} size={14} color={theme.primary} />
            </View>
          ) : null}
          <T size={17} weight="800">{title}</T>
        </Row>
        {actionLabel ? (
          <Pressable
            onPress={onAction}
            disabled={!onAction}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            accessibilityState={{ disabled: !onAction }}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12, opacity: pressed ? 0.72 : 1 })}
          >
            <Row gap={2}>
              <T size={12} weight="700" color={theme.primary}>{actionLabel}</T>
              <Ionicons name="chevron-back" size={14} color={theme.primary} />
            </Row>
          </Pressable>
        ) : null}
      </Row>
      {subtitle ? <T size={12} color={theme.muted} style={{ marginTop: 4, lineHeight: 20 }}>{subtitle}</T> : null}
    </View>
  );
}

/* ----- کارت آمار: یکسان برای داشبورد و بقیه ----- */

export function StatTile({ label, value, valueNode, icon, color, foot, footColor, style, compact = false }: { label: string; value?: string; valueNode?: React.ReactNode; icon: any; color: string; foot?: string; footColor?: string; style?: StyleProp<ViewStyle>; compact?: boolean }) {
  const theme = useTheme();
  const iconView = (
    <View style={{ width: compact ? 38 : 40, height: compact ? 38 : 40, borderRadius: 16, backgroundColor: color + '16', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={20} color={color} />
    </View>
  );
  if (compact) {
    return (
      <View style={[{ backgroundColor: theme.card, borderRadius: R.lg, padding: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, cardShadow(theme), style]}>
        {iconView}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row style={{ justifyContent: 'space-between', gap: 8 }}>
            <T size={12.5} color={theme.subtext} weight="600" numberOfLines={1} style={{ flex: 1 }}>{label}</T>
            {valueNode ?? <T size={22} weight="800" numberOfLines={1}>{value}</T>}
          </Row>
          {foot ? <T size={10.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 4 }}>{foot}</T> : null}
        </View>
      </View>
    );
  }
  return (
    <View style={[{ backgroundColor: theme.card, borderRadius: R.lg, padding: SP.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, cardShadow(theme), style]}>
      {iconView}
      <T size={13} color={theme.subtext} weight="600" style={{ marginTop: 12 }} numberOfLines={1}>{label}</T>
      <View style={{ marginTop: 4 }}>{valueNode ?? <T size={26} weight="800">{value}</T>}</View>
      {foot ? (
        <Row gap={5} style={{ marginTop: 8 }}>
          <View style={{ width: 6, height: 6, borderRadius: 4, backgroundColor: footColor || color }} />
          <T size={11.5} color={theme.muted} numberOfLines={1} style={{ flex: 1 }}>{foot}</T>
        </Row>
      ) : null}
    </View>
  );
}

/* ----- ردیف لیست: یکسان در همهٔ فهرست‌ها ----- */

export function ListRow({ icon, iconColor, title, subtitle, right, onPress, style, badge }: { icon?: any; iconColor?: string; title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; badge?: React.ReactNode }) {
  const theme = useTheme();
  const c = iconColor || theme.primary;
  const body = (
    <Row gap={12} style={[{ backgroundColor: theme.card, borderRadius: R.md, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, paddingHorizontal: 12, paddingVertical: 12 }, style]}>
      {icon ? (
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={18} color={c} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 4 }}>
        <Row gap={6}>
          <T size={13.5} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
          {badge}
        </Row>
        {subtitle ? <T size={12} color={theme.muted} numberOfLines={1}>{subtitle}</T> : null}
      </View>
      {right}
    </Row>
  );
  if (onPress) return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>{body}</Pressable>;
  return body;
}

/* ----- جستجو ----- */

export function IconCircle({ name, color, bg, size = 20 }: { name: any; color: string; bg: string; size?: number }) {
  return (
    // دایره با توکن pill، نه محاسبهٔ نصف‌قطر
    <View style={{ width: size + 22, height: size + 22, borderRadius: 999, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {name === 'school-on-hand' || name === 'school-building' ? <IconSchoolBuilding size={size + 2} color={color} />
        : name === 'megaphone' ? <IconHorn size={size + 2} color={color} />
        : <Ionicons name={name} size={size} color={color} />}
    </View>
  );
}

export function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  const theme = useTheme();
  // متنِ نشان روی تُنِ رنگی: اگر کنتراست کافی نبود، خودکار تیره/روشن می‌شود (WCAG AA).
  // متن‌های روشن (سفید روی لایهٔ نیمه‌شفاف هدر) دست‌نخورده می‌مانند.
  const translucent = /^#[0-9a-f]{8}$/i.test(bg) || /rgba\(/.test(bg);
  const ink = translucent && !isLightColor(color)
    ? readableOnTint(color, bg, theme.card, theme.dark)
    : color;
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}>
      <T size={12} weight="700" color={ink}>{label}</T>
    </View>
  );
}

export function EmptyState({ icon, title, subtitle, action }: { icon: any; title: string; subtitle?: string; action?: React.ReactNode }) {
  const theme = useTheme();
  const float = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float]);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 56, gap: 12 }}>
      <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }}>
        <View style={{ width: 104, height: 104, borderRadius: 28, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 76, height: 76, borderRadius: 28, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.border }}>
            <Ionicons name={icon} size={34} color={theme.primary} />
          </View>
        </View>
      </Animated.View>
      <T size={16} weight="700" center>{title}</T>
      {subtitle && <T size={13} color={theme.muted} center style={{ maxWidth: 270, lineHeight: 22 }}>{subtitle}</T>}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}
