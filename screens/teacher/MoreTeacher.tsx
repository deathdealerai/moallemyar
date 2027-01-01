/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { openExternalUrl } from '../../lib/security/urls';
import { PRIVACY_URL, TERMS_URL } from '../../lib/legal';
import { Header } from '../../components/Header';
import { T, useTheme, useLayout, SectionHeader } from '../../components/ui';
import { cardShadow } from '../../lib/theme';
import { useStore } from '../../lib/store';
import { APP_VERSION } from '../../lib/updates';
import { APP_DESIGNER_LINE } from '../../lib/brand';
import { toFa } from '../../lib/persian';

/** تب «بیشتر» طبق PRD ۱٫۱ بخش ۴ */
import { useTourTarget } from '../../components/tour/registry';

/**
 * گروه‌بندی «بیشتر» به سبک جهانیِ فهرست‌های تنظیمات (Apple Settings / Linear):
 * یک کارت برای هر گروه، ردیف‌های چسبیده با خط موی‌باریک، نه ده کارت شناورِ هم‌شکل.
 * این کار سلسله‌مراتب را می‌سازد و ارتفاع صفحه را هم کم می‌کند.
 */
type Item = { icon: string; title: string; subtitle: string; screen: string };
const GROUPS: { title: string; tone: 'primary' | 'accent' | 'subtext'; items: Item[] }[] = [
  {
    title: 'کلاس و تدریس',
    tone: 'primary',
    items: [
      { icon: 'person-outline', title: 'پروفایل معلم', subtitle: 'اطلاعات شخصی، مدارس، پایه‌ها و دروس تدریسی', screen: 'Profile' },
      { icon: 'calendar-outline', title: 'برنامه هفتگی', subtitle: 'برنامهٔ شخصی روزها و زنگ‌های تدریس', screen: 'TeacherSchedule' },
      { icon: 'library-outline', title: 'کتابخانه منابع', subtitle: 'کتاب درسی، راهنمای معلم، کاربرگ و نمونه سؤال', screen: 'Library' },
      { icon: 'chatbubbles-outline', title: 'ارتباط با والدین', subtitle: 'پیام هوشمند، اطلاعیه و دعوت جلسه (فقط برای معلم)', screen: 'ParentComm' },
    ],
  },
  {
    title: 'برنامه و پرونده',
    tone: 'accent',
    items: [
      { icon: 'list-outline', title: 'برنامه‌ریز شخصی', subtitle: 'تقویم شمسی، رویدادها، یادآورها و اهداف', screen: 'Planner' },
      { icon: 'today-outline', title: 'تقویم آموزشی', subtitle: 'امتحانات، مناسبت‌ها، تعطیلات و گزارش روز', screen: 'Calendar' },
      { icon: 'trending-up-outline', title: 'پرونده حرفه‌ای', subtitle: 'رزومه، سوابق، گواهی‌ها و آمادگی رتبه‌بندی', screen: 'Growth' },
      { icon: 'analytics-outline', title: 'گزارش‌ها', subtitle: 'عملکرد کلاس و دانش‌آموز، حضور، تکالیف و آزمون', screen: 'Reports' },
    ],
  },
  {
    title: 'برنامه و پشتیبانی',
    tone: 'subtext',
    items: [
      { icon: 'settings-outline', title: 'تنظیمات و پشتیبانی', subtitle: 'اعلان‌ها، پشتیبان‌گیری، حریم خصوصی و بازیابی', screen: 'Settings' },
      { icon: 'information-circle-outline', title: 'درباره ما', subtitle: 'پدیدآورندهٔ معلم‌یار و راه‌های ارتباطی', screen: 'About' },
    ],
  },
];

export function MoreTeacher({ navigate }: { navigate: (n: string, p?: any) => void }) {
  const theme = useTheme();
  const tList = useTourTarget('more-list');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="بیشتر" subtitle={data.profile?.teacherName || 'معلم‌یار'} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionHeader icon="apps-outline" title="همهٔ بخش‌های معلم‌یار" subtitle="کتابخانه، ارتباط با والدین، برنامه‌ریز، پرونده، گزارش‌ها و تنظیمات" />
        <View ref={tList as any} collapsable={false} style={{ gap: 16 }}>
          {GROUPS.map((group) => {
            const tone = group.tone === 'primary' ? theme.primary : group.tone === 'accent' ? theme.accent : theme.subtext;
            return (
              <View key={group.title}>
                <T size={11.5} weight="700" color={theme.muted} style={{ marginBottom: 8, marginHorizontal: 4 }}>{group.title}</T>
                <View
                  style={[
                    { backgroundColor: theme.card, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, overflow: 'hidden' },
                    cardShadow(theme),
                  ]}
                >
                  {group.items.map((it, index) => (
                    <Pressable
                      key={it.title}
                      accessibilityRole="button"
                      accessibilityLabel={it.title}
                      onPress={() => navigate(it.screen)}
                      style={({ pressed }) => ({
                        flexDirection: 'row-reverse',
                        alignItems: 'center',
                        gap: 12,
                        minHeight: 62,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        backgroundColor: pressed ? theme.cardAlt : 'transparent',
                        borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                        borderTopColor: theme.border,
                      })}
                    >
                      <View style={{ width: 38, height: 38, borderRadius: 16, backgroundColor: tone + '16', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={it.icon as any} size={19} color={tone} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T size={14.5} weight="700" numberOfLines={1}>{it.title}</T>
                        <T size={11.5} color={theme.muted} numberOfLines={2} style={{ marginTop: 4, lineHeight: 18 }}>{it.subtitle}</T>
                      </View>
                      <Ionicons name="chevron-back" size={16} color={theme.muted} />
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
        {/* فوتر کوتاه: نام، نسخه و دو پیوند حقوقی (کار ۶۶) */}
        <View style={{ alignItems: 'center', marginTop: 20 }}>
          <T size={12} color={theme.muted}>معلم‌یار — دستیار هوشمند معلمان ایران • نسخهٔ {toFa(APP_VERSION)}</T>
          <T size={12} weight="700" color={theme.subtext} style={{ marginTop: 4 }}>{APP_DESIGNER_LINE}</T>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Pressable onPress={() => openExternalUrl(PRIVACY_URL, false)} accessibilityRole="link" accessibilityLabel="سیاست حریم خصوصی" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
              <T size={12} weight="700" color={theme.primary}>حریم خصوصی</T>
            </Pressable>
            <View style={{ width: 1, height: 14, backgroundColor: theme.border }} />
            <Pressable onPress={() => openExternalUrl(TERMS_URL, false)} accessibilityRole="link" accessibilityLabel="قوانین استفاده" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
              <T size={12} weight="700" color={theme.primary}>قوانین استفاده</T>
            </Pressable>
          </View>
          <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>© تمامی حقوق محفوظ است</T>
        </View>
      </ScrollView>
    </View>
  );
}
