import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow, SectionHeader, SearchField } from '../components/ui';
import { openExternalUrl } from '../lib/security/urls';
import { copyText } from '../lib/clipboard';
import { useUndo } from '../components/kit/snackbar';
import { ConfirmDeleteSheet, HoldToDeleteHint, LONG_PRESS_MS, useDeleteFlow } from '../components/kit/longPress';
import { useStore, uid, SmsTemplate } from '../lib/store';
import { toFa } from '../lib/persian';
import { inkOn } from '../lib/theme';

export function Sms({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const snack = useUndo();
  const [open, setOpen] = useState(false);
  const [send, setSend] = useState<SmsTemplate | null>(null);
  const [form, setForm] = useState<SmsTemplate>({ id: '', title: '', body: '' });
  const [q, setQ] = useState('');
  const shownSms = q.trim() ? data.sms.filter((s2) => `${s2.title} ${s2.body}`.includes(q.trim())) : data.sms;

  // recipient selection
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const cls = data.classes.find((c) => c.id === classId);
  const chosen = useMemo(() => (cls ? cls.students.filter((s) => selected[s.id]) : []), [cls, selected]);
  const allSelected = !!cls && cls.students.length > 0 && cls.students.every((s) => selected[s.id]);

  const save = () => { if (!form.title.trim()) { snack.show('عنوان پیام را وارد کن.', undefined, { icon: 'alert-circle-outline', ms: 3000 }); return; } update((d) => { const exists = d.sms.some((e) => e.id === form.id); return { ...d, sms: exists ? d.sms.map((e) => (e.id === form.id ? form : e)) : [...d.sms, { ...form, id: uid() }] }; }); setOpen(false); };
  /**
   * حذف قالب پیامک با نگه‌داشتن ۳ ثانیه + تأیید + فرصت ۵ ثانیه‌ای بازگرداندن.
   * قالب دقیقاً به جای قبلی خودش برمی‌گردد.
   */
  const smsDelete = useDeleteFlow<{ id: string; title: string; body: string }>({
    labelOf: (s) => s.title,
    remove: (s) => {
      const index = data.sms.findIndex((x) => x.id === s.id);
      update((d) => ({ ...d, sms: d.sms.filter((x) => x.id !== s.id) }));
      return () => update((d) => {
        if (d.sms.some((x) => x.id === s.id)) return d;
        const next = [...d.sms];
        next.splice(Math.max(0, Math.min(index, next.length)), 0, s as any);
        return { ...d, sms: next };
      });
    },
    message: (s) => `قالب «${s.title}» حذف شد`,
  });

  const openSend = (s: SmsTemplate) => { setSend(s); setSelected({}); setClassId(data.classes[0]?.id ?? ''); };
  const toggleStudent = (id: string) => setSelected((p) => ({ ...p, [id]: !p[id] }));
  const toggleAll = () => {
    if (!cls) return;
    if (allSelected) { const next = { ...selected }; cls.students.forEach((s) => delete next[s.id]); setSelected(next); }
    else { const next = { ...selected }; cls.students.forEach((s) => (next[s.id] = true)); setSelected(next); }
  };

  const doSend = async () => {
    if (!send) return;
    const phones = chosen.map((s) => s.parentPhone).filter(Boolean) as string[];
    if (phones.length === 0) return;
    const sep = Platform.OS === 'ios' ? '&' : '?';
    const recipients = phones.join(Platform.OS === 'ios' ? ',' : ';');
    // در وب، اگر برنامهٔ پیامک نباشد نشانی sms: بی‌صدا هیچ کاری نمی‌کند؛
    // پس متن و شماره‌ها کپی می‌شوند و کاربر پیام روشن می‌بیند.
    if (Platform.OS === 'web') {
      const ok = await copyText(`${recipients}\n\n${send.body}`);
      snack.show(ok ? `متن پیامک و ${toFa(phones.length)} شماره کپی شد — در برنامهٔ پیامک بچسبانید` : 'کپی نشد؛ متن را از قالب پیامک بردارید', undefined, {
        icon: ok ? 'copy-outline' : 'alert-circle-outline', ms: 5000, actionLabel: 'باشه',
      });
    } else {
      openExternalUrl(`sms:${recipients}${sep}body=${encodeURIComponent(send.body)}`);
    }
    setSend(null); setSelected({});
  };

  const withPhone = chosen.filter((s) => s.parentPhone).length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="پیامک" subtitle="ارسال گروهی به اولیا" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجوی عنوان یا متن قالب" />
        {shownSms.length === 0 ? <EmptyState icon="chatbubbles-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'قالبی ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + قالب پیامک بساز'} /> : (
          <>
          <SectionHeader icon="chatbubbles-outline" title="قالب‌های پیامک" subtitle={`${toFa(shownSms.length)} قالب`} />
          <HoldToDeleteHint label="برای حذف قالب، ۳ ثانیه روی کارت آن نگه دارید" />
          {shownSms.map((s) => (
          <Card key={s.id} style={{ marginBottom: 10, paddingVertical: 13 }}
            onLongPress={() => smsDelete.ask(s)} delayLongPress={LONG_PRESS_MS}
            accessibilityLabel={`قالب ${s.title}`} accessibilityHint="برای حذف، ۳ ثانیه نگه دارید">
            <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <Row gap={10} style={{ flex: 1 }}><Ionicons name="mail-outline" size={20} color={theme.primary} /><T weight="700" style={{ flex: 1 }}>{s.title}</T></Row>
              <Row gap={12}>
                <Pressable accessibilityLabel={`ویرایش قالب ${s.title}`} onPress={() => { setForm(s); setOpen(true); }} hitSlop={6} style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                <Pressable accessibilityLabel={`حذف قالب ${s.title}`} onPress={() => smsDelete.ask(s)} hitSlop={6} style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
              </Row>
            </Row>
            <T size={13} color={theme.subtext} style={{ marginBottom: 12, lineHeight: 22 }}>{s.body}</T>
            <Button label="انتخاب گیرنده و ارسال" icon="send-outline" variant="soft" onPress={() => openSend(s)} />
          </Card>
          ))}
          </>
        )}
      </ScrollView>
      <ConfirmDeleteSheet
        visible={!!smsDelete.pending}
        title="حذف قالب پیامک"
        name={smsDelete.pending?.title}
        note="این قالب از فهرست پیامک‌ها حذف می‌شود؛ تا ۵ ثانیه فرصت بازگرداندن داری."
        onCancel={smsDelete.cancel}
        onConfirm={smsDelete.confirm}
      />
      <FAB onPress={() => { setForm({ id: '', title: '', body: '' }); setOpen(true); }} />

      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش قالب' : 'قالب جدید'}>
        <Field label="عنوان" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} />
        <Field label="متن پیامک" value={form.body} onChangeText={(t) => setForm({ ...form, body: t })} multiline />
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>

      <Sheet visible={!!send} onClose={() => setSend(null)} title="انتخاب گیرندگان">
        <Card style={{ marginBottom: 14, backgroundColor: theme.cardAlt }}><T size={13} color={theme.subtext} style={{ lineHeight: 22 }}>{send?.body}</T></Card>

        <T size={13} weight="700" color={theme.subtext} style={{ marginBottom: 6 }}>انتخاب کلاس</T>
        <SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={(v) => setClassId(v)} />

        {cls && (
          <Pressable onPress={toggleAll} style={{ marginBottom: 10 }}>
            <Row gap={10} style={{ backgroundColor: allSelected ? theme.primary : theme.primarySoft, borderRadius: 10, padding: 12 }}>
              <Ionicons name={allSelected ? 'checkbox' : 'square-outline'} size={22} color={allSelected ? inkOn(theme.primary, theme) : theme.primary} />
              <T weight="700" color={allSelected ? inkOn(theme.primary, theme) : theme.primary} style={{ flex: 1 }}>انتخاب کل کلاس {cls.name}</T>
              <T size={12} color={allSelected ? 'rgba(255,255,255,0.85)' : theme.muted}>{toFa(cls.students.length)} نفر</T>
            </Row>
          </Pressable>
        )}

        {cls?.students.map((st) => {
          const on = !!selected[st.id];
          return (
            <Pressable key={st.id} onPress={() => toggleStudent(st.id)}>
              <Card style={{ marginBottom: 8, paddingVertical: 12, borderColor: on ? theme.primary : theme.border }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={10} style={{ flex: 1 }}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? theme.primary : theme.muted} />
                    <View style={{ flex: 1 }}><T weight="600">{st.name}</T><T size={12} color={st.parentPhone ? theme.muted : theme.danger}>{st.parentPhone ? toFa(st.parentPhone) : 'بدون شماره تماس'}</T></View>
                  </Row>
                </Row>
              </Card>
            </Pressable>
          );
        })}

        <View style={{ marginTop: 6 }}>
          <T size={12} color={theme.muted} style={{ marginBottom: 10 }}>{toFa(chosen.length)} نفر انتخاب شده‌اند ({toFa(withPhone)} شماره معتبر).</T>
          <Button label={`ارسال به ${toFa(withPhone)} گیرنده`} icon="send" onPress={doSend} />
        </View>
      </Sheet>
    </View>
  );
}
