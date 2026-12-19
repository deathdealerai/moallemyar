/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * «درباره ما» — مشخصات پدیدآورندهٔ معلم‌یار و راه‌های ارتباطی
 */
import React from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, Pill } from '../../components/ui';
import { APP_VERSION } from '../../lib/updates';
import { APP_NAME, APP_TAGLINE, APP_DESIGNER, APP_COPYRIGHT } from '../../lib/brand';
import { CONTACT_LINKS, CONTACT_EMAIL, CIVILICA_URL } from '../../lib/social';
import { openExternalUrl } from '../../lib/security/urls';
import { toFa } from '../../lib/persian';

const EDUCATION = 'کارشناس علوم تربیتی دانشگاه فرهنگیان و کارشناس ارشد مدیریت آموزشی';
const DEDICATION = '«با احترام، برای معلمان پرتلاش ایران که چراغ کلاس‌هایشان همیشه روشن است؛ امید به اینکه باری از دوشتان بردارد.»';

/** درباره ما — پدیدآورندهٔ معلم‌یار */
export function About({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const { contentWidth, gutter } = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="درباره ما" subtitle={`پدیدآورندهٔ ${APP_NAME} و راه‌های ارتباطی`} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 18, paddingBottom: 120, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>

        {/* نشان برنامه */}
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Image source={require('../../assets/icon-256.png')} style={{ width: 84, height: 84, borderRadius: 22 }} contentFit="cover" accessibilityLabel={APP_NAME} />
          <T size={19} weight="800" style={{ marginTop: 10 }}>{APP_NAME}</T>
          <T size={12.5} color={theme.subtext} style={{ marginTop: 3 }}>{APP_TAGLINE}</T>
          <View style={{ marginTop: 8 }}><Pill label={`نسخهٔ ${toFa(APP_VERSION)}`} color={theme.primary} bg={theme.primarySoft} /></View>
        </View>

        {/* پدیدآورنده */}
        <View style={{ alignItems: 'center', marginTop: 14 }}>
          <Image source={require('../../assets/avatar.png')} style={{ width: 118, height: 118, borderRadius: 999, borderWidth: 3, borderColor: theme.primary }} contentFit="cover" accessibilityLabel="عکس طراح و سازندهٔ معلم‌یار" />
          <T size={20} weight="800" style={{ marginTop: 12 }}>مهدی همتی علمدارلو</T>
          <T size={13.5} weight="700" color={theme.primary} style={{ marginTop: 5 }}>طراح و توسعه‌دهندهٔ معلم‌یار</T>
          <T size={12.5} color={theme.muted} style={{ marginTop: 6, textAlign: 'center', maxWidth: 330, lineHeight: 22 }}>{EDUCATION}</T>
        </View>

        {/* تقدیم */}
        <View style={{ backgroundColor: theme.cardAlt, borderRadius: 14, padding: 16, borderRightWidth: 3, borderRightColor: theme.primary, marginTop: 18 }}>
          <T size={13.5} color={theme.subtext} style={{ lineHeight: 27, textAlign: 'right' }}>{DEDICATION}</T>
        </View>

        {/* راه‌های ارتباطی */}
        <T size={13} weight="800" color={theme.text} style={{ marginTop: 22, marginBottom: 10, textAlign: 'right' }}>راه‌های ارتباطی</T>
        <Card style={{ paddingVertical: 6 }}>
          {CONTACT_LINKS.map((c, idx) => (
            <Pressable
              key={c.id}
              onPress={() => openExternalUrl(c.url, false)}
              accessibilityRole="link"
              accessibilityLabel={c.title}
              style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: idx === CONTACT_LINKS.length - 1 ? 0 : 1, borderBottomColor: theme.border }}
            >
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.color + '18', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={c.icon as any} size={20} color={c.color} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={13.5} weight="700">{c.title}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 2, textAlign: 'left' }}>{c.subtitle}</T>
              </View>
              <Ionicons name="open-outline" size={17} color={theme.muted} />
            </Pressable>
          ))}
        </Card>
        <T size={10.5} color={theme.muted} style={{ marginTop: 8, textAlign: 'center', lineHeight: 18 }}>
          {CONTACT_EMAIL} • {CIVILICA_URL.replace('https://', '')}
        </T>

        {/* پابرگ برند */}
        <T size={11.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 22, lineHeight: 20 }}>
          {APP_NAME} — {APP_TAGLINE}{'\n'}طراحی و توسعه: {APP_DESIGNER} • {APP_COPYRIGHT}{'\n'}نسخهٔ {toFa(APP_VERSION)}
        </T>
      </ScrollView>
    </View>
  );
}
