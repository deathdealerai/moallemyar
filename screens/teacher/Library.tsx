/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, Dropdown, SearchField, EmptyState, Pill, useTheme, useLayout, SectionHeader } from '../../components/ui';
import { ALL_GRADES, RESOURCE_TYPES, SAMPLE_RESOURCES, filterResources, subjectsForGrade } from '../../lib/teacher/taxonomy';
import { openExternalUrl } from '../../lib/security/urls';
import { toFa } from '../../lib/persian';

/** ۴) کتابخانهٔ آموزشی — جستجو بر اساس پایه ← درس ← فصل/موضوع ← نوع محتوا */
export function Library({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const [grade, setGrade] = useState('');
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');

  const subjects = useMemo(() => subjectsForGrade(grade || undefined), [grade]);
  const list = useMemo(
    () => filterResources(SAMPLE_RESOURCES, { grade: grade || undefined, subject: subject || undefined, type: type || undefined, q }),
    [grade, subject, type, q],
  );

  const label = (s: string) => (s ? <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>{s}</T> : null);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="کتابخانهٔ آموزشی" subtitle="پایه ← درس ← فصل ← موضوع ← نوع محتوا" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 110, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجو در عنوان، درس یا نوع محتوا…" />
        <View style={{ marginTop: 12 }}>
          {label('پایه')}
          <Dropdown title="همه پایه‌ها" placeholder="همه پایه‌ها"
            options={[{ label: 'همه پایه‌ها', value: '' }, ...ALL_GRADES.map((g) => ({ label: g, value: g }))]}
            value={grade} onChange={(v) => { setGrade(v); setSubject(''); }} />
          {label('درس')}
          <Dropdown title="همه درس‌ها" placeholder="همه درس‌ها"
            options={[{ label: 'همه درس‌ها', value: '' }, ...subjects.map((s) => ({ label: s, value: s }))]}
            value={subject} onChange={setSubject} />
          {label('نوع محتوا')}
          <Dropdown title="همه انواع" placeholder="همه انواع"
            options={[{ label: 'همه انواع', value: '' }, ...RESOURCE_TYPES.map((t) => ({ label: t, value: t }))]}
            value={type} onChange={setType} />
        </View>

        <SectionHeader icon="library-outline" title="منابع" subtitle={`${toFa(list.length)} منبع • پیوند به درگاه رسمی منتشرکننده`} />
        {list.length === 0 ? (
          <EmptyState icon="search-outline" title="منبعی با این فیلتر پیدا نشد" subtitle="فیلترها را کمتر کن یا عبارت دیگری جستجو کن" />
        ) : list.map((r) => (
          <Card key={r.id} style={{ marginBottom: 10, paddingVertical: 13 }} onPress={() => r.url && openExternalUrl(r.url)} accessibilityLabel={r.title}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="book-outline" size={21} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={2} style={{ lineHeight: 21 }}>{r.title}</T>
                  <T size={12} color={theme.muted} style={{ marginTop: 3 }}>
                    پایهٔ {r.grade} • {r.subject} • {r.topic} • {r.source}
                  </T>
                </View>
              </Row>
              <Pill label={r.type} color={theme.accent} bg={theme.accent + '18'} />
            </Row>
          </Card>
        ))}

        <Card style={{ marginTop: 8, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="shield-checkmark-outline" size={24} color={theme.success} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              کتاب‌های درسی و راهنمای معلم در معلم‌یار بازنشر نمی‌شوند؛ پیوند منابع به درگاه‌های رسمی (رشد و وزارت آموزش و پرورش) است. انتشار محتوای تولیدی معلمان، در نسخهٔ بعد با بررسی حقوق مؤلف اضافه می‌شود — فراتر از یک پیام‌رسان عمومی.
            </T>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
