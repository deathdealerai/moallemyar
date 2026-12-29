/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, EmptyState, FlashNote } from '../../components/ui';
import { useStore } from '../../lib/store';
import { copyText } from '../../lib/clipboard';
import { shortDateLabel } from '../../lib/persian';

/** ماژول ۸ PRD — ابزارهای ارتباط با والدین (فقط در اختیار معلم، بدون پنل والدین/گفت‌وگوی دوطرفه) */
export function ParentComm({ navigate, goTab }: { navigate: (n: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data } = useStore();
  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  const Item = ({ icon, title, subtitle, onPress }: { icon: string; title: string; subtitle: string; onPress: () => void }) => (
    <Card style={{ marginBottom: 10, paddingVertical: 12 }} onPress={onPress} accessibilityLabel={title}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={12} style={{ flex: 1 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon as any} size={21} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T weight="700" numberOfLines={1}>{title}</T>
            <T size={12} color={theme.muted} numberOfLines={2} style={{ marginTop: 2 }}>{subtitle}</T>
          </View>
        </Row>
        <Ionicons name="chevron-back" size={18} color={theme.muted} />
      </Row>
    </Card>
  );

  const copyTpl = async (body: string) => { flash((await copyText(body)) ? 'متن آماده کپی شد؛ در پیام‌رسان دلخواهت بفرست.' : 'کپی ممکن نشد.'); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="ارتباط با والدین" subtitle="فقط ابزار آماده‌سازی و مستندسازی برای خودِ معلم" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ paddingVertical: 12 }}>
          <Row gap={12}>
            <Ionicons name="shield-checkmark-outline" size={24} color={theme.success} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              در معلم‌یار پنل والدین یا گفت‌وگوی دوطرفه وجود ندارد؛ پیام‌ها این‌جا آماده و ویرایش می‌شوند و ارسال، با ابزار بیرونیِ خودت (پیام‌رسان/پیامک) انجام می‌شود.
            </T>
          </Row>
        </Card>
        {!!msg && <FlashNote msg={msg} style={{ marginTop: 10 }} />}

        <SectionHeader icon="sparkles-outline" title="پیام هوشمند به والدین" />
        <Item icon="sparkles-outline" title="تولید پیام با هوش مصنوعی"
          subtitle="موقعیت را بنویس یا بگو؛ پیام محترمانه، حرفه‌ای و غیرتحقیرآمیز با لحن رسمی آماده می‌شود"
          onPress={() => goTab(3)} />
        <Item icon="mail-outline" title="پیام جدید و قالب‌های پیامک"
          subtitle="ارسال آماده‌سازی پیام گروهی/اختصاصی، اطلاع تکالیف و آزمون‌ها"
          onPress={() => navigate('Sms')} />
        <Item icon="calendar-outline" title="دعوت‌نامه و مدیریت جلسات اولیا"
          subtitle="ثبت جلسه، موضوع، صورت‌جلسه و یادداشت نتیجهٔ ملاقات"
          onPress={() => navigate('Meetings')} />

        <SectionHeader icon="document-text-outline" title="بانک پیام‌های آماده" subtitle="با لمس هر قالب، متن کپی می‌شود" />
        {(data.sms || []).length === 0 ? (
          <EmptyState icon="mail-outline" title="قالبی ثبت نشده" subtitle="از بخش پیامک، قالب‌های آمادهٔ خودت را بساز تا این‌جا فهرست شوند" />
        ) : (data.sms || []).map((t) => (
          <Card key={t.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => copyTpl(t.body)} accessibilityLabel={`کپی قالب ${t.title}`}>
            <Row gap={12}>
              <Ionicons name="document-text-outline" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700" size={13.5}>{t.title}</T>
                <T size={12} color={theme.subtext} numberOfLines={2} style={{ marginTop: 3 }}>{t.body}</T>
              </View>
              <Ionicons name="copy-outline" size={18} color={theme.primary} />
            </Row>
          </Card>
        ))}

        <SectionHeader icon="people-outline" title="سوابق ارتباطات و جلسات ثبت‌شده" />
        {(data.meetings || []).length === 0 ? (
          <EmptyState icon="people-outline" title="ملاقاتی ثبت نشده" subtitle="نتیجهٔ هر ملاقات با والدین را در «ملاقات با والدین» ثبت کن تا سابقه‌اش بماند" />
        ) : [...(data.meetings || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((m) => (
          <Card key={m.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => navigate('Meetings')}>
            <Row gap={12}>
              <Ionicons name={m.done ? 'checkmark-circle-outline' : 'time-outline'} size={21} color={m.done ? theme.success : theme.warning} />
              <View style={{ flex: 1 }}>
                <T weight="700" numberOfLines={1}>{m.student || m.parent} — {m.topic || 'ملاقات با ولی'}</T>
                <T size={12} color={theme.muted} style={{ marginTop: 2 }}>
                  {shortDateLabel(m.date)}{m.time ? ` • ${m.time}` : ''} • {m.done ? 'برگزار شده' : 'در انتظار'}
                </T>
                {!!m.notes && <T size={12} color={theme.subtext} numberOfLines={2} style={{ marginTop: 3 }}>{m.notes}</T>}
              </View>
            </Row>
          </Card>
        ))}
        <Pressable onPress={() => navigate('Meetings')} accessibilityRole="button" accessibilityLabel="افزودن جلسه یا ثبت نتیجهٔ ملاقات" hitSlop={6} style={{ alignSelf: 'flex-start', marginTop: 4, minHeight: 40, justifyContent: 'center' }}>
          <T size={12} weight="700" color={theme.primary}>افزودن جلسه یا ثبت نتیجهٔ ملاقات ←</T>
        </Pressable>
      </ScrollView>
    </View>
  );
}
