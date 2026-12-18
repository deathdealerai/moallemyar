/**
 * معلم‌یار — نمای تمام‌صفحهٔ تصویر
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useEffect } from 'react';
import { Modal, Pressable, Image, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { T } from './ui';

/**
 * تصویر ساخته‌شده را تمام‌صفحه و کامل (contain) نشان می‌دهد؛
 * با یک لمس/کلیک روی صفحه، کلید Escape یا دکمهٔ بازگشت بسته می‌شود.
 */
export function ImageLightbox({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const open = !!uri;

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="بستن نمای تمام‌صفحهٔ تصویر"
        style={({ pressed }) => ({
          flex: 1,
          backgroundColor: pressed ? 'rgba(0,0,0,0.90)' : 'rgba(0,0,0,0.96)',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer' as any,
        })}
      >
        {!!uri && (
          <Image
            source={{ uri }}
            resizeMode="contain"
            accessibilityLabel="تصویر ساخته‌شده در نمای تمام‌صفحه"
            style={{ width: '100%', height: '100%' }}
          />
        )}
        {/* راهنمای بالای صفحه — فقط نمایشی است تا لمسِ کاربر بسته‌کردن باشد */}
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 12, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7, flexDirection: 'row-reverse', gap: 6, alignItems: 'center' }}>
            <Ionicons name="contract-outline" size={14} color="#FFFFFF" />
            <T size={11.5} weight="700" color="#FFFFFF">برای بستن، روی صفحه بزن</T>
          </View>
        </View>
        {/* نشانگر بستن پایین صفحه */}
        <View pointerEvents="none" style={{ position: 'absolute', bottom: insets.bottom + 18, left: 0, right: 0, alignItems: 'center' }}>
          <Ionicons name="close-circle" size={30} color="rgba(255,255,255,0.85)" />
        </View>
      </Pressable>
    </Modal>
  );
}
