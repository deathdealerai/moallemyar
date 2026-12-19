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
import { T, Card, Row, useTheme, useLayout, SectionHeader, Pill } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa } from '../../lib/persian';
import { quickActionRows } from '../../lib/domain/homeLayout';

/** تب «ابزارهای آموزشی» طبق PRD ۱٫۱ — قلب تدریس و ارزشیابی معلم */
import { useTourTarget } from '../../components/tour/registry';
export function EdTools({ navigate, goTab }: { navigate: (n: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const tGrid = useTourTarget('edtools-grid');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter, width } = useLayout();
  const { data } = useStore();

  const tools = useMemo(() => [
    { icon: 'school-outline', title: 'طرح درس و سناریوی تدریس', subtitle: 'روزانه، هفتگی، سالانه؛ ساختار کامل اهداف، فعالیت معلم/دانش‌آموز و ارزشیابی', badge: `${toFa((data.lessonPlans || []).length)} طرح`, go: () => navigate('LessonPlans') },
    { icon: 'help-circle-outline', title: 'آزمون‌ساز و بانک سؤال', subtitle: '۷ نوع سؤال، سطح دشواری و بارم؛ تصحیح خودکار عینی و تأیید معلم برای تشریحی', badge: `${toFa((data.questions || []).length)} سؤال`, go: () => navigate('ExamBuilder') },
    { icon: 'document-text-outline', title: 'دفتر نمرات و ارزشیابی', subtitle: 'مستمر و پایانی؛ توصیفی برای ابتدایی و عددی برای متوسطه، با روند پیشرفت', badge: `${toFa((data.grades || []).length)} نمره`, go: () => navigate('GradeBook') },
    { icon: 'book-outline', title: 'تکالیف و تحویل', subtitle: 'تعیین تکلیف با مهلت شمسی و پیگیری تحویل تک‌تک دانش‌آموزان', badge: `${toFa((data.homework || []).length)} تکلیف`, go: () => navigate('Homework') },
    { icon: 'checkmark-done-outline', title: 'حضور و غیاب', subtitle: 'حاضر، غایب، تأخیر، غیبت موجه و غیرموجه؛ ثبت گروهی و صوتی', badge: '', go: () => navigate('Attendance') },
    { icon: 'calendar-outline', title: 'برنامه هفتگی', subtitle: 'جدول روزها و زنگ‌ها؛ تعیین مدرسه، کلاس، درس و دبیر؛ امکان تقسیم هر زنگ به دو بخش ۴۵ دقیقه‌ای', badge: '', go: () => navigate('TeacherSchedule') },
    { icon: 'create-outline', title: 'کاربرگ، جزوه و محتوای کمک‌آموزشی', subtitle: 'با دستیار هوشمند بساز، ویرایش کن و در کتابخانهٔ شخصی نگه دار', badge: '', go: () => goTab(3) },
    { icon: 'document-outline', title: 'آزمون‌های برنامه‌ریزی‌شده', subtitle: 'تقویم آزمون‌ها، کوئیز و پایانی در کنار مناسبت‌ها و جلسات', badge: `${toFa((data.exams || []).filter((e) => !e.done).length)} پیش رو`, go: () => navigate('Exams') },
  ], [data, navigate, goTab]);

  // «قالب‌های آمادهٔ دورهٔ تحصیلی» — دقیقاً مثل کارت‌های «شروع سریع» صفحهٔ خانه:
  // همان اندازه، همان چیدمان آیکون‌کنار‌متن، همان شعاع و تایپوگرافی؛ فقط با رنگ نقش.
  const templates = useMemo(
    () => [
      { title: 'طرح درس آماده', detail: 'روزانه، هفتگی و سالانه با ساختار کامل', icon: 'school-outline', color: theme.primary, go: () => navigate('LessonPlans') },
      { title: 'آزمون آماده', detail: '۷ نوع سؤال با بارم و پاسخ‌نامه', icon: 'help-circle-outline', color: theme.accent, go: () => navigate('ExamBuilder') },
      { title: 'بازخورد توصیفی', detail: 'جملهٔ آمادهٔ کارنامه برای هر دانش‌آموز', icon: 'chatbubbles-outline', color: theme.success, go: () => navigate('GradeBook') },
      { title: 'گزارش نیم‌سال', detail: 'خلاصهٔ عملکرد کلاس، آمادهٔ چاپ', icon: 'analytics-outline', color: theme.warning, go: () => navigate('Reports') },
    ],
    [navigate, theme],
  );
  const templateRows = quickActionRows(templates, width);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="ابزارهای آموزشی" subtitle="تدریس • طرح درس • آزمون • ارزشیابی" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionHeader icon="copy-outline" title="قالب‌های آمادهٔ دورهٔ تحصیلی" subtitle="یک انتخاب، بدون نیاز به نوشتن پرامپت" />
        <View style={{ gap: 9, marginBottom: 10 }}>
          {templateRows.map((row, rowIndex) => (
            <Row key={`tpl-${rowIndex}`} gap={9} style={{ alignItems: 'stretch' }}>
              {row.map((item) => (
                <Pressable
                  key={item.title}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  onPress={item.go}
                  style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 76, flexDirection: 'row-reverse', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'flex-start', gap: 10, overflow: 'hidden', backgroundColor: pressed ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 19, paddingHorizontal: 11, paddingVertical: 10, opacity: pressed ? 0.92 : 1 })}
                >
                  <View style={{ width: 41, height: 41, flexShrink: 0, borderRadius: 14, backgroundColor: item.color + '18', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={item.icon as any} size={20} color={item.color} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, flexShrink: 1, justifyContent: 'center' }}>
                    <T size={12.5} weight="800" numberOfLines={2} style={{ minWidth: 0, flexShrink: 1, lineHeight: 18 }}>{item.title}</T>
                    <T size={10.5} color={theme.muted} numberOfLines={2} style={{ minWidth: 0, flexShrink: 1, marginTop: 3, lineHeight: 15 }}>{item.detail}</T>
                  </View>
                </Pressable>
              ))}
            </Row>
          ))}
        </View>
        <SectionHeader icon="construct-outline" title="ابزارهای تدریس و ارزشیابی" subtitle="همهٔ ابزارهای ماژول‌های ۴ و ۵ در یک‌جا؛ خروجی دستیار هوشمند مستقیم به این‌جا منتقل می‌شود" />
        <View ref={tGrid as any} collapsable={false}>
        {tools.map((t) => (
          <Card key={t.title} style={{ marginBottom: 11, paddingVertical: 14 }} onPress={t.go} accessibilityLabel={t.title}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={t.icon as any} size={23} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="800" size={15} numberOfLines={1}>{t.title}</T>
                  <T size={12} color={theme.muted} style={{ marginTop: 3, lineHeight: 18 }}>{t.subtitle}</T>
                </View>
              </Row>
              <Row gap={8}>
                {!!t.badge && <Pill label={t.badge} color={theme.accent} bg={theme.accent + '18'} />}
                <Ionicons name="chevron-back" size={18} color={theme.muted} />
              </Row>
            </Row>
          </Card>
        ))}
        </View>
        <Card style={{ marginTop: 6, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={24} color={theme.primary} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              راه سریع: در «دستیار هوشمند» بگو «طرح درس علوم پنجم» یا «آزمون ۱۰ سؤالی ریاضی هفتم»؛ پیش‌نویس ساخته می‌شود و با یک لمس به همین ابزارها منتقلش می‌کنی.
            </T>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
