import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Row, useTheme } from './ui';
import { inkOn, primaryActionColor, R } from '../lib/theme';
import { PressableScale } from './motion';

const STORAGE_KEY = 'moallemyar.install.dismissed';
const IS_WEB = Platform.OS === 'web';

function getDeferred(): any {
  if (!IS_WEB || typeof window === 'undefined') return null;
  return (window as any).__moallemyarInstallPrompt || null;
}

export function InstallBanner({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const theme = useTheme();
  const installBg = primaryActionColor(theme);
  const installInk = inkOn(installBg, theme);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [hasPrompt, setHasPrompt] = useState(false);
  const y = useRef(new Animated.Value(140)).current;
  const cardRef = useRef<any>(null);
  const hiddenForSession = useRef(false);

  useEffect(() => {
    if (!IS_WEB || typeof window === 'undefined') return;
    let dismissed = false;
    try { dismissed = localStorage.getItem(STORAGE_KEY) === '1'; } catch {}
    if (dismissed) return;

    const standalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.navigator as any).standalone === true;
    if (standalone) return;

    const capture = (e: any) => {
      e.preventDefault();
      (window as any).__moallemyarInstallPrompt = e;
      setHasPrompt(true);
    };
    window.addEventListener('beforeinstallprompt', capture);

    const ua = window.navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
    setIosHint(isIOS);
    setHasPrompt(!!getDeferred());

    const t = setTimeout(() => {
      setVisible(true);
      Animated.spring(y, { toValue: 0, useNativeDriver: false, speed: 14, bounciness: 7 }).start();
    }, 2600);

    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      clearTimeout(t);
    };
  }, [y]);

  /**
   * کار ۶۲ — رفع باگ «بنر جلوی دکمه‌ها را می‌گیرد»:
   * بنر شناور است و روی محتوای پایین صفحه (مثلاً دکمهٔ افزودن/ردیف آخر فهرست)
   * می‌افتاد؛ آزمون واقعی نشان داد تپ روی کنترل زیرین به بنر می‌خورد و هیچ
   * اتفاقی نمی‌افتاد. اکنون با نخستین ضربهٔ بیرون از بنر، خودش کنار می‌رود.
   */
  useEffect(() => {
    if (!visible || !IS_WEB || typeof window === 'undefined') return;
    const onDown = (e: any) => {
      const node = cardRef.current as any;
      const target = e?.target as any;
      if (!node || !target) return;
      const inside = typeof node.contains === 'function' ? node.contains(target) : false;
      if (inside) return;
      hiddenForSession.current = true;
      Animated.timing(y, { toValue: 200, duration: 180, useNativeDriver: false }).start(() => setVisible(false));
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [visible, y]);

  const dismiss = () => {
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch {}
    Animated.timing(y, { toValue: 160, duration: 220, useNativeDriver: false }).start(() => setVisible(false));
  };

  const install = async () => {
    const ev = getDeferred();
    if (ev && typeof ev.prompt === 'function') {
      ev.prompt();
      try { await ev.userChoice; } catch {}
      (window as any).__moallemyarInstallPrompt = null;
      dismiss();
      return;
    }
    setIosHint(true);
  };

  if (!visible || !IS_WEB) return null;

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: bottomOffset + 10,
        transform: [{ translateY: y }],
        alignItems: 'center',
      }}
    >
      <View
        ref={cardRef}
        style={{
          width: '100%',
          maxWidth: 520,
          backgroundColor: theme.card,
          borderRadius: R.lg,
          borderWidth: 1,
          borderColor: theme.border,
          padding: 12,
          shadowColor: '#000',
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}
      >
        <Row gap={10} style={{ alignItems: 'center' }}>
          <View style={{ width: 36, height: 36, borderRadius: R.md, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="phone-portrait-outline" size={19} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={12.5} weight="800">معلم‌یار را نصب کن</T>
            <T size={11} color={theme.muted} style={{ marginTop: 2, lineHeight: 16 }} numberOfLines={1}>
              {hasPrompt ? 'مثل یک اپ واقعی، بدون مرورگر.' : 'منوی مرورگر ← افزودن به صفحهٔ اصلی.'}
            </T>
          </View>
          <PressableScale onPress={install} scaleTo={0.95} haptic="medium" accessibilityRole="button" accessibilityLabel={iosHint && !hasPrompt ? 'راهنمای نصب' : 'نصب روی دستگاه'}>
            <Row gap={4} style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: installBg, borderRadius: R.md, paddingHorizontal: 12, minHeight: 44 }}>
              <Ionicons name={iosHint && !hasPrompt ? 'information-circle-outline' : 'download-outline'} size={15} color={installInk} />
              <T size={11.5} weight="800" color={installInk}>{iosHint && !hasPrompt ? 'راهنما' : 'نصب'}</T>
            </Row>
          </PressableScale>
          <PressableScale onPress={dismiss} haptic={null} scaleTo={0.9} accessibilityRole="button" accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 30, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
              <Ionicons name="close" size={16} color={theme.muted} />
            </View>
          </PressableScale>
        </Row>
      </View>
    </Animated.View>
  );
}
