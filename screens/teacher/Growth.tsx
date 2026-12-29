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
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, SelectRow, useTheme, useLayout, SectionHeader, Pill } from '../../components/ui';
import { useStore, uid, PORTFOLIO_CATEGORIES, type PortfolioCategory, type PortfolioItem } from '../../lib/store';
import { toFa, todayKeyJ, shortDateLabel } from '../../lib/persian';
import { shareText } from '../../lib/share';
import { useUndo } from '../../components/kit/snackbar';

const CAT_ICON: Record<string, string> = {
  'رزومه حرفه‌ای': 'person-outline', 'مستندات عملکرد': 'folder-outline', 'سوابق تدریس': 'school-outline',
  'فعالیت پژوهشی': 'flask-outline', 'دوره‌های آموزشی': 'ribbon-outline', 'افتخارات': 'trophy-outline',
  'تولید محتوا': 'create-outline', 'برنامه توسعه فردی': 'trending-up-outline',
};

/** ۶) پروندهٔ حرفه‌ای و مسیر رشد شغلی معلم + دستیار هوشمند رتبه‌بندی (آمادگی پرونده، غیررسمی) */
export function Growth({ onBack }: { onBack?: () => void } = {}) {
  const theme = useTheme();
  const undo = useUndo();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const items = data.portfolio || [];
  const [filter, setFilter] = useState<string>('همه');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PortfolioItem>({ id: '', category: 'مستندات عملکرد', title: '', dateKey: todayKeyJ(), note: '', fileName: '' });

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    PORTFOLIO_CATEGORIES.forEach((c) => { m[c] = items.filter((i) => i.category === c).length; });
    return m;
  }, [items]);
  const filled = PORTFOLIO_CATEGORIES.filter((c) => counts[c] > 0).length;
  const readiness = Math.round((filled / PORTFOLIO_CATEGORIES.length) * 100);
  const missing = PORTFOLIO_CATEGORIES.filter((c) => counts[c] === 0);
  const visible = filter === 'همه' ? items : items.filter((i) => i.category === filter);

  const save = () => {
    if (!form.title.trim()) {
      undo.show('عنوان را وارد کن.', undefined, { icon: 'alert-circle-outline', ms: 3000 });
      return;
    }
    update((d) => ({
      ...d,
      portfolio: form.id
        ? (d.portfolio || []).map((i) => (i.id === form.id ? { ...form, year: form.year || d.academicYear } : i))
        : [...(d.portfolio || []), { ...form, id: uid(), year: d.academicYear }],
    }));
    setOpen(false);
  };
  const remove = (id: string) => update((d) => ({ ...d, portfolio: (d.portfolio || []).filter((i) => i.id !== id) }));

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="رشد حرفه‌ای" subtitle="پرونده حرفه‌ای، ضمن‌خدمت، رتبه‌بندی و منابع" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ paddingVertical: 16 }}>
          <Row gap={14}>
            <View style={{ width: 58, height: 58, borderRadius: 28, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <T weight="800" size={17} color={theme.primary}>{toFa(readiness)}٪</T>
            </View>
            <View style={{ flex: 1 }}>
              <T weight="800" size={15.5}>آمادگی پروندهٔ حرفه‌ای</T>
              <T size={12.5} color={theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>
                {data.profile?.teacherName || 'معلم'} • {data.profile?.degreeLevel || 'مدرک تحصیلی ثبت نشده'}{data.profile?.degreeField ? ` ${data.profile.degreeField}` : ''}
                {'\n'}این عدد فقط «کامل بودن دسته‌های پرونده» است، نه امتیاز رسمی رتبه‌بندی.
              </T>
            </View>
          </Row>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: theme.cardAlt, marginTop: 14, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${readiness}%`, backgroundColor: theme.primary, borderRadius: 5 }} />
          </View>
          {missing.length > 0 && (
            <T size={12} color={theme.warning} weight="700" style={{ marginTop: 10, lineHeight: 19 }}>
              موارد ناقص پیشنهادی برای تکمیل: {missing.join('، ')}
            </T>
          )}
          <T size={11} color={theme.muted} style={{ marginTop: 8, lineHeight: 18 }}>
            امتیازدهی رسمی باید بر اساس آخرین ضوابط مصوب انجام شود و با تأیید انسانی اصلاح‌پذیر باشد؛ معلم‌یار در این نسخه فقط دسته‌بندی و یادآوری موارد ناقص را انجام می‌دهد.
          </T>
        </Card>

        <SectionHeader icon="folder-outline" title="دسته‌های پرونده" subtitle={`${toFa(items.length)} مستند ثبت‌شده`} />
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }}>
          {PORTFOLIO_CATEGORIES.map((c) => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={c}
              onPress={() => setFilter(filter === c ? 'همه' : c)}
              style={({ pressed }) => ({ width: '48%', backgroundColor: pressed || filter === c ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: filter === c ? theme.primary : theme.border, borderRadius: 14, padding: 12 })}>
              <Row gap={8} style={{ justifyContent: 'space-between' }}>
                <Row gap={8}><Ionicons name={CAT_ICON[c] as any} size={19} color={theme.primary} /><T size={12.5} weight="700" numberOfLines={1}>{c}</T></Row>
                <Pill label={toFa(counts[c])} color={counts[c] ? theme.success : theme.warning} bg={(counts[c] ? theme.success : theme.warning) + '1A'} />
              </Row>
            </Pressable>
          ))}
        </View>
        {filter !== 'همه' && (
          <Pressable onPress={() => setFilter('همه')} style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <T size={12} weight="700" color={theme.primary}>نمایش همهٔ دسته‌ها ✕</T>
          </Pressable>
        )}

        <SectionHeader icon="document-text-outline" title={filter === 'همه' ? 'همهٔ مستندات' : filter} />
        {visible.length === 0 ? (
          <EmptyState icon="folder-open-outline" title="مستندی در این دسته نیست" subtitle="با دکمهٔ + عنوان، تاریخ و نام فایل مستند را ثبت کن" />
        ) : [...visible].sort((a, b) => (b.dateKey || '').localeCompare(a.dateKey || '')).map((i) => (
          <Card key={i.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => { setForm({ ...i }); setOpen(true); }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={CAT_ICON[i.category] as any} size={20} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{i.title}</T>
                  <T size={12} color={theme.muted} style={{ marginTop: 2 }}>
                    {i.category}{i.dateKey ? ` • ${shortDateLabel(i.dateKey)}` : ''}{i.fileName ? ` • 📎 ${i.fileName}` : ''}
                  </T>
                  {!!i.note && <T size={12} color={theme.subtext} numberOfLines={2} style={{ marginTop: 3 }}>{i.note}</T>}
                </View>
              </Row>
              <Pressable onPress={() => remove(i.id)} hitSlop={10} accessibilityLabel="حذف مستند" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
            </Row>
          </Card>
        ))}

        <Card style={{ marginTop: 10, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={24} color={theme.primary} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              دستیار نگارش در «دستیار هوشمند» برای اقدام‌پژوهی، گزارش عملکرد سالانه و متن تقدیرنامه پیش‌نویس آماده می‌کند تا در همین پرونده ثبتش کنی.
            </T>
          </Row>
          <Button
            label="اشتراک خلاصهٔ تجربهٔ حرفه‌ای"
            icon="share-social-outline"
            variant="soft"
            style={{ marginTop: 10 }}
            onPress={() => void shareText(
              'خلاصهٔ تجربهٔ حرفه‌ای معلم',
              [
                data.profile?.teacherName || 'معلم',
                data.profile?.degreeLevel ? `مدرک: ${data.profile.degreeLevel}` : '',
                data.profile?.degreeField ? `رشته: ${data.profile.degreeField}` : '',
                `تعداد مستندهای حرفه‌ای: ${toFa(items.length)}`,
                `آمادگی ثبت‌شدهٔ دسته‌های پرونده: ${toFa(readiness)}٪`,
                'معلم‌یار — دستیار هوشمند معلمان ایران',
              ].filter(Boolean).join('\n'),
            )}
          />
        </Card>
      </ScrollView>

      <FAB onPress={() => { setForm({ id: '', category: (PORTFOLIO_CATEGORIES.includes(filter as PortfolioCategory) ? filter : 'مستندات عملکرد') as PortfolioCategory, title: '', dateKey: todayKeyJ(), note: '', fileName: '' }); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش مستند' : 'ثبت مستند حرفه‌ای'}>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>دسته</T>
        <SelectRow options={PORTFOLIO_CATEGORIES.map((c) => ({ label: c, value: c }))} value={form.category} onChange={(v) => setForm({ ...form, category: v as PortfolioCategory })} />
        <Field label="عنوان مستند" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="مثلاً گواهی دوره ضمن‌خدمت روش تدریس نوین" />
        <Field label="تاریخ (مثلاً 1405-09-19)" value={form.dateKey || ''} onChangeText={(t) => setForm({ ...form, dateKey: t })} placeholder={todayKeyJ()} />
        <Field label="نام فایل پیوست (اختیاری)" value={form.fileName || ''} onChangeText={(t) => setForm({ ...form, fileName: t })} placeholder="certificate.pdf" />
        <Field label="توضیح کوتاه" value={form.note || ''} onChangeText={(t) => setForm({ ...form, note: t })} multiline placeholder="این مستند برای چه بخشی از پرونده استفاده می‌شود؟" />
        <Button label="ذخیره در پرونده" icon="save-outline" onPress={save} />
        {!!form.id && <View style={{ marginTop: 10 }}><Button label="حذف مستند" icon="trash-outline" variant="danger" onPress={() => { remove(form.id); setOpen(false); }} /></View>}
      </Sheet>
    </View>
  );
}
