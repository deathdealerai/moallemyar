/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo } from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, Pill } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa } from '../../lib/persian';

/** تب «ابزارهای آموزشی» طبق PRD ۱٫۱ — قلب تدریس و ارزشیابی معلم */
import { useTourTarget } from '../../components/tour/registry';
export function EdTools({ navigate, goTab }: { navigate: (n: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const tGrid = useTourTarget('edtools-grid');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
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

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="ابزارهای آموزشی" subtitle="تدریس • طرح درس • آزمون • ارزشیابی" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionHeader icon="copy-outline" title="قالب‌های آمادهٔ دورهٔ تحصیلی" subtitle="یک انتخاب، بدون نیاز به نوشتن پرامپت" />
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
          {[
            { title: 'طرح درس آماده', icon: 'school-outline', go: () => navigate('LessonPlans') },
            { title: 'آزمون آماده', icon: 'help-circle-outline', go: () => navigate('ExamBuilder') },
            { title: 'بازخورد توصیفی', icon: 'chatbubbles-outline', go: () => navigate('GradeBook') },
            { title: 'گزارش نیم‌سال', icon: 'analytics-outline', go: () => navigate('Reports') },
          ].map((item) => (
            <Card key={item.title} onPress={item.go} accessibilityLabel={item.title} style={{ width: '48%', minHeight: 92, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 7 }}>
                <Ionicons name={item.icon as any} size={20} color={theme.primary} />
              </View>
              <T size={12} weight="800" center>{item.title}</T>
            </Card>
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
