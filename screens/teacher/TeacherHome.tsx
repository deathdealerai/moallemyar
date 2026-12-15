/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, StatTile, Pill, EmptyState } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa, todayKeyJ, todayJalali, jalaliWeekDay, shortDateLabel, weekDayNameOfKey } from '../../lib/persian';
import { pendingTasks, classSummaries } from '../../lib/domain/teacher';

const KIND_ICON: Record<string, string> = {
  attendance: 'checkmark-done-outline', exam: 'document-text-outline', plan: 'flag-outline',
  homework: 'book-outline', meeting: 'people-outline',
};
const KIND_LABEL: Record<string, string> = {
  attendance: 'حضور و غیاب', exam: 'آزمون', plan: 'کار در انتظار', homework: 'تکلیف', meeting: 'ملاقات',
};

/** ۱) میز کار معلم — داشبوردی که می‌گوید امروز چه کارهایی دارد، نه فقط نمایش اطلاعات */
import { useTourTarget } from '../../components/tour/registry';
export function TeacherHome({ navigate, goTab }: { navigate: (n: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const tStats = useTourTarget('home-stats');
  const tTasks = useTourTarget('home-tasks');
  const tClasses = useTourTarget('home-classes');
  const tQuick = useTourTarget('home-quick');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();
  const today = todayKeyJ();
  const [jy, jm, jd] = todayJalali();
  const dow = jalaliWeekDay(jy, jm, jd); // شنبه=۰

  const tasks = useMemo(() => pendingTasks(data, today), [data, today]);
  const summaries = useMemo(() => classSummaries(data, today), [data, today]);
  const todaySchedule = useMemo(
    () => (data.schedule || []).filter((s) => s.day === dow && (!s.year || s.year === data.academicYear)).sort((a, b) => a.period - b.period),
    [data.schedule, data.academicYear, dow],
  );
  const upcomingEvents = useMemo(
    () => (data.events || []).filter((e) => e.dateKey >= today).sort((a, b) => a.dateKey.localeCompare(b.dateKey)).slice(0, 4),
    [data.events, today],
  );
  const teacherName = data.profile?.teacherName || 'معلم';

  const openTask = (kind: string) => {
    if (kind === 'attendance') navigate('Attendance');
    else if (kind === 'exam') navigate('Exams');
    else if (kind === 'homework') navigate('Homework');
    else if (kind === 'meeting') navigate('Meetings');
    else if (kind === 'plan') navigate('Planner');
    else goTab(1);
  };

  const quick = [
    { icon: 'checkmark-done-outline', label: 'حضور و غیاب', screen: 'Attendance' },
    { icon: 'school-outline', label: 'کلاس‌های من', tab: 1 },
    { icon: 'sparkles-outline', label: 'دستیار هوشمند', tab: 3 },
    { icon: 'library-outline', label: 'کتابخانه آموزشی', screen: 'Library' },
    { icon: 'book-outline', label: 'تکالیف', screen: 'Homework' },
    { icon: 'document-text-outline', label: 'دفتر نمرات', screen: 'GradeBook' },
    { icon: 'calendar-outline', label: 'برنامه هفتگی', screen: 'Schedule' },
    { icon: 'chatbubbles-outline', label: 'پیام به اولیا', screen: 'Sms' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="سلام، معلم 🌷" subtitle={`${teacherName} • ${weekDayNameOfKey(today)} ${shortDateLabel(today)} ${toFa(jy)}`} help="" helpLabel="راهنمای برنامه" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View ref={tStats as any} collapsable={false}>
        <Row gap={10} style={{ alignItems: 'stretch' }}>
          <StatTile label="کارهای امروز" value={toFa(tasks.length)} icon="flag-outline" color={theme.warning} foot="در انتظار انجام" style={{ flex: 1 }} />
          <StatTile label="کلاس‌های من" value={toFa(summaries.length)} icon="school-outline" color={theme.primary} foot={`${toFa(summaries.reduce((s, c) => s + c.studentCount, 0))} دانش‌آموز`} style={{ flex: 1 }} />
          <StatTile label="زنگ‌های امروز" value={toFa(todaySchedule.length)} icon="time-outline" color={theme.accent} foot={weekDayNameOfKey(today)} style={{ flex: 1 }} />
        </Row></View>

        <View ref={tTasks as any} collapsable={false}>
        <SectionHeader icon="flag-outline" title="امروز چه کارهایی داری؟" subtitle="اول این‌ها را انجام بده؛ بقیه در طول روز یادآوری می‌شوند" />
        {tasks.length === 0 ? (
          <Card><Row gap={12}><Ionicons name="checkmark-circle-outline" size={30} color={theme.success} /><View style={{ flex: 1 }}><T weight="800">همه‌چیز سر جایش است 🎉</T><T size={12} color={theme.muted} style={{ marginTop: 3 }}>کار در انتظاری برای امروز ثبت نشده. می‌توانی سراغ برنامه‌ریزی فردا بروی.</T></View></Row></Card>
        ) : tasks.map((t) => (
          <Card key={t.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => openTask(t.kind)} accessibilityLabel={t.title}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: theme.warning + '1F', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={(KIND_ICON[t.kind] || 'flag-outline') as any} size={20} color={theme.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{t.title}</T>
                  <T size={12} color={theme.muted} numberOfLines={2} style={{ marginTop: 2 }}>{t.subtitle}</T>
                </View>
              </Row>
              <Pill label={KIND_LABEL[t.kind] || ''} color={theme.warning} bg={theme.warning + '1A'} />
            </Row>
          </Card>
        ))}

        </View>
        <View ref={tClasses as any} collapsable={false}>
        <SectionHeader icon="time-outline" title="برنامهٔ امروز" subtitle="کلاس‌ها، پایه، درس و ساعت هر زنگ" />
        {todaySchedule.length === 0 ? (
          <EmptyState icon="calendar-outline" title="امروز کلاسی در برنامه نیست" subtitle="برنامهٔ هفتگی را در «کلاس من» تکمیل کن تا این‌جا نمایش داده شود" />
        ) : todaySchedule.map((s) => {
          const cls = summaries.find((c) => c.name === s.className);
          return (
            <Card key={s.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => navigate('Schedule')}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={12} style={{ flex: 1 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <T weight="800" size={13} color={theme.primary}>{toFa(s.period)}</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="700" numberOfLines={1}>{s.subject} — کلاس {s.className}</T>
                    <T size={12} color={theme.muted} style={{ marginTop: 2 }}>
                      {cls?.grade ? `پایهٔ ${cls.grade} • ` : ''}{cls ? `${toFa(cls.studentCount)} دانش‌آموز` : 'بدون کلاس ثبت‌شده'}{s.room ? ` • اتاق ${s.room}` : ''}
                    </T>
                  </View>
                </Row>
                <Ionicons name="chevron-back" size={18} color={theme.muted} />
              </Row>
            </Card>
          );
        })}

        </View>
        <SectionHeader icon="apps-outline" title="دسترسی سریع" subtitle="پرتکرارترین ابزارهای یک روز کاری معلم" />
        <View ref={tQuick as any} collapsable={false} style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }}>
          {quick.map((q) => (
            <Pressable
              key={q.label}
              accessibilityRole="button" accessibilityLabel={q.label}
              onPress={() => (q.screen ? navigate(q.screen) : goTab(q.tab ?? 0))}
              style={({ pressed }) => ({ width: '23%', minWidth: 72, alignItems: 'center', backgroundColor: pressed ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 4 })}
            >
              <Ionicons name={q.icon as any} size={23} color={theme.primary} />
              <T size={11} weight="700" style={{ marginTop: 6, textAlign: 'center' }} numberOfLines={2}>{q.label}</T>
            </Pressable>
          ))}
        </View>

        <SectionHeader icon="calendar-outline" title="تقویم آموزشی پیش رو" subtitle="امتحانات، مناسبت‌ها، تعطیلات و جلسات نزدیک" />
        {upcomingEvents.length === 0 ? (
          <EmptyState icon="calendar-clear-outline" title="رویدادی در پیش نیست" subtitle="از تقویم، امتحان یا جلسه‌ای اضافه کن تا این‌جا یادآوری شود" />
        ) : upcomingEvents.map((e) => (
          <Card key={e.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => navigate('Calendar')}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <Ionicons name={e.type === 'holiday' ? 'sunny-outline' : e.type === 'alarm' ? 'alarm-outline' : 'calendar-outline'} size={21} color={theme.accent} />
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{e.title}</T>
                  <T size={12} color={theme.muted} style={{ marginTop: 2 }}>{weekDayNameOfKey(e.dateKey)} {shortDateLabel(e.dateKey)}{e.time ? ` • ${toFa(e.time)}` : ''}</T>
                </View>
              </Row>
              <Pill label={e.type === 'holiday' ? 'تعطیلی' : e.type === 'alarm' ? 'یادآوری' : 'رویداد'} color={theme.accent} bg={theme.accent + '18'} />
            </Row>
          </Card>
        ))}

        <Card style={{ marginTop: 16, paddingVertical: 14 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={26} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <T weight="800">معلم بدون تایپ 🎙️</T>
              <T size={12.5} color={theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>
                در «دستیار هوشمند» فقط بگو یا بنویس: «برای فردا آزمون ۱۰ سؤالی درس سوم علوم پایهٔ پنجم طراحی کن»؛ پیش‌نویس آزمون و پاسخ‌نامه آماده می‌شود.
              </T>
            </View>
          </Row>
          <Pressable onPress={() => goTab(3)} style={{ marginTop: 10, alignSelf: 'flex-start', backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
            <T size={12} weight="800" color="#fff">رفتن به دستیار هوشمند</T>
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}
