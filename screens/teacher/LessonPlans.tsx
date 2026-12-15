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
import { T, Card, Row, FAB, Sheet, Field, Button, Dropdown, SelectRow, EmptyState, Pill, useTheme, useLayout, SectionHeader } from '../../components/ui';
import { useStore, uid, type LessonPlanKind, type TeacherLessonPlan } from '../../lib/store';
import { toFa, todayKeyJ, shortDateLabel } from '../../lib/persian';
import { ALL_GRADES, subjectsForGrade } from '../../lib/teacher/taxonomy';
import { generateTeacherAI } from '../../lib/teacher/aiLocal';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { EducationalImportSheet } from './EducationalImportSheet';
import { lessonPlanDocument } from '../../lib/teacher/educationalDocuments';
import { exportEducationalDocx, exportEducationalPdf } from '../../lib/teacher/educationalExport';

const KINDS: LessonPlanKind[] = ['روزانه', 'هفتگی', 'سالانه', 'سناریوی تدریس'];

/** ماژول ۴ PRD — تدریس و طرح درس */
export function LessonPlans({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const plans = data.lessonPlans || [];
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<TeacherLessonPlan>({ id: '', grade: 'پنجم', subject: 'علوم تجربی', topic: '', kind: 'روزانه', body: '', dateKey: todayKeyJ() });
  const subjects = useMemo(() => subjectsForGrade(form.grade), [form.grade]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  const generate = () => {
    const prompt = `طرح درس ${form.kind} ${form.subject} پایهٔ ${form.grade}${form.topic ? ` — موضوع: ${form.topic}` : ''}`;
    const r = generateTeacherAI(prompt, 'lesson', { grade: form.grade, subject: form.subject });
    setForm({ ...form, body: r.body });
    flash('پیش‌نویس هوشمند ساخته شد؛ ویرایشش کن و ذخیره کن.');
  };
  const save = () => {
    if (!form.body.trim()) { flash('متن طرح درس خالی است؛ اول «تولید هوشمند» را بزن یا متن را بنویس.'); return; }
    update((d) => ({
      ...d,
      lessonPlans: form.id
        ? (d.lessonPlans || []).map((p) => (p.id === form.id ? form : p))
        : [{ ...form, id: uid(), year: d.academicYear }, ...(d.lessonPlans || [])],
    }));
    setOpen(false); flash('طرح درس ذخیره شد ✓');
  };
  const remove = (id: string) => update((d) => ({ ...d, lessonPlans: (d.lessonPlans || []).filter((p) => p.id !== id) }));
  const copyPlan = async (p: TeacherLessonPlan) => { flash((await copyText(p.body)) ? 'متن طرح درس کپی شد.' : 'کپی ممکن نشد.'); };
  const sharePlan = async (p: TeacherLessonPlan) => {
    const r = await shareText(`طرح درس ${p.subject}`, p.body);
    flash(r === 'copied' ? 'متن کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'shared' ? 'آمادهٔ اشتراک‌گذاری شد.' : 'اشتراک ممکن نشد.');
  };
  const exportPlan = async (p: TeacherLessonPlan, format: 'docx' | 'pdf') => {
    if (exportBusy) return;
    setExportBusy(`${p.id}-${format}`);
    const document = lessonPlanDocument(p);
    const result = format === 'docx'
      ? await exportEducationalDocx(document)
      : await exportEducationalPdf(document);
    setExportBusy('');
    flash(result === 'saved' ? `فایل ${format === 'docx' ? 'Word' : 'PDF'} در دستگاه ذخیره شد.`
      : result === 'shared' ? `فایل ${format === 'docx' ? 'Word' : 'PDF'} برای ذخیره یا ارسال آماده است.`
        : result === 'printed' ? 'پنجرهٔ چاپ باز شد؛ گزینهٔ «ذخیره به‌صورت PDF» را انتخاب کن.'
          : format === 'pdf' ? 'ساخت PDF کامل نشد؛ پنجرهٔ چاپ را در مرورگر مجاز کن.' : 'ساخت فایل Word کامل نشد.');
  };
  const openNew = () => { setForm({ id: '', grade: 'پنجم', subject: 'علوم تجربی', topic: '', kind: 'روزانه', body: '', dateKey: todayKeyJ() }); setOpen(true); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        onBack={onBack}
        title="طرح درس"
        subtitle="روزانه • هفتگی • سالانه • سناریوی تدریس"
        right={(
          <Pressable onPress={() => setImportOpen(true)} accessibilityRole="button" accessibilityLabel="ورود طرح درس از فایل"
            style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
            <Ionicons name="cloud-download-outline" size={22} color="#fff" />
          </Pressable>
        )}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!msg && <T size={12.5} weight="700" color={theme.primary} style={{ marginBottom: 10 }}>{msg}</T>}
        {plans.length === 0 ? (
          <EmptyState icon="school-outline" title="طرح درسی نداری" subtitle="با دکمهٔ + موضوع را انتخاب کن؛ دستیار هوشمند پیش‌نویس کامل (اهداف، فعالیت معلم/دانش‌آموز، ارزشیابی) می‌سازد" />
        ) : (
          <>
            <SectionHeader icon="school-outline" title="طرح درس‌های من" subtitle={`${toFa(plans.length)} طرح`} />
            {plans.map((p) => (
              <Card key={p.id} style={{ marginBottom: 11, paddingVertical: 13 }} onPress={() => { setForm({ ...p }); setOpen(true); }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={12} style={{ flex: 1 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="school-outline" size={21} color={theme.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700" numberOfLines={1}>{p.subject} — پایهٔ {p.grade}{p.topic ? ` • ${p.topic}` : ''}</T>
                      <T size={12} color={theme.muted} numberOfLines={2} style={{ marginTop: 3 }}>
                        {p.kind} • {shortDateLabel(p.dateKey)} — {p.body.replace(/\s+/g, ' ').slice(0, 90)}…
                      </T>
                    </View>
                  </Row>
                  <Row gap={8}>
                    <Pill label={p.kind} color={theme.accent} bg={theme.accent + '18'} />
                    <Pressable onPress={() => copyPlan(p)} hitSlop={8} accessibilityLabel="کپی طرح درس"><Ionicons name="copy-outline" size={18} color={theme.primary} /></Pressable>
                    <Pressable onPress={() => sharePlan(p)} hitSlop={8} accessibilityLabel="اشتراک طرح درس"><Ionicons name="share-social-outline" size={18} color={theme.primary} /></Pressable>
                    <Pressable onPress={() => remove(p.id)} hitSlop={8} accessibilityLabel="حذف طرح درس"><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
                  </Row>
                </Row>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
      <FAB onPress={openNew} label="طرح درس جدید" />
      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش طرح درس' : 'طرح درس جدید'}>
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>نوع طرح</T>
        <SelectRow options={KINDS.map((k) => ({ label: k, value: k }))} value={form.kind} onChange={(v) => setForm({ ...form, kind: v as LessonPlanKind })} />
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>پایه</T>
        <Dropdown title="پایه" options={ALL_GRADES.map((g) => ({ label: g, value: g }))} value={form.grade}
          onChange={(v) => { const s = subjectsForGrade(v); setForm({ ...form, grade: v, subject: s.includes(form.subject) ? form.subject : (s[0] || form.subject) }); }} />
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>درس</T>
        <Dropdown title="درس" options={subjects.map((s) => ({ label: s, value: s }))} value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} />
        <Field label="موضوع / فصل (اختیاری)" value={form.topic} onChangeText={(t) => setForm({ ...form, topic: t })} placeholder="مثلاً درس سوم: کسرهای مساوی" />
        <Button label="✨ تولید هوشمند پیش‌نویس" icon="sparkles-outline" variant="soft" onPress={generate} />
        <View style={{ height: 10 }} />
        <Field label="متن طرح درس" value={form.body} onChangeText={(t) => setForm({ ...form, body: t })} multiline placeholder="اهداف کلی و جزئی، پیش‌نیاز، روش تدریس، فعالیت معلم و دانش‌آموز، ارزشیابی آغازین و پایانی، تکلیف…" />
        {!!form.id && (
          <Row gap={8} style={{ marginBottom: 9 }}>
            <Button label="ذخیره Word" icon="document-text-outline" variant="soft" disabled={!!exportBusy} onPress={() => void exportPlan(form, 'docx')} style={{ flex: 1 }} />
            <Button label="ذخیره PDF" icon="document-outline" variant="soft" disabled={!!exportBusy} onPress={() => void exportPlan(form, 'pdf')} style={{ flex: 1 }} />
          </Row>
        )}
        <Button label="ذخیرهٔ طرح درس" icon="save-outline" onPress={save} />
        {!!form.id && <View style={{ marginTop: 10 }}><Button label="حذف طرح درس" icon="trash-outline" variant="danger" onPress={() => { remove(form.id); setOpen(false); }} /></View>}
      </Sheet>
      <EducationalImportSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        sections={['lessonPlans']}
        title="ورود طرح درس از فایل"
        onImported={(message) => flash(message)}
      />
    </View>
  );
}
