/**
 * اسنک‌بار «بازگرداندن» — پاسخ به ایراد «حذف، بازگشت ندارد».
 *
 * هر حذف یک پیام کوتاه با دکمهٔ «بازگرداندن» نشان می‌دهد و تا ۵ ثانیه
 * فرصت بازگشت می‌دهد. اگر کاربر کاری نکند، پیام خودش می‌رود و حذف قطعی می‌شود.
 * نوار باریک پایین پیام، زمان باقی‌مانده را نشان می‌دهد.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { T } from './typography';
import { useTheme } from './hooks';

type UndoFn = () => void;
type ShowOpts = { actionLabel?: string; ms?: number; icon?: string; /** پس از پایان فرصت (بدون بازگرداندن) اجرا می‌شود */ onExpire?: () => void };

type Snack = { id: number; message: string; onUndo?: UndoFn; onExpire?: () => void; actionLabel: string; icon: string; ms: number };

const Ctx = createContext<{ show: (message: string, onUndo?: UndoFn, opts?: ShowOpts) => void }>({
  show: () => undefined,
});

/** قلاب استفاده در صفحه‌ها: const undo = useUndo(); undo.show('حذف شد', () => ...) */
export function useUndo() {
  return useContext(Ctx);
}

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const [snack, setSnack] = useState<Snack | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);
  const anim = useRef(new Animated.Value(0)).current;
  const left = useRef(new Animated.Value(1)).current;

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const show = useCallback(
    (message: string, onUndo?: UndoFn, opts?: ShowOpts) => {
      clearTimer();
      const ms = Math.max(1500, opts?.ms ?? 5000);
      const id = nextId.current++;
      setSnack({ id, message, onUndo, onExpire: opts?.onExpire, actionLabel: opts?.actionLabel ?? 'بازگرداندن', icon: opts?.icon ?? 'trash-outline', ms });
      timer.current = setTimeout(() => {
        // فرصت بازگرداندن تمام شد: حذف قطعی می‌شود و کارهای پس از آن (مثل پاک‌کردن فایل صوتی) انجام می‌شود
        setSnack((s) => (s && s.id === id ? null : s));
        try { opts?.onExpire?.(); } catch { /* بی‌اهمیت */ }
      }, ms);
    },
    [clearTimer],
  );

  useEffect(() => {
    if (!snack) return;
    anim.setValue(0);
    left.setValue(1);
    Animated.parallel([
      Animated.timing(anim, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(left, { toValue: 0, duration: snack.ms, easing: Easing.linear, useNativeDriver: false }),
    ]).start();
  }, [snack, anim, left]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {snack ? (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 14,
            right: 14,
            bottom: 88,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            zIndex: 9999,
          }}
        >
          <View
            style={{
              backgroundColor: '#241F33',
              borderRadius: 16,
              paddingHorizontal: 14,
              paddingTop: 12,
              paddingBottom: 14,
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 10,
              overflow: 'hidden',
              shadowColor: '#1B1626',
              shadowOpacity: 0.28,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 14,
            }}
          >
            <Ionicons name={snack.icon as any} size={18} color="#C9B8FF" />
            <T size={12.5} weight="600" color="#FFFFFF" style={{ flex: 1, lineHeight: 20 }} numberOfLines={2}>
              {snack.message}
            </T>
            {snack.onUndo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={snack.actionLabel}
                hitSlop={8}
                onPress={() => {
                  const fn = snack.onUndo;
                  clearTimer();
                  setSnack(null);
                  if (fn) fn();
                }}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)' }}
              >
                <T size={12.5} weight="800" color="#D9CDFF">
                  {snack.actionLabel}
                </T>
              </Pressable>
            ) : null}
            <Animated.View
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                height: 3,
                width: left.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                backgroundColor: theme.accent,
              }}
            />
          </View>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}
