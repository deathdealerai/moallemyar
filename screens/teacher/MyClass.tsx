/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { primaryActionColor } from '../../lib/theme';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, SearchField, Pill, EmptyState } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa, todayKeyJ } from '../../lib/persian';
import { classSummaries, gradeAverage, hasDecline } from '../../lib/domain/teacher';

const norm = (s: string) => (s || '').replace(/[يي]/g, 'ی').replace(/ك/g, 'ک').toLowerCase();

/** ۳) کلاس من — دفتر کار دیجیتال معلم و پروندهٔ تحصیلی هوشمند دانش‌آموز */
import { useTourTarget } from '../../components/tour/registry';
export function MyClass({ navigate }: { navigate: (n: string, p?: any) => void }) {
  const theme = useTheme();
  const tList = useTourTarget('classes-list');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [openClassId, setOpenClassId] = useState<string | null>(null);
  const today = todayKeyJ();

  const summaries = useMemo(() => classSummaries(data, today), [data, today]);
  const filtered = useMemo(() => {
    const s = norm(q.trim());
    if (!s) return summaries;
    return summaries.filter((c) => norm(`${c.name} ${c.grade || ''}`).includes(s)
      || data.classes.find((x) => x.id === c.classId)?.students.some((st) => norm(st.name).includes(s)));
  }, [summaries, q, data.classes]);

  const tools = [
    { icon: 'checkmark-done-outline', label: 'حضور و غیاب سریع', screen: 'Attendance' },
    { icon: 'document-text-outline', label: 'دفتر نمرات', screen: 'GradeBook' },
    { icon: 'book-outline', label: 'تکالیف و تحویل', screen: 'Homework' },
    { icon: 'calendar-outline', label: 'برنامه هفتگی', screen: 'TeacherSchedule' },
    { icon: 'document-text-outline', label: 'طرح درس‌ها', screen: 'LessonPlans' },
    { icon: 'people-outline', label: 'پرونده دانش‌آموز', screen: 'People' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="کلاس من" subtitle="دانش‌آموزان، حضور و غیاب، نمرات و تکالیف" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجو در نام کلاس، پایه یا دانش‌آموز…" />
        <SectionHeader icon="apps-outline" title="ابزارهای کلاس" />
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }}>
          {tools.map((t) => (
            <Pressable key={t.label} accessibilityRole="button" accessibilityLabel={t.label}
              onPress={() => navigate(t.screen)}
              style={({ pressed }) => ({ width: '31%', minWidth: 96, alignItems: 'center', backgroundColor: pressed ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 4 })}>
              <Ionicons name={t.icon as any} size={22} color={theme.primary} />
              <T size={11} weight="700" style={{ marginTop: 6, textAlign: 'center' }} numberOfLines={2}>{t.label}</T>
            </Pressable>
          ))}
        </View>

        <View ref={tList as any} collapsable={false}>
        <SectionHeader icon="school-outline" title="کلاس‌های من" subtitle={`${toFa(summaries.length)} کلاس • ${toFa(summaries.reduce((s, c) => s + c.studentCount, 0))} دانش‌آموز`}
          actionLabel="افزودن کلاس/دانش‌آموز" onAction={() => navigate('People')} />
        {filtered.length === 0 ? (
          <EmptyState icon="school-outline" title={q ? 'کلاسی پیدا نشد' : 'هنوز کلاسی نداری'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'از «افزودن کلاس/دانش‌آموز» اولین کلاست را بساز'} />
        ) : filtered.map((c) => {
          const cls = data.classes.find((x) => x.id === c.classId)!;
          const open = openClassId === c.classId;
          return (
            <Card key={c.classId} style={{ marginBottom: 12, paddingVertical: 14 }} onPress={() => setOpenClassId(open ? null : c.classId)} accessibilityLabel={`کلاس ${c.name}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={12} style={{ flex: 1 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="school-outline" size={22} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="800" size={15.5} numberOfLines={1}>کلاس {c.name}{c.grade ? ` • پایهٔ ${c.grade}` : ''}</T>
                    <T size={12} color={theme.muted} style={{ marginTop: 3 }}>
                      {toFa(c.studentCount)} دانش‌آموز • حضور امروز: {c.attendanceToday == null ? 'ثبت نشده' : `${toFa(c.attendanceToday)} ثبت`}
                      {c.homeworkPending ? ` • ${toFa(c.homeworkPending)} تکلیف در انتظار` : ''} • {toFa(c.gradeCount)} نمره ثبت‌شده
                    </T>
                  </View>
                </Row>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={19} color={theme.muted} />
              </Row>
              {open && (
                <View style={{ marginTop: 14 }}>
                  <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 8 }}>پروندهٔ تحصیلی هوشمند — روند یادگیری هر دانش‌آموز</T>
                  {cls.students.length === 0 ? (
                    <T size={12} color={theme.muted}>دانش‌آموزی در این کلاس ثبت نشده است.</T>
                  ) : cls.students.map((st) => {
                    const avg = gradeAverage(data.grades, st.id);
                    const decline = hasDecline(data.grades, st.id);
                    const descCount = (data.grades || []).filter((g) => g.studentId === st.id && g.kind === 'descriptive').length;
                    return (
                      <Row key={st.id} style={{ justifyContent: 'space-between', paddingVertical: 7 }}>
                        <Row gap={10} style={{ flex: 1 }}>
                          <View style={{ width: 34, height: 34, borderRadius: 18, backgroundColor: theme.accent + '20', alignItems: 'center', justifyContent: 'center' }}>
                            <T size={12} weight="800" color={theme.accent}>{(st.name || '?').trim().charAt(0)}</T>
                          </View>
                          <View style={{ flex: 1 }}>
                            <T size={13.5} weight="700" numberOfLines={1}>{st.name}</T>
                            <T size={11.5} color={theme.muted} style={{ marginTop: 1 }}>
                              {avg != null ? `میانگین عددی: ${toFa(avg.toFixed(1))}` : descCount ? `${toFa(descCount)} ارزشیابی توصیفی` : 'هنوز نمره‌ای ثبت نشده'}
                            </T>
                          </View>
                        </Row>
                        <Row gap={6}>
                          {decline && <Pill label="⚠ افت تحصیلی" color={theme.danger} bg={theme.danger + '1A'} />}
                          <Pressable hitSlop={8} accessibilityLabel={`پرونده ${st.name}`}
                            onPress={() => navigate('People', { classId: c.classId, studentId: st.id })} style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="folder-open-outline" size={20} color={theme.primary} />
                          </Pressable>
                        </Row>
                      </Row>
                    );
                  })}
                  <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
                    <Pressable onPress={() => navigate('GradeBook')} style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}><T size={12} weight="800" color="#fff">دفتر نمرات</T></Pressable>
                    <Pressable onPress={() => navigate('Homework')} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}><T size={12} weight="800" color={theme.primary}>تکالیف</T></Pressable>
                    <Pressable onPress={() => navigate('Attendance')} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}><T size={12} weight="800" color={theme.primary}>حضور و غیاب</T></Pressable>
                  </Row>
                </View>
              )}
            </Card>
          );
        })}

        </View>
        <Card style={{ marginTop: 6, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="analytics-outline" size={24} color={theme.primary} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              «تحلیل هوشمند کلاس» در دستیار هوشمند، نتایج آزمون و روند نمرات را کنار هم می‌گذارد و مباحث نیازمند آموزش مجدد را پیشنهاد می‌دهد؛ تصمیم نهایی همیشه با معلم است.
            </T>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
