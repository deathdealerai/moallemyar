import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SelectRow, SectionHeader, SearchField, Dropdown } from '../components/ui';
import { TimeField } from '../components/Fields';
import { DatePickerJalali } from '../components/DatePickerJalali';
import { useStore, uid, Exam, filterYear } from '../lib/store';
import { toFa, weekDayNameOfKey, shortDateLabel, todayKeyJ } from '../lib/persian';
import { shareText } from '../lib/share';
import { EducationalImportSheet } from './teacher/EducationalImportSheet';
import { useUndo } from '../components/kit/snackbar';

const EXAM_TYPES = ['میان‌ترم', 'پایان‌ترم', 'کوئیز', 'مستمر'];

export function Exams({ onBack, embedded = false }: { onBack?: () => void; embedded?: boolean }) {
  const theme = useTheme();
  const undo = useUndo();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<Exam>({ id: '', subject: '', className: '', date: '', time: '', type: 'میان‌ترم', done: false });

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3200); };

  const filtered = useMemo(() => {
    const s = q.trim();
    // فقط امتحان‌های سال تحصیلی فعال (رفع باگ: امتحان‌های سال قبل در لیست می‌ماندند)
    const mine = filterYear(data.exams, data.academicYear);
    const list = s ? mine.filter((e) => `${e.subject} ${e.className} ${e.type}`.includes(s)) : mine;
    return [...list].sort((a, b) => (a.done === b.done ? a.date.localeCompare(b.date) : a.done ? 1 : -1));
  }, [data.exams, data.academicYear, q]);
  const upcoming = filtered.filter((e) => !e.done);
  const doneList = filtered.filter((e) => e.done);

  const save = () => {
    if (!form.subject.trim()) {
      undo.show('نام درس یا آزمون را وارد کن.', undefined, { icon: 'alert-circle-outline', ms: 3000 });
      return;
    }
    update((d) => {
      const exists = d.exams.some((e) => e.id === form.id);
      return { ...d, exams: exists ? d.exams.map((e) => (e.id === form.id ? { ...form, year: form.year || d.academicYear } : e)) : [...d.exams, { ...form, id: uid(), year: form.year || d.academicYear }] };
    });
    setOpen(false);
  };
  const remove = (id: string) => update((d) => ({ ...d, exams: d.exams.filter((e) => e.id !== id) }));
  const toggle = (id: string) => update((d) => ({ ...d, exams: d.exams.map((e) => (e.id === id ? { ...e, done: !e.done } : e)) }));

  const newExam = () => {
    setForm({ id: '', subject: '', className: data.classes[0]?.name || '', date: todayKeyJ(), time: '10:00', type: 'میان‌ترم', done: false });
    setOpen(true);
  };
  const editExam = (e: Exam) => { setForm({ ...e }); setOpen(true); };

  /** اشتراک‌گذاری یک امتحان در پیام‌رسان‌ها و شبکه‌های اجتماعی */
  const shareExam = async (e: Exam) => {
    const lines = [
      `📝 امتحان ${e.subject}`,
      e.className ? `🎓 کلاس: ${e.className}` : '',
      e.date ? `📅 ${weekDayNameOfKey(e.date)} ${shortDateLabel(e.date)}` : '📅 تاریخ ثبت نشده',
      e.time ? `⏰ ساعت ${toFa(e.time)}` : '',
      `🏷 نوع آزمون: ${e.type}`,
      `📌 وضعیت: ${e.done ? 'برگزار شده' : 'برگزار نشده'}`,
      data.profile.school ? `🏫 ${data.profile.school}` : '',
      '',
      'معلم‌یار — دستیار هوشمند کار معلم',
    ].filter(Boolean);
    const r = await shareText(`امتحان ${e.subject}`, lines.join('\n'));
    flash(r === 'copied' ? 'متن امتحان کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'failed' ? 'اشتراک‌گذاری ممکن نشد.' : 'متن امتحان آمادهٔ اشتراک‌گذاری شد.');
  };

  const ExamCard = ({ e }: { e: Exam }) => (
    <Card style={{ marginBottom: 10, paddingVertical: 13, opacity: e.done ? 0.72 : 1 }} onPress={() => editExam(e)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={12} style={{ flex: 1 }}>
          <Pressable onPress={() => toggle(e.id)} hitSlop={8} accessibilityLabel={e.done ? 'برگشت به برگزارنشده' : 'علامت‌زدن به‌عنوان برگزارشده'}>
            <View style={{ width: 38, height: 38, borderRadius: 10, borderWidth: 2, borderColor: e.done ? theme.success : theme.border, backgroundColor: e.done ? theme.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {e.done ? <Ionicons name="checkmark" size={20} color="#fff" /> : <Ionicons name="document-text-outline" size={18} color={theme.muted} />}
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <T weight="700" size={15.5} color={e.done ? theme.subtext : theme.text} numberOfLines={1} style={{ textDecorationLine: e.done ? 'line-through' : 'none' }}>{e.subject}</T>
            <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>
              {e.className}{e.date ? ` • ${shortDateLabel(e.date)}` : ''}{e.time ? ` • ${toFa(e.time)}` : ''}
            </T>
          </View>
        </Row>
        <Row gap={8}>
          <Pill label={e.type} color={theme.accent} bg={theme.accent + '18'} />
          <Pressable onPress={() => shareExam(e)} hitSlop={10} accessibilityLabel="اشتراک‌گذاری امتحان" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="share-social-outline" size={19} color={theme.primary} />
          </Pressable>
          <Pressable onPress={() => remove(e.id)} hitSlop={10} accessibilityLabel="حذف" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} />
          </Pressable>
        </Row>
      </Row>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && (
        <Header
          title="برنامه امتحانی"
          subtitle="برنامه و زمان‌بندی آزمون‌ها"
          onBack={onBack}
          right={(
            <Pressable onPress={() => setImportOpen(true)} accessibilityRole="button" accessibilityLabel="ورود برنامهٔ آزمون از فایل"
              style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
              <Ionicons name="cloud-download-outline" size={22} color="#fff" />
            </Pressable>
          )}
        />
      )}
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: embedded ? 12 : 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجوی درس، کلاس یا نوع آزمون" />
        {embedded && <Button label="ورود برنامهٔ آزمون از فایل" icon="cloud-download-outline" variant="soft" onPress={() => setImportOpen(true)} style={{ marginTop: 9 }} />}
        {filtered.length === 0 ? (
          <EmptyState icon="document-text-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'امتحانی ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + امتحان جدید اضافه کنید'} />
        ) : (
          <>
            <SectionHeader icon="time-outline" title="در پیش" subtitle={`${toFa(upcoming.length)} آزمون`} />
            {upcoming.length === 0 ? <T size={13} color={theme.muted} style={{ marginBottom: 6 }}>آزمون پیش‌رویی نیست.</T> : upcoming.map((e) => <ExamCard key={e.id} e={e} />)}
            {doneList.length > 0 && (
              <>
                <SectionHeader icon="checkmark-done-outline" title="برگزارشده" subtitle={`${toFa(doneList.length)} آزمون`} />
                {doneList.map((e) => <ExamCard key={e.id} e={e} />)}
              </>
            )}
          </>
        )}
      </ScrollView>

      <FAB onPress={newExam} bottom={embedded ? 96 : 104} />

      {msg ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 74, alignItems: 'center' }} pointerEvents="none">
          <View style={{ backgroundColor: theme.dark ? theme.card : '#1B2559', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 }}>
            <T size={12.5} weight="600" color="#fff" center>{msg}</T>
          </View>
        </View>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش امتحان' : 'امتحان جدید'}>
        <Field label="نام درس" value={form.subject} onChangeText={(t) => setForm({ ...form, subject: t })} placeholder="ریاضی" />

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
        {data.classes.length > 0 ? (
          <Dropdown
            options={data.classes.map((c) => ({ label: c.name, value: c.name }))}
            value={form.className}
            onChange={(v) => setForm({ ...form, className: v })}
            placeholder="انتخاب کلاس"
            title="انتخاب کلاس"
          />
        ) : (
          <Field label="کلاس" value={form.className} onChangeText={(t) => setForm({ ...form, className: t })} placeholder="۷/۱ الف" />
        )}

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>تاریخ برگزاری</T>
        <Pressable
          onPress={() => setPickDate(true)}
          style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <T size={13} weight="700" color={form.date ? theme.text : theme.muted}>
            {form.date ? `${weekDayNameOfKey(form.date)} ${shortDateLabel(form.date)}` : 'انتخاب تاریخ'}
          </T>
          <Ionicons name="calendar-outline" size={18} color={theme.muted} />
        </Pressable>

        <Row gap={12}>
          <View style={{ flex: 1 }}><TimeField label="ساعت" value={form.time} onChange={(t) => setForm({ ...form, time: t })} /></View>
          <View style={{ flex: 1 }}>
            <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>وضعیت</T>
            <Pressable
              onPress={() => setForm({ ...form, done: !form.done })}
              style={{ backgroundColor: form.done ? theme.success + '18' : theme.card, borderWidth: 1, borderColor: form.done ? theme.success : theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 13, flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}
            >
              <Ionicons name={form.done ? 'checkmark-circle' : 'ellipse-outline'} size={17} color={form.done ? theme.success : theme.muted} />
              <T size={12.5} weight="700" color={form.done ? theme.success : theme.subtext}>{form.done ? 'برگزار شد' : 'برگزار نشده'}</T>
            </Pressable>
          </View>
        </Row>

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نوع آزمون</T>
        <SelectRow options={EXAM_TYPES.map((v) => ({ label: v, value: v }))} value={form.type} onChange={(v) => setForm({ ...form, type: v })} />

        <Button label={form.id ? 'ذخیرهٔ تغییرات' : 'افزودن امتحان'} icon="save-outline" onPress={save} style={{ marginTop: 4 }} />
        {form.id ? (
          <>
            <Button label="اشتراک‌گذاری این امتحان" icon="share-social-outline" variant="soft" onPress={() => { shareExam(form); setOpen(false); }} style={{ marginTop: 10 }} />
            <Button label="حذف امتحان" icon="trash-outline" variant="danger" onPress={() => { remove(form.id); setOpen(false); }} style={{ marginTop: 10 }} />
          </>
        ) : null}
      </Sheet>

      <DatePickerJalali
        visible={pickDate}
        value={form.date || todayKeyJ()}
        onClose={() => setPickDate(false)}
        onPick={(k) => { setForm({ ...form, date: k }); setPickDate(false); }}
        title="تاریخ برگزاری امتحان"
      />
      <EducationalImportSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        sections={['exams']}
        title="ورود برنامهٔ آزمون از فایل"
        onImported={(message) => flash(message)}
      />
    </View>
  );
}
