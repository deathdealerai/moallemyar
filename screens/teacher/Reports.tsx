/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, Button, Dropdown, useTheme, useLayout, SectionHeader, EmptyState, Pill } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa, todayKeyJ } from '../../lib/persian';
import { gradeAverage, hasDecline, weakSubjects, homeworkDeliveredCount } from '../../lib/domain/teacher';
import { countStatuses } from '../../lib/domain/attendance';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { APP_FOOTER } from '../../lib/brand';

/** ماژول ۱۲ PRD — گزارش‌ها و تحلیل عملکرد (فقط برای خودِ معلم) + ماژول ۹ پیوند برنامه‌ریز */
export function Reports({ onBack, navigate }: { onBack: () => void; navigate: (n: string, p?: any) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();
  const classes = data.classes || [];
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [msg, setMsg] = useState('');
  const cls = classes.find((c) => c.id === classId) || classes[0];
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };

  const attTotals = useMemo(() => {
    const all: Record<string, any> = {};
    Object.values(data.attendance || {}).forEach((day) => {
      Object.entries(day || {}).forEach(([cid, rec]) => {
        if (cls && cid !== cls.id) return;
        Object.assign(all, rec);
      });
    });
    return countStatuses(all as any);
  }, [data.attendance, cls?.id]); // eslint-disable-line

  const weak = useMemo(() => weakSubjects((data.grades || []).filter((g) => !cls || g.classId === cls.id)), [data.grades, cls?.id]); // eslint-disable-line
  const declineStudents = useMemo(
    () => (cls?.students || []).filter((s) => hasDecline(data.grades, s.id)),
    [cls, data.grades],
  );
  const hwRows = useMemo(
    () => (data.homework || []).filter((h) => !cls || h.classId === cls.id),
    [data.homework, cls?.id], // eslint-disable-line
  );
  const hwDone = hwRows.reduce((s, h) => s + homeworkDeliveredCount(h), 0);
  const hwTotal = hwRows.reduce((s) => s + (cls?.students.length || 0), 0);

  const buildText = () => {
    const lines = [
      `📊 گزارش عملکرد معلم — ${cls ? `کلاس ${cls.name}${cls.grade ? ` (پایهٔ ${cls.grade})` : ''}` : 'همهٔ کلاس‌ها'}`,
      `🗓 ${todayKeyJ()}`,
      '',
      `👥 دانش‌آموزان: ${toFa(cls?.students.length || 0)}`,
      `✅ حضور و غیاب (همهٔ ثبت‌ها): حاضر ${toFa(attTotals.present)} · تأخیر ${toFa(attTotals.late)} · غایب ${toFa(attTotals.absent)} · موجه ${toFa(attTotals.excused)} · غیرموجه ${toFa(attTotals.unexcused)}`,
      `📝 تکالیف: تحویل ${toFa(hwDone)} از ${toFa(hwTotal)} مورد (در ${toFa(hwRows.length)} تکلیف)`,
      `📄 آزمون‌های ساخته‌شده: ${toFa((data.teacherExams || []).length)} · بانک سؤال: ${toFa((data.questions || []).length)} سؤال`,
      `🗂 طرح درس‌های ذخیره‌شده: ${toFa((data.lessonPlans || []).length)}`,
      '',
      weak.length ? `⚠️ دروس نیازمند تقویت: ${weak.map((w) => `${w.subject} (میانگین ${toFa(w.average.toFixed(1))})`).join('، ')}` : '✅ درس ضعیفی با دادهٔ کافی دیده نمی‌شود.',
      declineStudents.length ? `⚠️ دانش‌آموزان با روند نزولی اخیر: ${declineStudents.map((s) => s.name).join('، ')}` : '',
      '',
      APP_FOOTER,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const studentsAvg = useMemo(
    () => (cls?.students || []).map((s) => ({ s, avg: gradeAverage(data.grades, s.id) })).filter((x) => x.avg != null).sort((a, b) => (a.avg! - b.avg!)),
    [cls, data.grades],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="گزارش‌ها" subtitle="عملکرد کلاس، دانش‌آموز، حضور، تکالیف و آزمون‌ها" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
        <Dropdown title="کلاس" options={classes.map((c) => ({ label: c.name, value: c.id }))} value={cls?.id || ''} onChange={setClassId} />
        {!!msg && <T size={12.5} weight="700" color={theme.primary} style={{ marginBottom: 10 }}>{msg}</T>}

        {!cls ? (
          <EmptyState icon="school-outline" title="کلاسی ثبت نشده" subtitle="برای دیدن گزارش، اول در «کلاس‌های من» کلاس بساز" />
        ) : (
          <>
            <SectionHeader icon="people-outline" title="خلاصهٔ حضور و غیاب" subtitle="مجموع همهٔ روزهای ثبت‌شدهٔ این کلاس" />
            <Card>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                {[
                  ['حاضر', attTotals.present, theme.success], ['تأخیر', attTotals.late, theme.warning],
                  ['غایب', attTotals.absent, theme.danger], ['موجه', attTotals.excused, theme.warning], ['غیرموجه', attTotals.unexcused, theme.danger],
                ].map(([label, v, c]: any) => (
                  <View key={label} style={{ alignItems: 'center', minWidth: 58 }}>
                    <T size={18} weight="800" color={c}>{toFa(v)}</T>
                    <T size={11} color={theme.muted}>{label}</T>
                  </View>
                ))}
              </Row>
            </Card>

            <SectionHeader icon="analytics-outline" title="عملکرد دانش‌آموزان" subtitle="میانگین کلی نمرات عددی هر دانش‌آموز، از کم به زیاد" />
            {studentsAvg.length === 0 ? (
              <EmptyState icon="document-text-outline" title="نمرهٔ عددی ثبت نشده" subtitle="در دفتر نمرات برای دانش‌آموزان نمره ثبت کن تا گزارش ساخته شود" />
            ) : studentsAvg.map(({ s, avg }) => (
              <Card key={s.id} style={{ marginBottom: 9, paddingVertical: 11 }} onPress={() => navigate('People', { classId: cls.id, studentId: s.id })}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T weight="700" size={13.5}>{s.name}</T>
                  <Row gap={6}>
                    {hasDecline(data.grades, s.id) && <Pill label="⚠ افت اخیر" color={theme.danger} bg={theme.danger + '1A'} />}
                    <T weight="800" color={theme.primary}>{toFa(avg!.toFixed(1))}</T>
                  </Row>
                </Row>
              </Card>
            ))}

            <SectionHeader icon="book-outline" title="تکالیف" subtitle={`${toFa(hwRows.length)} تکلیف این کلاس`} />
            <Card style={{ paddingVertical: 13 }}>
              <T size={13} weight="700">تحویل تکالیف: {toFa(hwDone)} از {toFa(hwTotal)} مورد</T>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: theme.cardAlt, marginTop: 10, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${hwTotal ? Math.round((hwDone / hwTotal) * 100) : 0}%`, backgroundColor: theme.success, borderRadius: 5 }} />
              </View>
            </Card>

            <SectionHeader icon="alert-circle-outline" title="مباحث نیازمند تقویت" subtitle="دروس با میانگین پایین‌تر در نمرات ثبت‌شده" />
            {weak.length === 0 ? (
              <Card style={{ paddingVertical: 13 }}><T size={13} color={theme.success} weight="700">✅ با دادهٔ موجود درس ضعیفی دیده نمی‌شود.</T></Card>
            ) : weak.map((w) => (
              <Card key={w.subject} style={{ marginBottom: 9, paddingVertical: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T weight="700">{w.subject}</T>
                  <T color={theme.danger} weight="800">میانگین {toFa(w.average.toFixed(1))} • {toFa(w.count)} نمره</T>
                </Row>
              </Card>
            ))}

            <View style={{ marginTop: 16, gap: 10 }}>
              <Button label="کپی گزارش متنی" icon="copy-outline" onPress={async () => flash((await copyText(buildText())) ? 'گزارش کپی شد.' : 'کپی ممکن نشد.')} />
              <Button label="اشتراک‌گذاری گزارش" icon="share-social-outline" variant="soft" onPress={async () => {
                const r = await shareText('گزارش عملکرد معلم', buildText());
                flash(r === 'copied' ? 'متن گزارش کپی شد.' : r === 'shared' ? 'آمادهٔ اشتراک‌گذاری شد.' : 'اشتراک ممکن نشد.');
              }} />
              <Button label="گزارش تفصیلی حضور و غیاب" icon="checkmark-done-outline" variant="soft" onPress={() => navigate('Attendance')} />
              <Button label="برنامه‌ریز شخصی و تقویم" icon="calendar-outline" variant="soft" onPress={() => navigate('Planner')} />
            </View>
            <T size={11.5} color={theme.muted} style={{ marginTop: 12, lineHeight: 18 }}>
              خروجی Excel حضور و غیاب از بخش حضور و غیاب («خروجی») در دسترس است؛ این صفحه خلاصهٔ تحلیلی برای خودِ معلم است و پنل گزارش‌گیری مستقلی برای مدیر یا والدین ندارد.
            </T>
          </>
        )}
      </ScrollView>
    </View>
  );
}
