/**
 * معلم‌یار — میزکار روزانهٔ معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, StatTile, Pill, EmptyState, Sheet } from '../../components/ui';
import { useStore } from '../../lib/store';
import { contrastSafeColor, primaryGradient, inkOn } from '../../lib/theme';
import { toFa, todayKeyJ, todayJalali, jalaliWeekDay, shortDateLabel, weekDayNameOfKey } from '../../lib/persian';
import { pendingTasks, classSummaries } from '../../lib/domain/teacher';
import { teacherScheduleForDay } from '../../lib/domain/teacherSchedule';
import { quickActionRows } from '../../lib/domain/homeLayout';
import { useTourTarget } from '../../components/tour/registry';
import { dailyClinicSteps, todayPreparationPrompt } from '../../lib/dailyWorkflow';
import { ensureAlarmPermission, alarmsSupported } from '../../lib/alarms';
import { ensurePermission, notificationsSupported } from '../../lib/notify';

/** درخواست مجوز اعلان دستگاه (موبایل: اعلان بومی — وب: Notification API) */
async function askNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  try {
    if (alarmsSupported()) return await ensureAlarmPermission();
    if (notificationsSupported()) return (await ensurePermission()) ? 'granted' : 'denied';
    return 'unsupported';
  } catch {
    return 'unsupported';
  }
}

const KIND_ICON: Record<string, string> = {
  attendance: 'checkmark-done-outline', exam: 'document-text-outline', plan: 'flag-outline',
  homework: 'book-outline', meeting: 'people-outline', grade: 'stats-chart-outline', reminder: 'notifications-outline',
};
const KIND_LABEL: Record<string, string> = {
  attendance: 'حضور و غیاب', exam: 'آزمون', plan: 'کار در انتظار', homework: 'تکلیف', meeting: 'ملاقات',
  grade: 'دفتر نمره', reminder: 'پیگیری',
};

/** میان‌برهای «شروع سریع» — برچسب‌ها ثابت‌اند تا ترتیب/نمایش دلخواه معلم (homeQuick) پایدار بماند */
type QuickDef = { label: string; icon: string; screen?: string; tab?: number };
const QUICK_DEFS: QuickDef[] = [
  { label: 'حضور و غیاب', icon: 'checkmark-done-outline', screen: 'Attendance' },
  { label: 'برنامهٔ امروز', icon: 'calendar-outline', screen: 'TeacherSchedule' },
  { label: 'دستیار هوشمند', icon: 'sparkles-outline', tab: 3 },
  { label: 'کلاس‌های من', icon: 'school-outline', tab: 1 },
  { label: 'تکالیف', icon: 'book-outline', screen: 'Homework' },
  { label: 'دفتر نمرات', icon: 'stats-chart-outline', screen: 'GradeBook' },
  { label: 'کتابخانه آموزشی', icon: 'library-outline', screen: 'Library' },
  { label: 'پیام به اولیا', icon: 'chatbubbles-outline', screen: 'Sms' },
];
const QUICK_LABELS = QUICK_DEFS.map((d) => d.label);

const DAILY_NUDGES = [
  'یک بازخورد مثبت و مشخص، گاهی از یک نمره بیشتر در ذهن دانش‌آموز می‌ماند.',
  'برای شروع کلاس، یک پرسش کنجکاوی‌برانگیز طرح کن؛ بعد درس را به پاسخ آن پیوند بزن.',
  'امروز از یک دانش‌آموز کم‌حرف هم نظر بخواه؛ فرصت مشارکت را عادلانه پخش کن.',
  'پایان هر زنگ، از دانش‌آموزان بخواه نکتهٔ مهم درس را در یک جمله بگویند.',
  'یک کار کوچک را به دانش‌آموزان بسپار؛ مسئولیت‌پذیری با تمرین رشد می‌کند.',
  'اگر کلاس شلوغ شد، یک مکث کوتاه و دستور روشن معمولاً از بلندتر صحبت‌کردن مؤثرتر است.',
  'موفقیت هفته را هم ببین؛ فقط فهرست کارهای ناتمام را مرور نکن.',
];

/** خانهٔ معلم: برنامه، کارهای امروز و ابزارهای پرتکرار در یک میزکار روشن و خوش‌خوان */
export function TeacherHome({ navigate, goTab }: { navigate: (n: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const tStats = useTourTarget('home-stats');
  const tTasks = useTourTarget('home-tasks');
  const tClasses = useTourTarget('home-classes');
  const tQuick = useTourTarget('home-quick');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter, width } = useLayout();
  const { data } = useStore();
  const [quickEdit, setQuickEdit] = useState(false);
  const today = todayKeyJ();
  const [jy, jm, jd] = todayJalali();
  const dow = jalaliWeekDay(jy, jm, jd); // شنبه=۰
  const hour = new Date().getHours();

  const tasks = useMemo(() => pendingTasks(data, today), [data, today]);
  const summaries = useMemo(() => classSummaries(data, today), [data, today]);
  const todaySchedule = useMemo(() => {
    const cells = teacherScheduleForDay(data.teacherSchedule, dow, data.academicYear);
    return cells.flatMap((cell) => {
      const entries = cell.split
        ? [{ assignment: cell.first, part: 1 }, { assignment: cell.second, part: 2 }]
        : [{ assignment: cell.first, part: 0 }];
      return entries
        .filter(({ assignment }) => assignment && [assignment.className, assignment.subject].some((v) => String(v || '').trim()))
        .map(({ assignment, part }) => ({ id: `${cell.id}-${part || 1}`, period: cell.period, segment: part, split: cell.split, assignment: assignment! }));
    });
  }, [data.teacherSchedule, data.academicYear, dow]);
  const upcomingEvents = useMemo(
    () => (data.events || []).filter((e) => e.dateKey >= today).sort((a, b) => a.dateKey.localeCompare(b.dateKey)).slice(0, 4),
    [data.events, today],
  );
  const teacherName = data.profile?.teacherName?.trim() || '';
  const firstName = teacherName.split(/\s+/)[0] || 'همکار عزیز';
  const greeting = hour < 11 ? 'صبح بخیر' : hour < 17 ? 'روز بخیر' : 'عصر بخیر';
  const studentCount = summaries.reduce((sum, c) => sum + c.studentCount, 0);
  const dailyNudge = DAILY_NUDGES[(jy * 367 + jm * 31 + jd) % DAILY_NUDGES.length];
  const clinicSteps = useMemo(
    () => dailyClinicSteps(data, today, dow),
    [data, today, dow],
  );
  const clinicDoneCount = clinicSteps.filter((step) => step.done).length;
  const preparationPrompt = useMemo(() => todayPreparationPrompt(data, dow), [data, dow]);
  const firstTodayEntry = todaySchedule[0];
  const firstTodayClass = firstTodayEntry
    ? summaries.find((cls) => cls.name === firstTodayEntry.assignment.className)
    : undefined;
  const nextClinicStep = clinicSteps.find((step) => !step.done);
  const startToday = () => {
    if (!nextClinicStep) {
      navigate('Planner');
      return;
    }
    if (nextClinicStep.id === 'attendance') navigate('Attendance');
    else if (nextClinicStep.id === 'homework') navigate('Homework');
    else navigate('TeacherSchedule');
  };
  const startTodayLabel = !nextClinicStep
    ? 'برنامه‌ریزی فردا'
    : nextClinicStep.id === 'schedule' ? 'تکمیل برنامهٔ امروز' : 'شروع کارهای امروز';
  // جوهرِ دکمهٔ سفیدِ کارت قهرمان: در تم تیره «primaryDeep» روی سفید ۳٫۳:۱ می‌داد
  const heroInk = contrastSafeColor(theme.primaryDeep);

  const openTask = (kind: string) => {
    if (kind === 'attendance') navigate('Attendance');
    else if (kind === 'exam') navigate('Exams');
    else if (kind === 'homework') navigate('Homework');
    else if (kind === 'meeting') navigate('Meetings');
    else if (kind === 'plan') navigate('Planner');
    else if (kind === 'grade') navigate('GradeBook');
    else if (kind === 'reminder') navigate('Attendance');
    else goTab(1);
  };

  const quickMeta: Record<string, { detail: string; color: string }> = {
    'حضور و غیاب': { detail: 'ثبت وضعیت کلاس', color: theme.success },
    'برنامهٔ امروز': { detail: 'مدرسه‌ها و زنگ‌های من', color: theme.primary },
    'دستیار هوشمند': { detail: 'طرح درس و محتوای آموزشی', color: theme.accent },
    'کلاس‌های من': { detail: `${toFa(summaries.length)} کلاس • ${toFa(studentCount)} دانش‌آموز`, color: theme.warning },
    'تکالیف': { detail: 'پیگیری تمرین‌ها', color: theme.primary },
    'دفتر نمرات': { detail: 'عملکرد و ارزشیابی', color: theme.success },
    'کتابخانه آموزشی': { detail: 'منابع آمادهٔ تدریس', color: theme.accent },
    'پیام به اولیا': { detail: 'ارتباط محترمانه و سریع', color: theme.warning },
  };
  // ترتیب و نمایش دلخواه معلم (homeQuick)؛ تعریف‌نشده = همان پیش‌فرض
  const quickLabels = data.homeQuick === undefined ? QUICK_LABELS : data.homeQuick;
  const quick: (QuickDef & { detail: string; color: string })[] = [];
  for (const label of quickLabels) {
    const def = QUICK_DEFS.find((d) => d.label === label);
    const meta = quickMeta[label];
    if (def && meta) quick.push({ ...def, ...meta });
  }
  // موبایل باریک: یک ستونِ تمام‌عرض؛ متن هیچ‌وقت به‌خاطر آیکون فشرده یا زیر آن نمی‌رود.
  const quickRows = quickActionRows(quick, width);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={`${greeting}، ${firstName}`}
        subtitle={`${weekDayNameOfKey(today)} ${shortDateLabel(today)} ${toFa(jy)}`}
        right={
          <Pressable
            onPress={() => {
              // ژست کاربر همین‌جاست: مجوز اعلان دستگاه را می‌گیریم و بعد بخش اعلان‌های تنظیمات باز می‌شود
              void askNotificationPermission();
              navigate('Settings', { focus: 'notifications', at: Date.now() });
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="اعلان‌ها — اجازهٔ دستگاه و تنظیم یادآورها"
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 16, backgroundColor: '#FFFFFF18', borderWidth: 1, borderColor: '#FFFFFF28', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
          >
            <Ionicons name="notifications-outline" size={21} color="#FFFFFF" />
          </Pressable>
        }
        help=""
        helpLabel="راهنمای برنامه"
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* نوبت نخست امروز و اقدام بعدی معلم */}
        <LinearGradient
          colors={primaryGradient(theme)}
          start={{ x: 0.02, y: 0 }}
          end={{ x: 0.98, y: 1 }}
          style={{ borderRadius: 28, padding: 20, overflow: 'hidden' }}
        >
          <View pointerEvents="none" style={{ position: 'absolute', left: -45, top: -58, width: 170, height: 170, borderRadius: 28, backgroundColor: '#FFFFFF12' }} />
          <View pointerEvents="none" style={{ position: 'absolute', right: -44, bottom: -88, width: 200, height: 200, borderRadius: 999, backgroundColor: '#FFFFFF10' }} />
          <Row style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingLeft: 8 }}>
              <Pill label={firstTodayEntry ? 'اولین زنگ امروز' : 'برنامهٔ امروز'} color="#FFFFFF" bg="#FFFFFF24" />
              <T size={21} weight="800" color="#FFFFFF" style={{ marginTop: 12, lineHeight: 32 }} numberOfLines={2}>
                {firstTodayEntry
                  ? `${firstTodayEntry.assignment.subject || firstTodayEntry.assignment.className || 'کلاس امروز'}`
                  : 'برای امروز آماده شو'}
              </T>
              <T size={12.5} color="#FFFFFF" style={{ marginTop: 4, lineHeight: 21 }} numberOfLines={2}>
                {firstTodayEntry
                  ? [`زنگ ${toFa(firstTodayEntry.period)}`, firstTodayEntry.assignment.className ? `کلاس ${firstTodayEntry.assignment.className}` : '', firstTodayClass?.grade ? `پایهٔ ${firstTodayClass.grade}` : ''].filter(Boolean).join(' • ')
                  : 'اگر امروز کلاس داری، زنگ‌ها را در برنامهٔ هفتگی ثبت کن.'}
              </T>
            </View>
            <Pressable
              onPress={() => navigate('Calendar')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="باز کردن تقویم آموزشی"
              style={({ pressed }) => ({
                width: 52, height: 52, borderRadius: 20, backgroundColor: pressed ? '#FFFFFF33' : '#FFFFFF22',
                borderWidth: 1, borderColor: '#FFFFFF38', alignItems: 'center', justifyContent: 'center',
              })}
            >
              <Ionicons name={firstTodayEntry ? 'school-outline' : 'calendar-outline'} size={26} color="#FFF2C6" />
            </Pressable>
          </Row>
          <View style={{ flexDirection: width < 390 ? 'column' : 'row-reverse', gap: 8, marginTop: 16 }}>
            <Pressable
              onPress={startToday}
              accessibilityRole="button"
              accessibilityLabel={startTodayLabel}
              style={({ pressed }) => ({ flex: 1, minHeight: 44, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', justifyContent: 'center', gap: 8, alignItems: 'center', opacity: pressed ? 0.88 : 1 })}
            >
              <Ionicons name={nextClinicStep ? 'play' : 'calendar-outline'} size={15} color={heroInk} />
              {/* کار ۵۵: فلش انتهایی حذف شد — با مقیاس تایپ تازه، برچسب در ۴۱۲px بریده می‌شد */}
              <T size={12} weight="800" color={heroInk} numberOfLines={1} style={{ flexShrink: 1 }}>{startTodayLabel}</T>
            </Pressable>
            <Pressable
              onPress={() => goTab(3)}
              accessibilityRole="button"
              accessibilityLabel="رفتن به دستیار هوشمند"
              style={({ pressed }) => ({ flex: 1, minHeight: 44, backgroundColor: '#FFFFFF18', borderWidth: 1, borderColor: '#FFFFFF38', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', justifyContent: 'center', gap: 8, alignItems: 'center', opacity: pressed ? 0.82 : 1 })}
            >
              <Ionicons name="sparkles" size={15} color="#FFFFFF" />
              <T size={12} weight="800" color="#FFFFFF" numberOfLines={1}>
                از دستیار ایده بگیر
              </T>
            </Pressable>
          </View>
        </LinearGradient>

        <Card style={{ marginTop: 12, paddingVertical: 16, borderColor: theme.primary + '35' }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Row gap={10} style={{ flex: 1, alignItems: 'flex-start' }}>
              <View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="checkbox-outline" size={21} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={14} weight="800">شروع روز معلم</T>
                <T size={11} color={theme.muted} style={{ marginTop: 4, lineHeight: 17 }}>
                  {clinicDoneCount === clinicSteps.length
                    ? 'برای امروز آماده‌ای؛ خسته نباشی!'
                    : 'سه کار کوتاه برای آماده‌شدن کلاس‌ها'}
                </T>
              </View>
            </Row>
            <Pill
              label={`${toFa(clinicDoneCount)} از ${toFa(clinicSteps.length)}`}
              color={clinicDoneCount === clinicSteps.length ? theme.success : (theme.dark ? theme.primary : theme.primaryDeep)}
              bg={clinicDoneCount === clinicSteps.length ? theme.success + '18' : theme.primarySoft}
            />
          </Row>
          <View accessibilityLabel={`پیشرفت ${clinicDoneCount} از ${clinicSteps.length}`} accessibilityRole="progressbar"
            style={{ flexDirection: 'row-reverse', gap: 4, marginTop: 12, marginBottom: 8 }}>
            {clinicSteps.map((step) => (
              <View key={`progress-${step.id}`} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: step.done ? theme.success : theme.cardAlt }} />
            ))}
          </View>
          {clinicSteps.map((step) => (
            <Pressable
              key={step.id}
              accessibilityRole="button"
              accessibilityLabel={`${step.title} — ${step.subtitle}؛ ${step.done ? 'انجام شده' : 'انجام نشده'}`}
              onPress={() => step.id === 'attendance' ? navigate('Attendance') : step.id === 'homework' ? navigate('Homework') : navigate('TeacherSchedule')}
              style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 8, opacity: pressed ? 0.75 : 1 })}
            >
              <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: step.done ? theme.success : theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={step.done ? 'checkmark' : 'ellipse-outline'} size={16} color={step.done ? inkOn(theme.success, theme) : theme.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={12.5} weight="800" color={step.done ? theme.muted : theme.text}>{step.title}</T>
                <T size={10.8} color={theme.muted} style={{ marginTop: 4, lineHeight: 16 }}>{step.subtitle}</T>
              </View>
              <Ionicons name="chevron-back" size={15} color={theme.muted} />
            </Pressable>
          ))}
        </Card>

        {/* شاخص‌های روز — یک کارت با سه ستون و جداکنندهٔ موی‌باریک
            (پیش‌تر ۲ کارت + یک کارتِ تمام‌عرض بود که در عرض ۴۱۲px می‌شکست) */}
        <View ref={tStats as any} collapsable={false} style={{ marginTop: 12 }}>
          <Card style={{ paddingVertical: 12, paddingHorizontal: 8 }}>
            <Row gap={0} style={{ alignItems: 'stretch' }}>
              {[
                { icon: 'flag-outline', value: tasks.length, label: 'کارهای امروز', foot: tasks.length ? 'در انتظار انجام' : 'روز خلوت', color: theme.warning },
                { icon: 'people-outline', value: studentCount, label: 'دانش‌آموزان', foot: `${toFa(summaries.length)} کلاس`, color: theme.primary },
                { icon: 'time-outline', value: todaySchedule.length, label: 'زنگ‌های امروز', foot: weekDayNameOfKey(today), color: theme.accent },
              ].map((stat, index) => (
                <React.Fragment key={stat.label}>
                  {index > 0 && <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: theme.border, alignSelf: 'stretch', marginVertical: 4 }} />}
                  <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
                    <Row gap={5} style={{ justifyContent: 'center' }}>
                      <Ionicons name={stat.icon as any} size={13} color={stat.color} />
                      <T size={11} weight="700" color={theme.subtext} numberOfLines={1}>{stat.label}</T>
                    </Row>
                    <T size={23} weight="800" color={theme.text} numberOfLines={1}>{toFa(stat.value)}</T>
                    <T size={10.5} color={theme.muted} numberOfLines={1}>{stat.foot}</T>
                  </View>
                </React.Fragment>
              ))}
            </Row>
          </Card>
        </View>

        {/* شروع سریع؛ ابزارهای پرتکرار در بالای صفحه */}
        <SectionHeader icon="flash-outline" title="شروع سریع" subtitle="یک لمس تا کارهای اصلی روزانه" actionLabel="ویرایش" onAction={() => setQuickEdit(true)} />
        {quick.length === 0 && (
          <Card style={{ borderColor: theme.warning + '45', backgroundColor: theme.warning + '0A' }}>
            <Row gap={11} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: theme.warning + '18', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="eye-off-outline" size={20} color={theme.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="800">همهٔ میان‌برها مخفی شده‌اند</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 4, lineHeight: 18 }}>از «ویرایش» می‌توانی هر کدام را دوباره نمایش بدهی یا ترتیبشان را عوض کنی.</T>
              </View>
              <Pressable onPress={() => setQuickEdit(true)} hitSlop={8} accessibilityLabel="ویرایش میان‌برهای شروع سریع" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={18} color={theme.warning} />
              </Pressable>
            </Row>
          </Card>
        )}
        <View ref={tQuick as any} collapsable={false} style={{ gap: 8 }}>
          {quickRows.map((row, rowIndex) => (
            <Row key={`quick-${rowIndex}`} gap={9} style={{ alignItems: 'stretch' }}>
              {row.map((q) => (
                <Pressable
                  key={q.label}
                  accessibilityRole="button"
                  onPress={() => (q.screen ? navigate(q.screen) : goTab(q.tab ?? 0))}
                  style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 76, flexDirection: 'row-reverse', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'flex-start', gap: 8, overflow: 'hidden', backgroundColor: pressed ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, opacity: pressed ? 0.92 : 1 })}
                >
                  <View style={{ width: 41, height: 41, flexShrink: 0, borderRadius: 16, backgroundColor: q.color + '18', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={q.icon as any} size={20} color={q.color} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, flexShrink: 1, justifyContent: 'center' }}>
                    <T size={12.5} weight="800" numberOfLines={2} style={{ minWidth: 0, flexShrink: 1, lineHeight: 18 }}>{q.label}</T>
                    <T size={10.5} color={theme.muted} numberOfLines={2} style={{ minWidth: 0, flexShrink: 1, marginTop: 4, lineHeight: 15 }}>{q.detail}</T>
                  </View>
                </Pressable>
              ))}
            </Row>
          ))}
        </View>

        {/* کارهای اولویت‌دار */}
        <View ref={tTasks as any} collapsable={false}>
          <SectionHeader icon="checkbox-outline" title="امروز چه کارهایی داری؟" subtitle="اولویت‌های روز، یک‌جا و قابل دسترس" actionLabel="برنامه‌ریز" onAction={() => navigate('Planner')} />
          {tasks.length === 0 ? (
            <Card style={{ borderColor: theme.success + '45', backgroundColor: theme.success + '0A' }}>
              <Row gap={12} style={{ alignItems: 'flex-start' }}>
                <View style={{ width: 42, height: 42, borderRadius: 16, backgroundColor: theme.success + '18', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="checkmark-done-circle-outline" size={24} color={theme.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="800">همه‌چیز برای امروز آماده است ✨</T>
                  <T size={12} color={theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>کار ناتمامی برای امروز پیدا نکردم. می‌توانی برای فردا برنامه‌ریزی کنی یا یک فعالیت تازه بسازی.</T>
                </View>
              </Row>
              <Pressable onPress={() => navigate('Planner')} style={{ marginTop: 12, alignSelf: 'flex-start', backgroundColor: theme.success + '18', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                <T size={11.5} weight="800" color={theme.success}>برنامه‌ریزی فردا</T>
              </Pressable>
            </Card>
          ) : tasks.map((t) => (
            <Card key={t.id} style={{ marginBottom: 8, paddingVertical: 12 }} onPress={() => openTask(t.kind)} accessibilityLabel={t.title}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={11} style={{ flex: 1 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: theme.warning + '1F', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={(KIND_ICON[t.kind] || 'flag-outline') as any} size={20} color={theme.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="700" numberOfLines={1}>{t.title}</T>
                    <T size={11.5} color={theme.muted} numberOfLines={2} style={{ marginTop: 4, lineHeight: 18 }}>{t.subtitle}</T>
                  </View>
                </Row>
                <Pill label={KIND_LABEL[t.kind] || 'کار'} color={theme.warning} bg={theme.warning + '1A'} />
              </Row>
            </Card>
          ))}
        </View>

        {/* برنامهٔ امروز به شکل خط زمانی */}
        <View ref={tClasses as any} collapsable={false}>
          <SectionHeader icon="time-outline" title="برنامهٔ امروز" subtitle="مدرسه‌ها، کلاس‌ها و زنگ‌های ثبت‌شده برای امروز" actionLabel="ویرایش برنامهٔ من" onAction={() => navigate('TeacherSchedule')} />
          {todaySchedule.length === 0 ? (
            <Card>
              <Row gap={11}>
                <View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="calendar-clear-outline" size={20} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700">هنوز زنگی برای امروز ثبت نشده</T>
                  <T size={11.5} color={theme.muted} style={{ marginTop: 4, lineHeight: 18 }}>برنامه را تکمیل کن تا این‌جا خلاصهٔ روزت را ببینی.</T>
                </View>
                <Pressable onPress={() => navigate('TeacherSchedule')} hitSlop={8} accessibilityRole="button" accessibilityLabel="تکمیل برنامهٔ هفتگی معلم" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={18} color={theme.primary} />
                </Pressable>
              </Row>
            </Card>
          ) : (
            <View style={{ gap: 8 }}>
              {todaySchedule.map((entry, index) => {
                const assignment = entry.assignment;
                const cls = summaries.find((c) => c.name === assignment.className);
                const color = index % 2 === 0 ? theme.primary : theme.accent;
                const partLabel = entry.split ? `بخش ${toFa(entry.segment)}` : '';
                return (
                  <Pressable key={entry.id} onPress={() => navigate('TeacherSchedule')} accessibilityRole="button" accessibilityLabel={`${assignment.subject || 'برنامه'} ${assignment.className ? `کلاس ${assignment.className}` : ''}`}>
                    <Row gap={10} style={{ alignItems: 'stretch' }}>
                      <View style={{ width: 52, minHeight: 68, borderRadius: 16, backgroundColor: color + '16', alignItems: 'center', justifyContent: 'center' }}>
                        <T size={10.5} weight="700" color={color}>{partLabel || 'زنگ'}</T>
                        <T size={18} weight="800" color={color}>{toFa(entry.period)}</T>
                      </View>
                      <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 20, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 4, height: 42, borderRadius: 4, backgroundColor: color }} />
                        <View style={{ flex: 1 }}>
                          <T size={13} weight="800" numberOfLines={1}>{assignment.subject || 'درس تعیین نشده'}</T>
                          <T size={11.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 4 }}>
                            {[assignment.className ? `کلاس ${assignment.className}${cls?.grade ? ` • پایهٔ ${cls.grade}` : ''}` : '', assignment.school, assignment.teacher].filter(Boolean).join(' • ') || 'جزئیات برنامه ثبت نشده'}
                          </T>
                        </View>
                        <Ionicons name="chevron-back" size={16} color={theme.muted} />
                      </View>
                    </Row>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* رویدادها و یادآورهای نزدیک */}
        <SectionHeader icon="calendar-outline" title="در پیشِ رو" subtitle="امتحان‌ها، مناسبت‌ها و قرارهای آموزشی" actionLabel="تقویم" onAction={() => navigate('Calendar')} />
        {upcomingEvents.length === 0 ? (
          <EmptyState icon="calendar-clear-outline" title="رویدادی ثبت نشده" subtitle="امتحان یا جلسهٔ بعدی را اضافه کن تا از این‌جا پیگیرش باشی" />
        ) : upcomingEvents.map((e) => (
          <Card key={e.id} style={{ marginBottom: 8, paddingVertical: 12 }} onPress={() => navigate('Calendar')}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={11} style={{ flex: 1 }}>
                <View style={{ width: 39, height: 39, borderRadius: 16, backgroundColor: theme.accent + '18', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={e.type === 'holiday' ? 'sunny-outline' : e.type === 'alarm' ? 'alarm-outline' : 'calendar-outline'} size={19} color={theme.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{e.title}</T>
                  <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>{weekDayNameOfKey(e.dateKey)} {shortDateLabel(e.dateKey)}{e.time ? ` • ${toFa(e.time)}` : ''}</T>
                </View>
              </Row>
              <Pill label={e.type === 'holiday' ? 'تعطیلی' : e.type === 'alarm' ? 'یادآوری' : 'رویداد'} color={theme.accent} bg={theme.accent + '18'} />
            </Row>
          </Card>
        ))}

        {/* محتوای روزانهٔ کوچک و کاربردی */}
        {preparationPrompt && (
          <Card style={{ marginTop: 16, borderColor: theme.accent + '45', backgroundColor: theme.accent + '0E' }}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 38, height: 38, borderRadius: 16, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="sparkles-outline" size={19} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={12} weight="800" color={theme.primary}>پیشنهاد خودکار آماده‌سازی</T>
                <T size={12.5} color={theme.text} style={{ marginTop: 4, lineHeight: 21 }}>{preparationPrompt}</T>
              </View>
            </Row>
            <Pressable onPress={() => goTab(3)} accessibilityRole="button" style={{ marginTop: 8, alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
              <T size={11.5} weight="800" color={theme.primary}>ساخت طرح درس، سؤال و کاربرگ</T>
              <Ionicons name="chevron-back" size={13} color={theme.primary} />
            </Pressable>
          </Card>
        )}

        <Card style={{ marginTop: 16, borderColor: theme.primary + '35', backgroundColor: theme.primarySoft }}>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 38, height: 38, borderRadius: 16, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="heart-outline" size={19} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={12} weight="800" color={theme.primary}>تلنگر کوچک امروز</T>
              <T size={12.5} color={theme.text} style={{ marginTop: 4, lineHeight: 21 }}>{dailyNudge}</T>
            </View>
          </Row>
          <Pressable onPress={() => goTab(3)} accessibilityRole="button" style={{ marginTop: 8, alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
            <T size={11.5} weight="800" color={theme.primary}>برای کلاس ایده بگیر</T>
            <Ionicons name="chevron-back" size={13} color={theme.primary} />
          </Pressable>
        </Card>
      </ScrollView>
      <HomeQuickEditor visible={quickEdit} onClose={() => setQuickEdit(false)} />
    </View>
  );
}

/** ویرایشگر میان‌برهای «شروع سریع»: ترتیب با فلش، نمایش/مخفی‌سازی با چشم — ذخیرهٔ فوری */
function HomeQuickEditor({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { data, update } = useStore();
  const [vis, setVis] = useState<string[]>(QUICK_LABELS);

  // همگام‌سازی با دادهٔ ذخیره‌شده هنگام باز شدن (یا تغییر بیرونی)
  useEffect(() => {
    if (!visible) return;
    const saved = data.homeQuick;
    setVis(saved === undefined ? QUICK_LABELS : saved.filter((l) => QUICK_LABELS.includes(l)));
  }, [visible, data.homeQuick]);

  const hidden = QUICK_LABELS.filter((l) => !vis.includes(l));
  const persist = (next: string[]) => {
    setVis(next);
    update((d) => ({ ...d, homeQuick: next }));
  };
  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= vis.length) return;
    const next = [...vis];
    const tmp = next[index];
    next[index] = next[j];
    next[j] = tmp;
    persist(next);
  };

  const renderRow = (label: string, index: number | null, shown: boolean) => {
    const def = QUICK_DEFS.find((d) => d.label === label);
    if (!def) return null;
    return (
      <Row
        key={`${shown ? 'v' : 'h'}-${label}`}
        style={{ gap: 8, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' }}
      >
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Ionicons name={def.icon as any} size={17} color={theme.primary} />
        </View>
        <T size={13} weight="700" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{label}</T>
        {index !== null && (
          <>
            <Pressable
              onPress={() => move(index, -1)}
              disabled={index === 0}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`بالا بردن ${label}`}
              style={{ opacity: index === 0 ? 0.3 : 1, padding: 4 }}
            >
              <Ionicons name="chevron-up" size={18} color={theme.subtext} />
            </Pressable>
            <Pressable
              onPress={() => move(index, 1)}
              disabled={index === vis.length - 1}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`پایین بردن ${label}`}
              style={{ opacity: index === vis.length - 1 ? 0.3 : 1, padding: 4 }}
            >
              <Ionicons name="chevron-down" size={18} color={theme.subtext} />
            </Pressable>
          </>
        )}
        <Pressable
          onPress={() => (shown ? persist(vis.filter((l) => l !== label)) : persist([...vis, label]))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={shown ? `مخفی کردن ${label}` : `نمایش ${label}`}
          style={{ padding: 4, borderRadius: 12, backgroundColor: shown ? theme.primarySoft : theme.cardAlt }}
        >
          <Ionicons name={shown ? 'eye-outline' : 'eye-off-outline'} size={18} color={shown ? theme.primary : theme.muted} />
        </Pressable>
      </Row>
    );
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="میان‌برهای شروع سریع">
      <View style={{ paddingHorizontal: 16, paddingBottom: 24, paddingTop: 4, gap: 8 }}>
        <T size={12} color={theme.subtext} style={{ lineHeight: 20 }}>
          ترتیب را با فلش‌ها عوض و با چشم آیتم‌ها را نمایش/مخفی کن؛ تغییرها بلافاصله ذخیره می‌شود.
        </T>
        {vis.map((label, i) => renderRow(label, i, true))}
        {hidden.length > 0 && (
          <>
            <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 4 }} />
            <T size={11} weight="800" color={theme.muted}>مخفی‌شده</T>
            {hidden.map((label) => renderRow(label, null, false))}
          </>
        )}
        <Pressable
          onPress={() => {
            update((d) => ({ ...d, homeQuick: undefined }));
            onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel="بازنشانی میان‌برها به پیش‌فرض"
          style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}
        >
          <T size={12} weight="800" color={theme.primary}>بازنشانی به پیش‌فرض</T>
        </Pressable>
      </View>
    </Sheet>
  );
}
