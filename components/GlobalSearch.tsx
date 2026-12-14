/**
 * جست‌وجوی سراسری — نسخهٔ دقیق (پاسخ به ایراد «امتحان را می‌زنم چیزی پیدا نمی‌کند»).
 *
 * دو لایه نتیجه دارد:
 *   ۱) «بخش‌ها»: هر ۲۱ صفحه با مترادف‌ها ایندکس شده است (امتحان = آزمون =
 *      ارزشیابی، مالی = حسابداری = درآمد/هزینه …). یک ضربه، همان صفحه را باز می‌کند.
 *   ۲) «داده‌ها»: دانش‌آموز و کلاس، امتحان، برنامهٔ درسی، جلسه با اولیا، کارها،
 *      تکالیف، طرح درس، سؤال، رویداد، سند، قالب پیام و مستند پروندهٔ حرفه‌ای.
 * اعداد فارسی/عربی و شکل‌های ی/ک یکسان می‌شوند تا «۱۲۳» و «123» یکی باشند.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { useStore } from '../lib/store';
import { useTheme } from './kit/hooks';
import { T } from './kit/typography';
import { toFa } from '../lib/persian';
import { matchPages, normalizeFa, PageEntry, SearchTarget } from '../lib/searchIndex';

export type { SearchTarget };

type Hit = {
  id: string;
  kind: string;
  title: string;
  sub: string;
  icon: string;
  color: string;
  target: SearchTarget;
};

export function GlobalSearch({ visible, onClose, onOpen }: { visible: boolean; onClose: () => void; onOpen: (t: SearchTarget) => void }) {
  const theme = useTheme();
  const { data } = useStore();
  const [q, setQ] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setQ('');
      const t = setTimeout(() => inputRef.current?.focus?.(), 220);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [visible]);

  const pages = useMemo(() => matchPages(q), [q]);

  const hits = useMemo<Hit[]>(() => {
    const needle = normalizeFa(q);
    if (needle.length < 2) return [];
    const out: Hit[] = [];
    const has = (...parts: (string | number | undefined | null)[]) =>
      parts.some((p) => p != null && String(p).length > 0 && normalizeFa(String(p)).includes(needle));
    const push = (h: Hit) => {
      if (out.length < 60) out.push(h);
    };
    // — دانش‌آموزان —
    (data.classes || []).forEach((c) => {
      if (has(c.name, c.grade)) {
        push({ id: `cl-${c.id}`, kind: 'کلاس', title: c.name, sub: `${toFa(c.students.length)} دانش‌آموز`, icon: 'school-outline', color: theme.primary, target: { screen: 'People' } });
      }
      (c.students || []).forEach((s) => {
        if (has(s.name, s.fatherName, s.parentPhone, s.nationalId, c.name)) {
          const extra = [c.name, s.fatherName ? `فرزند ${s.fatherName}` : '', s.parentPhone || ''].filter(Boolean).join(' · ');
          push({ id: `st-${s.id}`, kind: 'دانش‌آموز', title: s.name, sub: extra, icon: 'person-outline', color: theme.primary, target: { screen: 'People', params: { tab: 'students', classId: c.id, studentId: s.id } } });
        }
      });
    });

    // — امتحانات —
    (data.exams || []).forEach((e) => {
      if (has(e.subject, e.className, e.type, e.date, e.year, 'امتحان', 'آزمون') && (has(e.subject, e.className, e.type, e.date) || normalizeFa('امتحان').startsWith(needle) || normalizeFa('آزمون').includes(needle))) {
        push({ id: `ex-${e.id}`, kind: 'امتحان', title: `${e.subject} — ${e.className}`, sub: [e.date, e.time, e.type].filter(Boolean).join(' · '), icon: 'document-text-outline', color: theme.success, target: { screen: 'Exams' } });
      }
    });

    // — برنامهٔ کلاسی (در‌وس و دبیر) —
    (data.schedule || []).forEach((it: any) => {
      if (has(it.subject, it.className, it.teacher, it.room)) {
        push({ id: `sc-${it.id}`, kind: 'برنامهٔ کلاسی', title: it.subject || 'درس', sub: [it.className, it.teacher].filter(Boolean).join(' · '), icon: 'calendar-number-outline', color: theme.primary, target: { screen: 'Schedule' } });
      }
    });

    // — جلسات با اولیا —
    (data.meetings || []).forEach((m) => {
      if (has(m.topic, m.student, m.parent, m.className, m.notes)) {
        push({ id: `mt-${m.id}`, kind: 'جلسه با اولیا', title: m.topic || m.student, sub: [m.student, m.date].filter(Boolean).join(' · '), icon: 'chatbubbles-outline', color: theme.warning, target: { screen: 'Meetings' } });
      }
    });

    // — برنامه‌ریزی —
    (data.plans || []).forEach((p) => {
      if (has(p.title, p.note, p.assigneeName, p.evalNote)) {
        push({ id: `pl-${p.id}`, kind: 'کار برنامه‌ریزی', title: p.title, sub: [p.dueDate, p.assigneeName ? `واگذارشده به ${p.assigneeName}` : ''].filter(Boolean).join(' · '), icon: 'albums-outline', color: theme.primary, target: { screen: 'Planner' } });
      }
    });

    // — تقویم —
    (data.events || []).forEach((e) => {
      if (has(e.title, e.dateKey)) {
        push({ id: `ev-${e.id}`, kind: e.type === 'alarm' ? 'آلارم' : e.type === 'holiday' ? 'تعطیلی' : 'رویداد', title: e.title, sub: [e.dateKey, e.time].filter(Boolean).join(' · '), icon: 'calendar-outline', color: theme.primary, target: { screen: 'Calendar' } });
      }
    });

    // — اسناد و لینک‌ها و پیام‌ها —
    (data.documents || []).forEach((d: any) => {
      if (has(d.title, d.category, d.summary)) {
        push({ id: `dc-${d.id}`, kind: 'سند', title: d.title, sub: [d.category, d.updated].filter(Boolean).join(' · '), icon: 'folder-open-outline', color: theme.primary, target: { screen: 'Documents' } });
        (d.sections || []).forEach((sec: any) => {
          if (has(sec.title, sec.body)) {
            push({ id: `ds-${sec.id}`, kind: 'بخش سند', title: sec.title, sub: d.title, icon: 'document-outline', color: theme.muted, target: { screen: 'Documents' } });
          }
        });
      }
    });
    (data.sms || []).forEach((s) => {
      if (has(s.title, s.body)) {
        push({ id: `sm-${s.id}`, kind: 'قالب پیام', title: s.title, sub: (s.body || '').slice(0, 60), icon: 'chatbox-ellipses-outline', color: theme.success, target: { screen: 'Sms' } });
      }
    });

    // — تکالیف —
    (data.homework || []).forEach((h) => {
      if (has(h.title, h.subject, h.description, h.dueDate)) {
        push({ id: `hw-${h.id}`, kind: 'تکلیف', title: h.title, sub: [h.subject, h.dueDate].filter(Boolean).join(' · '), icon: 'book-outline', color: theme.accent, target: { screen: 'Homework' } });
      }
    });

    // — طرح‌های درس —
    (data.lessonPlans || []).forEach((p) => {
      if (has(p.topic, p.subject, p.body)) {
        push({ id: `lp-${p.id}`, kind: 'طرح درس', title: p.topic || `${p.subject} — پایهٔ ${p.grade}`, sub: [p.kind, p.dateKey].filter(Boolean).join(' · '), icon: 'school-outline', color: theme.primary, target: { screen: 'LessonPlans' } });
      }
    });

    // — بانک سؤال و آزمون‌های ساخته‌شده —
    (data.questions || []).forEach((qq) => {
      if (has(qq.text, qq.subject, qq.chapter, qq.type)) {
        push({ id: `qs-${qq.id}`, kind: 'سؤال', title: qq.text, sub: [qq.type, qq.subject].filter(Boolean).join(' · '), icon: 'help-circle-outline', color: theme.warning, target: { screen: 'ExamBuilder' } });
      }
    });
    (data.teacherExams || []).forEach((e) => {
      if (has(e.title, e.subject, e.chapter)) {
        push({ id: `te-${e.id}`, kind: 'آزمون ساخته‌شده', title: e.title, sub: [e.subject, e.dateKey].filter(Boolean).join(' · '), icon: 'document-text-outline', color: theme.success, target: { screen: 'ExamBuilder' } });
      }
    });

    // — پروندهٔ حرفه‌ای —
    (data.portfolio || []).forEach((pf) => {
      if (has(pf.title, pf.category, pf.note)) {
        push({ id: `pf-${pf.id}`, kind: 'پرونده حرفه‌ای', title: pf.title, sub: pf.category, icon: 'folder-outline', color: theme.accent, target: { screen: 'Growth' } });
      }
    });

    return out;
  }, [q, data, theme]);

  if (!visible) return null;

  const nothing = q.trim().length >= 2 && pages.length === 0 && hits.length === 0;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,16,32,0.45)', alignItems: 'center', paddingTop: 64, paddingHorizontal: 14 }} onPress={onClose}>
        <Pressable
          style={{ width: '100%', maxWidth: 640, backgroundColor: theme.bg, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 16 }}
          onPress={() => undefined}
        >
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <Ionicons name="search" size={20} color={theme.primary} />
            <TextInput
              ref={inputRef as any}
              value={q}
              onChangeText={setQ}
              placeholder="بخش، دانش‌آموز، امتحان، طرح درس، جلسه…"
              placeholderTextColor={theme.muted}
              accessibilityLabel="جست‌وجوی سراسری"
              style={{ flex: 1, fontFamily: 'Vazirmatn', fontSize: 14.5, color: theme.text, textAlign: 'right', paddingVertical: 4, outlineStyle: 'none' as any }}
            />
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="بستن جست‌وجو" style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
            </Pressable>
          </View>

          {q.trim().length < 2 ? (
            <View style={{ padding: 18 }}>
              <T size={12.5} color={theme.subtext} style={{ lineHeight: 21 }}>
                دو حرف کافی است: نام دانش‌آموز، عنوان جلسه، درس، یا نام یک بخش («امتحان»، «طرح درس»، «نمرات»، «حضور»…).
              </T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 8 }}>
                میان‌بر: Ctrl/⌘ + K
              </T>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 430 }} keyboardShouldPersistTaps="handled">
              {pages.length > 0 && (
                <View>
                  <T size={10.5} weight="800" color={theme.muted} style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>رفتن به بخش</T>
                  {pages.map(({ page, why }) => (
                    <Pressable
                      key={page.key}
                      accessibilityRole="button"
                      accessibilityLabel={`بخش ${page.title}`}
                      onPress={() => { onClose(); onOpen(page.target); }}
                      style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? theme.cardAlt : 'transparent' })}
                    >
                      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={page.icon as any} size={19} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={13} weight="800" numberOfLines={1}>{page.title}</T>
                        <T size={10.5} color={theme.subtext} numberOfLines={1} style={{ marginTop: 2 }}>{page.sub}</T>
                      </View>
                      <T size={9.5} color={theme.muted}>{why}</T>
                      <Ionicons name="return-down-back" size={15} color={theme.primary} />
                    </Pressable>
                  ))}
                </View>
              )}

              {hits.length > 0 && (
                <View>
                  <T size={10.5} weight="800" color={theme.muted} style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>داده‌ها</T>
                  {hits.map((h) => (
                    <Pressable
                      key={h.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${h.kind}: ${h.title}`}
                      onPress={() => { onClose(); onOpen(h.target); }}
                      style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? theme.cardAlt : 'transparent' })}
                    >
                      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={h.icon as any} size={17} color={h.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={12.5} weight="700" numberOfLines={1}>{h.title}</T>
                        <T size={10.5} color={theme.subtext} numberOfLines={1} style={{ marginTop: 2 }}>
                          {h.kind}{h.sub ? ` • ${h.sub}` : ''}
                        </T>
                      </View>
                      <Ionicons name="chevron-back" size={15} color={theme.muted} />
                    </Pressable>
                  ))}
                </View>
              )}

              {nothing && (
                <View style={{ padding: 20 }}>
                  <T size={12.5} color={theme.subtext} style={{ lineHeight: 21 }}>
                    چیزی پیدا نشد. می‌توانی نام بخش را بنویسی (مثلاً «امتحان»، «تکالیف»، «حضور») یا بخشی از نام دانش‌آموز/عنوان جلسه را.
                  </T>
                </View>
              )}
              <View style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
                <T size={10.5} color={theme.muted}>{toFa(pages.length)} بخش · {toFa(hits.length)} نتیجه</T>
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
