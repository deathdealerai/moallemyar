/**
 * معلم‌یار — نقطهٔ ورود برنامه (با نگهبان راه‌اندازی)
 *
 * چرا این فایل «فقط یک ایمپورت ساده» نیست؟
 * اگر در نسخهٔ release هر خطایی در بارگذاری یا اولین رندر رخ دهد (ماژول بومی
 * نبودن، فایل گم‌شده، خطای کد)، اندروید به‌جای توضیح، یک صفحهٔ سفید نشان می‌دهد
 * و کاربر هیچ سرنخی ندارد. این نگهبان آن خطا را می‌گیرد و روی صفحه می‌آورد:
 *   • پیام روشن فارسی + متن فنی خطا (قابل انتخاب/کپی)
 *   • دکمهٔ «تلاش دوباره»
 *   • تذکر اینکه نسخهٔ وب هم در دسترس است
 */
import { registerRootComponent } from 'expo';
import React, { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type BootError = { message: string; stack?: string };
type BootState = { App?: React.ComponentType<any>; error?: BootError };

const fmt = (e: unknown): BootError => {
  if (e instanceof Error) return { message: e.message || String(e), stack: e.stack };
  return { message: typeof e === 'string' ? e : JSON.stringify(e) };
};

/** بارگذاری تنبل App با گرفتن خطا — اولین بار و در هر «تلاش دوباره» */
function resolveApp(): BootState {
  try {
    const mod = require('./App');
    const App = (mod && (mod.default || mod)) as React.ComponentType<any> | undefined;
    if (!App) throw new Error('App یافت نشد: فایل App.tsx چیزی به‌عنوان default صادر نمی‌کند.');
    return { App };
  } catch (e) {
    const err = fmt(e);
    // در logcat هم ثبت می‌شود تا در گزارش کاربر قابل بررسی باشد
    // eslint-disable-next-line no-console
    console.error('[moallemyar] boot error:', err.message, err.stack);
    return { error: err };
  }
}

function BootErrorScreen({ error, onRetry }: { error: BootError; onRetry: () => void }) {
  return (
    <View style={s.wrap}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.badge}>
          <Text style={s.badgeText}>معلم‌یار</Text>
        </View>
        <Text style={s.title}>برنامه بالا نیامد</Text>
        <Text style={s.body}>
          یک خطا در آغاز به کار برنامه رخ داد. متن زیر را برای پشتیبانی نگه دارید؛ با دکمهٔ
          «تلاش دوباره» برنامه یک بار دیگر راه‌اندازی می‌شود.
        </Text>

        <View style={s.card}>
          <Text style={s.cardLabel}>متن خطا</Text>
          <Text selectable style={s.errorText}>
            {error.message}
          </Text>
          {!!error.stack && (
            <Text selectable style={s.stackText}>
              {error.stack.split('\n').slice(0, 12).join('\n')}
            </Text>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="تلاش دوباره"
          onPress={onRetry}
          style={({ pressed }) => [s.btn, pressed && s.btnPressed]}
        >
          <Text style={s.btnText}>تلاش دوباره</Text>
        </Pressable>

        <Text style={s.hint}>
          اگر باز هم بالا نیامد، نسخهٔ وب در نشانی moallemyar.ir بی‌کم‌وکاست کار می‌کند و همان
          داده‌ها را می‌توانید از آنجا به‌صورت فایل پشتیبان بگیرید.
        </Text>
        <Text style={s.mono} selectable>
          {`${Platform.OS} ${Platform.Version}`}
        </Text>
      </ScrollView>
    </View>
  );
}

function Root() {
  const [state, setState] = useState<BootState>(() => resolveApp());
  const retry = useCallback(() => setState(resolveApp()), []);

  if (state.error) return <BootErrorScreen error={state.error} onRetry={retry} />;
  const App = state.App!;
  return <App />;
}

registerRootComponent(Root);

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#173F43' },
  scroll: { padding: 24, paddingTop: 64, alignItems: 'center' },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 18,
  },
  badgeText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 10, textAlign: 'center' },
  body: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 20,
  },
  card: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  cardLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 6 },
  errorText: { color: '#FFD9D9', fontSize: 13, lineHeight: 21 },
  stackText: { color: 'rgba(255,255,255,0.55)', fontSize: 11, lineHeight: 17, marginTop: 10 },
  btn: {
    backgroundColor: '#4F7B7E',
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 14,
    marginBottom: 18,
  },
  btnPressed: { opacity: 0.8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  hint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    lineHeight: 21,
    textAlign: 'center',
  },
  mono: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 14 },
});
