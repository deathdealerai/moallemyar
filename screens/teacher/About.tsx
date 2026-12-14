/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout } from '../../components/ui';
import { APP_VERSION } from '../../lib/updates';
import { APP_NAME, APP_TAGLINE, APP_DESIGNER, APP_COPYRIGHT } from '../../lib/brand';
import { toFa } from '../../lib/persian';

/** دربارهٔ معلم‌یار — مشخصات برند طبق PRD بخش ۲ */
export function About({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const { contentWidth, gutter } = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="دربارهٔ معلم‌یار" subtitle={`${APP_NAME} • نسخهٔ ${toFa(APP_VERSION)}`} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 18, paddingBottom: 120, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View style={{ alignItems: 'center', paddingVertical: 12 }}>
          <Image source={require('../../assets/icon.png')} style={{ width: 150, height: 150, borderRadius: 32 }} contentFit="cover" accessibilityLabel={APP_NAME} />
          <T size={24} weight="800" style={{ marginTop: 10 }}>{APP_NAME}</T>
          <T size={14} color={theme.subtext} style={{ marginTop: 4 }}>{APP_TAGLINE}</T>
          <T size={13} weight="700" color={theme.primary} style={{ marginTop: 14 }}>طراحی و توسعه: {APP_DESIGNER}</T>
          <T size={12.5} color={theme.muted} style={{ marginTop: 3 }}>{APP_COPYRIGHT}</T>
        </View>
        <Card style={{ marginTop: 10, paddingVertical: 14 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={26} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <T weight="800">دستیار هوشمند و جامع معلمان ایران</T>
              <T size={13} color={theme.subtext} style={{ marginTop: 6, lineHeight: 22 }}>
                معلم‌یار همهٔ ابزارهای ضروری معلم را در یک محیط واحد گرد آورده است: میز کار روزانه، مدیریت کلاس و
                دانش‌آموزان، دفتر نمرات توصیفی و عددی، تکالیف، حضور و غیاب، طرح درس، آزمون‌ساز و بانک سؤال،
                دستیار هوش مصنوعی آموزشی، کتابخانهٔ منابع، ارتباط با والدین، پروندهٔ حرفه‌ای و گزارش‌های تحلیلی —
                برای همهٔ پایه‌ها، از ابتدایی تا متوسطهٔ دوم.
              </T>
            </View>
          </Row>
        </Card>
        <Card style={{ marginTop: 12, paddingVertical: 14 }}>
          <T weight="800" style={{ marginBottom: 8 }}>اصل‌های محصول</T>
          {[
            ['shield-checkmark-outline', 'فقط برای معلم', 'تنها نقش کاربری معلم است؛ والدین و دانش‌آموزان حساب جدا ندارند و ارتباط با والدین فقط از ابزار آماده‌سازی پیام و مستندسازیِ خودِ معلم انجام می‌شود.'],
            ['lock-closed-outline', 'حریم خصوصی', 'اطلاعات کلاس و دانش‌آموزان روی دستگاه خود معلم می‌ماند؛ از دادهٔ شناسایی‌شدهٔ دانش‌آموزان برای آموزش عمومی مدل هوش مصنوعی استفاده نمی‌شود.'],
            ['construct-outline', 'بدون اتصال اجباری', 'دفتر نمرات، حضور و غیاب، طرح درس و برنامهٔ هفتگی بدون اینترنت هم کار می‌کنند.'],
          ].map(([icon, title, body]) => (
            <Row key={title} gap={12} style={{ marginTop: 10, alignItems: 'flex-start' }}>
              <Ionicons name={icon as any} size={22} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700" size={13.5}>{title}</T>
                <T size={12.5} color={theme.subtext} style={{ marginTop: 3, lineHeight: 20 }}>{body}</T>
              </View>
            </Row>
          ))}
        </Card>
        <T size={11.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 18, lineHeight: 19 }}>
          {APP_NAME} — {APP_TAGLINE}{'\n'}طراحی و توسعه: {APP_DESIGNER} • {APP_COPYRIGHT}{'\n'}نسخهٔ {toFa(APP_VERSION)}
        </T>
      </ScrollView>
    </View>
  );
}
