import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SelectRow } from '../components/ui';
import { DateField } from '../components/Fields';
import { ConfirmDeleteSheet, useDeleteFlow } from '../components/kit/longPress';
import { openExternalUrl } from '../lib/security/urls';
import { useStore, uid, Student, StudentRecord, StudentRecordType, RECORD_META, STUDENT_FLAGS, StudentFlags, DatedNote, SchoolClass } from '../lib/store';
import { toFa, todayJalali, jalaliKey, formatJalali } from '../lib/persian';
import { ParsedStudent, pickStudentsFile, csvTextToGrid, rowsToStudents } from '../lib/csv';
import { importStudentsAI } from '../lib/teacher/aiClient';
import { parseStudentGrid, ROLE_LABEL, ColRole } from '../lib/smartParse';
import { addClass, updateClass, renameClassReferences } from '../lib/domain/classes';
import { useUndo } from '../components/kit/snackbar';
import { useContact } from '../components/ContactSheet';
import { studentAttendanceHistory } from '../lib/domain/attendance';
import { findDuplicateStudent, mergeImportedStudents, mergeSummary } from '../lib/domain/students';
import { matchClassByName, suggestedClassName, targetLabel, type ClassHint, type ClassTarget } from '../lib/domain/classDetect';
import { gradeAverage, hasDecline, numericGradesFor } from '../lib/domain/teacher';
import { homeworkDeliveredCount } from '../lib/domain/teacher';
import { shareText } from '../lib/share';

import { useTourTarget } from '../components/tour/registry';
import { inkOn } from '../lib/theme';
export function People({ onBack, navigate, embedded = false, initialClassId, focusStudentId }: { onBack?: () => void; navigate: (s: string) => void; embedded?: boolean; initialClassId?: string; focusStudentId?: string }) {
  const theme = useTheme();
  const tToolbar = useTourTarget('people-toolbar');
  const tList = useTourTarget('people-list');
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const undo = useUndo();
  const contact = useContact();
  const [classId, setClassId] = useState(initialClassId || data.classes[0]?.id || '');
  // آمدن از جست‌وجوی سراسری: همان کلاس انتخاب و پروندهٔ همان دانش‌آموز باز می‌شود
  const focused = React.useRef(false);
  React.useEffect(() => {
    if (focused.current || !focusStudentId) return;
    const cls = (data.classes || []).find((c) => c.students.some((s) => s.id === focusStudentId));
    const st = cls?.students.find((s) => s.id === focusStudentId);
    if (cls && st) {
      focused.current = true;
      setClassId(cls.id);
      const t = setTimeout(() => setDetail(st), 350);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [focusStudentId, data.classes]);

  // sheets
  const [sOpen, setSOpen] = useState(false);
  const [sForm, setSForm] = useState<Student>({ id: '', name: '', parentPhone: '', nationalId: '' });
  const [cOpen, setCOpen] = useState(false);
  const [cEditId, setCEditId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cGrade, setCGrade] = useState('');
  const [iOpen, setIOpen] = useState(false);
  const [iGrid, setIGrid] = useState<string[][]>([]);
  const [iFamilyFirst, setIFamilyFirst] = useState(false);
  const [iFamTouched, setIFamTouched] = useState(false);
  const [iOverrides, setIOverrides] = useState<Record<number, ColRole>>({});
  const [iEditCol, setIEditCol] = useState<number | null>(null);
  const [iBusy, setIBusy] = useState(false);
  const [iErr, setIErr] = useState<string>('');
  /** کلاس/شعبهٔ خوانده‌شده از سربرگ سند (اگر خوانا بود) */
  const [iHint, setIHint] = useState<ClassHint | null>(null);
  /** مقصد افزودن: همین کلاس، کلاس موجودِ هم‌نام، یا کلاس تازه — همه با تأیید کاربر */
  const [iTarget, setITarget] = useState<ClassTarget>({ kind: 'current' });
  const iParsed = useMemo(
    () =>
      iGrid.length
        ? parseStudentGrid(iGrid, {
            familyFirst: iFamTouched ? iFamilyFirst : undefined,
            roleOverrides: iOverrides,
          })
        : null,
    [iGrid, iFamilyFirst, iFamTouched, iOverrides],
  );
  const iRows: ParsedStudent[] = iParsed?.students || [];
  // student detail + rep confirm + record add
  const [detail, setDetail] = useState<Student | null>(null);
  const [repConfirm, setRepConfirm] = useState<Student | null>(null);
  const [recAdd, setRecAdd] = useState<StudentRecordType | null>(null);
  const [recNote, setRecNote] = useState('');
  // یادداشت تاریخ‌دار دانش‌آموز
  const todayStr = useMemo(() => { const [y, m, d] = todayJalali(); return jalaliKey(y, m, d); }, []);
  const [noteText, setNoteText] = useState('');
  const [noteDate, setNoteDate] = useState(() => { const [y, m, d] = todayJalali(); return jalaliKey(y, m, d); });

  const cls = data.classes.find((c) => c.id === classId);

  const liveDetail = useMemo(() => {
    if (!detail || !cls) return detail;
    return cls.students.find((s) => s.id === detail.id) || detail;
  }, [detail, cls]);

  // attendance-derived stats per student
  const attStats = (studentId: string) => {
    let absence = 0, late = 0;
    Object.values(data.attendance).forEach((day) => {
      const st = day[classId]?.[studentId];
      if (st === 'absent' || st === 'excused' || st === 'unexcused') absence++;
      if (st === 'late') late++;
    });
    return { absence, late };
  };
  /** سابقهٔ تاریخ‌دار غیبت/تأخیر از حضور و غیاب (نزولی) */
  const attHistory = (studentId: string) => studentAttendanceHistory(data.attendance, studentId, { limit: 40 });
  /** «1405-09-21» ⇒ «۲۱ آذر ۱۴۰۵» */
  const dateLabelOf = (key: string) => {
    const [y, m, d] = key.split('-').map((x) => parseInt(x, 10));
    return y && m && d ? formatJalali(y, m, d) : key;
  };

  // ---- students ----
  const saveStudent = () => {
    if (!sForm.name.trim()) {
      undo.show('نام دانش‌آموز را وارد کن.', undefined, { icon: 'alert-circle-outline', ms: 3200 });
      return;
    }
    // جلوگیری از ثبت تکراری با کلیک پیاپی (یا دوبار ضربهٔ عجولانه روی «ذخیره»)
    if (!sForm.id && cls) {
      const dup = findDuplicateStudent(cls.students, sForm);
      if (dup) {
        undo.show(`این دانش‌آموز در همین کلاس ثبت شده است: ${dup.name}`, undefined, { icon: 'information-circle-outline', ms: 3600 });
        return;
      }
    }
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: sForm.id ? c.students.map((s) => s.id === sForm.id ? { ...s, ...sForm } : s) : [...c.students, { ...sForm, id: uid() }] }) }));
    setSOpen(false);
  };
  const removeStudent = (id: string) => {
    const before = data;
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.filter((s) => s.id !== id) }) }));
    undo.show('دانش‌آموز حذف شد', () => update(() => before));
  };

  const setRep = (student: Student, value: boolean) => {
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, isRep: value } : s) }) }));
    setRepConfirm(null);
  };

  const addRecord = (student: Student, type: StudentRecordType, note: string) => {
    const [y, m, dd] = todayJalali();
    const rec: StudentRecord = { id: uid(), type, date: jalaliKey(y, m, dd), note: note.trim() || undefined };
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, records: [rec, ...(s.records || [])] } : s) }) }));
    setRecAdd(null); setRecNote('');
  };
  const removeRecord = (student: Student, recId: string) => {
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, records: (s.records || []).filter((r) => r.id !== recId) } : s) }) }));
  };

  // ---- یادداشت‌های تاریخ‌دار ----
  const makeNote = (): DatedNote | null => {
    if (!noteText.trim()) return null;
    return { id: uid(), date: (noteDate || '').trim() || todayStr, text: noteText.trim() };
  };
  const addStudentNote = (student: Student) => {
    const n = makeNote();
    if (!n) return;
    update((d) => ({ ...d, classes: d.classes.map((c) => ({ ...c, students: c.students.map((s) => s.id === student.id ? { ...s, notes: [n, ...(s.notes || [])] } : s) })) }));
    setNoteText('');
  };
  const removeStudentNote = (studentId: string, noteId: string) => {
    const before = data;
    update((d) => ({ ...d, classes: d.classes.map((c) => ({ ...c, students: c.students.map((s) => s.id === studentId ? { ...s, notes: (s.notes || []).filter((n) => n.id !== noteId) } : s) })) }));
    undo.show('یادداشت حذف شد', () => update(() => before));
  };
  // ---- class ----
  /** بازکردن شیت «کلاس جدید» */
  const openNewClass = () => { setCEditId(null); setCName(''); setCGrade(''); setCOpen(true); };
  /** بازکردن شیت «ویرایش کلاس» */
  const openEditClass = (c: SchoolClass) => { setCEditId(c.id); setCName(c.name); setCGrade(c.grade || ''); setCOpen(true); };

  /**
   * ذخیرهٔ کلاس (نو یا ویرایش‌شده).
   * در ویرایش، نام جدید در برنامهٔ کلاسی، امتحان‌ها و جلسات هم اعمال می‌شود
   * تا نام قدیمی در هیچ بخشی از برنامه باقی نماند.
   */
  const saveClass = () => {
    const name = cName.trim();
    if (!name) {
      undo.show('نام کلاس را وارد کن؛ مثلاً «۷ٰ۱ الف».', undefined, { icon: 'alert-circle-outline', ms: 3200 });
      return;
    }
    if (cEditId) {
      const old = data.classes.find((c) => c.id === cEditId);
      const oldName = old?.name || '';
      update((d) => ({
        ...d,
        classes: updateClass(d.classes, cEditId, { name, grade: cGrade }),
        ...renameClassReferences(oldName, name, d),
      }));
      setCName(''); setCGrade(''); setCEditId(null); setCOpen(false);
      return;
    }
    const id = uid();
    update((d) => ({ ...d, classes: addClass(d.classes, { id, name, grade: cGrade, students: [] }) }));
    setClassId(id); setCName(''); setCGrade(''); setCOpen(false);
  };
  /**
   * حذف کلاس — ایراد گزارش‌شدهٔ معلم (۱٫۱٫۲۱):
   *   «وقتی حداقل دو کلاس داشته باشیم گزینهٔ حذف هست؛ وقتی یکی بماند، علامت حذف می‌رود.»
   * پیش‌تر شرط `data.classes.length > 1` بود؛ حالا حذف همیشه در دسترس است، ولی با
   * **تأیید پیش از حذف** و **۵ ثانیه فرصت بازگرداندن** (همان الگوی بقیهٔ فهرست‌ها)،
   * چون با حذف کلاس، دانش‌آموزان و پروندهٔ همان کلاس هم از فهرست خارج می‌شوند.
   */
  const classDelete = useDeleteFlow<SchoolClass>({
    labelOf: (c) => c.name,
    remove: (c) => {
      const snapshot = data;
      const rest = data.classes.filter((x) => x.id !== c.id);
      const nextId = rest[0]?.id || '';
      update((d) => ({ ...d, classes: d.classes.filter((x) => x.id !== c.id) }));
      setClassId((current) => (current === c.id ? nextId : current));
      return () => {
        update(() => snapshot);
        setClassId(c.id);
      };
    },
    message: (c) => `کلاس «${c.name}» حذف شد`,
  });

  // ---- وارد کردن اطلاعات دانش‌آموزان (XLSX / CSV) ----
  const openExcelImport = async () => {
    setIErr(''); setIBusy(true);
    try {
      const res = await pickStudentsFile();
      if (res.error === 'cancel') return;
      if (res.error === 'too-large') {
        setIErr('حجم فایل بیش از حد مجاز است (عکس تا ۲۰ مگابایت و PDF تا ۳ مگابایت). فایل کوچک‌تری انتخاب کنید.');
        setIGrid([]); setIOpen(true); return;
      }
      if (res.error === 'read') { setIErr('فایل خوانده نشد. لطفاً فایل را دوباره انتخاب کنید.'); setIGrid([]); setIOpen(true); return; }
      if (res.error === 'unsupported') {
        setIErr('فقط Excel (XLS/XLSX)، CSV، PDF، Word (.docx) و عکس متن (PNG/JPEG/WebP) پذیرفته می‌شوند؛ فایل‌های دیگر ورودی نیستند.');
        setIGrid([]); setIOpen(true); return;
      }
      // PDF / عکس: خواندن متن سمت سرور (استخراج PDF یا خواندن تصویر) و تبدیل به فهرست
      if (res.upload) {
        const out = await importStudentsAI({ fileName: res.upload.fileName, mime: res.upload.mime, data: res.upload.data });
        if (!out.ok) {
          setIErr(out.message || 'سند خوانده نشد؛ دوباره تلاش کن.');
          setIGrid([]); setIOpen(true); return;
        }
        const grid = csvTextToGrid(out.csv);
        const students = rowsToStudents(grid);
        if (!students.length) {
          setIErr('در این سند دانش‌آموزی شناسایی نشد. PDF باید فهرست کلاس و نام دانش‌آموزان را داشته باشد؛ نسخهٔ واضح‌تر یا تصویر صفحه را امتحان کن.');
          setIGrid([]); setIOpen(true); return;
        }
        // کلاس و شعبهٔ سربرگ سند: پیشنهاد مقصد، نه تصمیم خودکار
        const hint: ClassHint = {
          ...(out.className ? { className: out.className } : {}),
          ...(out.section ? { section: out.section } : {}),
        };
        const match = matchClassByName(data.classes || [], hint);
        setIHint(hint.className || hint.section ? hint : null);
        setITarget(
          match.kind === 'existing'
            ? { kind: 'existing', id: match.id }
            : match.suggestedName
              ? { kind: 'new', name: match.suggestedName }
              : { kind: 'current' },
        );
        setIFamilyFirst(false);
        setIFamTouched(false);
        setIOverrides({});
        setIEditCol(null);
        setIGrid(grid);
        setIOpen(true);
        return;
      }
      if (!res.students.length) {
        setIErr('در این فایل دانش‌آموزی شناسایی نشد. فایل Excel/CSV باید ستون‌هایی مانند «نام»، «نام خانوادگی»، «نام پدر»، «کد ملی»، «تلفن» یا «تاریخ تولد» داشته باشد.');
        setIGrid([]); setIOpen(true); return;
      }
      setIHint(null);
      setITarget({ kind: 'current' });
      setIFamilyFirst(false);
      setIFamTouched(false); // ترتیب نام از خود فایل حدس زده می‌شود
      setIOverrides({});
      setIEditCol(null);
      setIGrid(res.grid);
      setIOpen(true);
    } finally {
      setIBusy(false);
    }
  };

  // کلاس هم‌نام با سربرگ سند (اگر بود) — فقط برای پیشنهاد
  const iMatch = useMemo(() => matchClassByName(data.classes || [], iHint), [data.classes, iHint]);
  /** نام پیشنهادی برای کلاس تازه (از سند یا از کلاس هم‌نام) */
  const iSuggested = iMatch.kind === 'existing' ? iMatch.name : iMatch.suggestedName;

  // کلاسی که دانش‌آموزان در آن می‌نشینند (مقصد تأییدشده)
  const importTargetClass = useMemo<SchoolClass | null>(() => {
    if (iTarget.kind === 'existing') return (data.classes || []).find((c) => c.id === iTarget.id) || null;
    if (iTarget.kind === 'new') return null;
    return data.classes.find((c) => c.id === classId) || null;
  }, [iTarget, data.classes, classId]);

  // دانش‌آموز تکراری دوباره ثبت نمی‌شود؛ فقط فیلدهای خالی‌اش پر می‌شود
  const doImport = () => {
    if (!iRows.length) return;
    const creating = iTarget.kind === 'new';
    const targetId = creating
      ? uid()
      : iTarget.kind === 'existing'
        ? iTarget.id
        : classId;
    const baseClasses = data.classes || [];
    const targetStudents = creating
      ? []
      : (baseClasses.find((c) => c.id === targetId)?.students || []);
    const res = mergeImportedStudents(targetStudents, iRows, uid);
    const newName = creating && iTarget.kind === 'new' ? iTarget.name.trim() : '';
    update((d) => {
      const classes = creating
        ? addClass(d.classes || [], { id: targetId, name: newName || 'کلاس بدون نام', students: [] })
        : (d.classes || []);
      return {
        ...d,
        classes: classes.map((c) => {
          if (c.id !== targetId) return c;
          const patches = new Map(res.updates.map((u) => [u.id, u.patch]));
          const students = c.students.map((s) => (patches.has(s.id) ? { ...s, ...patches.get(s.id)! } : s));
          return { ...c, students: [...students, ...res.added] };
        }),
      };
    });
    // کاربر بعد از تأیید باید همان کلاسی را ببیند که پر شد (کلاس تازه یا کلاس موجود)
    if (targetId !== classId) setClassId(targetId);
    const hasDuplicateError = res.duplicates > 0 || res.ambiguous > 0;
    const where = creating ? `کلاس تازهٔ «${newName || 'کلاس بدون نام'}» ساخته شد؛ ` : '';
    undo.show(
      `${where}${hasDuplicateError ? `خطای دانش‌آموز تکراری: ${mergeSummary(res)}` : mergeSummary(res)}`,
      undefined,
      { icon: hasDuplicateError ? 'alert-circle-outline' : 'checkmark-circle-outline', ms: 6000 },
    );
    setIGrid([]); setIOpen(false); setIHint(null); setITarget({ kind: 'current' });
  };
  const importCount = iRows.length;
  // پیش‌نمایش: کدام ردیف تازه است و کدام از قبل در کلاس هست
  const importPreview = useMemo(
    () => mergeImportedStudents(importTargetClass?.students || [], iRows, () => 'preview'),
    [importTargetClass, iRows],
  );

  const reps = cls ? cls.students.filter((s) => s.isRep) : [];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && <Header title="کلاس‌ها و دانش‌آموزان" subtitle="مدیریت کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی" onBack={onBack} />}
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          {data.classes.length > 0 ? (
            <Row gap={8} style={{ marginBottom: 8 }}>
              <View style={{ flex: 1 }}><SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} /></View>
            </Row>
          ) : (
            /* آخرین کلاس هم قابل حذف است؛ پس این حالت واقعاً رخ می‌دهد و باید راه بازگشت داشته باشد */
            <EmptyState
              icon="easel-outline"
              title="هنوز کلاسی نداری"
              subtitle="کلاس بساز، بعد دانش‌آموزان را اضافه کن یا فایل اکسل/عکس فهرست را وارد کن."
              action={(
                <Row gap={8} style={{ justifyContent: 'center' }}>
                  <Button label="ساخت کلاس جدید" icon="add" onPress={openNewClass} />
                  <Pressable accessibilityLabel="وارد کردن اطلاعات" onPress={openExcelImport} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 44, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card }}>
                    <Ionicons name="cloud-upload-outline" size={17} color={theme.subtext} />
                    <T weight="700" size={12.5} color={theme.subtext}>{iBusy ? 'در حال خواندن…' : 'وارد کردن اطلاعات'}</T>
                  </Pressable>
                </Row>
              )}
            />
          )}
          {data.classes.length > 0 && (
          <View ref={tToolbar as any} collapsable={false}>
        <Row gap={8} style={{ marginBottom: 12 }}>
            <Pressable onPress={openNewClass} style={{ flex: 1, backgroundColor: theme.primarySoft, paddingVertical: 12, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 8 }}><Ionicons name="add" size={18} color={theme.primary} /><T weight="700" color={theme.primary} size={13}>کلاس جدید</T></Pressable>
            <Pressable accessibilityLabel="وارد کردن اطلاعات" onPress={openExcelImport} style={{ flex: 1, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 8 }}><Ionicons name="cloud-upload-outline" size={18} color={theme.subtext} /><T weight="700" color={theme.subtext} size={13}>{iBusy ? 'در حال خواندن…' : 'وارد کردن اطلاعات'}</T></Pressable>
          </Row></View>
          )}

          {/* class stats card */}
          {cls && (
            <Card style={{ marginBottom: 12 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <Row gap={10}><View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="easel-outline" size={22} color={theme.primary} /></View><View><T weight="800" size={16}>{cls.name}</T><T size={12} color={theme.muted}>{cls.grade ? `پایه ${cls.grade}` : 'کلاس'}</T></View></Row>
                <Row gap={10} style={{ alignItems: 'center' }}>
                  {cls ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="ویرایش کلاس" onPress={() => openEditClass(cls)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="create-outline" size={20} color={theme.primary} />
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel="حذف کلاس" onPress={() => cls && classDelete.ask(cls)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                </Row>
              </Row>
              <Row gap={8}>
                <StatBox theme={theme} label="دانش‌آموز" value={cls.students.length} color={theme.primary} />
                <View style={{ flex: 2, backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, justifyContent: 'center' }}>
                  <Row gap={6} style={{ alignItems: 'center' }}>
                    <Ionicons name="ribbon-outline" size={15} color={theme.success} />
                    <T size={11.5} color={theme.muted}>نمایندهٔ کلاس</T>
                  </Row>
                  <T size={13} weight="800" color={reps.length ? theme.text : theme.muted} numberOfLines={1} style={{ marginTop: 4 }}>
                    {reps.length ? reps[0].name : 'تعیین نشده'}
                  </T>
                </View>
              </Row>
            </Card>
          )}

          {/* وقتی هیچ کلاسی نیست، حالت خالی کلاس کافی است؛ تکرار «دانش‌آموزی ثبت نشده» گیج‌کننده بود */}
          {!cls ? null : cls.students.length === 0 ? <EmptyState icon="person-add-outline" title="دانش‌آموزی ثبت نشده" subtitle="با دکمه + یا ورود از اکسل اضافه کنید" /> : (
            <View ref={tList as any} collapsable={false}>
              <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>برای مشاهده سوابق روی نام بزنید • برای تعیین نماینده ۳ ثانیه نگه دارید</T>
              {cls.students.map((st, i) => {
                const s = attStats(st.id);
                return (
                  <Pressable key={st.id} accessibilityRole="button" accessibilityLabel={`پروندهٔ ${st.name}`} onPress={() => setDetail(st)} onLongPress={() => setRepConfirm(st)} delayLongPress={3000}>
                    <Card style={{ marginBottom: 8 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Row gap={10} style={{ flex: 1 }}>
                          <View style={{ width: 34, height: 34, borderRadius: 20, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}><T size={13} weight="700" color={theme.subtext}>{toFa(i + 1)}</T></View>
                          <View style={{ flex: 1 }}>
                            <Row gap={6}><T weight="600">{st.name}</T>{st.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}><T size={11.5} weight="700" color={theme.success}>نماینده</T></View>}</Row>
                            <T size={12} color={theme.muted}>{st.parentPhone ? toFa(st.parentPhone) : 'بدون شماره'}{(s.absence || s.late) ? ` • غیبت ${toFa(s.absence)} • تأخیر ${toFa(s.late)}` : ''}</T>
                          </View>
                        </Row>
                        <Row gap={12}>
                          <Pressable accessibilityLabel="ویرایش دانش‌آموز" onPress={() => { setSForm(st); setSOpen(true); }} hitSlop={6} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                          <Pressable accessibilityLabel="حذف دانش‌آموز" onPress={() => removeStudent(st.id)} hitSlop={6} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                        </Row>
                      </Row>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

      <FAB
        bottom={104}
        label="افزودن"
        onPress={() => {
          if (!cls) { openNewClass(); return; }
          setSForm({ id: '', name: '', fatherName: '', parentPhone: '', studentCode: '', nationalId: '', birthDate: '', flags: {} });
          setSOpen(true);
        }}
      />

      {/* تأیید حذف کلاس — همیشه در دسترس، حتی برای آخرین کلاس */}
      <ConfirmDeleteSheet
        visible={!!classDelete.pending}
        title="حذف کلاس"
        name={classDelete.pending?.name}
        note={
          data.classes.length <= 1
            ? 'این آخرین کلاس است. دانش‌آموزان، حضور و غیاب و نمرات ثبت‌شدهٔ همین کلاس از فهرست خارج می‌شوند. تا ۵ ثانیه فرصت بازگرداندن داری؛ بعد از آن حذف قطعی می‌شود.'
            : 'دانش‌آموزان و پروندهٔ همین کلاس از فهرست خارج می‌شوند. تا ۵ ثانیه فرصت بازگرداندن داری؛ بعد از آن حذف قطعی می‌شود.'
        }
        onCancel={classDelete.cancel}
        onConfirm={classDelete.confirm}
      />

      {/* student edit sheet */}
      <Sheet visible={sOpen} onClose={() => setSOpen(false)} title={sForm.id ? 'ویرایش دانش‌آموز' : 'دانش‌آموز جدید'}>
        <Field label="نام و نام خانوادگی" value={sForm.name} onChangeText={(t) => setSForm({ ...sForm, name: t })} />
        <Field label="نام پدر" value={sForm.fatherName || ''} onChangeText={(t) => setSForm({ ...sForm, fatherName: t })} placeholder="مثلاً حسن" />
        <Field label="شماره تماس اولیا" value={sForm.parentPhone || ''} onChangeText={(t) => setSForm({ ...sForm, parentPhone: t })} placeholder="09120000000" keyboardType="phone-pad" />
        <Field label="کد دانش‌آموزی (اختیاری)" value={sForm.studentCode || ''} onChangeText={(t) => setSForm({ ...sForm, studentCode: t })} keyboardType="number-pad" placeholder="همان کد دفتر آمار مدرسه" />
        <Field label="کد ملی (اختیاری)" value={sForm.nationalId || ''} onChangeText={(t) => setSForm({ ...sForm, nationalId: t })} keyboardType="number-pad" />
        <DateField label="تاریخ تولد (شمسی، اختیاری)" value={sForm.birthDate || ''} onChange={(k) => setSForm({ ...sForm, birthDate: k })} />

        <T size={12.5} weight="600" color={theme.subtext} style={{ marginBottom: 8 }}>وضعیت‌های خاص (چند مورد را می‌توانی انتخاب کنی)</T>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {STUDENT_FLAGS.map((f) => {
            const on = !!(sForm.flags && sForm.flags[f.key]);
            return (
              <Pressable
                key={f.key}
                accessibilityLabel={f.label}
                onPress={() => setSForm({ ...sForm, flags: { ...(sForm.flags || {}), [f.key]: !on } })}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: on ? f.color + '1F' : theme.cardAlt, borderWidth: 1.2, borderColor: on ? f.color : theme.border }}
              >
                <Ionicons name={f.icon as any} size={16} color={on ? f.color : theme.muted} />
                <T size={12.5} weight={on ? '700' : '500'} color={on ? f.color : theme.subtext}>{f.label}</T>
              </Pressable>
            );
          })}
        </View>

        <Button label="ذخیره" icon="save-outline" onPress={saveStudent} />
      </Sheet>

      <Sheet visible={cOpen} onClose={() => setCOpen(false)} title={cEditId ? 'ویرایش کلاس' : 'کلاس جدید'}>
        <Field label="نام کلاس" value={cName} onChangeText={setCName} placeholder="۷ٰ١ الف" />
        <Field label="پایه (اختیاری)" value={cGrade} onChangeText={setCGrade} placeholder="هفتم" />
        {cEditId ? (
          <T size={11.5} color={theme.muted} style={{ marginBottom: 8, lineHeight: 18 }}>
            با تغییر نام کلاس، همین نام در برنامهٔ کلاسی، برنامهٔ امتحانی و جلسات با اولیا هم به‌روز می‌شود.
          </T>
        ) : null}
        <Button label={cEditId ? 'ذخیرهٔ تغییرات' : 'افزودن کلاس'} icon={cEditId ? 'save-outline' : 'add'} onPress={saveClass} />
      </Sheet>

      <Sheet
        visible={iOpen}
        onClose={() => { setIOpen(false); setIGrid([]); }}
        title="وارد کردن اطلاعات"

        footer={importPreview ? (
          <>
            <Button
              label={iTarget.kind === 'new'
                ? `${importPreview.added.length ? `ساختن کلاس «${iTarget.name}» و افزودن ${toFa(importPreview.added.length)} دانش‌آموز` : `ساختن کلاس «${iTarget.name}»`}`
                : importPreview.added.length
                  ? `افزودن ${toFa(importPreview.added.length)} دانش‌آموز به «${importTargetClass?.name || 'کلاس'}»`
                  : importPreview.updates.length
                    ? `تکمیل اطلاعات ${toFa(importPreview.updates.length)} دانش‌آموز`
                    : 'ثبت‌نکردن موارد تکراری'}
              icon="cloud-upload-outline"
              onPress={doImport}
            />
            <Button label="انتخاب فایل دیگر" icon="folder-open-outline" variant="ghost" onPress={openExcelImport} style={{ marginTop: 8 }} />
          </>
        ) : undefined}
      >
        {iErr ? (
          <>
            <Card style={{ marginBottom: 12, backgroundColor: theme.cardAlt }}><Row gap={10}><Ionicons name="alert-circle-outline" size={20} color={theme.danger} /><T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>{iErr}</T></Row></Card>
            <Button label="انتخاب فایل دیگر" icon="folder-open-outline" variant="soft" onPress={openExcelImport} />
          </>
        ) : (
          <>
            <T size={12.5} color={theme.subtext} style={{ marginBottom: 8, lineHeight: 22 }}>
              فایل Excel (XLS/XLSX)، CSV، PDF، Word (.docx) یا عکس متن را انتخاب کنید. پیش‌نمایش اسامی و مشخصات را پیش از ثبت بازبینی کنید؛ فهرست PDF اسکن‌شده هم با تشخیص تصویری خوانده می‌شود.
            </T>
            {iHint && (iHint.className || iHint.section) ? (
              <Card style={{ marginBottom: 12, backgroundColor: theme.cardAlt }}>
                <Row gap={8} style={{ alignItems: 'center' }}>
                  <Ionicons name="albums-outline" size={18} color={theme.primary} />
                  <T size={13} weight="800" face="body" color={theme.primary}>کلاس از سربرگ سند خوانده شد</T>
                </Row>
                <T size={12} color={theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>
                  {iHint.className ? `کلاس: «${iHint.className}»` : ''}
                  {iHint.section ? `${iHint.className ? ' · ' : ''}شعبه: «${iHint.section}»` : ''}
                  {' — '}مقصد را تأیید کنید؛ بدون تأیید شما هیچ کلاسی ساخته نمی‌شود.
                </T>
                <View style={{ marginTop: 10, flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                  {iMatch.kind === 'existing' ? (
                    <Pressable
                      accessibilityLabel={`افزودن به کلاس ${iMatch.name}`}
                      onPress={() => setITarget({ kind: 'existing', id: iMatch.id })}
                      style={{
                        backgroundColor: iTarget.kind === 'existing' && iTarget.id === iMatch.id ? theme.primary : theme.card,
                        borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8,
                        borderWidth: 1, borderColor: theme.primary,
                      }}
                    >
                      <T size={12} weight="700" color={iTarget.kind === 'existing' && iTarget.id === iMatch.id ? inkOn(theme.primary, theme) : theme.primary}>
                        افزودن به کلاس موجود «{iMatch.name}»
                      </T>
                    </Pressable>
                  ) : null}
                  {iSuggested ? (
                    <Pressable
                      accessibilityLabel={`ساختن کلاس ${iSuggested}`}
                      onPress={() => setITarget({ kind: 'new', name: iSuggested })}
                      style={{
                        backgroundColor: iTarget.kind === 'new' ? theme.primary : theme.card,
                        borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8,
                        borderWidth: 1, borderColor: theme.border,
                      }}
                    >
                      <T size={12} weight="700" color={iTarget.kind === 'new' ? inkOn(theme.primary, theme) : theme.subtext}>
                        ساختن کلاس تازه «{iSuggested}»
                      </T>
                    </Pressable>
                  ) : null}
                  {cls ? (
                    <Pressable
                      accessibilityLabel={`افزودن به کلاس جاری ${cls.name}`}
                      onPress={() => setITarget({ kind: 'current' })}
                      style={{
                        backgroundColor: iTarget.kind === 'current' ? theme.primary : theme.card,
                        borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8,
                        borderWidth: 1, borderColor: theme.border,
                      }}
                    >
                      <T size={12} weight="700" color={iTarget.kind === 'current' ? inkOn(theme.primary, theme) : theme.subtext}>
                        افزودن به کلاس جاری «{cls.name}»
                      </T>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            ) : null}
            {iTarget.kind === 'new' ? (
              <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
                <Row gap={8} style={{ alignItems: 'center' }}>
                  <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
                  <T size={12.5} weight="800" face="body" color={theme.primary}>مقصد: {targetLabel(iTarget, data.classes || [])}</T>
                </Row>
                <T size={11.5} color={theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>
                  با زدن دکمهٔ پایین، این کلاس ساخته می‌شود و دانش‌آموزان فهرست داخلش می‌نشینند. اگر نام درست نیست، دکمهٔ «کلاس جاری» را بزنید یا بعداً نام کلاس را ویرایش کنید.
                </T>
              </Card>
            ) : null}
            <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
              <Row gap={8}><Ionicons name="document-text-outline" size={18} color={theme.primary} /><T size={13} weight="800" face="body" color={theme.primary}>{toFa(importCount)} دانش‌آموز شناسایی شدند</T></Row>
              <T size={11.5} color={importPreview.duplicates || importPreview.ambiguous ? theme.warning : theme.subtext} style={{ marginTop: 4, lineHeight: 20 }}>
                {importPreview.duplicates || importPreview.ambiguous
                  ? `${toFa(importPreview.duplicates)} مورد از قبل در کلاس هست (کد ملی یا نام و نام پدر یکسان)؛ دوباره اضافه نمی‌شود و فقط مشخصات خالی‌اش تکمیل می‌شود.${importPreview.ambiguous ? ` ${toFa(importPreview.ambiguous)} مورد هم‌نام به‌دلیل ابهام تا بررسی نام پدر/کد ملی افزوده نمی‌شود.` : ''}`
                  : `به ${targetLabel(iTarget, data.classes || [])} افزوده می‌شوند.`}
              </T>
            </Card>
            {iParsed && iParsed.mapping.columns.length > 0 && (
              <Card style={{ marginBottom: 8, backgroundColor: theme.cardAlt }}>
                <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
                  <Ionicons name="sparkles-outline" size={15} color={theme.primary} />
                  <T size={12} weight="800">ستون‌های شناسایی‌شده (هوشمند)</T>
                </Row>
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                  {iParsed.mapping.columns.map((c) => (
                    <Pressable
                      key={c.index}
                      accessibilityLabel={`اصلاح ستون ${c.header || c.index}`}
                      onPress={() => setIEditCol(iEditCol === c.index ? null : c.index)}
                      style={{
                        backgroundColor: iEditCol === c.index ? theme.primary : theme.primarySoft,
                        borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
                        flexDirection: 'row-reverse', alignItems: 'center', gap: 4,
                      }}
                    >
                      <T size={11.5} weight="700" color={iEditCol === c.index ? inkOn(theme.primary, theme) : theme.primary}>{ROLE_LABEL[c.role]} ← {c.header || 'بدون عنوان'}</T>
                      <Ionicons name="create-outline" size={11.5} color={iEditCol === c.index ? inkOn(theme.primary, theme) : theme.primary} />
                    </Pressable>
                  ))}
                </View>
                <T size={11.5} color={theme.muted} style={{ marginTop: 8 }}>اگر ستونی اشتباه تشخیص داده شد، روی آن بزنید و نقشش را درست کنید.</T>

                {iEditCol !== null && (
                  <View style={{ marginTop: 8, backgroundColor: theme.card, borderRadius: 12, padding: 8, borderWidth: 1, borderColor: theme.border }}>
                    <T size={11.5} weight="800" face="body" color={theme.subtext} style={{ marginBottom: 8 }}>
                      نقش ستون «{iParsed.mapping.headers[iEditCol] || `ستون ${toFa(iEditCol + 1)}`}»
                    </T>
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                      {(['name', 'first', 'last', 'father', 'nid', 'phone', 'birth', 'class', 'row', 'other'] as ColRole[]).map((r) => {
                        const active = iParsed.mapping.roles[iEditCol] === r;
                        return (
                          <Pressable
                            key={r}
                            accessibilityLabel={`نقش ${ROLE_LABEL[r]}`}
                            onPress={() => { setIOverrides({ ...iOverrides, [iEditCol]: r }); setIEditCol(null); }}
                            style={{
                              backgroundColor: active ? theme.primary : theme.cardAlt,
                              borderRadius: 999, paddingHorizontal: 8, paddingVertical: 8,
                              borderWidth: 1, borderColor: active ? theme.primary : theme.border,
                            }}
                          >
                            <T size={11.5} weight="700" color={active ? inkOn(theme.primary, theme) : theme.subtext}>{ROLE_LABEL[r]}</T>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
                {iParsed.mapping.roles.includes('first') && iParsed.mapping.roles.includes('last') && (
                  <Pressable
                    accessibilityLabel="تغییر ترتیب نام"
                    onPress={() => { setIFamTouched(true); setIFamilyFirst((v) => (iFamTouched ? !v : !(iParsed?.mapping.familyFirst ?? false))); }}
                    style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 8, backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8, borderWidth: 1, borderColor: theme.border }}
                  >
                    <Ionicons name="swap-horizontal" size={16} color={theme.primary} />
                    <T size={11.5} weight="700" color={theme.subtext} style={{ flex: 1 }}>
                      ترتیب نام در اپ: {(iFamTouched ? iFamilyFirst : (iParsed?.mapping.familyFirst ?? false)) ? 'نام خانوادگی + نام' : 'نام + نام خانوادگی'}
                    </T>
                    <Ionicons name="repeat-outline" size={15} color={theme.muted} />
                  </Pressable>
                )}
                {!!iParsed.warnings.length && (
                  <T size={11.5} color={theme.muted} style={{ marginTop: 8, lineHeight: 18 }}>{iParsed.warnings.join(' ')}</T>
                )}
              </Card>

            )}
            {iRows.map((r, i) => {
              const status = importPreview.statuses[i];
              const dup = status !== 'new';
              return (
                <Row key={`${r.name}-${i}`} gap={8} style={{ justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                  <View style={{ flex: 1 }}>
                    <T size={12.5} weight="600" numberOfLines={1}>{r.name}</T>
                    <T size={11.5} color={theme.muted} numberOfLines={1}>
                      {[r.fatherName ? `پدر: ${r.fatherName}` : '', r.studentCode ? `کد دانش‌آموزی ${toFa(r.studentCode)}` : '',
                        r.nationalId ? `کد ملی ${toFa(r.nationalId)}` : '', r.parentPhone ? `تلفن ${toFa(r.parentPhone)}` : '', r.birthDate ? `تولد ${toFa(r.birthDate)}` : ''].filter(Boolean).join(' · ') || 'اطلاعات تکمیلی ندارد'}
                    </T>
                  </View>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
                    <Ionicons name={dup ? 'alert-circle-outline' : 'checkmark-circle'} size={17} color={dup ? theme.warning : theme.success} />
                    <T size={10.5} weight="700" color={dup ? theme.warning : theme.success}>
                      {status === 'ambiguous' ? 'نیازمند بررسی' : dup ? 'تکراری' : 'تازه'}
                    </T>
                  </View>
                </Row>
              );
            })}
          </>
        )}
      </Sheet>

      {/* representative confirm */}
      <Sheet visible={!!repConfirm} onClose={() => setRepConfirm(null)} title="نماینده کلاس">
        {repConfirm && (
          <>
            <Card style={{ marginBottom: 16, backgroundColor: theme.cardAlt }}><Row gap={10}><Ionicons name="ribbon-outline" size={22} color={theme.primary} /><T style={{ flex: 1 }}>{repConfirm.isRep ? `«${repConfirm.name}» هم‌اکنون نماینده است. لغو انتخاب شود؟` : `«${repConfirm.name}» به عنوان نماینده کلاس انتخاب شود؟`}</T></Row></Card>
            <Row gap={10}>
              <View style={{ flex: 1 }}><Button label={repConfirm.isRep ? 'لغو نمایندگی' : 'تأیید نماینده'} icon={repConfirm.isRep ? 'close' : 'checkmark'} variant={repConfirm.isRep ? 'danger' : 'primary'} onPress={() => setRep(repConfirm, !repConfirm.isRep)} /></View>
              <View style={{ flex: 1 }}><Button label="انصراف" icon="arrow-undo-outline" variant="ghost" onPress={() => setRepConfirm(null)} /></View>
            </Row>
          </>
        )}
      </Sheet>

      {/* student detail / records */}
      <Sheet visible={!!liveDetail} onClose={() => setDetail(null)} title="پرونده دانش‌آموز">
        {liveDetail && (
          <>
            <Card style={{ marginBottom: 12 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={10} style={{ flex: 1 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 24, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={24} color={theme.primary} /></View>
                  <View style={{ flex: 1 }}><Row gap={6}><T weight="800" size={16}>{liveDetail.name}</T>{liveDetail.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}><T size={11.5} weight="700" color={theme.success}>نماینده</T></View>}</Row><T size={12} color={theme.muted}>{liveDetail.parentPhone ? toFa(liveDetail.parentPhone) : 'بدون شماره تماس'}{liveDetail.birthDate ? ` · تولد ${toFa(liveDetail.birthDate)}` : ''}</T>
                  <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>{liveDetail.fatherName ? `نام پدر: ${liveDetail.fatherName}` : 'نام پدر ثبت نشده'}{liveDetail.studentCode ? ` · کد دانش‌آموزی ${toFa(liveDetail.studentCode)}` : ''}{liveDetail.nationalId ? ` · کد ملی ${toFa(liveDetail.nationalId)}` : ''}</T>
                  {!!(liveDetail.flags && STUDENT_FLAGS.some((f) => liveDetail.flags?.[f.key])) && (
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      {STUDENT_FLAGS.filter((f) => liveDetail.flags?.[f.key]).map((f) => (
                        <View key={f.key} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: f.color + '1A', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
                          <Ionicons name={f.icon as any} size={12} color={f.color} />
                          <T size={11.5} weight="700" color={f.color}>{f.label}</T>
                        </View>
                      ))}
                    </View>
                  )}</View>
                </Row>
              </Row>
              {liveDetail.parentPhone && (
                <Button label="ارسال پیامک به اولیا" icon="chatbubble-ellipses-outline" variant="soft" style={{ marginTop: 12 }} onPress={() => contact.open({ name: `اولیای ${liveDetail.name}`, phone: liveDetail.parentPhone!, smsBody: 'اولیای محترم، دربارهٔ وضعیت فرزندتان نیاز به هماهنگی داریم. کار معلم' })} />
              )}
            </Card>

            {(() => {
              const studentId = liveDetail.id;
              const avg = gradeAverage(data.grades, studentId);
              const declining = hasDecline(data.grades, studentId);
              const recentGrades = numericGradesFor(data.grades, studentId, classId).slice(-6);
              const delivered = (data.homework || []).filter((h) => h.classId === classId && (h.deliveredIds || []).includes(studentId)).length;
              const due = (data.homework || []).filter((h) => h.classId === classId).length;
              const progressText = [
                `پیشرفت تحصیلی ${liveDetail.name}`,
                avg == null ? 'نمرهٔ عددی ثبت نشده است.' : `میانگین کلی: ${toFa(avg.toFixed(1))} از ۲۰`,
                `حضور: ${toFa(attStats(studentId).absence)} غیبت، ${toFa(attStats(studentId).late)} تأخیر`,
                `تکلیف: ${toFa(delivered)} از ${toFa(due)} تحویل داده‌شده`,
                declining ? 'روند نزولی اخیر؛ تکلیف جبرانی و گفت‌وگوی کوتاه پیشنهاد می‌شود.' : 'روند اخیر نگران‌کننده نیست.',
              ].join('\n');
              return (
                <Card style={{ marginBottom: 16 }}>
                  <Row gap={8} style={{ marginBottom: 8 }}>
                    <Ionicons name="trending-up-outline" size={20} color={theme.primary} />
                    <T size={14} weight="800">پیگیری فردی و پیشرفت</T>
                  </Row>
                  {recentGrades.length > 0 && (
                    <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-end', height: 70, gap: 8, marginBottom: 8 }}>
                      {recentGrades.map((g, i) => {
                        const value = Number(g.value);
                        const height = Number.isFinite(value) ? Math.max(8, Math.min(62, (value / 20) * 62)) : 8;
                        return (
                          <View key={g.id} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 62 }}>
                            <View style={{ width: '72%', height, borderRadius: 8, backgroundColor: declining ? theme.warning : theme.primary }} />
                            <T size={10.5} color={theme.muted} style={{ marginTop: 4 }}>{toFa(i + 1)}</T>
                          </View>
                        );
                      })}
                    </View>
                  )}
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    <Pill label={avg == null ? 'بدون نمره' : `میانگین ${toFa(avg.toFixed(1))}`} color={theme.primary} bg={theme.primarySoft} />
                    <Pill label={`${toFa(delivered)} تکلیف تحویل`} color={theme.success} bg={theme.success + '18'} />
                    {declining && <Pill label="نیاز به پیگیری" color={theme.warning} bg={theme.warning + '18'} />}
                  </Row>
                  <T size={12} color={theme.subtext} style={{ marginTop: 8, lineHeight: 20 }}>
                    {declining ? 'توصیهٔ انسانی: تکلیف جبرانی کوتاه و گفت‌وگوی انگیزشی پیشنهاد شود؛ نتیجه با معلم بازبینی شود.' : 'برای حفظ روند: بازخورد مشخص و یک گام بعدی کوچک برای این دانش‌آموز تعیین شود.'}
                  </T>
                  <Row gap={8} style={{ marginTop: 8 }}>
                    <Button label="ثبت تکلیف جبرانی" icon="book-outline" variant="soft" onPress={() => navigate('Homework')} style={{ flex: 1 }} />
                    <Button label="اشتراک خلاصه" icon="share-social-outline" variant="ghost" onPress={async () => { await shareText('خلاصهٔ پیشرفت دانش‌آموز', progressText); }} style={{ flex: 1 }} />
                  </Row>
                </Card>
              );
            })()}

            {/* attendance summary */}
            <Row gap={8} style={{ marginBottom: 12 }}>
              <StatBox theme={theme} label="غیبت (حضوروغیاب)" value={attStats(liveDetail.id).absence} color={theme.danger} />
              <StatBox theme={theme} label="تأخیر (حضوروغیاب)" value={attStats(liveDetail.id).late} color={theme.warning} />
            </Row>

            {/* سابقهٔ تاریخ‌دار حضور و غیاب (ثبت خودکار از صفحهٔ حضور) */}
            <T size={14} weight="800" style={{ marginBottom: 8 }}>سابقهٔ حضور و غیاب (با تاریخ)</T>
            {attHistory(liveDetail.id).length === 0 ? (
              <Card style={{ marginBottom: 16 }}>
                <Row gap={10}>
                  <Ionicons name="calendar-clear-outline" size={20} color={theme.muted} />
                  <T size={12} color={theme.muted} style={{ flex: 1 }}>تا امروز غیبت یا تأخیری برای این دانش‌آموز ثبت نشده است.</T>
                </Row>
              </Card>
            ) : (
              <Card style={{ marginBottom: 16, padding: 0 }}>
                {attHistory(liveDetail.id).map((h, i) => (
                  <Row key={`${h.dateKey}-${i}`} style={{ justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                    <Row gap={9} style={{ flex: 1 }}>
                      <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: (h.status === 'late' ? theme.warning : theme.danger) + '1A', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={h.status === 'late' ? 'time-outline' : 'close-circle-outline'} size={16} color={h.status === 'late' ? theme.warning : theme.danger} />
                      </View>
                      <T size={12.5} weight="700" style={{ flex: 1 }}>{dateLabelOf(h.dateKey)}</T>
                    </Row>
                    <T size={11.5} weight="800" color={h.status === 'late' ? theme.warning : theme.danger}>{h.status === 'late' ? 'تأخیر' : 'غایب'}</T>
                  </Row>
                ))}
                <T size={10.5} color={theme.muted} style={{ padding: 8, lineHeight: 17 }}>
                  این سوابق به‌طور خودکار از ثبت حضور و غیاب همان روز ساخته می‌شوند و جزو داده‌های ذخیره‌شدهٔ برنامه‌اند.
                </T>
              </Card>
            )}

            <T size={14} weight="800" style={{ marginBottom: 8 }}>ثبت سابقه جدید</T>
            <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {(Object.keys(RECORD_META) as StudentRecordType[]).map((k) => (
                <Pressable key={k} onPress={() => { setRecAdd(k); setRecNote(''); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                  <Ionicons name={RECORD_META[k].icon as any} size={16} color={theme.primary} />
                  <T size={13} weight="600" color={theme.subtext}>{RECORD_META[k].label}</T>
                </Pressable>
              ))}
            </View>

            <T size={14} weight="800" style={{ marginBottom: 8 }}>سوابق ثبت‌شده</T>
            {(liveDetail.records || []).length === 0 ? (
              <Card><Row gap={10}><Ionicons name="folder-open-outline" size={20} color={theme.muted} /><T color={theme.muted}>سابقه‌ای ثبت نشده است.</T></Row></Card>
            ) : (liveDetail.records || []).map((r) => (
              <Card key={r.id} style={{ marginBottom: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={10} style={{ flex: 1 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={RECORD_META[r.type].icon as any} size={19} color={theme.primary} /></View>
                    <View style={{ flex: 1 }}><T weight="700">{RECORD_META[r.type].label}</T><T size={12} color={theme.muted}>{toFa(r.date)}{r.note ? ` • ${r.note}` : ''}</T></View>
                  </Row>
                  <Pressable onPress={() => removeRecord(liveDetail, r.id)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
                </Row>
              </Card>
            ))}

            <View style={{ height: 6 }} />
            <T size={14} weight="800" style={{ marginBottom: 8 }}>یادداشت‌های تاریخ‌دار</T>
            <DateField label="تاریخ یادداشت (شمسی)" value={noteDate} onChange={setNoteDate} />
            <Field label="متن یادداشت" value={noteText} onChangeText={setNoteText} placeholder="مثلاً پیگیری وضعیت درسی" multiline />
            <Button label="ثبت یادداشت" icon="create-outline" variant="soft" onPress={() => addStudentNote(liveDetail)} />
            <View style={{ height: 10 }} />
            {(liveDetail.notes || []).length === 0 ? (
              <Card><Row gap={10}><Ionicons name="document-text-outline" size={20} color={theme.muted} /><T color={theme.muted}>یادداشتی ثبت نشده است.</T></Row></Card>
            ) : (liveDetail.notes || []).map((n) => (
              <NoteRow key={n.id} theme={theme} note={n} onRemove={() => removeStudentNote(liveDetail.id, n.id)} />
            ))}
          </>
        )}
      </Sheet>

      {/* add-record note sheet */}
      <Sheet visible={!!recAdd} onClose={() => setRecAdd(null)} title={recAdd ? RECORD_META[recAdd].label : ''}>
        <Field label="توضیحات (اختیاری)" value={recNote} onChangeText={setRecNote} placeholder="مثلاً علت یا جزئیات" multiline />
        <Button label="ثبت سابقه" icon="save-outline" onPress={() => { if (liveDetail && recAdd) addRecord(liveDetail, recAdd, recNote); }} />
      </Sheet>
    </View>
  );
}

function NoteRow({ theme, note, onRemove }: { theme: any; note: DatedNote; onRemove: () => void }) {
  return (
    <Card style={{ marginBottom: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={10} style={{ flex: 1 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="calendar-outline" size={17} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={11.5} weight="700" color={theme.primary}>{toFa(note.date)}</T>
            <T size={12.5} color={theme.subtext} style={{ lineHeight: 21, marginTop: 4 }}>{note.text}</T>
          </View>
        </Row>
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="حذف یادداشت" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={17} color={theme.danger} /></Pressable>
      </Row>
    </Card>
  );
}

function StatBox({ theme, label, value, color }: { theme: any; label: string; value: number; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}>
      <T weight="800" size={20} color={color}>{toFa(value)}</T>
      <T size={11.5} color={theme.muted} center style={{ marginTop: 4 }}>{label}</T>
    </View>
  );
}
