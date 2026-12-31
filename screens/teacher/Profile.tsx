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
import { T, Card, Row, Field, Button, Dropdown, useTheme, useLayout, SectionHeader, FlashNote } from '../../components/ui';
import { useStore, academicYearOptions } from '../../lib/store';
import { toFa, todayJalali } from '../../lib/persian';
import { ALL_GRADES, subjectsForGrade } from '../../lib/teacher/taxonomy';

/** ماژول ۱ PRD — پروفایل معلم (نسخهٔ محلی؛ ورود با OTP در فاز بک‌اند طبق معماری PRD) */
export function Profile({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const p: any = data.profile || {};
  const [name, setName] = useState(p.teacherName || '');
  const [phone, setPhone] = useState(p.phone || '');
  const [province, setProvince] = useState(p.province || '');
  const [city, setCity] = useState(p.city || '');
  const [schools, setSchools] = useState<string>(((p.schools || (p.school ? [p.school] : [])) as string[]).join('، '));
  const [level, setLevel] = useState(p.level || '');
  const [gradeSet, setGradeSet] = useState<Set<string>>(new Set(String(p.teachingGrades || '').split(/[،,]/).map((x: string) => x.trim()).filter(Boolean)));
  const [subjectSet, setSubjectSet] = useState<Set<string>>(new Set(String(p.teachingSubjects || '').split(/[،,]/).map((x: string) => x.trim()).filter(Boolean)));
  const [msg, setMsg] = useState('');

  const setYear = (y: string) => update((d) => ({ ...d, academicYear: y }));
  const yearOptions = useMemo(() => {
    const [jy] = todayJalali();
    const opts = academicYearOptions(jy);
    if (!opts.includes(data.academicYear)) opts.unshift(data.academicYear);
    return opts;
  }, [data.academicYear]);

  const toggle = (set: Set<string>, v: string, apply: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v); else next.add(v);
    apply(next);
  };

  const save = () => {
    const schoolList = schools.split(/[،,]/).map((x) => x.trim()).filter(Boolean);
    update((d) => ({
      ...d,
      profile: {
        ...(d.profile as any),
        teacherName: name.trim() || (d.profile as any).teacherName,
        phone: phone.trim(),
        province: province.trim(), city: city.trim(),
        schools: schoolList,
        school: schoolList[0] || '',
        level: level.trim(),
        teachingGrades: [...gradeSet].join('، '),
        teachingSubjects: [...subjectSet].join('، '),
      },
    }));
    setMsg('پروفایل ذخیره شد ✓');
    setTimeout(() => setMsg(''), 3500);
  };

  const allSubjects = [...new Set(ALL_GRADES.flatMap((g) => subjectsForGrade(g)))];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack} title="پروفایل معلم" subtitle="اطلاعات شخصی و حرفه‌ای حساب شما" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: insets.bottom + 110, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ paddingVertical: 12 }}>
          <Row gap={12}>
            <Ionicons name="information-circle-outline" size={24} color={theme.primary} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              اطلاعات پروفایل روی همین دستگاه ذخیره می‌شود. چند مدرسه، پایه‌ها و دروس تدریسی را همین‌جا ثبت کن تا پیشنهادهای برنامهٔ روزانه دقیق‌تر باشند.
            </T>
          </Row>
        </Card>

        <SectionHeader icon="person-outline" title="اطلاعات پایه" />
        <Card>
          <Field label="نام و نام خانوادگی" value={name} onChangeText={setName} placeholder="مثلاً مهدی همتی علمدارلو" />
          <Field label="شماره تلفن همراه" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="09xxxxxxxxx" />
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}><Field label="استان" value={province} onChangeText={setProvince} placeholder="استان محل تدریس" /></View>
            <View style={{ flex: 1 }}><Field label="شهرستان / شهر" value={city} onChangeText={setCity} placeholder="شهرستان" /></View>
          </Row>
          <Field label="مدرسه یا مدارس محل فعالیت (با ویرگول جدا کن)" value={schools} onChangeText={setSchools} placeholder="مثلاً مدرسه شهید رجایی، مدرسه شاهد" />
          <Field label="مقطع تحصیلی" value={level} onChangeText={setLevel} placeholder="مثلاً دوره اول متوسطه" />
          <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 8, textAlign: 'right' }}>سال تحصیلی</T>
          <Dropdown options={yearOptions.map((y) => ({ label: toFa(y), value: y }))} value={data.academicYear} onChange={setYear} placeholder="انتخاب سال تحصیلی" />
        </Card>

        <SectionHeader icon="school-outline" title="پایه‌های تدریس" subtitle="هر پایه‌ای که تدریس می‌کنی را انتخاب کن" />
        <Card>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            {ALL_GRADES.map((g) => {
              const on = gradeSet.has(g);
              return (
                <Pressable key={g} onPress={() => toggle(gradeSet, g, setGradeSet)} accessibilityRole="button" accessibilityLabel={`پایهٔ ${g}`}
                  style={{ backgroundColor: on ? theme.primary : theme.cardAlt, borderRadius: 999, minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 }}>
                  <T size={12} weight="700" color={on ? (theme.dark ? theme.bg : '#fff') : theme.subtext}>{g}{on ? ' ✓' : ''}</T>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <SectionHeader icon="book-outline" title="دروس تدریسی" subtitle="دروسی که معمولاً تدریس می‌کنی" />
        <Card>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            {allSubjects.map((s) => {
              const on = subjectSet.has(s);
              return (
                <Pressable key={s} onPress={() => toggle(subjectSet, s, setSubjectSet)} accessibilityRole="button" accessibilityLabel={`درس ${s}`}
                  style={{ backgroundColor: on ? theme.primary : theme.cardAlt, borderRadius: 999, minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 }}>
                  <T size={12} weight="700" color={on ? (theme.dark ? theme.bg : '#fff') : theme.subtext}>{s}{on ? ' ✓' : ''}</T>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {!!msg && <FlashNote msg={msg} style={{ marginTop: 16 }} />}
        <View style={{ marginTop: 16 }}>
          <Button label="ذخیرهٔ اطلاعات پروفایل" icon="save-outline" onPress={save} />
        </View>
      </ScrollView>
    </View>
  );
}
