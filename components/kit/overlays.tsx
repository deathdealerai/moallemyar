/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, ScrollView, Modal, KeyboardAvoidingView, StyleSheet, Platform, Animated, PanResponder } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { R } from '../../lib/theme';
import { useTheme } from './hooks';
import { useEscapeToClose } from './hooks';
import { T } from './typography';

export function Sheet({ visible, onClose, title, children, footer }: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** دکمه‌های اصلی شیت؛ بیرون از ناحیهٔ اسکرول و همیشه در دسترس می‌مانند */
  footer?: React.ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  /**
   * کشیدن به پایین برای بستن (الگوی استاندارد Bottom Sheet در iOS HIG و
   * Material 3). فقط از دستهٔ بالای شیت فعال است تا اسکرول محتوا خراب نشود.
   */
  const dragY = React.useRef(new Animated.Value(0)).current;
  const pan = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => {
          if (g.dy > 0) dragY.setValue(g.dy);
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 110 || g.vy > 1.1) {
            Animated.timing(dragY, { toValue: 600, duration: 160, useNativeDriver: true }).start(() => {
              dragY.setValue(0);
              onClose();
            });
          } else {
            Animated.spring(dragY, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 6 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [dragY, onClose],
  );

  React.useEffect(() => {
    if (visible) dragY.setValue(0);
  }, [visible, dragY]);
  // کار ۶۶ — Escape همهٔ شیت‌های ساخته‌شده روی این کامپوننت را می‌بندد
  useEscapeToClose(visible, onClose);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityLabel={title}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        enabled
      >
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
        <Animated.View
          style={{
            backgroundColor: theme.bg,
            borderTopLeftRadius: R.xl,
            borderTopRightRadius: R.xl,
            maxHeight: '90%',
            paddingTop: 8,
            width: '100%',
            maxWidth: 680,
            alignSelf: 'center',
            transform: [{ translateY: dragY }],
          }}
        >
          <View {...pan.panHandlers} style={{ alignItems: 'center', paddingVertical: 12 }} accessibilityLabel="کشیدن به پایین برای بستن">
            <View style={{ width: 44, height: 5, borderRadius: 4, backgroundColor: theme.border }} />
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
            <T size={18} weight="800">{title}</T>
            {/* اندازهٔ هدف لمسی: ۴۴×۴۴ (HIG) / ۴۸dp (Material) — دکمه ۴۰ و hitSlop مکمل */}
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="بستن"
              style={{ width: 44, height: 44, borderRadius: R.md, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={20} color={theme.subtext} />
            </Pressable>
          </View>
          {/* flexShrink لازم است؛ وگرنه محتوای بلند از قاب شیت بیرون می‌زند و اسکرول نمی‌شود */}
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ padding: 20, paddingBottom: footer ? 20 : 24 + insets.bottom }}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, backgroundColor: theme.bg }}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
