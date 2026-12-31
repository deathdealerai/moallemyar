/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, TextInput, ScrollView, Modal, StyleSheet, Animated, Platform, ViewStyle, StyleProp, ActivityIndicator } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { LinearGradient } from 'expo-linear-gradient';
import { R, primaryGradient, contrastSafeColor } from '../../lib/theme';
import { useTheme, useLayout } from './hooks';
import { T } from './typography';
import { Row } from './layout';

export function SearchField({ value, onChangeText, placeholder = 'جستجو…', style }: { value: string; onChangeText: (t: string) => void; placeholder?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <Row gap={8} style={[{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: R.md, paddingHorizontal: 12, height: 46 }, style]}>
      <Ionicons name="search" size={18} color={theme.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={theme.muted}
        style={{ flex: 1, fontFamily: 'VazirmatnMedium', fontSize: 14, color: theme.text, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 0 }}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="پاک کردن جست‌وجو" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close-circle" size={17} color={theme.muted} />
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  style,
  disabled,
  loading,
  loadingLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: any;
  variant?: 'primary' | 'ghost' | 'danger' | 'soft';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  /** حالت در حال انجام کار: دکمه غیرفعال + اسپینر (Design System: حالت Loading) */
  loading?: boolean;
  /** متن جایگزین در حالت بارگذاری («در حال ساخت گزارش…») */
  loadingLabel?: string;
}) {
  const theme = useTheme();
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 5 }).start();
  const map: Record<string, { fg: string; bg?: string; border?: string }> = {
    primary: { fg: '#fff' },
    danger: { fg: '#fff', bg: contrastSafeColor(theme.danger) },
    soft: { fg: theme.primary, bg: theme.primarySoft },
    ghost: { fg: theme.primary, bg: 'transparent', border: theme.border },
  };
  const c = map[variant];
  const busy = !!loading;
  const shownLabel = busy && loadingLabel ? loadingLabel : label;
  const content = (
    <Row gap={8} style={{ alignItems: 'center', justifyContent: 'center' }}>
      {busy ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : (
        icon && <Ionicons name={icon} size={18} color={c.fg} />
      )}
      <T weight="700" color={c.fg} size={15}>{shownLabel}</T>
    </Row>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || busy, busy }}
      accessibilityLabel={shownLabel}
      disabled={disabled || busy}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      onPress={onPress}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.5 : busy ? 0.85 : 1 }}>
        {variant === 'primary' ? (
          <LinearGradient
            colors={primaryGradient(theme)}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: R.sm, paddingVertical: 16, paddingHorizontal: 16, shadowColor: theme.primary, shadowOpacity: 0.32, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
          >
            {content}
          </LinearGradient>
        ) : (
          <View style={{ backgroundColor: c.bg, borderRadius: R.sm, paddingVertical: 16, paddingHorizontal: 16, borderWidth: c.border ? 1 : 0, borderColor: c.border }}>
            {content}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, multiline, keyboardType, hint }: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: any; hint?: string }) {
  const theme = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ gap: 8, marginBottom: 16 }}>
      <Row gap={5}>
        <T size={12.5} weight="600" color={focused ? theme.primary : theme.subtext}>{label}</T>
        {hint ? <T size={11.5} color={theme.muted}>({hint})</T> : null}
      </Row>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          fontFamily: 'VazirmatnMedium',
          backgroundColor: focused ? theme.card : theme.cardAlt,
          borderWidth: focused ? 1.5 : 1,
          borderColor: focused ? theme.primary : theme.border,
          borderRadius: R.sm,
          paddingHorizontal: 16,
          paddingVertical: multiline ? 12 : 12,
          color: theme.text,
          textAlign: 'right',
          writingDirection: 'rtl',
          fontSize: 16,
          minHeight: multiline ? 96 : 48,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function FAB({ onPress, icon = 'add', bottom = 24, label = 'افزودن', innerRef }: { onPress: () => void; icon?: any; bottom?: number; label?: string; /** هدف نورافکن راهنما */ innerRef?: any }) {
  const theme = useTheme();
  const { fabLeft } = useLayout();
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 30, bounciness: 8 }).start();
  const SIZE = 58;
  const RADIUS = 20;   // پلهٔ مجاز مقیاس شعاع (بود ۲۲، خارج از مقیاس)
  return (
    <Animated.View
      ref={innerRef as any}
      collapsable={false}
      style={{
        position: 'absolute',
        bottom,
        left: fabLeft,
        width: SIZE,
        height: SIZE,
        borderRadius: RADIUS,
        // گوشه‌ها باید رنگِ خودِ دکمه را داشته باشند تا هیچ لبهٔ روشن/سفیدی دور آیکون نماند
        backgroundColor: theme.dark ? theme.primaryDeep : theme.primary,
        shadowColor: theme.primary,
        shadowOpacity: theme.dark ? 0.5 : 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
        transform: [{ scale }],
      }}
    >
      <Pressable
        onPressIn={() => to(0.92)}
        onPressOut={() => to(1)}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{ width: SIZE, height: SIZE, borderRadius: RADIUS, overflow: 'hidden' }}
      >
        <LinearGradient
          colors={primaryGradient(theme)}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS, overflow: 'hidden' }}
        >
          <Ionicons name={icon} size={27} color="#fff" />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export function SelectRow({ options, value, onChange }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void }) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row-reverse', gap: 8 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: active ? contrastSafeColor(theme.primary) : theme.card, borderWidth: 1, borderColor: active ? contrastSafeColor(theme.primary) : theme.border }}
          >
            <T weight="600" size={14} color={active ? '#fff' : theme.subtext}>{o.label}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Dropdown({ options, value, onChange, placeholder, title }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void; placeholder?: string; title?: string }) {
  const theme = useTheme();
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: 12 }}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={current?.label || placeholder || 'انتخاب کنید'}
        accessibilityState={{ expanded: open }}
        style={{ minHeight: 48, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 }}
      >
        <T weight="700" size={15} color={current ? theme.text : theme.muted}>{current ? current.label : (placeholder || 'انتخاب کنید')}</T>
        <Ionicons name="chevron-down" size={20} color={theme.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable style={{ backgroundColor: theme.bg, borderRadius: 20, maxHeight: '70%', overflow: 'hidden' }} onPress={() => {}}>
            <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: theme.border }}><T weight="800" size={16} center>{title || 'انتخاب سال تحصیلی'}</T></View>
            <ScrollView>
              {options.map((o) => {
                const active = o.value === value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => { onChange(o.value); setOpen(false); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={o.label}
                    style={{ minHeight: 48, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: active ? theme.primarySoft : 'transparent', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}
                  >
                    <T weight={active ? '800' : '500'} size={15} color={active ? theme.primary : theme.text}>{o.label}</T>
                    {active && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
