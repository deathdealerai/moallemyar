/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Modal, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, Dropdown, SelectRow, EmptyState, Pill, useTheme, useLayout, SectionHeader, FlashNote } from '../../components/ui';
import { ConfirmDeleteSheet, HoldToDeleteHint, LONG_PRESS_MS, useDeleteFlow } from '../../components/kit/longPress';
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

/** سرفصل‌های رایج طرح درس — برای جدا کردن تیتر از بدنه در نمای کامل */
const HEADING_RE = /^(اهداف(?: کلی| جزئی)?|پیش‌نیاز|موضوع|روش تدریس|روش ارزشیابی|ارزشیابی(?: آغازین| پایانی)?|فعالیت معلم|فعالیت دانش‌آموز|تکلیف(?: خانگی)?|وسایل(?: و مواد)?|منابع|زمان(?:‌بندی)?|مرحله(?:ها)?|گام(?:ها)?|سرفصل|هدف کلی|هدف جزئی|ارزش‌های تربیتی|بهره‌گیری از فناوری|خلاقیت)/;

/** بدنهٔ طرح درس را خط‌به‌خط می‌خواند؛ تیترها را برجسته و بقیه را خوانا می‌کند */
function PlanBody({ body, headingColor }: { body: string; headingColor: string }) {
  return (
    <>
      {body.split('\n').map((raw, i) => {
        const line = raw.trim();
        if (!line) return <View key={`sp-${i}`} style={{ height: 8 }} />;
        const isHeading = line.length <= 72 && (/[:：]\s*$/.test(line) || HEADING_RE.test(line));
        return isHeading ? (
          <T key={i} weight="800" size={14.5} color={headingColor} style={{ marginTop: 13, marginBottom: 2 }}>{line}</T>
        ) : (
          <T key={i} selectable size={14} style={{ lineHeight: 26, marginBottom: 5, textAlign: 'right' }}>{line}</T>
        );
      })}
    </>
  );
}

/** ماژول ۴ PRD — تدریس و طرح درس */
export function LessonPlans({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const plans = data.lessonPlans || [];
  const [open, setOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<TeacherLessonPlan>({ id: '', grade: 'پنجم', subject: 'علوم تجربی', topic: '', kind: 'روزانه', body: '', dateKey: todayKeyJ() });
  const subjects = useMemo(() => subjectsForGrade(form.grade), [form.grade]);
  const detail = useMemo(() => plans.find((p) => p.id === detailId) || null, [plans, detailId]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  /* بستن نمای کامل با کلید Escape در وب */
  useEffect(() => {
    if (!detailId || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDetailId(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [detailId]);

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
  /**
   * حذف طرح درس با نگه‌داشتن ۳ ثانیه + تأیید + فرصت ۵ ثانیه‌ای بازگرداندن.
   * آیتم دقیقاً به جای قبلی خودش برمی‌گردد (ترتیب لیست به‌هم نمی‌ریزد).
   */
  const planDelete = useDeleteFlow<TeacherLessonPlan>({
    labelOf: (p) => `${p.subject} — پایهٔ ${p.grade}`,
    remove: (p) => {
      const index = (data.lessonPlans || []).findIndex((x) => x.id === p.id);
      update((d) => ({ ...d, lessonPlans: (d.lessonPlans || []).filter((x) => x.id !== p.id) }));
      return () => update((d) => {
        if ((d.lessonPlans || []).some((x) => x.id === p.id)) return d;
        const next = [...(d.lessonPlans || [])];
        next.splice(Math.max(0, Math.min(index, next.length)), 0, p);
        return { ...d, lessonPlans: next };
      });
    },
    message: (p) => `طرح درس «${p.subject} — پایهٔ ${p.grade}» حذف شد`,
  });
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
  const openEdit = (p: TeacherLessonPlan) => { setForm({ ...p }); setOpen(true); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        onBack={onBack}
        title="طرح درس"
        subtitle="روزانه • هفتگی • سالانه • سناریوی تدریس"
        right={(
          <Pressable onPress={() => setImportOpen(true)} accessibilityRole="button" accessibilityLabel="ورود طرح درس از فایل"
            style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
            <Ionicons name="cloud-download-outline" size={22} color="#fff" />
          </Pressable>
        )}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!msg && <FlashNote msg={msg} style={{ marginBottom: 10 }} />}
        {plans.length === 0 ? (
          <EmptyState icon="school-outline" title="طرح درسی نداری" subtitle="با دکمهٔ + موضوع را انتخاب کن؛ دستیار هوشمند پیش‌نویس کامل (اهداف، فعالیت معلم/دانش‌آموز، ارزشیابی) می‌سازد" />
        ) : (
          <>
            <SectionHeader icon="school-outline" title="طرح درس‌های من" subtitle={`${toFa(plans.length)} طرح`} />
            <HoldToDeleteHint label="برای حذف طرح درس، ۳ ثانیه روی کارت آن نگه دارید" />
            {plans.map((p) => (
              <Card key={p.id} style={{ marginBottom: 11, paddingVertical: 13 }} onPress={() => setDetailId(p.id)}
                onLongPress={() => planDelete.ask(p)} delayLongPress={LONG_PRESS_MS}
                accessibilityLabel={`طرح درس ${p.subject} پایهٔ ${p.grade}`} accessibilityHint="برای حذف، ۳ ثانیه نگه دارید">
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={12} style={{ flex: 1 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="school-outline" size={21} color={theme.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700" numberOfLines={1}>{p.subject} — پایهٔ {p.grade}{p.topic ? ` • ${p.topic}` : ''}</T>
                      <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 3 }}>{p.kind} • {shortDateLabel(p.dateKey)}</T>
                    </View>
                  </Row>
                  <Row gap={8}>
                    <Pill label={p.kind} color={theme.accent} bg={theme.accent + '18'} />
                    <Ionicons name="chevron-back" size={18} color={theme.muted} />
                  </Row>
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: 11 }}>
                  <T size={11.5} color={theme.subtext} numberOfLines={1} style={{ flex: 1, marginLeft: 10 }}>{p.body.replace(/\s+/g, ' ').slice(0, 90)}…</T>
                  <Row gap={14}>
                    <Pressable onPress={() => copyPlan(p)} hitSlop={8} accessibilityLabel="کپی طرح درس" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="copy-outline" size={18} color={theme.primary} /></Pressable>
                    <Pressable onPress={() => sharePlan(p)} hitSlop={8} accessibilityLabel="اشتراک طرح درس با همکار" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="share-social-outline" size={18} color={theme.primary} /></Pressable>
                    <Pressable onPress={() => planDelete.ask(p)} hitSlop={8} accessibilityLabel="حذف طرح درس" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
                  </Row>
                </Row>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
      <FAB onPress={openNew} label="طرح درس جدید" />

      {/* نمای کامل طرح درس — با انتخاب یک طرح، همهٔ متن و اکشن‌هایش در دسترس است */}
      <Modal visible={!!detail} animationType="slide" statusBarTranslucent onRequestClose={() => setDetailId(null)}>
        {detail && (
          <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 10, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: theme.border, backgroundColor: theme.card }}>
              <Pressable onPress={() => setDetailId(null)} accessibilityRole="button" accessibilityLabel="بستن نمای طرح درس"
                style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-forward" size={22} color={theme.text} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <T weight="800" size={16} numberOfLines={1}>{detail.subject} — پایهٔ {detail.grade}</T>
                <T size={11.5} color={theme.muted} numberOfLines={1}>{detail.topic || detail.kind}</T>
              </View>
              <Pressable onPress={() => { const p = detail; setDetailId(null); openEdit(p); }} accessibilityRole="button" accessibilityLabel="ویرایش طرح درس"
                style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="pencil-outline" size={19} color={theme.primary} />
              </Pressable>
              <Pressable onPress={() => { setDetailId(null); planDelete.ask(detail); }} accessibilityRole="button" accessibilityLabel="حذف طرح درس"
                style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="trash-outline" size={19} color={theme.danger} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: insets.bottom + 44 }}>
              {!!msg && <FlashNote msg={msg} style={{ marginBottom: 8 }} />}
              <Row gap={7} style={{ flexWrap: 'wrap', marginBottom: 4 }}>
                <Pill label={detail.kind} color={theme.accent} bg={theme.accent + '18'} />
                <Pill label={`پایهٔ ${detail.grade}`} color={theme.primary} bg={theme.primarySoft} />
                <Pill label={detail.subject} color={theme.primary} bg={theme.primarySoft} />
                {!!detail.topic && <Pill label={detail.topic} color={theme.success} bg={theme.success + '18'} />}
                <Pill label={shortDateLabel(detail.dateKey)} color={theme.muted} bg={theme.cardAlt} />
              </Row>
              <View style={{ height: 6 }} />
              <PlanBody body={detail.body} headingColor={theme.primary} />
              <Row gap={8} style={{ marginTop: 22 }}>
                <Button label="کپی متن" icon="copy-outline" variant="soft" onPress={() => void copyPlan(detail)} style={{ flex: 1 }} />
                <Button label="اشتراک" icon="share-social-outline" variant="soft" onPress={() => void sharePlan(detail)} style={{ flex: 1 }} />
              </Row>
              <Row gap={8} style={{ marginTop: 8 }}>
                <Button label="ذخیره Word" icon="document-text-outline" variant="soft" disabled={!!exportBusy} onPress={() => void exportPlan(detail, 'docx')} style={{ flex: 1 }} />
                <Button label="ذخیره PDF" icon="document-outline" variant="soft" disabled={!!exportBusy} onPress={() => void exportPlan(detail, 'pdf')} style={{ flex: 1 }} />
              </Row>
              <View style={{ marginTop: 8 }}>
                <Button label="ویرایش طرح درس" icon="pencil-outline" onPress={() => { const p = detail; setDetailId(null); openEdit(p); }} />
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>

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
        {!!form.id && <View style={{ marginTop: 10 }}><Button label="حذف طرح درس" icon="trash-outline" variant="danger" onPress={() => { const target = form; setOpen(false); planDelete.ask(target); }} /></View>}
      </Sheet>
      <ConfirmDeleteSheet
        visible={!!planDelete.pending}
        title="حذف طرح درس"
        name={planDelete.pending ? `${planDelete.pending.subject} — پایهٔ ${planDelete.pending.grade}` : ''}
        note="این طرح درس از فهرست حذف می‌شود؛ تا ۵ ثانیه فرصت بازگرداندن داری و بعد از آن حذف قطعی است."
        onCancel={planDelete.cancel}
        onConfirm={planDelete.confirm}
      />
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
