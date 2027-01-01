import React, { useMemo, useState, useEffect } from 'react';
import { View, Pressable, Modal, ScrollView } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, useTheme } from './ui';
import { useEscapeToClose } from './kit/hooks';
import { toFa, toGregorian, jalaliWeekDay, jMonthLength, jMonths, jWeekShort, jalaliKey, todayJalali, parseKey, todayKeyJ } from '../lib/persian';
import { clampJalaliYear, jalaliYearOptions, JALALI_YEAR_MIN, JALALI_YEAR_MAX } from '../lib/domain/dateKey';
import { inkOn } from '../lib/theme';

/**
 * انتخابگر تاریخ شمسی — نمایش ماهانه با هفتهٔ شروع‌شده از شنبه.
 * مقدار ورودی/خروجی: کلید تاریخ شمسی به شکل 1405-09-19
 *
 * نسخهٔ ۱٫۰٫۱۲: روی نام ماه و عدد سال هم می‌توان لمس کرد تا
 * ماه (۱۲ ماه) یا سال (۱۳۳۰ تا ۱۴۳۳) را مستقیم انتخاب کرد.
 */
export function DatePickerJalali({ visible, value, onClose, onPick, title = 'انتخاب تاریخ' }: {
  visible: boolean;
  value: string;
  onClose: () => void;
  onPick: (key: string) => void;
  title?: string;
}) {
  const theme = useTheme();
  const [ty, tm] = useMemo(() => {
    try {
      const [y, m] = parseKey(value || todayKeyJ());
      return [y, m];
    } catch {
      const [y, m] = todayJalali();
      return [y, m];
    }
  }, [value]);
  const [view, setView] = useState<{ y: number; m: number }>({ y: ty, m: tm });
  /** کدام صفحه باز است: روزها، ماه‌ها یا سال‌ها */
  const [panel, setPanel] = useState<'days' | 'months' | 'years'>('days');

  // هر بار باز شدن، از ماهِ تاریخ فعلی شروع می‌کند و روی روزها می‌ایستد
  useEffect(() => {
    if (!visible) return;
    setView({ y: ty, m: tm });
    setPanel('days');
  }, [visible, ty, tm]);

  const len = jMonthLength(view.y, view.m);
  const [gy, gm, gd] = toGregorian(view.y, view.m, 1);
  const offset = jalaliWeekDay(gy, gm, gd); // ۰ = شنبه
  const todayKey = todayKeyJ();

  const prev = () => setView((v) => (v.m === 1 ? { y: clampJalaliYear(v.y - 1), m: 12 } : { y: v.y, m: v.m - 1 }));
  const next = () => setView((v) => (v.m === 12 ? { y: clampJalaliYear(v.y + 1), m: 1 } : { y: v.y, m: v.m + 1 }));

  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: len }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const years = useMemo(() => jalaliYearOptions(), []);
  /** سال انتخاب‌شده را در فهرست عمودی وسط کادر می‌آورد */
  const yearScrollRef = React.useRef<ScrollView | null>(null);

  // کار ۶۶ — بسته‌شدن با Escape
  useEscapeToClose(visible, onClose);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 }} onPress={onClose}>
        <Pressable style={{ backgroundColor: theme.bg, borderRadius: 20, overflow: 'hidden', width: '100%', maxWidth: 420, alignSelf: 'center' }} onPress={() => {}}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <T weight="800" size={15}>{title}</T>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="بستن تقویم" style={{ width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
                  </View>
            </Pressable>
          </View>

          {/* سرصفحه: ماه و سال هر کدام قابل لمس برای انتخاب مستقیم */}
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 }}>
            <Pressable onPress={prev} hitSlop={10} accessibilityRole="button" accessibilityLabel="ماه قبل" style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
            </Pressable>

            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => setPanel((p) => (p === 'months' ? 'days' : 'months'))}
                accessibilityRole="button"
                accessibilityLabel="انتخاب ماه"
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: panel === 'months' ? theme.primarySoft : 'transparent', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}
              >
                <T weight="800" size={14} color={panel === 'months' ? theme.primary : theme.text}>{jMonths[view.m - 1]}</T>
                <Ionicons name="chevron-down" size={13} color={panel === 'months' ? theme.primary : theme.muted} />
              </Pressable>
              <Pressable
                onPress={() => setPanel((p) => (p === 'years' ? 'days' : 'years'))}
                accessibilityRole="button"
                accessibilityLabel="انتخاب سال"
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: panel === 'years' ? theme.primarySoft : 'transparent', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}
              >
                <T weight="800" size={14} color={panel === 'years' ? theme.primary : theme.text}>{toFa(view.y)}</T>
                <Ionicons name="chevron-down" size={13} color={panel === 'years' ? theme.primary : theme.muted} />
              </Pressable>
            </View>

            <Pressable onPress={next} hitSlop={10} accessibilityRole="button" accessibilityLabel="ماه بعد" style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-back" size={18} color={theme.subtext} />
            </Pressable>
          </View>

          {panel === 'years' ? (
            /* ---------- انتخاب سال: ۱۳۳۰ تا ۱۴۳۳ ---------- */
            <View>
              <ScrollView
                ref={yearScrollRef}
                style={{ maxHeight: 268 }}
                contentContainerStyle={{ flexDirection: 'row-reverse', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 8 }}
                onContentSizeChange={() => {
                  // سال انتخاب‌شده را نزدیک وسط کادر می‌آورد (هر ردیف ≈ ۴۴ پیکسل)
                  const idx = Math.max(0, years.indexOf(view.y));
                  const offset = Math.floor(idx / 4) * 44 - 88;
                  yearScrollRef.current?.scrollTo({ y: Math.max(0, offset), animated: false });
                }}
              >
                {years.map((y) => {
                  const isSel = y === view.y;
                  return (
                    <Pressable
                      key={y}
                      onPress={() => { setView((v) => ({ ...v, y })); setPanel('days'); }}
                      accessibilityRole="button"
                      accessibilityLabel={`سال ${y}`}
                      style={{ width: '25%', paddingVertical: 4, alignItems: 'center' }}
                    >
                      <View style={{ width: '100%', paddingVertical: 8, borderRadius: 12, alignItems: 'center', backgroundColor: isSel ? theme.primary : theme.cardAlt, borderWidth: 1, borderColor: isSel ? theme.primary : theme.border }}>
                        <T size={13} weight={isSel ? '800' : '600'} color={isSel ? inkOn(theme.primary, theme) : theme.text}>{toFa(y)}</T>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <T size={11.5} color={theme.muted} style={{ textAlign: 'center', paddingBottom: 8 }}>
                سال را انتخاب کنید ({toFa(JALALI_YEAR_MIN)} تا {toFa(JALALI_YEAR_MAX)})
              </T>
            </View>
          ) : panel === 'months' ? (
            /* ---------- انتخاب ماه: ۱۲ ماه شمسی ---------- */
            <View>
              <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 8 }}>
                {jMonths.map((name, i) => {
                  const isSel = i + 1 === view.m;
                  return (
                    <Pressable
                      key={name}
                      onPress={() => { setView((v) => ({ ...v, m: i + 1 })); setPanel('days'); }}
                      accessibilityRole="button"
                      accessibilityLabel={`ماه ${name}`}
                      style={{ width: '25%', paddingVertical: 4, alignItems: 'center' }}
                    >
                      <View style={{ width: '100%', paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: isSel ? theme.primary : theme.cardAlt, borderWidth: 1, borderColor: isSel ? theme.primary : theme.border }}>
                        <T size={12.5} weight={isSel ? '800' : '600'} color={isSel ? inkOn(theme.primary, theme) : theme.text}>{name}</T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <T size={11.5} color={theme.muted} style={{ textAlign: 'center', paddingBottom: 8 }}>ماه را انتخاب کنید</T>
            </View>
          ) : (
            /* ---------- روزها ---------- */
            <>
              <View style={{ flexDirection: 'row-reverse', paddingHorizontal: 8 }}>
                {jWeekShort.map((d, i) => (
                  <View key={i} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 8 }}>
                    <T size={11.5} weight="700" color={theme.muted}>{d}</T>
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 8 }}>
                {cells.map((d, i) => {
                  if (d === null) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 40 }} />;
                  const key = jalaliKey(view.y, view.m, d);
                  const isSel = key === value;
                  const isToday = key === todayKey;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => { onPick(key); onClose(); }}
                      accessibilityRole="button"
                      accessibilityLabel={`روز ${d}`}
                      style={{ width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <View style={{
                        width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: isSel ? theme.primary : isToday ? theme.primarySoft : 'transparent',
                        borderWidth: isToday && !isSel ? 1 : 0, borderColor: theme.primary + '55',
                      }}>
                        <T size={13} weight={isSel || isToday ? '800' : '500'} color={isSel ? inkOn(theme.primary, theme) : isToday ? theme.primary : theme.text}>{toFa(d)}</T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
                <Pressable onPress={() => { onPick(todayKeyJ()); onClose(); }} style={{ backgroundColor: theme.primarySoft, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
                  <T size={12} weight="700" color={theme.primary}>امروز</T>
                </Pressable>
              </ScrollView>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
