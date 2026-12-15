/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, Sheet, Field, Button, EmptyState, useTheme, useLayout, IconCircle, Pill } from '../components/ui';
import { SchedulePoster } from '../components/SchedulePoster';
import { useStore, uid } from '../lib/store';
import { toFa } from '../lib/persian';
import { buildPosterData, buildPosterText, WEEK_DAYS } from '../lib/schedulePoster';
import { exportSchedulePdf, exportSchedulePng, ExportMode } from '../lib/scheduleExport';
import { shareText } from '../lib/share';
import {
  MAX_PERIOD_COUNT, MIN_PERIOD_COUNT,
  periodLabel, periodCountFor, setPeriodCount,
  scheduleCell, upsertScheduleCell, clearScheduleCell, classScheduleStats,
} from '../lib/domain/schedule';

/** روزهای برنامهٔ کلاسی: شنبه تا چهارشنبه (پنجشنبه در جدول نمایش داده نمی‌شود) */
const DAYS = WEEK_DAYS.slice(0, 5);
/** اندازه‌های جدول هفتگی — عرض ستون‌ها بر اساس فضای موجود محاسبه می‌شود */
const ROW_H = 54;
const HEAD_H = 38;
const DAY_W = 60;
const COL_GAP = 4;

/**
 * «برنامه کلاسی» — دو نمای پیوسته:
 *  ۱) فهرست کلاس‌ها (مثل بخش دانش‌آموزان) — هر کلاس یک کارت
 *  ۲) جدول هفتگی همان کلاس: ردیف = روزهای هفته، ستون = زنگ‌ها
 * با لمس هر خانه، درس و نام معلم آن زنگ تعریف می‌شود.
 * هم تمام‌صفحه (از «سایر امکانات») و هم جاسازی‌شده در «امور آموزشی» کار می‌کند.
 */
import { useTourTarget } from '../components/tour/registry';
export function Schedule({ embedded, onBack }: { embedded?: boolean; onBack?: () => void }) {
  const theme = useTheme();
  const tGrid = useTourTarget('schedule-grid');
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const { width: winW } = useWindowDimensions();
  const year = data.academicYear;

  /** کلاس باز‌شده؛ null یعنی فهرست کلاس‌ها */
  const [openClassId, setOpenClassId] = useState<string | null>(null);
  const cls = data.classes.find((c) => c.id === openClassId) || null;
  const periods = cls ? periodCountFor(data.schedulePeriods, cls.id) : 0;
  /** عرض هر ستون زنگ: طوری که همهٔ زنگ‌ها بدون اسکرول در عرض صفحه جا شوند */
  const tableW = Math.min(winW, contentWidth) - 32 - 20 - DAY_W;
  const colW = Math.max(38, Math.floor((tableW - Math.max(0, periods - 1) * COL_GAP) / Math.max(1, periods)));

  /** شیت خانهٔ جدول */
  const [cellOpen, setCellOpen] = useState(false);
  const [cellDay, setCellDay] = useState(0);
  const [cellPeriod, setCellPeriod] = useState(1);
  const [subject, setSubject] = useState('');
  const [teacherName, setTeacherName] = useState('');

  /** شیت تعداد زنگ‌ها */
  const [periodsOpen, setPeriodsOpen] = useState(false);
  const [periodsDraft, setPeriodsDraft] = useState(4);

  /** خروجی و اشتراک‌گذاری */
  const [exportOpen, setExportOpen] = useState(false);
  const [range, setRange] = useState<'week' | 'day'>('week');
  const [day, setDay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const posterRef = useRef<any>(null);


  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3200); };

  const posterArgs = useMemo(() => ({
    schedule: data.schedule,
    year,
    school: data.profile.school,
    teacherName: data.profile.teacherName,
    onlyClass: cls ? { classId: cls.id, className: cls.name } : undefined,
  }), [data.schedule, year, data.profile.school, data.profile.teacherName, cls]);

  const dayPoster = useMemo(() => buildPosterData({ ...posterArgs, onlyDay: day }), [posterArgs, day]);
  const weekPoster = useMemo(() => buildPosterData(posterArgs), [posterArgs]);
  const fileNameBase = `moallemyar-barname-${year}-${cls ? cls.name.replace(/\s/g, '-') : 'all'}-${DAYS[day] || ''}`;

  const runExport = async (kind: 'pdf' | 'png' | 'text', mode: ExportMode = 'save') => {
    if (busy) return;
    setBusy(true);
    const payload = range === 'week' ? weekPoster : dayPoster;
    try {
      if (kind === 'text') {
        const r = await shareText('برنامه کلاسی', buildPosterText(dayPoster));
        flash(r === 'copied' ? 'متن برنامه کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'failed' ? 'اشتراک‌گذاری متن ممکن نشد.' : 'متن برنامه آمادهٔ اشتراک‌گذاری شد.');
      } else if (kind === 'png') {
        const r = await exportSchedulePng(payload, `${fileNameBase}.png`, posterRef.current, mode);
        flash(r === 'shared' ? 'تصویر برنامه به اشتراک گذاشته شد.' : r === 'saved' ? 'تصویر برنامه در دستگاه ذخیره شد.' : 'ساخت تصویر ممکن نشد.');
      } else {
        const r = await exportSchedulePdf(payload, mode);
        flash(
          r === 'shared' ? 'PDF برنامه به اشتراک گذاشته شد.'
            : r === 'printed' ? 'پنجرهٔ چاپ باز شد؛ گزینهٔ «Save as PDF» را بزنید.'
              : r === 'saved' ? 'فایل PDF در دستگاه ذخیره شد.'
                : 'ساخت PDF ممکن نشد.',
        );
      }
      setExportOpen(false);
    } finally {
      setBusy(false);
    }
  };

  /** باز کردن شیت یک خانه از جدول */
  const openCell = (d: number, p: number) => {
    if (!cls) return;
    const it = scheduleCell(data.schedule, { classId: cls.id, className: cls.name, day: d, period: p, year });
    setCellDay(d);
    setCellPeriod(p);
    setDay(d);
    setSubject(it?.subject || '');
    setTeacherName(it?.teacher || '');
    setCellOpen(true);
  };

  const saveCell = () => {
    if (!cls || !subject.trim()) return;
    update((s) => ({
      ...s,
      schedule: upsertScheduleCell(
        s.schedule,
        { classId: cls.id, className: cls.name, day: cellDay, period: cellPeriod, year },
        { subject: subject.trim(), teacher: teacherName.trim() },
        uid,
      ),
    }));
    setCellOpen(false);
    flash(`${DAYS[cellDay]} • ${periodLabel(cellPeriod)} ذخیره شد`);
  };

  const removeCell = () => {
    if (!cls) return;
    update((s) => ({
      ...s,
      schedule: clearScheduleCell(s.schedule, { classId: cls.id, className: cls.name, day: cellDay, period: cellPeriod, year }),
    }));
    setCellOpen(false);
    flash('درس این زنگ پاک شد');
  };

  const applyPeriods = (n: number) => {
    if (!cls) return;
    update((s) => ({ ...s, schedulePeriods: setPeriodCount(s.schedulePeriods, cls.id, n) }));
    setPeriodsDraft(n);
  };

  const exportButton = (light?: boolean) => (
    <Pressable
      onPress={() => setExportOpen(true)}
      accessibilityLabel="اشتراک‌گذاری و ذخیرهٔ برنامه"
      style={
        light
          ? { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }
          : { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.border }
      }
    >
      <Ionicons name="share-social-outline" size={light ? 22 : 21} color={light ? '#fff' : theme.primary} />
    </Pressable>
  );

  /* ------------------------------ فهرست کلاس‌ها ------------------------------ */
  const classListView = (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + (embedded ? 110 : 40), alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
      <T size={12.5} color={theme.subtext} style={{ marginBottom: 10, lineHeight: 20 }}>
        کلاس را انتخاب کنید تا جدول هفتگی‌اش باز شود؛ با لمس هر خانه از جدول، درس و نام معلم آن زنگ را تعریف می‌کنید.
      </T>
      {data.classes.length === 0 ? (
        <EmptyState
          icon="school-outline"
          title="کلاسی تعریف نشده"
          subtitle="از «امور آموزشی → دانش‌آموزان» کلاس بسازید تا برنامهٔ کلاسی‌اش را بچینید"
        />
      ) : data.classes.map((c) => {
        const count = periodCountFor(data.schedulePeriods, c.id);
        const st = classScheduleStats(data.schedule, { classId: c.id, className: c.name }, year, count);
        return (
          <Card key={c.id} onPress={() => setOpenClassId(c.id)} style={{ marginBottom: 10 }}>
            <Row gap={12} style={{ alignItems: 'center' }}>
              <IconCircle name="school-outline" color={theme.primary} bg={theme.primarySoft} size={20} />
              <View style={{ flex: 1 }}>
                <T size={15.5} weight="700" numberOfLines={1}>{c.name}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 3 }}>
                  {toFa(c.students.length)} دانش‌آموز · {toFa(st.filled)} زنگ از {toFa(st.total)} تعریف شده
                </T>
              </View>
              {st.filled > 0 ? <Pill label={`${toFa(st.percent)}٪`} color={theme.primary} bg={theme.primarySoft} /> : null}
              <Ionicons name="chevron-back" size={19} color={theme.muted} />
            </Row>
          </Card>
        );
      })}
    </ScrollView>
  );

  /* ------------------------------ جدول هفتگی ------------------------------ */
  const gridView = cls && (
    <>
      {/* نوار بالای جدول: نام کلاس + تنظیم تعداد زنگ */}
      <View style={{ paddingHorizontal: 16, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Row style={{ alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
          <Pressable onPress={() => setOpenClassId(null)} accessibilityLabel="بازگشت به فهرست کلاس‌ها" style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, height: 40 }}>
            <Ionicons name="grid-outline" size={16} color={theme.primary} />
            <T size={12.5} weight="600" color={theme.subtext}>کلاس‌ها</T>
          </Pressable>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <Pressable
              onPress={() => { setPeriodsDraft(periods); setPeriodsOpen(true); }}
              accessibilityLabel="تنظیم تعداد زنگ‌های روز"
              style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, height: 40 }}
            >
              <Ionicons name="options-outline" size={16} color={theme.primary} />
              <T size={12.5} weight="600" color={theme.subtext}>تعداد زنگ‌ها: {toFa(periods)}</T>
            </Pressable>
          </Row>
        </Row>
        <Row style={{ alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T size={17} weight="800" face="body" numberOfLines={1}>{cls.name}</T>
          <T size={11.5} color={theme.muted}>شنبه تا چهارشنبه</T>
        </Row>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + (embedded ? 110 : 40), alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ padding: 10 }}>
          <View style={{ flexDirection: 'row-reverse' }}>
            {/* ستون راست: روزهای هفته */}
            <View style={{ width: DAY_W }}>
              <View style={{ height: HEAD_H, alignItems: 'center', justifyContent: 'center' }}>
                <T size={10.5} color={theme.muted} center>روز / زنگ</T>
              </View>
              {DAYS.map((d) => (
                <View key={d} style={{ height: ROW_H, marginTop: 4, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={12} weight="700" color={theme.subtext} center>{d}</T>
                </View>
              ))}
            </View>

            {/* ستون‌های زنگ‌ها — عرضشان طوری حساب می‌شود که همه در صفحه جا شوند */}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row-reverse' }}>
                {Array.from({ length: periods }, (_, i) => i + 1).map((p) => (
                  <View key={p} style={{ width: colW, marginHorizontal: COL_GAP / 2 }}>
                    <View style={{ height: HEAD_H, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft, borderRadius: 10, paddingHorizontal: 1 }}>
                      {/* اگر ستون باریک شود، «زنگ» در خط اول و شمارهٔ زنگ در خط دوم نمایش داده می‌شود */}
                      {colW >= 52 ? (
                        <T size={11} weight="700" color={theme.primary} center numberOfLines={1}>{periodLabel(p)}</T>
                      ) : (
                        <>
                          <T size={7.5} weight="600" color={theme.primary} center>زنگ</T>
                          <T size={10.5} weight="700" color={theme.primary} center face="body" numberOfLines={1}>{toFa(p)}</T>
                        </>
                      )}
                    </View>
                    {DAYS.map((dName, d) => {
                      const it = scheduleCell(data.schedule, { classId: cls.id, className: cls.name, day: d, period: p, year });
                      return (
                        <Pressable
                          key={dName}
                          onPress={() => openCell(d, p)}
                          accessibilityLabel={`${dName} ${periodLabel(p)}`}
                          style={{
                            height: ROW_H, marginTop: 4, borderRadius: 10, paddingHorizontal: 3, paddingVertical: 4,
                            justifyContent: 'center', alignItems: 'center',
                            backgroundColor: it ? theme.primarySoft : theme.card,
                            borderWidth: 1,
                            borderStyle: it ? 'solid' : 'dashed',
                            borderColor: it ? theme.primary : theme.border,
                          }}
                        >
                          {it ? (
                            <>
                              <T
                                size={colW >= 52 ? 11.5 : colW >= 46 ? 10.5 : 8.5}
                                weight="700"
                                numberOfLines={1}
                                color={theme.text}
                                center
                              >
                                {it.subject}
                              </T>
                              {it.teacher && colW >= 46 ? (
                                <T size={8.5} color={theme.subtext} numberOfLines={1} center style={{ marginTop: 1 }}>{it.teacher}</T>
                              ) : null}
                            </>
                          ) : (
                            <Ionicons name="add" size={16} color={theme.muted} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </View>
        </Card>
        <T size={11.5} color={theme.muted} style={{ marginTop: 10, lineHeight: 19 }}>
          هر خانه را لمس کنید تا نام درس و نام معلم آن زنگ را بنویسید. تعداد زنگ‌های روز را از دکمهٔ بالای جدول («۴ زنگ») تغییر دهید.
        </T>
      </ScrollView>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && (
        <Header
          title="برنامهٔ کلاس‌های مدرسه"
          subtitle={cls ? `نمای مدیر • ${cls.name} — سال ${toFa(year)}` : `نمای مدیر • سال تحصیلی ${toFa(year)}`}
          onBack={cls ? () => setOpenClassId(null) : onBack}
          right={exportButton(true)}
        />
      )}
      {embedded && (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, alignSelf: 'center', width: '100%', maxWidth: contentWidth, alignItems: 'flex-start' }}>
          {exportButton(false)}
        </View>
      )}
      <View ref={tGrid as any} collapsable={false}>{cls ? gridView : classListView}</View>

      {/* پیام کوتاه نتیجه */}
      {msg ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 74, alignItems: 'center' }} pointerEvents="none">
          <View style={{ backgroundColor: theme.dark ? theme.card : '#1B2559', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 }}>
            <T size={12.5} weight={'600'} color="#fff" center>{msg}</T>
          </View>
        </View>
      ) : null}

      {/* شیت خانهٔ جدول — درس و نام معلم */}
      <Sheet
        visible={cellOpen}
        onClose={() => setCellOpen(false)}
        title={`${DAYS[cellDay]} — ${periodLabel(cellPeriod)}`}
      >
          <>
            <T size={12} color={theme.muted} style={{ marginBottom: 10 }}>
              کلاس {cls?.name}
            </T>
            <Field label="نام درس" value={subject} onChangeText={setSubject} placeholder="مثلاً ریاضی" />

            <Field label="نام معلم (اختیاری)" value={teacherName} onChangeText={setTeacherName} placeholder={data.profile.teacherName || 'نام معلم'} />

            <Button label="ذخیره" icon="save-outline" onPress={saveCell} />
            {scheduleCell(data.schedule, { classId: cls?.id, className: cls?.name, day: cellDay, period: cellPeriod, year }) ? (
              <Button label="حذف درس این زنگ" icon="trash-outline" variant="soft" onPress={removeCell} style={{ marginTop: 8 }} />
            ) : null}
          </>
      </Sheet>

      {/* شیت تعداد زنگ‌های روز */}
      <Sheet visible={periodsOpen} onClose={() => setPeriodsOpen(false)} title="تعداد زنگ‌های روز">
        <T size={12.5} color={theme.subtext} style={{ marginBottom: 12, lineHeight: 20 }}>
          برای کلاس {cls?.name}؛ پیش‌فرض ۴ زنگ است و می‌توانید تا {toFa(MAX_PERIOD_COUNT)} زنگ اضافه کنید.
        </T>
        <Row style={{ alignItems: 'center', justifyContent: 'center', gap: 16, marginVertical: 6 }}>
          <Pressable
            onPress={() => applyPeriods(Math.max(MIN_PERIOD_COUNT, periodsDraft - 1))}
            accessibilityLabel="کاهش تعداد زنگ"
            style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}
          >
            <Ionicons name="remove" size={24} color={theme.primary} />
          </Pressable>
          <View style={{ minWidth: 84, alignItems: 'center' }}>
            <T size={30} weight="800" face="body" color={theme.primary}>{toFa(periodsDraft)}</T>
            <T size={11} color={theme.muted}>زنگ در روز</T>
          </View>
          <Pressable
            onPress={() => applyPeriods(Math.min(MAX_PERIOD_COUNT, periodsDraft + 1))}
            accessibilityLabel="افزایش تعداد زنگ"
            style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}
          >
            <Ionicons name="add" size={24} color={theme.primary} />
          </Pressable>
        </Row>
        <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
          {Array.from({ length: MAX_PERIOD_COUNT }, (_, i) => i + 1).map((n) => (
            <Pressable
              key={n}
              onPress={() => applyPeriods(n)}
              accessibilityLabel={`${toFa(n)} زنگ`}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: n === periodsDraft ? theme.primary : theme.card, borderWidth: 1, borderColor: n === periodsDraft ? theme.primary : theme.border }}
            >
              <T size={12.5} weight="600" color={n === periodsDraft ? '#fff' : theme.subtext}>{toFa(n)}</T>
            </Pressable>
          ))}
        </Row>
        <Button label="بستن" onPress={() => setPeriodsOpen(false)} style={{ marginTop: 14 }} />
      </Sheet>

      {/* شیت خروجی و اشتراک‌گذاری */}
      <Sheet visible={exportOpen} onClose={() => setExportOpen(false)} title="اشتراک‌گذاری و ذخیره">
        {cls ? <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>برنامهٔ کلاس {cls.name}</T> : null}
        <T size={13} weight={'600'} color={theme.subtext} style={{ marginBottom: 6 }}>کدام بازه؟</T>
        <Row style={{ marginBottom: 10 }}>
          {[{ k: 'week', l: 'کل هفته (شنبه تا چهارشنبه)' }, { k: 'day', l: 'یک روز' }].map((o) => (
            <Pressable
              key={o.k}
              onPress={() => setRange(o.k as 'week' | 'day')}
              style={{ flex: 1, marginHorizontal: 3, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: range === o.k ? theme.primary : theme.card, borderWidth: 1, borderColor: range === o.k ? theme.primary : theme.border }}
            >
              <T size={12} weight="600" color={range === o.k ? '#fff' : theme.subtext} center>{o.l}</T>
            </Pressable>
          ))}
        </Row>
        {range === 'day' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row-reverse', gap: 8 }}>
            {DAYS.map((d, i) => (
              <Pressable
                key={d}
                onPress={() => setDay(i)}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: day === i ? theme.primary : theme.card, borderWidth: 1, borderColor: day === i ? theme.primary : theme.border }}
              >
                <T size={12.5} weight="600" color={day === i ? '#fff' : theme.subtext}>{d}</T>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <T size={13} weight="800" face="body" color={theme.text} style={{ marginTop: 4, marginBottom: 6 }}>ذخیره در دستگاه</T>
        <LeafRow icon="document-text-outline" color="#DC2626" title="ذخیرهٔ PDF" subtitle="فایل PDF در پوشهٔ انتخابی ذخیره می‌شود" onPress={() => runExport('pdf', 'save')} />
        <LeafRow icon="image-outline" color="#2563EB" title="ذخیرهٔ تصویر PNG" subtitle="عکس برنامه در گالری/پوشهٔ دستگاه" onPress={() => runExport('png', 'save')} />

        <T size={13} weight="800" face="body" color={theme.text} style={{ marginTop: 14, marginBottom: 6 }}>اشتراک‌گذاری</T>
        <LeafRow icon="share-social-outline" color="#7C3AED" title="ارسال PDF در پیام‌رسان‌ها" subtitle="واتساپ، تلگرام، ایتا، بله، شاد و…" onPress={() => runExport('pdf', 'share')} />
        <LeafRow icon="share-outline" color="#0E9F6E" title="ارسال تصویر PNG" subtitle="ارسال عکس برنامه در شبکه‌های اجتماعی" onPress={() => runExport('png', 'share')} />
        <LeafRow icon="chatbubble-ellipses-outline" color="#0891B2" title="ارسال متن برنامه" subtitle="متن فارسی برنامه" onPress={() => runExport('text')} />

        {busy ? <T size={12} color={theme.muted} center style={{ marginTop: 12 }}>در حال ساخت خروجی…</T> : null}
        {Platform.OS === 'web' ? (
          <T size={11.5} color={theme.muted} style={{ marginTop: 12, lineHeight: 18 }}>
            در نسخهٔ وب، ذخیرهٔ PDF از پنجرهٔ چاپ مرورگر انجام می‌شود؛ در آن پنجره «Save as PDF» را انتخاب کنید. ذخیرهٔ تصویر PNG مستقیم دانلود می‌شود.
          </T>
        ) : null}
      </Sheet>

      {/* پوستر پنهان برای گرفتن PNG در نسخهٔ بومی */}
      {Platform.OS !== 'web' ? (
        <View style={{ position: 'absolute', left: 0, top: 0, opacity: 1, transform: [{ translateX: -4000 }] }} pointerEvents="none">
          <SchedulePoster ref={posterRef} data={range === 'week' ? weekPoster : dayPoster} width={1080} />
        </View>
      ) : null}
    </View>
  );
}

/** یک ردیف سادهٔ فهرستی با آیکون رنگی (بدون وابستگی به ListRow برای کنترل ارتفاع) */
function LeafRow({ icon, color, title, subtitle, onPress }: { icon: any; color: string; title: string; subtitle?: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
      <IconCircle name={icon} color={color} bg={theme.primarySoft} size={17} />
      <View style={{ flex: 1 }}>
        <T size={13.5} weight="600">{title}</T>
        {subtitle ? <T size={11} color={theme.muted} style={{ marginTop: 2 }}>{subtitle}</T> : null}
      </View>
      <Ionicons name="chevron-back" size={17} color={theme.muted} />
    </Pressable>
  );
}
