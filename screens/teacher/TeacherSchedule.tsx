/**
 * برنامهٔ هفتگی شخصی معلم.
 * این صفحه از Schedule.tsx و دادهٔ schedule مدیر/کلاس‌ها مستقل است.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { Button, Card, Dropdown, Field, Row, SectionHeader, Sheet, T, useLayout, useTheme } from '../../components/ui';
import { useStore, uid, type TeacherScheduleAssignment, type TeacherScheduleCell } from '../../lib/store';
import { toFa } from '../../lib/persian';
import { WEEK_DAYS } from '../../lib/schedulePoster';
import { periodLabel } from '../../lib/domain/schedule';
import {
  clampTeacherPeriodCount, clearTeacherScheduleCell, teacherScheduleCell,
  teacherScheduleSessionCount, upsertTeacherScheduleCell,
} from '../../lib/domain/teacherSchedule';
import { inkOn } from '../../lib/theme';

const DAY_COUNT = 6;
const DAY_W = 76;
const CELL_W = 118;
const CELL_H = 92;
/** پیش‌فرض تعداد زنگ برای برنامهٔ تازهٔ معلم (قابل تغییر و افزودن تا ۸ زنگ) */
const DEFAULT_PERIODS = 4;
const NO_CHOICE = '__none';
const MANUAL_CHOICE = '__manual';

const blankAssignment = (school = '', teacher = ''): TeacherScheduleAssignment => ({ school, className: '', subject: '', teacher });
const hasAssignment = (a?: TeacherScheduleAssignment) => !!a && [a.school, a.className, a.subject, a.teacher].some((v) => String(v || '').trim());
const hasSession = (a: TeacherScheduleAssignment) => !!a.subject.trim() || !!a.className.trim();
const cleanAssignment = (a: TeacherScheduleAssignment): TeacherScheduleAssignment => ({
  school: a.school.trim(),
  className: a.className.trim(),
  ...(a.classId?.trim() ? { classId: a.classId.trim() } : {}),
  subject: a.subject.trim(),
  teacher: a.teacher.trim(),
});

export function TeacherSchedule({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const year = data.academicYear;
  const periods = clampTeacherPeriodCount(Number(data.teacherSchedulePeriods || DEFAULT_PERIODS));

  const [cellOpen, setCellOpen] = useState(false);
  const [cellDay, setCellDay] = useState(0);
  const [cellPeriod, setCellPeriod] = useState(1);
  const [split, setSplit] = useState(false);
  const [first, setFirst] = useState<TeacherScheduleAssignment>(blankAssignment());
  const [second, setSecond] = useState<TeacherScheduleAssignment>(blankAssignment());
  const [periodsOpen, setPeriodsOpen] = useState(false);
  const [periodsDraft, setPeriodsDraft] = useState(periods);
  const [message, setMessage] = useState('');

  const schoolOptions = useMemo(() => {
    const schools = [...new Set([...(data.profile?.schools || []), data.profile?.school || ''].map((x) => String(x || '').trim()).filter(Boolean))];
    return [{ label: 'بدون انتخاب از فهرست', value: NO_CHOICE }, ...schools.map((school) => ({ label: school, value: school })), { label: 'مدرسهٔ دیگر / ورود دستی', value: MANUAL_CHOICE }];
  }, [data.profile?.schools, data.profile?.school]);
  const classOptions = useMemo(() => [
    { label: 'بدون انتخاب از فهرست', value: NO_CHOICE },
    ...data.classes.map((cls) => ({ label: cls.name, value: cls.id })),
    { label: 'کلاس دیگر / ورود دستی', value: MANUAL_CHOICE },
  ], [data.classes]);

  const flash = (text: string) => { setMessage(text); setTimeout(() => setMessage(''), 3300); };

  const openCell = (day: number, period: number) => {
    const existing = teacherScheduleCell(data.teacherSchedule, { day, period, year });
    const defaultSchool = data.profile?.schools?.[0] || data.profile?.school || '';
    setCellDay(day);
    setCellPeriod(period);
    setSplit(!!existing?.split);
    setFirst(existing?.first ? { ...existing.first } : blankAssignment(defaultSchool, data.profile?.teacherName || ''));
    setSecond(existing?.second ? { ...existing.second } : blankAssignment(defaultSchool, ''));
    setCellOpen(true);
  };

  const updateSchool = (value: string, assignment: TeacherScheduleAssignment, setter: (next: TeacherScheduleAssignment) => void) => {
    if (value === NO_CHOICE) setter({ ...assignment, school: '' });
    else if (value !== MANUAL_CHOICE) setter({ ...assignment, school: value });
  };

  const updateClass = (value: string, assignment: TeacherScheduleAssignment, setter: (next: TeacherScheduleAssignment) => void) => {
    if (value === NO_CHOICE) setter({ ...assignment, classId: undefined, className: '' });
    else if (value === MANUAL_CHOICE) setter({ ...assignment, classId: undefined });
    else {
      const cls = data.classes.find((item) => item.id === value);
      setter({ ...assignment, classId: value, className: cls?.name || assignment.className });
    }
  };

  const saveCell = () => {
    const safeFirst = cleanAssignment(first);
    const safeSecond = cleanAssignment(second);
    const filled = hasSession(safeFirst) || (split && hasSession(safeSecond));
    update((current) => ({
      ...current,
      teacherSchedule: filled
        ? upsertTeacherScheduleCell(current.teacherSchedule, {
            id: uid(), day: cellDay, period: cellPeriod, year, split,
            first: safeFirst,
            ...(split ? { second: safeSecond } : {}),
          })
        : clearTeacherScheduleCell(current.teacherSchedule, { day: cellDay, period: cellPeriod, year }),
    }));
    setCellOpen(false);
    flash(filled ? `${WEEK_DAYS[cellDay]} • ${periodLabel(cellPeriod)} ذخیره شد` : 'خانهٔ خالی باقی ماند.');
  };

  const removeCell = () => {
    update((current) => ({
      ...current,
      teacherSchedule: clearTeacherScheduleCell(current.teacherSchedule, { day: cellDay, period: cellPeriod, year }),
    }));
    setCellOpen(false);
    flash('برنامهٔ این زنگ پاک شد.');
  };

  const applyPeriods = (value: number) => {
    const next = clampTeacherPeriodCount(value);
    setPeriodsDraft(next);
    update((current) => ({ ...current, teacherSchedulePeriods: next }));
  };

  const renderAssignment = (assignment: TeacherScheduleAssignment | undefined, label: string) => {
    if (!hasAssignment(assignment)) {
      return <T size={8.5} color={theme.muted} center>{label}: خالی</T>;
    }
    return (
      <View style={{ alignItems: 'center', maxWidth: CELL_W - 10 }}>
        {!!label && <T size={7.5} weight="700" color={theme.primary}>{label}</T>}
        <T size={10.5} weight="800" color={theme.text} center numberOfLines={1}>{assignment?.subject || 'درس تعیین نشده'}</T>
        {!!(assignment?.className || assignment?.school) && (
          <T size={8} color={theme.subtext} center numberOfLines={1}>{[assignment.className, assignment.school].filter(Boolean).join(' • ')}</T>
        )}
        {!!assignment?.teacher && <T size={7.5} color={theme.muted} center numberOfLines={1}>{assignment.teacher}</T>}
      </View>
    );
  };

  const renderEditor = (assignment: TeacherScheduleAssignment, setter: (next: TeacherScheduleAssignment) => void, label: string) => {
    const schoolValue = schoolOptions.some((option) => option.value === assignment.school) ? assignment.school : assignment.school ? MANUAL_CHOICE : NO_CHOICE;
    const classValue = assignment.classId && data.classes.some((cls) => cls.id === assignment.classId)
      ? assignment.classId : assignment.className ? MANUAL_CHOICE : NO_CHOICE;
    return (
      <Card style={{ marginBottom: 10, paddingVertical: 11 }}>
        <T size={13} weight="800" color={theme.primary} style={{ marginBottom: 8 }}>{label}</T>
        <T size={10.5} weight="700" color={theme.subtext} style={{ marginBottom: 5 }}>مدرسه</T>
        <Dropdown options={schoolOptions} value={schoolValue} onChange={(v) => updateSchool(v, assignment, setter)} title="انتخاب مدرسه" placeholder="انتخاب مدرسه" />
        <Field label="نام مدرسه" value={assignment.school} onChangeText={(text) => setter({ ...assignment, school: text })} placeholder="نام مدرسه را وارد کن" />
        {data.classes.length > 0 && (
          <>
            <T size={10.5} weight="700" color={theme.subtext} style={{ marginBottom: 5 }}>کلاس از فهرست موجود</T>
            <Dropdown options={classOptions} value={classValue} onChange={(v) => updateClass(v, assignment, setter)} title="انتخاب کلاس" placeholder="انتخاب کلاس" />
          </>
        )}
        <Field label="نام کلاس / گروه" value={assignment.className} onChangeText={(text) => setter({ ...assignment, className: text, classId: undefined })} placeholder="مثلاً هفتم ۱" />
        <Field label="نام درس" value={assignment.subject} onChangeText={(text) => setter({ ...assignment, subject: text })} placeholder="مثلاً ریاضی" />
        <Field label="نام دبیر این بخش" value={assignment.teacher} onChangeText={(text) => setter({ ...assignment, teacher: text })} placeholder="نام دبیر" />
      </Card>
    );
  };

  const sessionTotal = useMemo(
    () => teacherScheduleSessionCount((data.teacherSchedule || []).filter((cell) => (cell.year || year) === year)),
    [data.teacherSchedule, year],
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="برنامه هفتگی" subtitle={`سال تحصیلی ${toFa(year)} • برنامهٔ شخصی معلم`} />
      <ScrollView contentContainerStyle={{ paddingTop: 13, paddingBottom: insets.bottom + 110, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View style={{ paddingHorizontal: gutter }}>
          <Card style={{ marginBottom: 12, paddingVertical: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '35' }}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="information-circle-outline" size={21} color={theme.primary} />
              <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
                هر زنگ را می‌توان به دو بخش ۴۵ دقیقه‌ای تقسیم کرد و برای هر بخش مدرسه، کلاس، درس و دبیر جداگانه ثبت کرد.
              </T>
            </Row>
          </Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
            <View>
              <T size={13} weight="800">برنامهٔ مدرسه و کلاس‌های من</T>
              <T size={10.5} color={theme.muted} style={{ marginTop: 2 }}>{toFa(sessionTotal)} بخش برنامه‌ریزی‌شده در هفته</T>
            </View>
            <Button label={`تعداد زنگ‌ها: ${toFa(periods)}`} icon="options-outline" variant="soft" onPress={() => { setPeriodsDraft(periods); setPeriodsOpen(true); }} />
          </Row>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator style={{ width: '100%' }} contentContainerStyle={{ paddingHorizontal: gutter, alignSelf: 'center' }}>
          <Card style={{ padding: 9, width: DAY_W + periods * CELL_W + 14 }}>
            <View style={{ flexDirection: 'row-reverse' }}>
              <View style={{ width: DAY_W }}>
                <View style={{ height: 42, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 9 }}>
                  <T size={10.5} weight="700" color={theme.muted} center>روز / زنگ</T>
                </View>
                {WEEK_DAYS.slice(0, DAY_COUNT).map((day) => (
                  <View key={day} style={{ height: CELL_H, marginTop: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 9 }}>
                    <T size={10.5} weight="800" color={theme.subtext} center>{day}</T>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row-reverse' }}>
                {Array.from({ length: periods }, (_, index) => index + 1).map((period) => (
                  <View key={period} style={{ width: CELL_W, marginHorizontal: 2 }}>
                    <View style={{ height: 42, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.primarySoft, borderRadius: 9 }}>
                      <T size={10.5} weight="800" color={theme.primary} center>{periodLabel(period)}</T>
                    </View>
                    {WEEK_DAYS.slice(0, DAY_COUNT).map((_, day) => {
                      const cell = teacherScheduleCell(data.teacherSchedule, { day, period, year });
                      return (
                        <Pressable key={day} onPress={() => openCell(day, period)} accessibilityRole="button" accessibilityLabel={`${WEEK_DAYS[day]} ${periodLabel(period)} — ویرایش برنامهٔ معلم`}
                          style={{ height: CELL_H, marginTop: 4, borderRadius: 10, paddingHorizontal: 3, paddingVertical: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: cell ? theme.primarySoft : theme.card, borderWidth: 1, borderStyle: cell ? 'solid' : 'dashed', borderColor: cell ? theme.primary : theme.border }}>
                          {!cell ? <Ionicons name="add" size={19} color={theme.muted} /> : cell.split ? (
                            <View style={{ alignItems: 'center', gap: 2 }}>
                              {renderAssignment(cell.first, '۴۵ دقیقه • بخش ۱')}
                              <View style={{ height: 1, width: '90%', backgroundColor: theme.border }} />
                              {renderAssignment(cell.second, '۴۵ دقیقه • بخش ۲')}
                            </View>
                          ) : renderAssignment(cell.first, '')}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </Card>
        </ScrollView>
        <View style={{ paddingHorizontal: gutter }}>
          {!!message && <T size={11.5} weight="700" color={theme.primary} style={{ marginTop: 10 }}>{message}</T>}
          <T size={10.5} color={theme.muted} style={{ marginTop: 10, lineHeight: 18 }}>
            جدول شنبه تا پنجشنبه است. خانه‌ای را لمس کن تا اطلاعات مدرسه، کلاس، درس و دبیر را وارد یا ویرایش کنی؛ تعداد زنگ‌ها فقط روی همین نمای معلم اثر دارد.
          </T>
        </View>
      </ScrollView>

      <Sheet visible={cellOpen} onClose={() => setCellOpen(false)} title={`${WEEK_DAYS[cellDay]} — ${periodLabel(cellPeriod)}`}>
        <T size={11.5} color={theme.muted} style={{ marginBottom: 10, lineHeight: 19 }}>
          اطلاعات این جدول برای برنامهٔ شخصی معلم ذخیره می‌شود و برنامهٔ کلاس‌های نمای مدیر را تغییر نمی‌دهد.
        </T>
        <Pressable onPress={() => setSplit((value) => !value)} accessibilityRole="checkbox" accessibilityLabel="تقسیم زنگ به دو بخش ۴۵ دقیقه‌ای"
          style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 11, marginBottom: 10, borderRadius: 14, backgroundColor: split ? theme.primarySoft : theme.cardAlt, borderWidth: 1, borderColor: split ? theme.primary : theme.border }}>
          <View style={{ width: 25, height: 25, borderRadius: 7, borderWidth: 2, borderColor: split ? theme.primary : theme.border, backgroundColor: split ? theme.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {split && <Ionicons name="checkmark" size={15} color="#fff" />}
          </View>
          <View style={{ flex: 1 }}>
            <T size={12.5} weight="800" color={split ? theme.primary : theme.text}>تقسیم این زنگ به دو بخش ۴۵ دقیقه‌ای</T>
            <T size={10.5} color={theme.muted} style={{ marginTop: 2 }}>برای هر بخش می‌توان مدرسه، کلاس، درس و دبیر جدا تعیین کرد.</T>
          </View>
        </Pressable>
        {renderEditor(first, setFirst, split ? 'بخش اول — ۴۵ دقیقه' : 'اطلاعات زنگ')}
        {split && renderEditor(second, setSecond, 'بخش دوم — ۴۵ دقیقه')}
        <Button label="ذخیرهٔ برنامه" icon="save-outline" onPress={saveCell} />
        {!!teacherScheduleCell(data.teacherSchedule, { day: cellDay, period: cellPeriod, year }) && (
          <Button label="پاک‌کردن این زنگ" icon="trash-outline" variant="soft" onPress={removeCell} style={{ marginTop: 8 }} />
        )}
      </Sheet>

      <Sheet visible={periodsOpen} onClose={() => setPeriodsOpen(false)} title="تعداد زنگ‌های برنامهٔ معلم">
        <T size={12} color={theme.subtext} style={{ marginBottom: 12, lineHeight: 20 }}>
          این تنظیم مستقل از تعداد زنگ‌های برنامهٔ مدیر است.
        </T>
        <Row style={{ alignItems: 'center', justifyContent: 'center', gap: 16, marginVertical: 6 }}>
          <Pressable onPress={() => applyPeriods(Math.max(1, periodsDraft - 1))} accessibilityLabel="کاهش تعداد زنگ‌های معلم" style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
            <Ionicons name="remove" size={23} color={theme.primary} />
          </Pressable>
          <View style={{ minWidth: 70, alignItems: 'center' }}>
            <T size={29} weight="800" color={theme.primary}>{toFa(periodsDraft)}</T>
            <T size={10.5} color={theme.muted}>زنگ در روز</T>
          </View>
          <Pressable onPress={() => applyPeriods(Math.min(8, periodsDraft + 1))} accessibilityLabel="افزایش تعداد زنگ‌های معلم" style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
            <Ionicons name="add" size={23} color={theme.primary} />
          </Pressable>
        </Row>
        <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 12 }}>
          {Array.from({ length: 8 }, (_, index) => index + 1).map((value) => (
            <Pressable key={value} onPress={() => applyPeriods(value)} accessibilityRole="button" accessibilityLabel={`${toFa(value)} زنگ در برنامهٔ معلم`}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: periodsDraft === value ? theme.primary : theme.card, borderWidth: 1, borderColor: periodsDraft === value ? theme.primary : theme.border }}>
              <T size={12} weight="700" color={periodsDraft === value ? inkOn(theme.primary, theme) : theme.subtext}>{toFa(value)}</T>
            </Pressable>
          ))}
        </Row>
        <Button label="بستن" variant="soft" onPress={() => setPeriodsOpen(false)} style={{ marginTop: 14 }} />
      </Sheet>
    </View>
  );
}
