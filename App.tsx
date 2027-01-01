/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { Suspense, useState, useCallback, useEffect, useRef } from 'react';
import { View, Pressable, Platform, Animated, BackHandler, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { Ionicons } from './lib/icons';

import { StoreProvider, useStore } from './lib/store';
import { NavProvider } from './lib/nav';
import { parseHash, toHash } from './lib/router';
import { useKeyboardHeight } from './lib/keyboard';
import { APP_FONTS } from './lib/fontMap';
import { SnackbarProvider } from './components/kit/snackbar';
import { ContactSheetProvider } from './components/ContactSheet';
import { GlobalSearch, SearchTarget } from './components/GlobalSearch';
import { Onboarding } from './components/Onboarding';
import { OfflineBanner } from './components/OfflineBanner';
import { TOUR_STORAGE_KEY, GUIDES, TOUR_SECTIONS, type TourSectionId } from './lib/tour';
import { useTourTarget } from './components/tour/registry';
import { loadJSON, saveJSONStrict } from './lib/storage';
import { toFa } from './lib/persian';
import { Drawer } from './components/Drawer';
import { T, useLayout, Sheet, Button } from './components/ui';
import { TeacherHome } from './screens/teacher/TeacherHome';
// بقیهٔ صفحه‌ها تنبل بارگذاری می‌شوند (وب: تکه‌های جدا، نیتیو: مستقیم)
import {
  Attendance, TeacherSchedule, Planner, Calendar, Exams, Meetings, Sms, Settings,
  MyClass, AiAssistant, Growth, Library, GradeBook, Homework, EdTools, MoreTeacher,
  ParentComm, Reports, LessonPlans, ExamBuilder, Profile, About, People, prefetchScreens,
} from './lib/lazyScreens';

import { FadeSlide, PressableScale, useHaptics } from './components/motion';
import { InstallBanner } from './components/InstallBanner';
import { Splash } from './components/Splash';
import { ScreenSkeleton } from './components/ScreenSkeleton';
import { AlarmWatcher } from './components/AlarmWatcher';
import { UpdateNotice } from './components/UpdateNotice';
import { ErrorBoundary } from './components/ErrorBoundary';
import { describeStorageError } from './lib/storage';
import { hydrateKeyStore } from './lib/teacher/keyStore';

/**
 * نوار پایین: برچسب نمایشی همیشه **یک کلمه** است (استاندارد تب‌بار — Duolingo/Material)،
 * ولی برچسب دسترس‌پذیری همان نام کامل می‌ماند تا خوانندهٔ صفحه و آزمون‌ها نشکنند.
 * پیش از این «کلاس‌های من» و «ابزارهای آموزشی» با «…» بریده می‌شدند.
 */
const TABS = [
  { label: 'خانه', short: 'خانه', icon: 'home', iconOff: 'home-outline' },
  { label: 'کلاس‌های من', short: 'کلاس‌ها', icon: 'school', iconOff: 'school-outline' },
  { label: 'ابزارهای آموزشی', short: 'ابزارها', icon: 'construct', iconOff: 'construct-outline' },
  { label: 'دستیار هوشمند', short: 'دستیار', icon: 'sparkles', iconOff: 'sparkles-outline' },
  { label: 'بیشتر', short: 'بیشتر', icon: 'apps', iconOff: 'apps-outline' },
];

type StackEntry = { name: string; params?: any };

/** دکمهٔ تب پایین — هر تب هدف نورافکن آموزش بخشی خودش را دارد (tab-0 … tab-4) */
function TabItem({ index, item, active, theme, onPress, haptics, onTabKey }: { index: number; item: (typeof TABS)[number]; active: boolean; theme: any; onPress: () => void; haptics: (k: any) => void; onTabKey?: (i: number) => void }) {
  const targetRef = useTourTarget(`tab-${index}`);
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const displayLabel = item.short;
  return (
    <Pressable
      ref={targetRef as any}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={item.label}
      // نکته: مقدار aria-* باید بولی باشد؛ رشتهٔ 'true' در نیتیو باعث
      // UnexpectedNativeTypeException و بسته‌شدن برنامه می‌شد (رخداد ۱٫۱٫۹).
      {...({ 'aria-selected': active } as any)}
      {...({ tabIndex: active ? 0 : -1 } as any)}
      onKeyDown={(e: any) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        // چیدمان راست‌به‌چپ است: ArrowLeft یعنی تب بعدی، ArrowRight یعنی تب قبلی
        const next = e.key === 'ArrowLeft' ? Math.min(TABS.length - 1, index + 1) : Math.max(0, index - 1);
        if (next !== index) onTabKey?.(next);
      }}
      style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, minHeight: 48 }}
    >
      <Animated.View
        style={{
          width: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          gap: compact ? 2 : 3,
          paddingHorizontal: compact ? 2 : 10,
          paddingVertical: 4,
          borderRadius: 16,
          backgroundColor: active ? theme.primarySoft : 'transparent',
          transform: [{ scale: active ? 1.02 : 1 }],
        }}
      >
        <Ionicons name={(active ? item.icon : item.iconOff) as any} size={21} color={active ? theme.primary : theme.muted} />
        <T size={compact ? 10.5 : 11.5} weight={active ? '800' : '600'} color={active ? (theme.dark ? theme.primary : theme.primaryDeep) : theme.subtext} numberOfLines={1} style={{ maxWidth: '100%' }}>{displayLabel}</T>
      </Animated.View>
    </Pressable>
  );
}

function Shell() {
  // اندروید ۱۵ با edge-to-edge پنجره را برای کیبورد کوچک نمی‌کند؛ خودمان
  // ناحیهٔ محتوا را به اندازهٔ کیبورد کوچک می‌کنیم تا هیچ باکس ورودی‌ای زیر
  // کیبورد پنهان نماند (رخداد: باکس ورودی دستیار هوشمند).
  const keyboardHeight = useKeyboardHeight();
  const { theme, ready, saveError, clearSaveError } = useStore();
  const insets = useSafeAreaInsets();
  const { barWidth, isDesktop } = useLayout();
  const isWeb = Platform.OS === 'web';
  // نشانی صفحه (hash) در وب: بازخوانی صفحه همان صفحه را باز می‌کند و
  // دکمهٔ بازگشت مرورگر داخل برنامه حرکت می‌کند — بدون افزودن روتر.
  const initialRoute = (() => {
    if (!isWeb || typeof window === 'undefined') return null;
    try {
      return parseHash(window.location.hash);
    } catch {
      return null;
    }
  })();
  const [tab, setTab] = useState(initialRoute?.tab ?? 0);
  const [stack, setStack] = useState<StackEntry[]>((initialRoute?.stack as StackEntry[]) ?? []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [guideId, setGuideId] = useState<TourSectionId | 'intro'>('intro');
  const [helpOpen, setHelpOpen] = useState(false);
  const [askSample, setAskSample] = useState(false);
  const tabbarRef = useTourTarget('tabbar');
  const { clearSampleData, data: storeData } = useStore();
  const haptics = useHaptics();

  // نوشتن نشانی با هر حرکت (push) و شنیدن دکمهٔ بازگشت مرورگر (popstate)
  const firstRoute = useRef(true);
  useEffect(() => {
    if (!isWeb || typeof window === 'undefined') return;
    const hash = toHash({ tab, stack });
    if (window.location.hash === hash) return;
    // نشانی‌های هم‌معنی (مثل #/People و #/tab/0/People) نباید ورودی تاریخچهٔ
    // تازه بسازند؛ وگرنه دکمهٔ «بازگشت» مرورگر بی‌اثر می‌شود و کاربر گیر می‌افتد.
    try {
      const cur = parseHash(window.location.hash);
      if (cur && cur.tab === tab && JSON.stringify(cur.stack) === JSON.stringify(stack)) {
        window.history.replaceState({ hash }, '', hash);
        firstRoute.current = false;
        return;
      }
    } catch {
      // نشانی نامعتبر — مسیر عادی ادامه می‌یابد
    }
    try {
      if (firstRoute.current) window.history.replaceState({ hash }, '', hash);
      else window.history.pushState({ hash }, '', hash);
    } catch {
      // محیط بدون history (وب‌ویو محدود) — بی‌صدا رد شود
    }
    firstRoute.current = false;
  }, [isWeb, tab, stack]);

  useEffect(() => {
    if (!isWeb || typeof window === 'undefined') return;
    const onPop = () => {
      const r = parseHash(window.location.hash);
      firstRoute.current = false;
      if (!r) return;
      setTab(r.tab);
      setStack(r.stack as StackEntry[]);
      setMenuOpen(false);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, [isWeb]);

  const navigate = useCallback((name: string, params?: any) => setStack((s) => [...s, { name, params }]), []);
  const goBack = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const goTab = useCallback((i: number) => { setStack([]); setTab(i); }, []);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  // میان‌بر فرمان‌پالت در دسکتاپ: Ctrl/⌘ + K
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // راهنمای تصویری: در اولین اجرا خودکار باز می‌شود (یک‌بار در هر نصب)
  useEffect(() => {
    let alive = true;
    loadJSON<{ done?: boolean }>(TOUR_STORAGE_KEY, {}).then((v) => {
      if (alive && !v?.done) { setGuideId('intro'); setTourOpen(true); }
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const closeTour = useCallback(({ permanent, finished }: { permanent: boolean; finished: boolean }) => {
    const wasIntro = guideId === 'intro';
    setTourOpen(false);
    if (guideId === 'menu') setMenuOpen(false);
    if (permanent || finished) void saveJSONStrict(TOUR_STORAGE_KEY, { done: true, at: Date.now() });
    // پیشنهاد حذف دادهٔ نمونه فقط پس از آموزش کامل (نه آموزش‌های بخشی)
    if (wasIntro) setAskSample(true);
  }, [guideId]);

  /** شروع یک مجموعهٔ آموزش: کامل (intro) یا آموزش یک بخش */
  const startGuide = useCallback((id: TourSectionId | 'intro') => {
    setHelpOpen(false);
    setGuideId(id);
    // کمی تأخیر تا شیت راهنما بسته شود و اندازه‌گیری هدف‌ها درست انجام شود
    setTimeout(() => setTourOpen(true), 260);
  }, []);

  const tourNavigate = useCallback((nav?: { tab?: number; screen?: string; params?: any; menu?: boolean }) => {
    if (!nav) { setMenuOpen(false); return; }
    if (nav.menu != null) setMenuOpen(!!nav.menu);
    else setMenuOpen(false);
    if (nav.tab != null) { setStack([]); setTab(nav.tab); return; }
    if (nav.screen) setStack([{ name: nav.screen, params: nav.params }]);
  }, []);

  const onSearchPick = useCallback((t: SearchTarget) => {
    setMenuOpen(false);
    if (t.tab != null) { setStack([]); setTab(t.tab); return; }
    if (t.screen) setStack([{ name: t.screen, params: t.params }]);
  }, []);
  const navFromMenu = useCallback((name: string, params?: any) => { setStack([{ name, params }]); }, []);

  // دکمهٔ بازگشت سخت‌افزاری اندروید: از صفحهٔ باز، به صفحهٔ قبل برگردد (نه بستن برنامه)
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menuOpen) { setMenuOpen(false); return true; }
      if (stack.length > 0) { setStack((st) => st.slice(0, -1)); return true; }
      return false;
    });
    return () => sub.remove();
  }, [menuOpen, stack.length]);

  useEffect(() => {
    if (ready) prefetchScreens();
  }, [ready]);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('./assets/icon-256.png')} style={{ width: 96, height: 96, borderRadius: 24 }} contentFit="cover" />
        <T weight="800" size={20} style={{ marginTop: 12 }}>معلم‌یار</T>
        <T size={12} color={theme.subtext} style={{ marginTop: 4 }}>دستیار هوشمند معلمان ایران</T>
        <T size={11} color={theme.muted} style={{ marginTop: 8 }}>طراحی و توسعه: مهدی همتی علمدارلو ©</T>
      </View>
    );
  }

  const top = stack[stack.length - 1];
  /**
   * شکل اسکلت انتظار هم‌خوان با مقصد (کار ۶۶): تا سوار شدن تکهٔ تنبل، چیدمان نپرد.
   * گفتگو → حباب‌های چت · فرم‌ها → فیلد · فهرست‌ها → ردیف · بقیه → کارت.
   */
  const skeletonVariant: 'list' | 'cards' | 'form' | 'chat' = (() => {
    const route = top?.name || '';
    if (route === 'AiAssistant') return 'chat';
    if (/^(Attendance|GradeBook|Planner|People|Exams|Meetings|Sms|Settings|Profile|ExamBuilder|LessonPlans|Homework)$/.test(route)) return 'form';
    if (/^(Library|Growth|Reports|Calendar|TeacherSchedule|ParentComm|EdTools|MoreTeacher|About)$/.test(route)) return 'list';
    return tab === 3 ? 'chat' : 'cards';
  })();
  const renderDetail = () => {
    switch (top.name) {
      case 'Exams': return <Exams onBack={goBack} />;
      case 'TeacherSchedule': return <TeacherSchedule onBack={goBack} />;
      case 'Meetings': return <Meetings onBack={goBack} />;
      case 'Sms': return <Sms onBack={goBack} />;
      case 'People': return <People onBack={goBack} navigate={navigate} initialClassId={top.params?.classId} focusStudentId={top.params?.studentId} />;
      case 'Settings': return <Settings onBack={goBack} onStartTour={() => startGuide('intro')} focus={top.params?.focus} focusAt={top.params?.at} />;
      case 'Attendance': return <Attendance onBack={goBack} />;
      case 'Planner': return <Planner onBack={goBack} />;
      case 'Calendar': return <Calendar onBack={goBack} />;
      case 'Library': return <Library onBack={goBack} />;
      case 'GradeBook': return <GradeBook onBack={goBack} />;
      case 'Homework': return <Homework onBack={goBack} />;
      case 'LessonPlans': return <LessonPlans onBack={goBack} />;
      case 'ExamBuilder': return <ExamBuilder onBack={goBack} />;
      case 'ParentComm': return <ParentComm navigate={navigate} goTab={goTab} />;
      case 'Reports': return <Reports onBack={goBack} navigate={navigate} />;
      case 'Profile': return <Profile onBack={goBack} />;
      case 'About': return <About onBack={goBack} />;
      case 'Growth': return <Growth onBack={goBack} />;
      default: return null;
    }
  };

  const renderTab = () => {
    switch (tab) {
      case 0: return <TeacherHome navigate={navigate} goTab={goTab} />;
      case 1: return <MyClass navigate={navigate} />;
      case 2: return <EdTools navigate={navigate} goTab={goTab} />;
      case 3: return <AiAssistant />;
      case 4: return <MoreTeacher navigate={navigate} />;
      default: return null;
    }
  };

  return (
    <SnackbarProvider>
    <ContactSheetProvider>
    <NavProvider value={{ openMenu, navigate, goTab, openSearch: () => setSearchOpen(true), openHelp: (section?: string) => (section ? startGuide(section as TourSectionId) : setHelpOpen(true)) }}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        {/* نوار آفلاین سراسری: یک ردیف باریک در جریان چیدمان، بدون پوشاندن دکمه‌ها */}
        <OfflineBanner />
        {/* معادل adjustResize برای اندروید ۱۵ (edge-to-edge) */}
        <View style={{ flex: 1, paddingBottom: keyboardHeight }}>
        <View role="main" style={{ flex: 1, marginRight: isDesktop && stack.length === 0 ? 252 : 0 }}>
          <Suspense fallback={<ScreenSkeleton variant={skeletonVariant} />}>
            <FadeSlide trigger={stack.length > 0 ? `d${stack.length}:${stack[stack.length - 1].name}` : `t${tab}`} style={{ flex: 1 }}>
              {/* مرز خطای «سطح صفحه»: اگر یک صفحه به‌خاطر یک رکورد معیوب خطا بدهد،
                  فقط همان صفحه پیام خطا می‌بیند و نوار تب/منو زنده می‌ماند.
                  کلید (key) با هر جابه‌جایی عوض می‌شود تا مرز خودش بازنشانی شود. */}
              <ErrorBoundary key={stack.length > 0 ? `d${stack.length}:${stack[stack.length - 1].name}` : `t${tab}`}>
                {stack.length > 0 ? renderDetail() : renderTab()}
              </ErrorBoundary>
            </FadeSlide>
          </Suspense>
        </View>
        {isDesktop && stack.length === 0 && (
          <View role="navigation" aria-label="منوی اصلی" style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 252, backgroundColor: theme.dark ? theme.card : '#FFFFFF', borderLeftWidth: 1, borderColor: theme.border, paddingTop: (insets.top || 8) + 16, paddingHorizontal: 16, paddingBottom: 16 }}>
            <View style={{ paddingHorizontal: 8, marginBottom: 16, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
              <Image source={require('./assets/icon-256.png')} style={{ width: 46, height: 46, borderRadius: 12 }} contentFit="cover" accessibilityLabel="معلم‌یار" />
              <View>
                <T size={21} weight="800" color={theme.primary}>معلم‌یار</T>
                <T size={11.5} color={theme.subtext} style={{ marginTop: 4 }}>دستیار هوشمند معلمان ایران</T>
              </View>
            </View>
            {TABS.map((t, i) => (
              <Pressable key={t.label} onPress={() => { haptics('light'); goTab(i); }} accessibilityRole="button" accessibilityLabel={t.label} accessibilityState={{ selected: tab === i }}
                style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 16, marginBottom: 8, backgroundColor: tab === i ? theme.primarySoft : pressed ? theme.cardAlt : 'transparent', borderWidth: 1, borderColor: tab === i ? theme.primary + '35' : 'transparent' })}>
                <View {...({ 'aria-hidden': true } as any)}>
                  <Ionicons name={(tab === i ? t.icon : t.iconOff) as any} size={21} color={tab === i ? theme.primary : theme.muted} />
                </View>
                <T size={14} weight={tab === i ? '800' : '600'} color={tab === i ? theme.primary : theme.subtext}>{t.label}</T>
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            <View style={{ paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 12 }}>
              <T size={11.5} weight="700" color={theme.subtext}>طراحی و توسعه: مهدی همتی علمدارلو</T>
              <T size={11} color={theme.muted} style={{ marginTop: 4 }}>© تمامی حقوق محفوظ است</T>
            </View>
          </View>
        )}
        {/* هنگام باز بودن کیبورد نوار تب پنهان می‌شود تا باکس ورودی چسبیده به کیبورد دیده شود */}
        {stack.length === 0 && !isDesktop && keyboardHeight === 0 && (
          <View role="navigation" aria-label="نوار تب‌ها" style={{ position: 'absolute', left: 0, right: 0, bottom: (insets.bottom || 8) + 2, alignItems: 'center', pointerEvents: 'box-none' }}>
          <View
            ref={tabbarRef as any}
            role="tablist"
            aria-label="بخش‌های برنامه"
            style={{
              width: barWidth,
              flexDirection: 'row-reverse',
              backgroundColor: theme.tabBar,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: theme.border,
              paddingVertical: 8,
              paddingHorizontal: 8,
              shadowColor: theme.shadow,
              shadowOpacity: theme.dark ? 0.5 : 0.12,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
              elevation: 12,
            }}
          >
            {TABS.map((t, i) => (
              <TabItem
                key={i}
                index={i}
                item={t}
                active={tab === i}
                theme={theme}
                haptics={haptics}
                onTabKey={(next) => { goTab(next); setTimeout(() => { const el = document.querySelectorAll('[role="tab"]')[next] as HTMLElement | null; el?.focus?.(); }, 30); }}
                onPress={() => { haptics('light'); goTab(i); }}
              />
            ))}
          </View>
          </View>
        )}
        {!!saveError && (
          <View style={{ position: 'absolute', left: 12, right: 12, top: (insets.top || 8) + 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="هشدار ذخیره‌سازی"
              onPress={() => { navigate('Settings'); clearSaveError(); }}
              style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.danger, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 }}
            >
              <Ionicons name="warning-outline" size={18} color="#fff" />
              <T size={12} weight="700" color="#fff" style={{ flex: 1, lineHeight: 19 }} numberOfLines={3}>
                {describeStorageError(saveError)}
              </T>
              <Ionicons name="close" size={16} color="#fff" onPress={clearSaveError as any} />
            </Pressable>
          </View>
        )}
        <AlarmWatcher />
        <UpdateNotice />
        <InstallBanner bottomOffset={stack.length === 0 ? 62 : 12} />
        <Drawer
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onTab={goTab}
          onScreen={navFromMenu}
          activeTab={tab}
          activeScreen={stack.length ? stack[stack.length - 1].name : undefined}
        />
        <GlobalSearch visible={searchOpen} onClose={() => setSearchOpen(false)} onOpen={onSearchPick} />
        <Onboarding
          visible={tourOpen}
          steps={GUIDES[guideId]}
          label={guideId === 'intro' ? undefined : 'آموزش بخش'}
          onNavigate={tourNavigate}
          onClose={closeTour}
        />
        <Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title="آموزش کدام قسمت رو می‌خوای؟">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Ionicons name="help-circle-outline" size={18} color={theme.primary} />
            <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 19 }}>
              یکی را انتخاب کن؛ همان بخش باز می‌شود و آموزش تصویری گام‌به‌گام (با نورافکن، بعدی و قبلی) اجرا می‌شود.
            </T>
          </View>
          {TOUR_SECTIONS.map((sec) => (
            <Pressable
              key={sec.id}
              onPress={() => startGuide(sec.id)}
              accessibilityRole="button"
              accessibilityLabel={`آموزش ${sec.title}`}
              style={({ pressed }) => ({
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: pressed ? theme.primary : theme.border,
                backgroundColor: pressed ? theme.primarySoft : theme.cardAlt,
                marginBottom: 8,
              })}
            >
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primary + '1A', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={sec.icon as any} size={20} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={13} weight="800">{sec.title}</T>
                <T size={10.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 4 }}>{sec.sub}</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.muted} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => startGuide('intro')}
            accessibilityRole="button"
            accessibilityLabel="آموزش کامل از ابتدا"
            style={({ pressed }) => ({
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 12,
              paddingHorizontal: 12,
              borderRadius: 16,
              backgroundColor: pressed ? theme.primary : theme.primary,
              marginTop: 4,
            })}
          >
            <Ionicons name="play-circle-outline" size={20} color="#fff" />
            <T size={13} weight="800" color="#fff" style={{ flex: 1 }}>آموزش کامل برنامه از ابتدا</T>
            <T size={10.5} color="#fff" style={{ opacity: 0.9 }}>۱۳ گام</T>
          </Pressable>
        </Sheet>
        <Sheet visible={askSample} onClose={() => setAskSample(false)} title="داده‌های نمونه">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, backgroundColor: theme.primarySoft, borderRadius: 16, padding: 12, marginBottom: 12 }}>
            <Ionicons name="information-circle-outline" size={18} color={theme.primary} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              داده‌های نمونه (کلاس‌ها، دانش‌آموزان و جلسات نمونه) می‌توانند با اطلاعات واقعی کلاس‌های خودت قاطی شوند.
              پیشنهاد می‌شود یک‌بار پاک شوند؛ <T size={12} weight="800" color={theme.primary}>فقط همان داده‌های نمونه پاک می‌شود</T> و
              هر دانش‌آموز، جلسه، نمره، تکلیف، طرح درس و سندی که خودت اضافه کرده‌ای می‌ماند. تنظیمات و تقویم هم دست‌نخورده می‌مانند.
            </T>
          </View>
          <Button
            label="پاک کردن داده‌های نمونه"
            icon="trash-outline"
            variant="danger"
            onPress={() => { clearSampleData(); setAskSample(false); }}
            style={{ marginBottom: 8 }}
          />
          <Button label="بعداً" icon="time-outline" variant="soft" onPress={() => setAskSample(false)} />
          <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 8, lineHeight: 18 }}>
            پیش از پاک‌کردن می‌توانی از تنظیمات یک فایل پشتیبان بگیری ({toFa(storeData.classes.length)} کلاس فعلی).
          </T>
        </Sheet>
        </View>
      </View>
    </NavProvider>
    </ContactSheetProvider>
    </SnackbarProvider>
  );
}

export default function App() {
  // کلیدهای شخصی هوش مصنوعی را روی دستگاه (اندروید/iOS) زودتر بخوان تا
  // پیش از اولین فراخوانی دستیار آماده باشند.
  useEffect(() => {
    void hydrateKeyStore();
  }, []);

  // فونت‌های برنامه: در دستگاه از TTF، در وب از WOFF2 همان فونت کامل
  // (هیچ گلیفی حذف نشده؛ شکل حروف ک و ی دست‌نخورده است)
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    ...APP_FONTS,
  });
  const [splashGone, setSplashGone] = useState(false);
  useEffect(() => {
    if (!fontsLoaded) return;
    const t = setTimeout(() => setSplashGone(true), 420);
    return () => clearTimeout(t);
  }, [fontsLoaded]);

  return (
    <View style={{ flex: 1, backgroundColor: '#4F7B7E' }}>
      {fontsLoaded ? (
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            <StoreProvider>
              <ErrorBoundary>
                <Shell />
              </ErrorBoundary>
            </StoreProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      ) : null}
      {!splashGone && <Splash fading={fontsLoaded} />}
    </View>
  );
}
