import React from 'react';
import { View, Pressable, StatusBar, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../lib/icons';
import { T, useTheme, Row } from './ui';
import { useNav } from '../lib/nav';
import { useTourTarget } from './tour/registry';
import { R, primaryGradient } from '../lib/theme';

export function Header({ title, subtitle, onBack, right, help, hideSearch, helpLabel }: { title: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode; help?: string; hideSearch?: boolean; helpLabel?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const actionSize = compact ? 40 : 46;
  const nav = useNav();
  const tSearch = useTourTarget('search');
  const tMenu = useTourTarget('menu');

  return (
    <LinearGradient
      colors={primaryGradient(theme)}
      start={{ x: 1, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ paddingTop: insets.top + 10, paddingBottom: 18, paddingHorizontal: 18, borderBottomLeftRadius: R.xl, borderBottomRightRadius: R.xl, overflow: 'hidden' }}
    >
      <StatusBar barStyle="light-content" />
      {/* لکه‌های نورانی پس‌زمینه */}
      <View style={{ position: 'absolute', top: -60, left: -40, width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      <View style={{ position: 'absolute', bottom: -80, right: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.07)' }} />

      <View style={{ width: '100%', maxWidth: 820, alignSelf: 'center' }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={12} style={{ flex: 1 }}>
          {onBack && (
            <Pressable
              onPress={onBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="بازگشت"
              style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.20)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' }}
            >
              <Ionicons name="chevron-forward" size={22} color="#fff" />
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <T size={compact ? 18 : 22} weight="800" color="#fff" numberOfLines={1} accessibilityRole="header" {...({ "aria-level": 1 } as any)} style={{ lineHeight: compact ? 28 : 34 }}>{title}</T>
            {/* زیرعنوان در گوشی‌های باریک (۳۲۰–۳۹۰) نباید نصفه بریده شود */}
            {subtitle ? <T size={12.5} color="rgba(255,255,255,0.86)" numberOfLines={2} style={{ marginTop: 1, lineHeight: 17 }}>{subtitle}</T> : null}
          </View>
        </Row>

        <Row gap={compact ? 6 : 10}>
          {right}
          {nav?.openSearch && !hideSearch && (
            <Pressable
              ref={tSearch as any}
              onPress={nav.openSearch}
              hitSlop={16}
              accessibilityRole="button"
              accessibilityLabel="جست‌وجوی سراسری"
              style={{ width: actionSize, height: actionSize, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
            >
              <Ionicons name="search" size={compact ? 21 : 24} color="#fff" />
            </Pressable>
          )}
          {help !== undefined && nav?.openHelp && (
            <Pressable
              onPress={() => nav.openHelp!(help || undefined)}
              hitSlop={16}
              accessibilityRole="button"
              accessibilityLabel={helpLabel || 'راهنمای برنامه'}
              style={{ width: actionSize, height: actionSize, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
            >
              <Ionicons name="help-circle-outline" size={compact ? 21 : 24} color="#fff" />
            </Pressable>
          )}
          {nav?.openMenu && (
            <Pressable
              ref={tMenu as any}
              onPress={nav.openMenu}
              hitSlop={16}
              accessibilityRole="button"
              accessibilityLabel="باز کردن منو"
              style={{ width: actionSize, height: actionSize, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
            >
              <Ionicons name="menu" size={compact ? 22 : 25} color="#fff" />
            </Pressable>
          )}
        </Row>
      </Row>
      </View>
    </LinearGradient>
  );
}
