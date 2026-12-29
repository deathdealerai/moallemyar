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
import { T, Card, Row, FAB, Sheet, Field, Button, Dropdown, EmptyState, Pill, useTheme, useLayout, SectionHeader, FlashNote } from '../../components/ui';
import { ConfirmDeleteSheet, HoldToDeleteHint, LONG_PRESS_MS, useDeleteFlow } from '../../components/kit/longPress';
import { DatePickerJalali } from '../../components/DatePickerJalali';
import { useStore, uid, type Homework as HomeworkType } from '../../lib/store';
import { toFa, todayKeyJ, shortDateLabel, weekDayNameOfKey } from '../../lib/persian';
import { subjectsForGrade } from '../../lib/teacher/taxonomy';
import { homeworkDeliveredCount, homeworkIsComplete } from '../../lib/domain/teacher';

/** ثبت تکالیف — تعیین تکلیف، مهلت و وضعیت تحویل هر دانش‌آموز */
export function Homework({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const classes = data.classes || [];
  const items = data.homework || [];
  const [open, setOpen] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const [trackId, setTrackId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<HomeworkType>({ id: '', classId: classes[0]?.id || '', subject: 'ریاضی', title: '', description: '', dueDate: todayKeyJ(), deliveredIds: [] });

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };
  const clsOf = (id: string) => classes.find((c) => c.id === id);
  const subjects = useMemo(() => subjectsForGrade(clsOf(form.classId)?.grade), [form.classId, classes]); // eslint-disable-line

  const openNew = () => {
    const c = classes[0];
    setForm({ id: '', classId: c?.id || '', subject: (subjectsForGrade(c?.grade)[0] || 'ریاضی'), title: '', description: '', dueDate: todayKeyJ(), deliveredIds: [] });
    setOpen(true);
  };
  const save = () => {
    if (!form.title.trim() || !form.classId) { flash('عنوان تکلیف و کلاس را کامل کن.'); return; }
    update((d) => ({ ...d, homework: [...(d.homework || []), { ...form, id: uid(), year: d.academicYear }] }));
    setOpen(false); flash('تکلیف ثبت شد ✓');
  };
  /**
   * حذف تکلیف با نگه‌داشتن ۳ ثانیه + تأیید + فرصت ۵ ثانیه‌ای بازگرداندن.
   * تکلیف با همهٔ وضعیت‌های تحویلش به جای قبلی خودش برمی‌گردد.
   */
  const hwDelete = useDeleteFlow<HomeworkType>({
    labelOf: (h) => h.title,
    remove: (h) => {
      const index = (data.homework || []).findIndex((x) => x.id === h.id);
      update((d) => ({ ...d, homework: (d.homework || []).filter((x) => x.id !== h.id) }));
      return () => update((d) => {
        if ((d.homework || []).some((x) => x.id === h.id)) return d;
        const next = [...(d.homework || [])];
        next.splice(Math.max(0, Math.min(index, next.length)), 0, h);
        return { ...d, homework: next };
      });
    },
    message: (h) => `تکلیف «${h.title}» حذف شد`,
  });
  const toggleDelivered = (hw: HomeworkType, studentId: string) => {
    update((d) => ({
      ...d,
      homework: (d.homework || []).map((h) => {
        if (h.id !== hw.id) return h;
        const set = new Set(h.deliveredIds || []);
        if (set.has(studentId)) set.delete(studentId); else set.add(studentId);
        return { ...h, deliveredIds: [...set] };
      }),
    }));
  };

  const sorted = [...items].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const tracked = items.find((h) => h.id === trackId);
  const trackedCls = tracked ? clsOf(tracked.classId) : undefined;
  const today = todayKeyJ();

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="تکالیف" subtitle="تعیین تکلیف، مهلت و وضعیت تحویل" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!msg && <FlashNote msg={msg} style={{ marginBottom: 10 }} />}
        {sorted.length === 0 ? (
          <EmptyState icon="book-outline" title="تکلیفی ثبت نشده" subtitle="با دکمهٔ + اولین تکلیف را با مهلت مشخص کن؛ وضعیت تحویل را همان‌جا پیگیری می‌کنی" />
        ) : (
          <>
            <SectionHeader icon="book-outline" title="تکالیف کلاس‌ها" subtitle={`${toFa(sorted.length)} تکلیف`} />
            {sorted.length > 0 && <HoldToDeleteHint label="برای حذف تکلیف، ۳ ثانیه روی کارت آن نگه دارید" />}
            {sorted.map((h) => {
              const c = clsOf(h.classId);
              const total = c?.students.length || 0;
              const doneN = homeworkDeliveredCount(h);
              const complete = homeworkIsComplete(h, total);
              const overdue = !complete && h.dueDate < today;
              const dueToday = !complete && h.dueDate === today;
              return (
                <Card key={h.id} style={{ marginBottom: 10, paddingVertical: 13 }} onPress={() => setTrackId(h.id)}
                  onLongPress={() => hwDelete.ask(h)} delayLongPress={LONG_PRESS_MS}
                  accessibilityLabel={h.title} accessibilityHint="برای حذف، ۳ ثانیه نگه دارید">
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row gap={12} style={{ flex: 1 }}>
                      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="book-outline" size={21} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T weight="700" numberOfLines={1}>{h.title}</T>
                        <T size={12} color={theme.muted} style={{ marginTop: 2 }}>
                          {h.subject} • کلاس {c?.name || '—'} • مهلت {weekDayNameOfKey(h.dueDate)} {shortDateLabel(h.dueDate)}
                        </T>
                        <T size={12} color={complete ? theme.success : overdue ? theme.danger : theme.subtext} weight="700" style={{ marginTop: 3 }}>
                          تحویل: {toFa(doneN)} از {toFa(total)} نفر{complete ? ' • کامل ✓' : overdue ? ' • عقب‌افتاده' : dueToday ? ' • مهلت امروز' : ''}
                        </T>
                      </View>
                    </Row>
                    <Row gap={8}>
                      {complete ? <Pill label="کامل" color={theme.success} bg={theme.success + '1A'} /> : overdue ? <Pill label="عقب‌افتاده" color={theme.danger} bg={theme.danger + '1A'} /> : <Pill label="در انتظار" color={theme.warning} bg={theme.warning + '1A'} />}
                      <Pressable onPress={() => hwDelete.ask(h)} hitSlop={8} accessibilityLabel="حذف تکلیف" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
                    </Row>
                  </Row>
                </Card>
              );
            })}
          </>
        )}
        <Card style={{ marginTop: 8, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={24} color={theme.primary} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              تولید تکلیف اختصاصی بر اساس سطح یادگیری هر دانش‌آموز، در دستیار هوشمند با تحلیل روند نمرات آماده می‌شود؛ تصمیم و ثبت نهایی با معلم است.
            </T>
          </Row>
        </Card>
      </ScrollView>

      <ConfirmDeleteSheet
        visible={!!hwDelete.pending}
        title="حذف تکلیف"
        name={hwDelete.pending?.title}
        note="این تکلیف با وضعیت تحویل دانش‌آموزان از فهرست حذف می‌شود؛ تا ۵ ثانیه فرصت بازگرداندن داری."
        onCancel={hwDelete.cancel}
        onConfirm={hwDelete.confirm}
      />
      <FAB onPress={openNew} label="تکلیف جدید" />
      <Sheet visible={open} onClose={() => setOpen(false)} title="تکلیف جدید">
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
        <Dropdown title="کلاس" options={classes.map((c) => ({ label: c.name, value: c.id }))} value={form.classId} onChange={(v) => { setForm({ ...form, classId: v }); const s = subjectsForGrade(clsOf(v)?.grade); if (!s.includes(form.subject)) setForm((f) => ({ ...f, subject: s[0] || f.subject })); }} />
        <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>درس</T>
        <Dropdown title="درس" options={subjects.map((s) => ({ label: s, value: s }))} value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} />
        <Field label="عنوان تکلیف" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="مثلاً تمرین صفحهٔ ۴۲ تا ۴۴ ریاضی" />
        <Field label="توضیح برای دانش‌آموز و ولی (اختیاری)" value={form.description || ''} onChangeText={(t) => setForm({ ...form, description: t })} multiline />
        <Button label={`مهلت تحویل: ${weekDayNameOfKey(form.dueDate)} ${shortDateLabel(form.dueDate)}`} icon="calendar-outline" variant="soft" onPress={() => setPickDate(true)} />
        <View style={{ marginTop: 10 }}><Button label="ثبت تکلیف" icon="save-outline" onPress={save} /></View>
      </Sheet>
      <DatePickerJalali visible={pickDate} value={form.dueDate || today} onClose={() => setPickDate(false)}
        onPick={(k) => { setForm({ ...form, dueDate: k }); setPickDate(false); }} title="مهلت تحویل تکلیف" />

      <Sheet visible={!!trackId && !!tracked} onClose={() => setTrackId(null)} title={tracked ? `تحویل: ${tracked.title}` : 'وضعیت تحویل'}>
        {tracked && trackedCls ? (
          <>
            <T size={12.5} color={theme.muted} style={{ marginBottom: 10 }}>
              {tracked.subject} • کلاس {trackedCls.name} • مهلت {shortDateLabel(tracked.dueDate)} — روی نام هر دانش‌آموز بزن تا وضعیت تحویل عوض شود.
            </T>
            {trackedCls.students.map((st) => {
              const done = (tracked.deliveredIds || []).includes(st.id);
              return (
                <Pressable key={st.id} onPress={() => toggleDelivered(tracked, st.id)} accessibilityRole="button" accessibilityLabel={`${st.name}: ${done ? 'تحویل داده' : 'تحویل نداده'}`}
                  style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: done ? theme.success : theme.border, backgroundColor: done ? theme.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {done && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </View>
                  <T size={13.5} weight={done ? '400' : '700'} color={done ? theme.muted : theme.text} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>{st.name}</T>
                </Pressable>
              );
            })}
            {trackedCls.students.length === 0 && <T size={12} color={theme.muted}>دانش‌آموزی در این کلاس ثبت نشده است.</T>}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
