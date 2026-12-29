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
import { T, Card, Row, FAB, Sheet, Field, Button, Dropdown, SelectRow, EmptyState, Pill, useTheme, useLayout, SectionHeader, SearchField, FlashNote } from '../../components/ui';
import { useStore, uid, type QuestionType, type TeacherExam, type TeacherQuestion } from '../../lib/store';
import { toFa, todayKeyJ, shortDateLabel } from '../../lib/persian';
import { ALL_GRADES, subjectsForGrade } from '../../lib/teacher/taxonomy';
import { autoGradeExam, isObjective, type AutoGradeResult } from '../../lib/domain/teacher';
import { generateTeacherAI } from '../../lib/teacher/aiLocal';
import { EducationalImportSheet } from './EducationalImportSheet';
import { teacherExamDocument } from '../../lib/teacher/educationalDocuments';
import { exportEducationalDocx, exportEducationalPdf } from '../../lib/teacher/educationalExport';
import { ConfirmDeleteSheet, HoldToDeleteHint, LONG_PRESS_MS, useDeleteFlow } from '../../components/kit/longPress';

const QTYPES: QuestionType[] = ['چهارگزینه‌ای', 'صحیح و غلط', 'جای‌خالی', 'پاسخ کوتاه', 'تشریحی', 'جورکردنی', 'تصویری'];
const DIFFS = ['آسان', 'متوسط', 'دشوار'] as const;

/** ماژول ۵ PRD — آزمون‌ساز، بانک سؤال و تصحیح (خودکار عینی + تأیید معلم برای تشریحی) */
import { useTourTarget } from '../../components/tour/registry';
export function ExamBuilder({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const tMain = useTourTarget('exambuilder-main');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const questions = data.questions || [];
  const exams = data.teacherExams || [];
  const [q, setQ] = useState('');
  const [filterType, setFilterType] = useState('');
  const [qOpen, setQOpen] = useState(false);
  const [eOpen, setEOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState('');
  const [gradeOpenId, setGradeOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<TeacherQuestion>({ id: '', grade: 'پنجم', subject: 'علوم تجربی', chapter: '', type: 'چهارگزینه‌ای', text: '', options: ['', '', '', ''], answer: '', difficulty: 'متوسط', score: 1 });
  const [examForm, setExamForm] = useState({ title: '', grade: 'پنجم', subject: 'علوم تجربی', chapter: '', dateKey: todayKeyJ(), durationMin: '45', questionIds: [] as string[] });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState<AutoGradeResult | null>(null);
  const [approved, setApproved] = useState(false);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };
  const exportExam = async (exam: TeacherExam, format: 'docx' | 'pdf') => {
    if (exportBusy) return;
    setExportBusy(`${exam.id}-${format}`);
    const document = teacherExamDocument(exam, questions);
    const result = format === 'docx'
      ? await exportEducationalDocx(document)
      : await exportEducationalPdf(document);
    setExportBusy('');
    flash(result === 'saved' ? `فایل ${format === 'docx' ? 'Word' : 'PDF'} آزمون در دستگاه ذخیره شد.`
      : result === 'shared' ? `فایل آزمون برای ذخیره یا ارسال آماده است.`
        : result === 'printed' ? 'پنجرهٔ چاپ باز شد؛ گزینهٔ «ذخیره به‌صورت PDF» را انتخاب کن.'
          : format === 'pdf' ? 'ساخت PDF کامل نشد؛ پنجرهٔ چاپ مرورگر را مجاز کن.' : 'ساخت فایل Word کامل نشد.');
  };
  const subjects = useMemo(() => subjectsForGrade(form.grade), [form.grade]);
  const filtered = useMemo(() => {
    const s = q.trim();
    return questions.filter((x) =>
      (!filterType || x.type === filterType) &&
      (!s || `${x.text} ${x.subject} ${x.chapter} ${x.type}`.includes(s)));
  }, [questions, q, filterType]);

  const saveQuestion = () => {
    if (!form.text.trim()) { flash('متن سؤال را بنویس.'); return; }
    update((d) => ({ ...d, questions: [...(d.questions || []), { ...form, id: uid(), year: d.academicYear, options: form.type === 'چهارگزینه‌ای' ? (form.options || []).filter(Boolean) : form.options }] }));
    setQOpen(false); flash('سؤال به بانک سؤال اضافه شد ✓');
  };
  const removeQuestion = (id: string) => update((d) => ({
    ...d,
    questions: (d.questions || []).filter((x) => x.id !== id),
    teacherExams: (d.teacherExams || []).map((e) => ({ ...e, questionIds: e.questionIds.filter((x) => x !== id) })),
  }));
  const generateQuestions = () => {
    const prompt = `یک آزمونک ۵ سؤالی ${form.subject} پایهٔ ${form.grade} ${form.chapter ? `فصل ${form.chapter}` : ''} طراحی کن`;
    const r = generateTeacherAI(prompt, 'quiz', { grade: form.grade, subject: form.subject });
    const lines = r.body.split('\n').filter((l) => /^\d+[.)]/.test(l.trim())).map((l) => l.replace(/^\d+[.)]\s*(?:\[[^\]]*\]\s*)?/, '').trim()).filter(Boolean);
    if (!lines.length) { flash('پیش‌نویس ساختی؛ متن سؤال‌ها را در کادر سؤال وارد کن.'); return; }
    update((d) => ({
      ...d,
      questions: [...(d.questions || []), ...lines.map((text) => ({
        id: uid(), grade: form.grade, subject: form.subject, chapter: form.chapter,
        type: 'تشریحی' as QuestionType, text, answer: '', difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }))],
    }));
    flash(`${toFa(lines.length)} سؤال تشریحی به بانک سؤال اضافه شد؛ پاسخ کلیدی را ویرایش کن.`);
    setQOpen(false);
  };

  const saveExam = () => {
    if (!examForm.title.trim()) { flash('عنوان آزمون را بنویس.'); return; }
    if (!examForm.questionIds.length) { flash('دست‌کم یک سؤال انتخاب کن.'); return; }
    update((d) => ({ ...d, teacherExams: [...(d.teacherExams || []), { id: uid(), ...examForm, durationMin: parseInt(examForm.durationMin || '0', 10) || undefined, year: d.academicYear }] }));
    setEOpen(false); flash('آزمون ساخته شد ✓');
  };

  /**
   * حذف آزمون با نگه‌داشتن ۳ ثانیه + تأیید + فرصت ۵ ثانیه‌ای بازگرداندن.
   * سؤال‌های آزمون در بانک سؤال می‌مانند تا اشتباه معلم باعث از دست رفتنشان نشود.
   */
  const examDelete = useDeleteFlow<TeacherExam>({
    labelOf: (e) => e.title,
    remove: (e) => {
      const snapshot = e;
      update((d) => ({ ...d, teacherExams: (d.teacherExams || []).filter((x) => x.id !== snapshot.id) }));
      return () => update((d) => (d.teacherExams || []).some((x) => x.id === snapshot.id)
        ? d
        : { ...d, teacherExams: [snapshot, ...(d.teacherExams || [])] });
    },
    message: (e) => `آزمون «${e.title}» حذف شد — سؤال‌هایش در بانک سؤال ماند`,
  });

  const openGrading = (examId: string) => {
    setGradeOpenId(examId); setAnswers({}); setGraded(null); setApproved(false);
  };
  const runAutoGrade = () => {
    const exam = exams.find((e) => e.id === gradeOpenId);
    if (!exam) return;
    const qs = exam.questionIds.map((id) => questions.find((x) => x.id === id)).filter(Boolean) as TeacherQuestion[];
    setGraded(autoGradeExam(qs, answers));
  };
  const gradingExam = exams.find((e) => e.id === gradeOpenId);
  const gradingQs = gradingExam ? gradingExam.questionIds.map((id) => questions.find((x) => x.id === id)).filter(Boolean) as TeacherQuestion[] : [];

  const lbl = (s: string) => <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>{s}</T>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        onBack={onBack}
        title="آزمون‌ساز"
        subtitle="بانک سؤال • پاسخ‌نامه • بارم‌بندی • تصحیح"
        right={(
          <Pressable onPress={() => setImportOpen(true)} accessibilityRole="button" accessibilityLabel="ورود آزمون و بانک سؤال از فایل"
            style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
            <Ionicons name="cloud-download-outline" size={22} color="#fff" />
          </Pressable>
        )}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 150, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!msg && <FlashNote msg={msg} style={{ marginBottom: 10 }} />}
        <View ref={tMain as any} collapsable={false}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجو در بانک سؤال…" />
        <View style={{ marginTop: 10 }}>
          <SelectRow options={[{ label: 'همه انواع', value: '' }, ...QTYPES.map((t) => ({ label: t, value: t }))]} value={filterType} onChange={setFilterType} />
        </View>
        <Row gap={10} style={{ marginTop: 2 }}>
          <View style={{ flex: 1 }}><Button label="＋ آزمون جدید" icon="document-text-outline" onPress={() => { setExamForm({ title: '', grade: form.grade, subject: form.subject, chapter: '', dateKey: todayKeyJ(), durationMin: '45', questionIds: [] }); setEOpen(true); }} /></View>
          <View style={{ flex: 1 }}><Button label="افزودن سؤال" icon="help-circle-outline" variant="soft" onPress={() => { setForm({ id: '', grade: 'پنجم', subject: 'علوم تجربی', chapter: '', type: 'چهارگزینه‌ای', text: '', options: ['', '', '', ''], answer: '', difficulty: 'متوسط', score: 1 }); setQOpen(true); }} /></View>
        </Row>
        </View>

        <SectionHeader icon="document-text-outline" title="آزمون‌های من" subtitle={`${toFa(exams.length)} آزمون`} />
        {exams.length > 0 && <HoldToDeleteHint label="برای حذف آزمون، ۳ ثانیه روی کارت آن نگه دارید" />}
        {exams.length === 0 ? (
          <EmptyState icon="document-text-outline" title="آزمونی نساخته‌ای" subtitle="اول از بانک سؤال چند سؤال اضافه کن، بعد با «آزمون جدید» آن‌ها را کنار هم بچین" />
        ) : exams.map((e) => (
          <Card key={e.id} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => openGrading(e.id)}
            onLongPress={() => examDelete.ask(e)} delayLongPress={LONG_PRESS_MS}
            accessibilityLabel={e.title} accessibilityHint="برای حذف، ۳ ثانیه نگه دارید">
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <Ionicons name="document-text-outline" size={22} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <T weight="700" numberOfLines={1}>{e.title}</T>
                  <T size={12} color={theme.muted} style={{ marginTop: 2 }}>
                    {e.subject} • پایهٔ {e.grade} • {toFa(e.questionIds.length)} سؤال{!!e.durationMin ? ` • ${toFa(e.durationMin)} دقیقه` : ''} • {shortDateLabel(e.dateKey)}
                  </T>
                </View>
              </Row>
              <Pill label="تصحیح/تحلیل" color={theme.accent} bg={theme.accent + '18'} />
              <Pressable onPress={() => void exportExam(e, 'docx')} disabled={!!exportBusy} hitSlop={8} accessibilityRole="button" accessibilityLabel={`ذخیرهٔ Word آزمون ${e.title}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="document-text-outline" size={19} color={theme.primary} />
              </Pressable>
              <Pressable onPress={() => void exportExam(e, 'pdf')} disabled={!!exportBusy} hitSlop={8} accessibilityRole="button" accessibilityLabel={`ذخیرهٔ PDF آزمون ${e.title}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="document-outline" size={19} color={theme.primary} />
              </Pressable>
            </Row>
          </Card>
        ))}

        <SectionHeader icon="help-circle-outline" title="بانک سؤال" subtitle={`${toFa(filtered.length)} سؤال`} />
        {filtered.length === 0 ? (
          <EmptyState icon="search-outline" title="سؤالی پیدا نشد" subtitle="با «افزودن سؤال» سؤال بنویس یا از دستیار هوشمند سؤال تولید کن" />
        ) : filtered.map((x) => (
          <Card key={x.id} style={{ marginBottom: 10, paddingVertical: 12 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T size={13.5} weight="700" style={{ lineHeight: 21 }}>{x.text}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>
                  {x.grade} • {x.subject}{x.chapter ? ` • ${x.chapter}` : ''} • سطح {x.difficulty} • بارم {toFa(x.score || 1)}
                  {isObjective(x) ? ' • تصحیح خودکار' : ' • نیازمند تأیید معلم'}
                </T>
                {!!x.answer && <T size={11.5} color={theme.success} style={{ marginTop: 3 }}>پاسخ کلیدی: {x.answer}</T>}
                {!!x.options?.length && <T size={11.5} color={theme.subtext} style={{ marginTop: 3 }}>{x.options.map((o, i) => `${toFa(i + 1)}) ${o}`).join('  ·  ')}</T>}
              </View>
              <Pressable onPress={() => removeQuestion(x.id)} hitSlop={8} accessibilityLabel="حذف سؤال" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
            </Row>
            <View style={{ marginTop: 8 }}><Pill label={x.type} color={theme.accent} bg={theme.accent + '18'} /></View>
          </Card>
        ))}
      </ScrollView>

      <Sheet visible={qOpen} onClose={() => setQOpen(false)} title="سؤال جدید">
        {lbl('نوع سؤال')}
        <SelectRow options={QTYPES.map((t) => ({ label: t, value: t }))} value={form.type} onChange={(v) => setForm({ ...form, type: v as QuestionType })} />
        {lbl('پایه')}
        <Dropdown title="پایه" options={ALL_GRADES.map((g) => ({ label: g, value: g }))} value={form.grade} onChange={(v) => { const s = subjectsForGrade(v); setForm({ ...form, grade: v, subject: s.includes(form.subject) ? form.subject : (s[0] || form.subject) }); }} />
        {lbl('درس')}
        <Dropdown title="درس" options={subjects.map((s) => ({ label: s, value: s }))} value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} />
        <Field label="فصل / موضوع" value={form.chapter} onChangeText={(t) => setForm({ ...form, chapter: t })} placeholder="مثلاً فصل دوم: کسرها" />
        <Field label="متن سؤال" value={form.text} onChangeText={(t) => setForm({ ...form, text: t })} multiline placeholder="متن سؤال را بنویس…" />
        {form.type === 'چهارگزینه‌ای' && (form.options || []).map((opt, i) => (
          <Field key={i} label={`گزینهٔ ${toFa(i + 1)}`} value={opt} onChangeText={(t) => { const o = [...(form.options || [])]; o[i] = t; setForm({ ...form, options: o }); }} />
        ))}
        <Field label={isObjective(form) ? 'پاسخ کلیدی (برای تصحیح خودکار)' : 'پاسخ کلیدی/راهنمای تصحیح (اختیاری)'} value={form.answer || ''} onChangeText={(t) => setForm({ ...form, answer: t })} placeholder={form.type === 'چهارگزینه‌ای' ? 'متن دقیق گزینهٔ درست' : form.type === 'صحیح و غلط' ? 'صحیح / غلط' : 'پاسخ مورد انتظار'} />
        {lbl('سطح دشواری')}
        <SelectRow options={DIFFS.map((d) => ({ label: d, value: d }))} value={form.difficulty} onChange={(v) => setForm({ ...form, difficulty: v as TeacherQuestion['difficulty'] })} />
        <Field label="بارم (نمره)" value={String(form.score || 1)} onChangeText={(t) => setForm({ ...form, score: parseFloat(t.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))) || 1 })} keyboardType="decimal-pad" />
        <Button label="✨ تولید ۵ سؤال با دستیار" icon="sparkles-outline" variant="soft" onPress={generateQuestions} />
        <View style={{ height: 10 }} />
        <Button label="ذخیره در بانک سؤال" icon="save-outline" onPress={saveQuestion} />
      </Sheet>

      <Sheet visible={eOpen} onClose={() => setEOpen(false)} title="آزمون جدید">
        <Field label="عنوان آزمون" value={examForm.title} onChangeText={(t) => setExamForm({ ...examForm, title: t })} placeholder="مثلاً آزمونک ریاضی فصل دوم" />
        <Field label="زمان آزمون (دقیقه)" value={examForm.durationMin} onChangeText={(t) => setExamForm({ ...examForm, durationMin: t })} keyboardType="number-pad" />
        {lbl('انتخاب سؤال از بانک (لمس = انتخاب)')}
        {questions.length === 0 ? (
          <T size={12} color={theme.muted} style={{ marginBottom: 10 }}>بانک سؤال خالی است؛ اول یک سؤال اضافه کن.</T>
        ) : questions.map((x) => {
          const sel = examForm.questionIds.includes(x.id);
          return (
            <Pressable key={x.id} onPress={() => setExamForm({ ...examForm, questionIds: sel ? examForm.questionIds.filter((id) => id !== x.id) : [...examForm.questionIds, x.id] })}
              accessibilityRole="button" accessibilityLabel={x.text}
              style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 9, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: sel ? theme.primary : theme.border, backgroundColor: sel ? theme.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {sel && <Ionicons name="checkmark" size={15} color="#fff" />}
              </View>
              <T size={12.5} weight={sel ? '700' : '400'} style={{ flex: 1 }}>{x.text}</T>
            </Pressable>
          );
        })}
        <Button label={`ساخت آزمون (${toFa(examForm.questionIds.length)} سؤال)`} icon="save-outline" onPress={saveExam} />
      </Sheet>

      <Sheet visible={!!gradeOpenId} onClose={() => setGradeOpenId(null)} title={gradingExam ? `تصحیح: ${gradingExam.title}` : 'تصحیح آزمون'}>
        {gradingQs.length === 0 ? (
          <T size={12.5} color={theme.muted}>سؤالی برای این آزمون پیدا نشد (شاید سؤال‌ها حذف شده‌اند).</T>
        ) : (
          <>
            <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>
              پاسخ دانش‌آموز را برای سؤال‌های عینی بنویس و «تصحیح خودکار» را بزن؛ تشریحی‌ها منتظر تأیید تو می‌مانند.
            </T>
            {gradingQs.map((x) => (
              <Field key={x.id} label={`${x.type} — ${x.text.slice(0, 60)}${x.text.length > 60 ? '…' : ''}`} value={answers[x.id] || ''}
                onChangeText={(t) => setAnswers({ ...answers, [x.id]: t })} placeholder={isObjective(x) ? 'پاسخ دانش‌آموز' : 'پاسخ تشریحی (دستی تصحیح می‌شود)'} />
            ))}
            <Button label="تصحیح خودکار سؤالات عینی" icon="checkmark-done-outline" onPress={runAutoGrade} />
            {!!graded && (
              <Card style={{ marginTop: 12, paddingVertical: 12 }}>
                <T size={13} weight="800">نتیجهٔ خودکار: {toFa(graded.correct)} درست از {toFa(graded.totalObjective)} سؤال عینی{graded.percent != null ? ` (${toFa(graded.percent)}٪)` : ''}</T>
                {graded.pendingTeacher.length > 0 && (
                  <>
                    <T size={12.5} color={theme.warning} weight="700" style={{ marginTop: 8 }}>
                      {toFa(graded.pendingTeacher.length)} سؤال تشریحی/غیرعینی نیازمند تصحیح و تأیید نهایی معلم است.
                    </T>
                    <Pressable onPress={() => setApproved(!approved)} accessibilityRole="checkbox" accessibilityLabel="تأیید تصحیح تشریحی توسط معلم"
                      style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 10 }}>
                      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: approved ? theme.success : theme.border, backgroundColor: approved ? theme.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                        {approved && <Ionicons name="checkmark" size={15} color="#fff" />}
                      </View>
                      <T size={13} weight="700">تصحیح تشریحی‌ها را انجام دادم و تأیید می‌کنم</T>
                    </Pressable>
                  </>
                )}
                <T size={11.5} color={theme.muted} style={{ marginTop: 8, lineHeight: 18 }}>
                  تحلیل مباحث دشوار: سؤال‌های غلط این آزمون را در دفتر نمرات همان درس ثبت کن تا روند یادگیری دانش‌آموز دیده شود.
                </T>
              </Card>
            )}
          </>
        )}
      </Sheet>
      <ConfirmDeleteSheet
        visible={!!examDelete.pending}
        title="حذف آزمون"
        name={examDelete.pending?.title}
        note={`این آزمون از «آزمون‌های من» حذف می‌شود${examDelete.pending ? ` (${toFa(examDelete.pending.questionIds.length)} سؤال)` : ''}؛ سؤال‌ها در بانک سؤال می‌مانند. تا ۵ ثانیه فرصت بازگرداندن داری.`}
        onCancel={examDelete.cancel}
        onConfirm={examDelete.confirm}
      />
      <EducationalImportSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        sections={['teacherExams', 'questions']}
        title="ورود آزمون و بانک سؤال از فایل"
        onImported={(message) => flash(message)}
      />
    </View>
  );
}
