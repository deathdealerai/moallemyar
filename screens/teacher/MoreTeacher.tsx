/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader } from '../../components/ui';
import { useStore } from '../../lib/store';
import { APP_VERSION } from '../../lib/updates';
import { APP_DESIGNER_LINE } from '../../lib/brand';
import { toFa } from '../../lib/persian';

/** تب «بیشتر» طبق PRD ۱٫۱ بخش ۴ */
import { useTourTarget } from '../../components/tour/registry';
export function MoreTeacher({ navigate }: { navigate: (n: string, p?: any) => void }) {
  const theme = useTheme();
  const tList = useTourTarget('more-list');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();

  const items = [
    { icon: 'person-outline', title: 'پروفایل معلم', subtitle: 'اطلاعات شخصی، مدارس، پایه‌ها و دروس تدریسی', screen: 'Profile' },
    { icon: 'calendar-outline', title: 'برنامهٔ هفتگی من (معلم)', subtitle: 'برنامهٔ شخصی روزها و زنگ‌ها؛ مستقل از برنامهٔ کلاس‌های مدرسه', screen: 'TeacherSchedule' },
    { icon: 'grid-outline', title: 'برنامهٔ کلاسی مدرسه (نمای مدیر)', subtitle: 'جدول هر کلاس و زنگ‌های آن؛ جدا از برنامهٔ شخصی معلم', screen: 'Schedule' },
    { icon: 'library-outline', title: 'کتابخانه منابع', subtitle: 'کتاب درسی، راهنمای معلم، کاربرگ، نمونه سؤال و محتوای آموزشی', screen: 'Library' },
    { icon: 'chatbubbles-outline', title: 'ارتباط با والدین', subtitle: 'پیام هوشمند، اطلاعیه، دعوت جلسه و سوابق ارتباطات (فقط برای معلم)', screen: 'ParentComm' },
    { icon: 'calendar-outline', title: 'برنامه‌ریز شخصی', subtitle: 'تقویم شمسی، رویدادها، یادآورها، جلسات و اهداف شخصی', screen: 'Planner' },
    { icon: 'calendar-outline', title: 'تقویم آموزشی', subtitle: 'امتحانات، مناسبت‌ها، تعطیلات و گزارش روز', screen: 'Calendar' },
    { icon: 'trending-up-outline', title: 'پرونده حرفه‌ای', subtitle: 'رزومه، سوابق، گواهی‌ها، پژوهش و آمادگی رتبه‌بندی', screen: 'Growth' },
    { icon: 'folder-outline', title: 'بایگانی اسناد', subtitle: 'اسناد شخصی و آموزشی، گزارش‌ها و فایل‌های تولیدشده', screen: 'Documents' },
    { icon: 'analytics-outline', title: 'گزارش‌ها', subtitle: 'عملکرد کلاس و دانش‌آموز، حضور، تکالیف، آزمون و مباحث نیازمند تقویت', screen: 'Reports' },
    { icon: 'settings-outline', title: 'تنظیمات و پشتیبانی', subtitle: 'اعلان‌ها، پشتیبان‌گیری، حریم خصوصی، راهنما و بازیابی اطلاعات', screen: 'Settings' },
    { icon: 'information-circle-outline', title: 'درباره ما', subtitle: 'پدیدآورندهٔ معلم‌یار، مدارک تحصیلی و راه‌های ارتباطی', screen: 'About' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="بیشتر" subtitle={data.profile?.teacherName || 'معلم‌یار'} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionHeader icon="apps-outline" title="همهٔ بخش‌های معلم‌یار" subtitle="کتابخانه، ارتباط با والدین، برنامه‌ریز، پرونده، بایگانی، گزارش‌ها و تنظیمات" />
        <View ref={tList as any} collapsable={false}>
        {items.map((it) => (
          <Card key={it.title} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => navigate(it.screen)} accessibilityLabel={it.title}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={it.icon as any} size={21} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{it.title}</T>
                  <T size={12} color={theme.muted} numberOfLines={2} style={{ marginTop: 2 }}>{it.subtitle}</T>
                </View>
              </Row>
              <Ionicons name="chevron-back" size={18} color={theme.muted} />
            </Row>
          </Card>
        ))}
        </View>
        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <T size={12} color={theme.muted}>معلم‌یار — دستیار هوشمند معلمان ایران • نسخهٔ {toFa(APP_VERSION)}</T>
          <T size={12} weight="700" color={theme.subtext} style={{ marginTop: 4 }}>{APP_DESIGNER_LINE}</T>
          <T size={11.5} color={theme.muted} style={{ marginTop: 3 }}>© تمامی حقوق محفوظ است</T>
        </View>
      </ScrollView>
    </View>
  );
}
