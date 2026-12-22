/**
 * معلم‌یار — نقطهٔ ورود برنامه، با «تور نجات» سه‌لایه
 *
 * چرا این فایل ساده نیست؟ در نسخهٔ release، هر خطا در بارگذاری یا رندر برنامه
 * به صفحهٔ سفید یا بسته‌شدن ناگهانی اپ می‌رسید و کاربر هیچ سرنخی نداشت.
 * اینجا سه لایه گذاشته شده تا هم برنامه زنده بماند و هم علت دیده شود:
 *
 *   ۱) resolveApp: بارگذاری App با try/catch (خطای ایمپورت/ماژول بومی)
 *   ۲) BootBoundary: مرز خطا در بالای کل درخت (خطای رندر خودِ App و صفحه‌ها)
 *   ۳) ErrorUtils + لاگ نیتیو: خطاهای غیرهمگام و خطاهای جاوا/کاتلین اجرای قبلی
 *
 * هر سه حالت یک صفحهٔ فارسی با «متن فنی خطا» نشان می‌دهند — نه سکوت.
 */
import { registerRootComponent } from 'expo';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { appendBootLog, clearBootLog, clearCrashLog, readBootLog, readCrashLog } from './lib/crashLog';

type BootError = { message: string; stack?: string };
type BootState = { App?: React.ComponentType<any>; error?: BootError };
type Action = { label: string; onPress: () => void; primary?: boolean };

const fmt = (e: unknown): BootError => {
  if (e instanceof Error) return { message: e.message || String(e), stack: e.stack };
  if (typeof e === 'string') return { message: e };
  try {
    return { message: JSON.stringify(e) };
  } catch {
    return { message: String(e) };
  }
};

/* ───────────── لایهٔ ۳: گرفتن خطاهای غیرهمگام ───────────── */
let pushFatal: ((e: BootError) => void) | null = null;
let pendingFatal: BootError | null = null;

function reportAsync(e: unknown) {
  const err = fmt(e);
  // eslint-disable-next-line no-console
  console.error('[moallemyar] fatal:', err.message, err.stack);
  if (pushFatal) pushFatal(err);
  else pendingFatal = err;
}

try {
  // در حالت توسعه پیام قرمز خودِ RN بهتر است؛ فقط در بیلد انتشار جایگزین می‌کنیم
  if (!__DEV__) {
    const EU: any = (global as any).ErrorUtils;
    if (EU && typeof EU.setGlobalHandler === 'function') {
      const prev = typeof EU.getGlobalHandler === 'function' ? EU.getGlobalHandler() : null;
      EU.setGlobalHandler((err: any) => {
        // به‌جای مرگ برنامه، خطا را ثبت و نشان بده؛ اپ زنده می‌ماند
        reportAsync(err);
        if (!pendingFatal && !pushFatal && prev) prev(err);
      });
    }
  }
} catch (e) {
  // eslint-disable-next-line no-console
  console.warn('[moallemyar] ErrorUtils در دسترس نیست', fmt(e).message);
}

/* ───────────── بارگذاری App (لایهٔ ۱) ───────────── */
function resolveApp(): BootState {
  try {
    const mod = require('./App');
    const App = (mod && (mod.default || mod)) as React.ComponentType<any> | undefined;
    if (!App) throw new Error('App یافت نشد: فایل App.tsx چیزی به‌عنوان default صادر نمی‌کند.');
    return { App };
  } catch (e) {
    const err = fmt(e);
    // eslint-disable-next-line no-console
    console.error('[moallemyar] boot error:', err.message, err.stack);
    return { error: err };
  }
}

/* ───────────── صفحهٔ خطا ───────────── */
function FatalScreen({
  title,
  message,
  details,
  bootTrace,
  actions,
}: {
  title: string;
  message: string;
  details?: string;
  bootTrace?: string | null;
  actions: Action[];
}) {
  return (
    <View style={s.wrap}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.badge}>
          <Text style={s.badgeText}>معلم‌یار</Text>
        </View>
        <Text style={s.title}>{title}</Text>
        <Text style={s.body}>{message}</Text>

        {!!details && (
          <View style={s.card}>
            <Text style={s.cardLabel}>متن فنی خطا (برای پشتیبانی نگه دارید)</Text>
            <Text selectable style={s.errorText}>
              {details.length > 4000 ? details.slice(0, 4000) + '\n…' : details}
            </Text>
          </View>
        )}

        {!!bootTrace && (
          <View style={s.card}>
            <Text style={s.cardLabel}>مرحله‌های راه‌اندازی (boot.log)</Text>
            <Text selectable style={s.bootText}>
              {bootTrace}
            </Text>
          </View>
        )}

        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [s.btn, !a.primary && s.btnGhost, pressed && s.pressed]}
          >
            <Text style={[s.btnText, !a.primary && s.btnGhostText]}>{a.label}</Text>
          </Pressable>
        ))}

        <Text style={s.hint}>
          نسخهٔ وب در نشانی moallemyar.ir بی‌کم‌وکاست کار می‌کند و داده‌ها را می‌توان از آنجا
          به‌صورت فایل پشتیبان گرفت.
        </Text>
        <Text style={s.mono} selectable>
          {`${Platform.OS} ${Platform.Version}`}
        </Text>
      </ScrollView>
    </View>
  );
}

/* ───────────── لایهٔ ۲: مرز خطا بالای کل درخت ───────────── */
class BootBoundary extends React.Component<{ children: React.ReactNode }, { error: BootError | null }> {
  state: { error: BootError | null } = { error: null };

  static getDerivedStateFromError(e: unknown) {
    return { error: fmt(e) };
  }

  componentDidCatch(e: unknown) {
    // eslint-disable-next-line no-console
    console.error('[moallemyar] render error:', fmt(e).message);
  }

  render() {
    const err = this.state.error;
    if (!err) return this.props.children;
    return (
      <FatalScreen
        title="برنامه بالا نیامد"
        message="یک خطای غیرمنتظره در نمایش برنامه رخ داد. متن زیر را برای پشتیبانی نگه دارید."
        details={[err.message, err.stack].filter(Boolean).join('\n\n')}
        actions={[{ label: 'تلاش دوباره', primary: true, onPress: () => this.setState({ error: null }) }]}
      />
    );
  }
}

/* ───────────── ریشه ───────────── */
function Root() {
  const [boot, setBoot] = useState<BootState>(() => resolveApp());
  const [fatal, setFatal] = useState<BootError | null>(pendingFatal);
  const [prevCrash, setPrevCrash] = useState<string | null>(null);
  const [bootTrace, setBootTrace] = useState<string | null>(null);
  const [crashChecked, setCrashChecked] = useState(false);

  useEffect(() => {
    pushFatal = (e) => setFatal(e);
    let alive = true;
    void appendBootLog('root');
    // اول گزارش اجرای قبلی را بخوان، بعد برنامه را بساز: اگر همان خطا تکرار شود،
    // نباید پیش از دیده‌شدن گزارش، دوباره بسته شود.
    void Promise.all([readCrashLog(), readBootLog()]).then(([text, trace]) => {
      if (!alive) return;
      if (text) setPrevCrash(text);
      if (trace) setBootTrace(trace);
      setCrashChecked(true);
    });
    return () => {
      alive = false;
      pushFatal = null;
    };
  }, []);

  const dismissCrash = useCallback(() => {
    setPrevCrash(null);
    void clearCrashLog();
    void clearBootLog();
    void appendBootLog('continuing-after-crash');
  }, []);

  const retryBoot = useCallback(() => {
    setFatal(null);
    pendingFatal = null;
    setBoot(resolveApp());
  }, []);

  if (fatal) {
    return (
      <FatalScreen
        title="برنامه بالا نیامد"
        message="یک خطای غیرمنتظره رخ داد. متن زیر را برای پشتیبانی نگه دارید."
        details={[fatal.message, fatal.stack].filter(Boolean).join('\n\n')}
        actions={[{ label: 'تلاش دوباره', primary: true, onPress: retryBoot }]}
      />
    );
  }

  if (crashChecked && prevCrash) {
    return (
      <FatalScreen
        title="اجرای قبلی بسته شد"
        message="برنامه در اجرای پیشین از کار افتاد. گزارش زیر علت را نشان می‌دهد؛ لطفاً اسکرین‌شات بگیرید و بفرستید."
        details={prevCrash}
        bootTrace={bootTrace}
        actions={[
          { label: 'ادامه به برنامه', primary: true, onPress: dismissCrash },
          { label: 'پاک کردن گزارش', onPress: dismissCrash },
        ]}
      />
    );
  }

  if (boot.error) {
    return (
      <FatalScreen
        title="برنامه بالا نیامد"
        message="بارگذاری برنامه شکست خورد. متن زیر را برای پشتیبانی نگه دارید."
        details={[boot.error.message, boot.error.stack].filter(Boolean).join('\n\n')}
        actions={[{ label: 'تلاش دوباره', primary: true, onPress: retryBoot }]}
      />
    );
  }

  if (!crashChecked) {
    // چند میلی‌ثانیه صبر برای خواندن گزارش اجرای قبلی؛ به‌جای شروع فوری برنامه
    return <View style={s.wrap} />;
  }

  const App = boot.App!;
  void appendBootLog('render-app');
  return (
    <BootBoundary>
      <App />
    </BootBoundary>
  );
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
  errorText: { color: '#FFD9D9', fontSize: 12, lineHeight: 20 },
  bootText: { color: 'rgba(255,255,255,0.55)', fontSize: 11, lineHeight: 18 },
  btn: {
    backgroundColor: '#4F7B7E',
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 13,
    marginBottom: 10,
    minWidth: 200,
    alignItems: 'center',
  },
  btnGhost: { backgroundColor: 'rgba(255,255,255,0.12)' },
  pressed: { opacity: 0.8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnGhostText: { fontSize: 14, fontWeight: '600' },
  hint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  mono: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 14 },
});
