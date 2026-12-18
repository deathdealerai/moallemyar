/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * تأمین‌کنندهٔ وضعیت برنامه (Store).
 * مسئولیت‌ها: بارگذاری داده از حافظهٔ دستگاه، مهاجرت، تم، ذخیرهٔ تغییرات.
 * منطق داده در model/ و لایهٔ کلید/ذخیره‌سازی در persistence.ts است.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';
import { runAutoBackup } from '../autoBackup';
import { loadJSON, onStorageError, saveJSON, storageUsage, flushWrites, StorageError, removeKey } from '../storage';
import { Theme, themeForAvatar } from '../theme';
import type { DataShape } from '../model/types';
import { seed } from '../model/seed';
import { clearedSampleData } from '../domain/sampleData';
import { migrate } from '../model/migrate';
import {
  THEME_KEY,
  loadStoredSections,
  hasStoredSections,
  loadLegacyBlob,
  writeAllSections,
  writeAllSectionsNow,
  writeChangedSections,
  sectionKey,
} from './persistence';

export type ThemeMode = 'system' | 'light' | 'dark';
export type FontScale = 'small' | 'normal' | 'large';
/** ضریب اندازهٔ متن برای هر گزینه (دسترس‌پذیری) */
export const FONT_SCALES: Record<FontScale, number> = { small: 0.9, normal: 1, large: 1.16 };
const FONT_KEY = 'moallemyar.fontScale.v1';

export type StoreCtx = {
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  data: DataShape;
  ready: boolean;
  update: (fn: (d: DataShape) => DataShape) => void;
  resetData: () => void;
  /** پاک‌کردن دادهٔ نمونه (کلاس/دانش‌آموز/حضور/مالی…) و نگه‌داشتن تنظیمات و قالب‌ها */
  clearSampleData: () => void;
  /** آخرین خطای ذخیره‌سازی (برای نمایش نوار هشدار) */
  saveError: StorageError | null;
  clearSaveError: () => void;
  /** حجم تقریبی دادهٔ ذخیره‌شده روی دستگاه (کیلوبایت) */
  storageKB: number;
};

const Ctx = createContext<StoreCtx | null>(null);
/**
 * کانال جدا برای «تم».
 * چرا جدا شد؟ هر تغییر داده (ثبت حضور، افزودن سند مالی…) کل مصرف‌کننده‌های
 * useStore را دوباره رندر می‌کرد؛ در حالی که تم تغییر نکرده بود. با جدا شدن
 * این کانال، اجزای ظاهری (مثل T و Card) فقط با تغییر واقعی تم رندر می‌شوند.
 * خروجی رندر عیناً همان است.
 */
const ThemeCtx = createContext<Theme | null>(null);
/**
 * کانال جدا برای «اندازهٔ متن».
 * متن‌ها فقط با تغییر این مقدار دوباره رندر می‌شوند، نه با هر تغییر داده.
 */
const FontScaleCtx = createContext<number>(1);
export function useFontScaleValue(): number { return useContext(FontScaleCtx); }
const FontScaleSetterCtx = createContext<(s: FontScale) => void>(() => {});
export function useFontScaleSetter() { return useContext(FontScaleSetterCtx); }
const FontScaleModeCtx = createContext<FontScale>('normal');
export function useFontScaleMode(): FontScale { return useContext(FontScaleModeCtx); }

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const sys = useColorScheme();
  const [data, setData] = useState<DataShape>(seed());
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [saveError, setSaveError] = useState<StorageError | null>(null);
  const [storageKB, setStorageKB] = useState(0);
  const [fontScale, setFontScaleState] = useState<FontScale>('normal');

  // هر خطای ذخیره‌سازی به کاربر نشان داده می‌شود (قبلاً بی‌صدا نادیده گرفته می‌شد)
  useEffect(() => onStorageError((e) => setSaveError(e)), []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await loadStoredSections();
        if (hasStoredSections(stored)) {
          setData(migrate(stored as any));
        } else {
          // مهاجرت از نسخهٔ قدیمی: یک blob بزرگ
          const raw = await loadLegacyBlob();
          if (raw) {
            try {
              const migrated = migrate(JSON.parse(raw) as Partial<DataShape>);
              setData(migrated);
              // همان لحظه به ساختار بخش‌بخشی منتقل کن
              await writeAllSections(migrated);
            } catch {
              setData(seed());
            }
          } else {
            // نصب تازه: داده‌های نمونهٔ آموزشی
            const fresh = seed();
            setData(fresh);
            await writeAllSections(fresh);
          }
        }
        // ⚠ حذف قابلیت «اسناد»: کلید ذخیره‌شدهٔ documents برای همیشه پاک می‌شود
        await removeKey(sectionKey('documents'));
        const tm = await loadJSON<ThemeMode>(THEME_KEY, 'system');
        setThemeModeState(tm);
        const fs = await loadJSON<FontScale>(FONT_KEY, 'normal');
        setFontScaleState(fs);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const update = useCallback((fn: (d: DataShape) => DataShape) => {
    setData((prev) => {
      const next = fn(prev);
      // فقط بخش‌هایی که واقعاً تغییر کرده‌اند نوشته می‌شوند
      writeChangedSections(prev, next);
      return next;
    });
  }, []);

  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    void saveJSON(THEME_KEY, m, 0);
  }, []);

  const setFontScale = useCallback((m: FontScale) => {
    setFontScaleState(m);
    void saveJSON(FONT_KEY, m, 0);
  }, []);

  const resetData = useCallback(() => {
    const fresh = seed();
    setData(fresh);
    writeAllSectionsNow(fresh);
  }, []);

  /** حذف داده‌های نمونه — تنظیمات، آواتار، تقویم و پروفایل معلم می‌مانند */
  const clearSampleData = useCallback(() => {
    const next = clearedSampleData(data);
    setData(next);
    writeAllSectionsNow(next);
  }, [data]);

  const clearSaveError = useCallback(() => setSaveError(null), []);

  // هنگام رفتن برنامه به پس‌زمینه، نوشتن‌های معلق فوراً انجام شوند (جلوگیری از گم‌شدن آخرین تغییر)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') void flushWrites();
    });
    return () => sub.remove();
  }, []);

  // ── پشتیبان خودکار روزانه ────────────────────────────────────────────────
  // ۱) یک‌بار پس از آماده‌شدن داده، اگر امروز نسخه‌ای گرفته نشده باشد (جبران روزهای غایب)
  // ۲) هر بار خروج از برنامه: پس‌زمینه‌شدن در گوشی، پنهان‌شدن/بستن زبانه در وب
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const run = () => {
      if (!alive) return;
      void runAutoBackup(dataRef.current).catch(() => undefined);
    };
    // جبران: اگر امروز هنوز نسخه‌ای نگرفته‌ایم
    const id = setTimeout(run, 4000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') run();
    });
    let onHide: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onHide = () => {
        if (document.visibilityState === 'hidden') run();
      };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onHide as any);
    }
    return () => {
      alive = false;
      clearTimeout(id);
      sub.remove();
      if (onHide && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide as any);
      }
    };
  }, [ready]);

  // سنجش دوره‌ای حجم داده (برای هشدار نزدیک‌شدن به سهمیه)
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const calc = async () => {
      const kb = await storageUsage();
      if (alive) setStorageKB(kb);
    };
    void calc();
    const id = setInterval(calc, 120000);
    return () => { alive = false; clearInterval(id); };
  }, [ready, data]);

  const effectiveDark = themeMode === 'system' ? sys === 'dark' : themeMode === 'dark';
  // هر آواتار تم رنگی خودش را دارد (آواتار سوم هر جنس = ظاهر فعلی برنامه)
  const theme = useMemo(
    () => themeForAvatar(data.profile.avatarId, data.profile.gender, effectiveDark),
    [data.profile.avatarId, data.profile.gender, effectiveDark],
  );

  const value = useMemo<StoreCtx>(
    () => ({ theme, themeMode, setThemeMode, data, ready, update, resetData, clearSampleData, saveError, clearSaveError, storageKB }),
    [theme, themeMode, setThemeMode, data, ready, update, resetData, clearSampleData, saveError, clearSaveError, storageKB],
  );

  return (
    <Ctx.Provider value={value}>
      <ThemeCtx.Provider value={theme}>
        <FontScaleSetterCtx.Provider value={setFontScale}>
          <FontScaleModeCtx.Provider value={fontScale}>
            <FontScaleCtx.Provider value={FONT_SCALES[fontScale]}>{children}</FontScaleCtx.Provider>
          </FontScaleModeCtx.Provider>
        </FontScaleSetterCtx.Provider>
      </ThemeCtx.Provider>
    </Ctx.Provider>
  );
}

/** فقط تم — بدون اشتراک در تغییر داده (کارآمدتر برای اجزای ظاهری) */
export function useThemeValue(): Theme {
  const t = useContext(ThemeCtx);
  if (!t) throw new Error('useThemeValue must be inside StoreProvider');
  return t;
}

export function useStore(): StoreCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be inside StoreProvider');
  return c;
}
