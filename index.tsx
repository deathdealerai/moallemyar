/**
 * معلم‌یار — نقطهٔ ورود برنامه، با «تور نجات» — نسخهٔ اصلاح‌شدهٔ ۱٫۱٫۱۱
 *
 * تجربهٔ سه نسخهٔ گذشته:
 *   • ۱٫۱٫۹: خطای رندر در release = بسته‌شدن برنامه، بدون هیچ پیامی.
 *   • ۱٫۱٫۱۰: علت پیدا شد (aria-selected رشته‌ای) و رفع شد؛ ولی خودِ نسخهٔ
 *     نگهبان دو مشکل تازه ساخت: (۱) باندل وب با «Requiring unknown module»
 *     می‌شکست و (۲) خطاها پیش از نمایش گزارش، پردازه را می‌کشتند.
 *   • این نسخه: همان محافظت‌ها، ولی بدون دست‌زدن به رفتار پیش‌فرض ماژول‌ها.
 *     مهم‌ترین نکته: جایگزینی ErrorUtils در سطح ماژول انجام نمی‌شود؛ فقط بعد از
 *     نصب درخت (useEffect) و با «عبور دادن» خطا به گردانندهٔ قبلی، تا هیچ خطایی
 *     بلعیده نشود و لود چانک‌های تنبل وب هم دست‌نخورده بماند.
 *
 * لایه‌های محافظت:
 *   ۱) BootBoundary — خطای رندر کل درخت (شامل رندر خودِ App) را به پیام فارسی
 *      با متن فنی تبدیل می‌کند؛ برنامه زنده می‌ماند.
 *   ۲) گزارش اجرای قبلی — اگر فایل کرش نیتیو وجود داشته باشد، پیش از ساخت App
 *      نمایش داده می‌شود (جلوگیری از حلقهٔ مرگ).
 *   ۳) ثبت خطاهای غیرهمگام در کنسول/لاگ مرحله، بدون مسدود کردن گردانندهٔ اصلی.
 */
import { registerRootComponent } from 'expo';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import App from './App';
import { appendBootLog, clearBootLog, clearCrashLog, readBootLog, readCrashLog } from './lib/crashLog';

type BootError = { message: string; stack?: string };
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

/* ───────────── مرز خطای کل درخت ───────────── */
class BootBoundary extends React.Component<{ children: React.ReactNode }, { error: BootError | null }> {
  state: { error: BootError | null } = { error: null };

  static getDerivedStateFromError(e: unknown) {
    return { error: fmt(e) };
  }

  componentDidCatch(e: unknown) {
    // eslint-disable-next-line no-console
    console.error('[moallemyar] render error:', fmt(e).message);
    void appendBootLog('render-error');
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
  const [checked, setChecked] = useState(false);
  const [prevCrash, setPrevCrash] = useState<string | null>(null);
  const [bootTrace, setBootTrace] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void appendBootLog('root');
    void Promise.all([readCrashLog(), readBootLog()]).then(([text, trace]) => {
      if (!alive) return;
      if (text) setPrevCrash(text);
      if (trace) setBootTrace(trace);
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // ثبت خطاهای غیرهمگام — بعد از نصب درخت، و با عبور دادن خطا به گردانندهٔ قبلی
  // (جایگزینی مطلق آن، لود چانک‌های تنبل وب را می‌شکست).
  useEffect(() => {
    if (__DEV__) return;
    // فقط نیتیو: روی وب، ErrorUtils.reportFatalError هم برای خطای *گرفته‌شدهٔ*
    // درون بارگذاری تنبل مترو صدا زده می‌شود؛ نصب گرداننده روی وب آن را به‌شکل
    // هشدار «uncaught» نشان می‌داد (خطای بی‌خطر «Requiring unknown module»).
    if (Platform.OS === 'web') return;
    const EU: any = (global as any).ErrorUtils;
    if (!EU || typeof EU.setGlobalHandler !== 'function') return;
    const prev = typeof EU.getGlobalHandler === 'function' ? EU.getGlobalHandler() : null;
    EU.setGlobalHandler((err: any, isFatal?: boolean) => {
      try {
        // eslint-disable-next-line no-console
        const e = fmt(err);
        // استک هم لاگ می‌شود تا ریشه‌یابی روی دستگاه/وب ممکن باشد
        console.error('[moallemyar] uncaught:', e.message, (e as any).stack || '');
        void appendBootLog(isFatal ? 'uncaught-fatal' : 'uncaught');
      } catch {
        /* بی‌اهمیت */
      }
      // خطا را می‌بلعیم تا برنامه زنده بماند، ولی اگر گردانندهٔ قبلی وجود داشت
      // اجازه می‌دهیم تصمیم خودش را بگیرد.
      if (prev) prev(err, isFatal);
    });
  }, []);

  const dismissCrash = useCallback(() => {
    setPrevCrash(null);
    void clearCrashLog();
    void clearBootLog();
    void appendBootLog('continuing-after-crash');
  }, []);

  if (!checked) {
    // چند میلی‌ثانیه پس‌زمینهٔ برند، تا گزارشِ اجرای قبلی خوانده شود
    return <View style={s.wrap} />;
  }

  if (prevCrash) {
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
