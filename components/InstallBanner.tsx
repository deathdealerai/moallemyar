import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Row, useTheme } from './ui';
import { inkOn, primaryActionColor } from '../lib/theme';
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
        style={{
          width: '100%',
          maxWidth: 520,
          backgroundColor: theme.card,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: theme.border,
          padding: 16,
          shadowColor: '#000',
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}
      >
        <Row gap={12} style={{ alignItems: 'center' }}>
          <View style={{ width: 42, height: 42, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="phone-portrait-outline" size={21} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={13} weight="800">معلم‌یار را نصب کن</T>
            <T size={11.5} color={theme.muted} style={{ marginTop: 4, lineHeight: 18 }}>
              {hasPrompt
                ? 'مثل یک اپ واقعی، روی صفحهٔ اصلی و بدون نیاز به مرورگر.'
                : 'در منوی مرورگر ← «افزودن به صفحهٔ اصلی». بعد از آن آفلاین هم باز می‌شود.'}
            </T>
          </View>
          <PressableScale onPress={dismiss} haptic={null} scaleTo={0.9} accessibilityRole="button" accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 30, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
              <Ionicons name="close" size={16} color={theme.muted} />
            </View>
          </PressableScale>
        </Row>

        <PressableScale onPress={install} style={{ marginTop: 8 }} scaleTo={0.975} haptic="medium">
          {/* پیش‌تر سفید روی primaryDeep در تم تیره ۳٫۳:۱ می‌شد (نقض AA)؛ حالا جوهر روی همان سطح محاسبه می‌شود */}
          <Row gap={6} style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: installBg, borderRadius: 16, paddingVertical: 12, minHeight: 44 }}>
            <Ionicons name={iosHint && !hasPrompt ? 'information-circle-outline' : 'download-outline'} size={16} color={installInk} />
            <T size={12.5} weight="800" color={installInk}>{iosHint && !hasPrompt ? 'راهنمای نصب' : 'نصب روی دستگاه'}</T>
          </Row>
        </PressableScale>
      </View>
    </Animated.View>
  );
}
