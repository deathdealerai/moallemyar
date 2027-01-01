/**
 * راهنمای تصویری اولین اجرا.
 *
 * • گام‌به‌گام بخش‌های اصلی را با «نورافکن» روی همان عنصر نشان می‌دهد.
 * • دکمه‌ها: «بعدی»، «قبلی»، «بستن آموزش» و «دیگر نشان نده» (مانند درخواست کاربر).
 * • پایان یا بستن آموزش ⇒ پیشنهاد حذف داده‌های نمونه.
 * • اگر عنصری پیدا نشد، کارت وسط صفحه می‌آید تا آموزش هرگز قطع نشود.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '../lib/icons';
import { useTheme } from './kit/hooks';
import { T } from './kit/typography';
import { toFa } from '../lib/persian';
import { TOUR_STEPS, TourNav, TourStep } from '../lib/tour';
import { measureTourTarget, TourRect } from './tour/registry';

type Props = {
  visible: boolean;
  /** مجموعهٔ گام‌ها؛ پیش‌فرض آموزش کامل اولین اجرا */
  steps?: TourStep[];
  /** عنوان کوتاه مجموعه (مثلاً «آموزش بخش ابزارهای آموزشی») */
  label?: string;
  onNavigate: (nav?: TourNav) => void;
  /** بستن: done=true یعنی دیگر خودکار نشان داده نشود */
  onClose: (opts: { permanent: boolean; finished: boolean }) => void;
};

export function Onboarding({ visible, steps, label, onNavigate, onClose }: Props) {
  const STEPS = steps && steps.length ? steps : TOUR_STEPS;
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<TourRect | null>(null);
  const [cardH, setCardH] = useState(360);
  const [portalKey, setPortalKey] = useState(0);

  const step = STEPS[Math.min(i, STEPS.length - 1)];
  const isLast = i >= STEPS.length - 1;
  const isFirst = i === 0;

  useEffect(() => {
    if (visible) {
      setI(0);
      setRect(null);
    }
  }, [visible, steps]);

  // رفتن به مقصد گام و اندازه‌گیری هدف برای نورافکن.
  // اندازه‌گیری با تلاش مجدد انجام می‌شود تا صفحه/تب مقصد کامل سوار شود؛
  // و وقتی منوی کشویی برای گام باز می‌شود، مودال راهنما دوباره سوار می‌شود
  // تا در وب روی منو بیفتد (نه زیر آن).
  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    let timer: any = null;
    setRect(null);
    onNavigate(step.nav);
    if (step.nav?.menu) {
      timer = setTimeout(() => { if (alive) setPortalKey((k) => k + 1); }, 600);
    }
    if (!step.target) {
      return () => { alive = false; clearTimeout(timer); };
    }
    const target = step.target;
    let tries = 0;
    const attempt = async () => {
      if (!alive) return;
      const r = await measureTourTarget(target);
      if (!alive) return;
      if (r) {
        setRect(r);
        // اندازه‌گیری تأییدی پس از آنکه انیمیشن/اسکرول کامل نشست
        timer = setTimeout(async () => {
          if (!alive) return;
          const r2 = await measureTourTarget(target);
          if (alive) setRect(r2);
        }, 380);
        return;
      }
      tries += 1;
      if (tries < 14) timer = setTimeout(attempt, 200);
    };
    timer = setTimeout(attempt, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, i, step, onNavigate, steps]);

  const go = useCallback((delta: number) => {
    setI((v) => Math.min(STEPS.length - 1, Math.max(0, v + delta)));
  }, [STEPS]);

  const finish = useCallback((opts: { permanent: boolean; finished: boolean }) => onClose(opts), [onClose]);

  const pad = 8;
  const ring = useMemo(() => (rect ? { x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null), [rect]);

  // جای کارت: اگر هدف در نیمهٔ بالاست، کارت پایین می‌آید و برعکس؛
  // در هر حالت کارت داخل صفحه نگه داشته می‌شود تا دکمه‌ها همیشه در دسترس باشند.
  const cardStyle = useMemo(() => {
    const margin = 14;
    const maxW = Math.min(width - margin * 2, 460);
    const gap = 14;
    const topPad = 12;
    const left = (width - maxW) / 2;
    const clampTop = (t: number) => Math.min(Math.max(topPad, t), Math.max(topPad, height - cardH - topPad));
    if (!ring) {
      return { position: 'absolute' as const, left, top: clampTop(height - cardH - Math.max(24, height * 0.08)), width: maxW };
    }
    const spaceBelow = height - (ring.y + ring.height);
    const spaceAbove = ring.y;
    const fitsBelow = spaceBelow >= cardH + gap + topPad;
    const fitsAbove = spaceAbove >= cardH + gap + topPad;
    if (fitsBelow || !fitsAbove) {
      return { position: 'absolute' as const, left, top: clampTop(ring.y + ring.height + gap), width: maxW };
    }
    return { position: 'absolute' as const, left, top: clampTop(ring.y - gap - cardH), width: maxW };
  }, [ring, width, height, cardH]);

  if (!visible) return null;

  const dim = 'rgba(14,12,26,0.78)';

  return (
    <Modal key={portalKey} visible transparent animationType="fade" onRequestClose={() => finish({ permanent: false, finished: false })} accessibilityLabel="آشنایی با معلم‌یار">
      <View style={{ flex: 1 }}>
        {/* تیرگی با حفرهٔ نورافکن (چهار نوار) */}
        {ring ? (
          <>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(0, ring.y), backgroundColor: dim }} />
            <View style={{ position: 'absolute', left: 0, right: 0, top: ring.y + ring.height, bottom: 0, backgroundColor: dim }} />
            <View style={{ position: 'absolute', left: 0, width: Math.max(0, ring.x), top: ring.y, height: ring.height, backgroundColor: dim }} />
            <View style={{ position: 'absolute', left: ring.x + ring.width, right: 0, top: ring.y, height: ring.height, backgroundColor: dim }} />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute', left: ring.x, top: ring.y, width: ring.width, height: ring.height,
                borderRadius: 20, borderWidth: 2.5, borderColor: theme.accent,
                shadowColor: theme.accent, shadowOpacity: 0.75, shadowRadius: 16, shadowOffset: { width: 0, height: 0 },
              }}
            />
          </>
        ) : (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: dim }} />
        )}

        {/* کارت آموزش */}
        <View style={cardStyle} onLayout={(e) => { const h = e.nativeEvent.layout.height; if (h > 80 && Math.abs(h - cardH) > 6) setCardH(h); }}>
          <View
            style={{
              backgroundColor: theme.dark ? '#221D38' : '#FFFFFF',
              borderRadius: 24,
              padding: 16,
              borderWidth: 1,
              borderColor: theme.border,
              shadowColor: '#000',
              shadowOpacity: 0.35,
              shadowRadius: 22,
              shadowOffset: { width: 0, height: 12 },
              elevation: 20,
            }}
          >
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <View style={{ width: 42, height: 42, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={step.icon as any} size={22} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={15} weight="800" numberOfLines={2}>{step.title}</T>
                <T size={10.5} color={theme.muted} style={{ marginTop: 4 }}>{label ? `${label} · ` : ''}گام {toFa(i + 1)} از {toFa(STEPS.length)}</T>
              </View>
              <Pressable onPress={() => finish({ permanent: false, finished: false })} hitSlop={10} accessibilityRole="button" accessibilityLabel="بستن پنجرهٔ آموزش" style={{ width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={17} color={theme.subtext} />
                    </View>
            </Pressable>
            </View>

            {/* نوار پیشرفت */}
            <View style={{ height: 4, borderRadius: 4, backgroundColor: theme.cardAlt, overflow: 'hidden', marginBottom: 12, flexDirection: 'row-reverse' }}>
              <View style={{ width: `${((i + 1) / STEPS.length) * 100}%`, height: 4, backgroundColor: theme.accent }} />
            </View>

            <ScrollView style={{ maxHeight: 150 }} showsVerticalScrollIndicator={false}>
              <T size={12.5} color={theme.subtext} style={{ lineHeight: 22 }}>{step.body}</T>
              {step.hint ? (
                <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, marginTop: 8 }}>
                  <Ionicons name="bulb-outline" size={13} color={theme.warning} style={{ marginTop: 4 }} />
                  <T size={11} color={theme.muted} style={{ flex: 1, lineHeight: 19 }}>{step.hint}</T>
                </View>
              ) : null}
            </ScrollView>

            {/* دکمه‌ها */}
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 16 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isLast ? 'پایان آموزش' : 'گام بعدی'}
                onPress={() => { if (isLast) finish({ permanent: false, finished: true }); else go(1); }}
                style={({ pressed }) => ({ flex: 1, backgroundColor: pressed ? theme.primaryDeep : theme.primary, borderRadius: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row-reverse', gap: 8 })}
              >
                <T size={13} weight="800" color="#fff">{isLast ? 'پایان آموزش' : 'بعدی'}</T>
                <Ionicons name={isLast ? 'checkmark' : 'chevron-back'} size={15} color="#fff" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="گام قبلی"
                disabled={isFirst}
                onPress={() => go(-1)}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, backgroundColor: isFirst ? theme.cardAlt : (pressed ? theme.border : theme.cardAlt), opacity: isFirst ? 0.45 : 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4 })}
              >
                <Ionicons name="chevron-forward" size={14} color={theme.subtext} />
                <T size={12.5} weight="700" color={theme.subtext}>قبلی</T>
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="بستن آموزش" onPress={() => finish({ permanent: false, finished: false })} hitSlop={6} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
                <T size={11.5} weight="700" color={theme.subtext}>بستن آموزش</T>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="دیگر نشان نده" onPress={() => finish({ permanent: true, finished: false })} hitSlop={6} style={{ minHeight: 44, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 }}>
                <Ionicons name="eye-off-outline" size={13} color={theme.muted} />
                <T size={11.5} weight="700" color={theme.muted}>دیگر نشان نده</T>
              </Pressable>
            </View>

            {/* نقطه‌های گام */}
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 0, marginTop: 4 }}>
              {STEPS.map((s, idx) => (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityLabel={`گام ${toFa(idx + 1)} از ${toFa(STEPS.length)}`}
                  accessibilityState={{ selected: i === idx }}
                  onPress={() => setI(idx)}
                  style={{ minWidth: 32, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{ width: idx === i ? 16 : 5, height: 5, borderRadius: 4, backgroundColor: idx === i ? theme.primary : theme.border }} />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
