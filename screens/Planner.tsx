import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import {
  T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow, Dropdown, Pill, IconCircle,
} from '../components/ui';
import { Segmented } from '../components/Segmented';
import { DatePickerJalali } from '../components/DatePickerJalali';
import { FadeSlide } from '../components/motion';
import {
  useStore, uid, PlannerTask, PlannerPriority, PlannerStatus, PlannerEval,
  PLANNER_PRIORITIES, PLANNER_STATUSES,
} from '../lib/store';
import { toFa, todayKeyJ, weekDayNameOfKey, shortDateLabel, shiftKey } from '../lib/persian';
import { shareText } from '../lib/share';
import { useUndo } from '../components/kit/snackbar';
import { ConfirmDeleteSheet, HoldToDeleteHint, LONG_PRESS_MS, useDeleteFlow } from '../components/kit/longPress';
import { useTourTarget } from '../components/tour/registry';
import {
  plannerCounts,
  visiblePlannerTasks,
  plannerEvalLabel,
  upsertPlannerTask,
  cyclePlannerStatus,
  removePlannerTask,
  type PlannerFilter,
} from '../lib/domain/planner';

const priorityOf = (k: PlannerPriority) => PLANNER_PRIORITIES.find((p) => p.key === k) || PLANNER_PRIORITIES[1];
const statusOf = (k: PlannerStatus) => PLANNER_STATUSES.find((s) => s.key === k) || PLANNER_STATUSES[0];
const evalLabel = plannerEvalLabel;

const emptyTask = (): PlannerTask => ({
  id: '', title: '', note: '', priority: 'medium', status: 'todo',
  startDate: todayKeyJ(), dueDate: todayKeyJ(), assigneeId: '', assigneeName: '', rating: 0, evalNote: '',
});

/**
 * «برنامه‌ریز شخصی» — پلنر حرفه‌ای معلم:
 * ثبت کار، اولویت، بازهٔ زمانی، تاریخ اجرا، مسئول اجرا (معلم)،
 * ارزیابی کار و اشتراک‌گذاری گزارش متنی در پیام‌رسان‌ها و شبکه‌های اجتماعی.
 */
export function Planner({ onBack }: { onBack?: () => void } = {}) {
  // اهداف راهنمای تصویری
  const tStats = useTourTarget('plan-stats');
  const tFilter = useTourTarget('plan-filter');
  const tFab = useTourTarget('plan-fab');
  const tShare = useTourTarget('plan-share');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const undo = useUndo();

  const plans = data.plans || [];
  const [filter, setFilter] = useState<PlannerFilter>('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PlannerTask>(emptyTask());
  const [pickStart, setPickStart] = useState(false);
  const [pickDue, setPickDue] = useState(false);
  const [msg, setMsg] = useState('');

  const today = todayKeyJ();
  const weekEnd = shiftKey(today, 7);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3200); };

  const myName = data.profile.teacherName || 'معلم';
  const personnel = [{ label: myName, value: 'self' }];

  const counts = useMemo(() => plannerCounts(plans, today), [plans, today]);

  const visible = useMemo(() => visiblePlannerTasks(plans, filter, today, weekEnd), [plans, filter, today, weekEnd]);

  const upsert = (task: PlannerTask) => {
    update((d) => ({ ...d, plans: upsertPlannerTask(d.plans || [], task, uid) }));
  };

  const saveForm = () => {
    if (!form.title.trim()) {
      undo.show('عنوان را وارد کن.', undefined, { icon: 'alert-circle-outline', ms: 3000 });
      return;
    }
    const assignee = form.assigneeId === 'self' ? { label: myName } : null;
    const done = form.status === 'done';
    upsert({ ...form, assigneeName: assignee ? assignee.label : '', doneAt: done ? (form.doneAt || Date.now()) : undefined });
    setOpen(false);
  };

  const cycleStatus = (task: PlannerTask) => {
    update((d) => ({ ...d, plans: cyclePlannerStatus(d.plans || [], task.id) }));
  };

  /**
   * حذف کار با نگه‌داشتن ۳ ثانیه + تأیید + فرصت ۵ ثانیه‌ای بازگرداندن.
   * کار دقیقاً به جای قبلی خودش (و با همان اولویت/وضعیت) برمی‌گردد.
   */
  const taskDelete = useDeleteFlow<PlannerTask>({
    labelOf: (p) => p.title,
    remove: (p) => {
      const index = (data.plans || []).findIndex((x) => x.id === p.id);
      update((d) => ({ ...d, plans: removePlannerTask(d.plans || [], p.id) }));
      return () => update((d) => {
        if ((d.plans || []).some((x) => x.id === p.id)) return d;
        const next = [...(d.plans || [])];
        next.splice(Math.max(0, Math.min(index, next.length)), 0, p);
        return { ...d, plans: next };
      });
    },
    message: (p) => `کار «${p.title}» حذف شد`,
  });

  const openNew = () => { setForm(emptyTask()); setOpen(true); };
  const openEdit = (t: PlannerTask) => { setForm({ ...emptyTask(), ...t }); setOpen(true); };

  /** گزارش متنی برای اشتراک‌گذاری در پیام‌رسان‌ها و شبکه‌های اجتماعی */
  const shareReport = async () => {
    const rows = visible.length ? visible : plans;
    const lines: string[] = [];
    lines.push(`🗂 گزارش برنامه ریزی${data.profile.school ? ` — ${data.profile.school}` : ''}`);
    lines.push(`📅 ${weekDayNameOfKey(today)} ${shortDateLabel(today)}`);
    lines.push('');
    lines.push(`▪️ کل کارها: ${toFa(plans.length)} • در انتظار: ${toFa(counts.todo)} • در حال اجرا: ${toFa(counts.doing)} • انجام‌شده: ${toFa(counts.done)}${counts.late ? ` • عقب‌افتاده: ${toFa(counts.late)}` : ''}`);
    lines.push('');
    (['high', 'medium', 'low'] as PlannerPriority[]).forEach((pr) => {
      const group = rows.filter((p) => p.priority === pr);
      if (!group.length) return;
      lines.push(`— اولویت ${priorityOf(pr).label} —`);
      group.forEach((p) => {
        const meta = [
          statusOf(p.status).label,
          p.dueDate ? `اجرا تا ${shortDateLabel(p.dueDate)}` : '',
          p.assigneeName ? `مسئول: ${p.assigneeName}` : '',
          p.status === 'done' && p.rating ? `ارزیابی: ${evalLabel(p.rating)} (${toFa(p.rating)}/۵)` : '',
        ].filter(Boolean).join(' • ');
        lines.push(`• ${p.title}${meta ? `\n   ${meta}` : ''}`);
      });
      lines.push('');
    });
    lines.push('ساخته‌شده با معلم‌یار');
    const r = await shareText('گزارش برنامه ریزی', lines.join('\n'));
    flash(r === 'copied' ? 'گزارش کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'failed' ? 'اشتراک‌گذاری گزارش ممکن نشد.' : 'گزارش آمادهٔ اشتراک‌گذاری شد.');
  };

  const statChip = (icon: string, label: string, value: number, color: string) => (
    <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, alignItems: 'center', gap: 3 }}>
      <Ionicons name={icon as any} size={18} color={color} />
      <T size={17} weight="800" color={color}>{toFa(value)}</T>
      <T size={11.5} color={theme.muted} numberOfLines={1}>{label}</T>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header onBack={onBack}
        title="برنامه ریزی"
        subtitle="برنامه‌ریز شخصی معلم — ثبت، اولویت‌بندی، اجرا و ارزیابی کارهای خودت"
        right={(
          <Pressable
            ref={tShare as any}
            onPress={shareReport}
            accessibilityLabel="اشتراک‌گذاری گزارش"
            style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
          >
            <Ionicons name="share-social-outline" size={18} color="#fff" />
            <T size={12} weight="700" color="#fff">گزارش</T>
          </Pressable>
        )}
      />

      <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <HoldToDeleteHint label="برای حذف کار، ۳ ثانیه روی کارت آن نگه دارید" />
        <View ref={tStats} collapsable={false}>
        <Row gap={8} style={{ marginBottom: 10 }}>
          {statChip('layers-outline', 'کل کارها', counts.all, theme.primary)}
          {statChip('time-outline', 'در انتظار', counts.todo, '#6B7280')}
          {statChip('play-circle-outline', 'در حال اجرا', counts.doing, '#2563EB')}
          {statChip('checkmark-done-outline', 'انجام‌شده', counts.done, '#0E9F6E')}
        </Row>
        </View>
        <View ref={tFilter} collapsable={false}>
        <Segmented
          value={filter}
          onChange={(k) => setFilter(k as PlannerFilter)}
          items={[
            { key: 'all', label: 'همه', icon: 'apps-outline', size: 11 },
            { key: 'today', label: 'امروز', icon: 'today-outline', size: 11 },
            { key: 'week', label: 'این هفته', icon: 'calendar-outline', size: 11 },
            { key: 'done', label: 'انجام‌شده', icon: 'checkmark-done-outline', size: 11 },
          ]}
        />
        </View>
      </View>

      <FadeSlide trigger={filter} style={{ flex: 1 }} offset={8}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 130, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          {visible.length === 0 ? (
            <EmptyState
              icon="clipboard-outline"
              title="کاری برای نمایش نیست"
              subtitle="با دکمهٔ «افزودن کار» اولین کار را با اولویت، بازهٔ زمانی و مسئول اجرا ثبت کنید."
            />
          ) : visible.map((p) => {
            const pr = priorityOf(p.priority);
            const st = statusOf(p.status);
            const late = p.status !== 'done' && p.dueDate && p.dueDate < today;
            return (
              <Card key={p.id} style={{ marginBottom: 10, borderRightWidth: 4, borderRightColor: pr.color }} onPress={() => openEdit(p)}
                onLongPress={() => taskDelete.ask(p)} delayLongPress={LONG_PRESS_MS}
                accessibilityLabel={`کار ${p.title}`} accessibilityHint="برای حذف، ۳ ثانیه نگه دارید">
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Row gap={6} style={{ alignItems: 'center', marginBottom: 4 }}>
                      <Pill label={pr.label} color={pr.color} bg={pr.color + '18'} />
                      <Pill label={st.label} color={st.color} bg={st.color + '18'} />
                      {late ? <Pill label="عقب‌افتاده" color="#DC2626" bg="#DC262618" /> : null}
                    </Row>
                    <T weight="800" size={15.5} style={{ marginBottom: 3, textDecorationLine: p.status === 'done' ? 'line-through' : 'none' }}>{p.title}</T>
                    {p.note ? <T size={12} color={theme.subtext} numberOfLines={2} style={{ marginBottom: 4 }}>{p.note}</T> : null}
                    <Row gap={10} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                      {p.startDate || p.dueDate ? (
                        <Row gap={4} style={{ alignItems: 'center' }}>
                          <Ionicons name="calendar-outline" size={12.5} color={theme.muted} />
                          <T size={11.5} color={theme.muted}>
                            {p.startDate ? shortDateLabel(p.startDate) : '—'} تا {p.dueDate ? shortDateLabel(p.dueDate) : '—'}
                          </T>
                        </Row>
                      ) : null}
                      {p.assigneeName ? (
                        <Row gap={4} style={{ alignItems: 'center' }}>
                          <Ionicons name="person-outline" size={12.5} color={theme.muted} />
                          <T size={11.5} color={theme.muted}>{p.assigneeName}</T>
                        </Row>
                      ) : null}
                      {p.status === 'done' && p.rating ? (
                        <Row gap={3} style={{ alignItems: 'center' }}>
                          <Ionicons name="star" size={12.5} color="#E0A106" />
                          <T size={11.5} color={theme.muted}>{evalLabel(p.rating)} ({toFa(p.rating)}/۵)</T>
                        </Row>
                      ) : null}
                    </Row>
                  </View>
                  <View style={{ alignItems: 'center', gap: 8, marginRight: 6 }}>
                    <Pressable onPress={() => cycleStatus(p)} hitSlop={8} accessibilityLabel="تغییر وضعیت">
                      <IconCircle name={st.icon} color={st.color} bg={st.color + '18'} size={18} />
                    </Pressable>
                    <Pressable onPress={() => taskDelete.ask(p)} hitSlop={8} accessibilityLabel="حذف کار" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={17} color={theme.danger} />
                    </Pressable>
                  </View>
                </Row>
              </Card>
            );
          })}
        </ScrollView>
      </FadeSlide>

      <ConfirmDeleteSheet
        visible={!!taskDelete.pending}
        title="حذف کار"
        name={taskDelete.pending?.title}
        note="این کار از «کارهای من» حذف می‌شود؛ تا ۵ ثانیه فرصت بازگرداندن داری."
        onCancel={taskDelete.cancel}
        onConfirm={taskDelete.confirm}
      />
      <FAB innerRef={tFab} onPress={openNew} bottom={104} label="افزودن کار" />

      {msg ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 74, alignItems: 'center' }} pointerEvents="none">
          <View style={{ backgroundColor: theme.dark ? theme.card : '#1B2559', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 }}>
            <T size={12.5} weight="600" color="#fff" center>{msg}</T>
          </View>
        </View>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش کار' : 'ثبت کار تازه'}>
        <Field label="عنوان کار" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="مثلاً پیگیری تعمیر سیستم گرمایش" />
        <Field label="توضیح (اختیاری)" value={form.note || ''} onChangeText={(t) => setForm({ ...form, note: t })} placeholder="جزئیات، دستورکار یا نتیجهٔ مورد انتظار" multiline />

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>اولویت</T>
        <SelectRow
          options={PLANNER_PRIORITIES.map((p) => ({ label: p.label, value: p.key }))}
          value={form.priority}
          onChange={(v) => setForm({ ...form, priority: v as PlannerPriority })}
        />

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>وضعیت</T>
        <SelectRow
          options={PLANNER_STATUSES.map((p) => ({ label: p.label, value: p.key }))}
          value={form.status}
          onChange={(v) => setForm({ ...form, status: v as PlannerStatus })}
        />

        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>شروع بازه</T>
            <Pressable onPress={() => setPickStart(true)} style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
              <T size={12.5} weight="700">{form.startDate ? shortDateLabel(form.startDate) : 'انتخاب'}</T>
              <Ionicons name="calendar-outline" size={16} color={theme.muted} />
            </Pressable>
          </View>
          <View style={{ flex: 1 }}>
            <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>تاریخ اجرا / پایان</T>
            <Pressable onPress={() => setPickDue(true)} style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
              <T size={12.5} weight="700">{form.dueDate ? shortDateLabel(form.dueDate) : 'انتخاب'}</T>
              <Ionicons name="calendar-outline" size={16} color={theme.muted} />
            </Pressable>
          </View>
        </Row>
        <View style={{ height: 12 }} />

        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>مسئول اجرا</T>
        <Dropdown
          options={[{ label: 'بدون مسئول', value: '' }, ...personnel]}
          value={form.assigneeId || ''}
          onChange={(v) => setForm({ ...form, assigneeId: v, assigneeName: personnel.find((p) => p.value === v)?.label || '' })}
          placeholder="انتخاب مسئول اجرا"
          title="مسئول اجرا"
        />

        <T size={13} weight="600" color={theme.subtext} style={{ marginTop: 6, marginBottom: 6 }}>ارزیابی کار</T>
        <Row gap={8} style={{ alignItems: 'center', marginBottom: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setForm({ ...form, rating: (form.rating === n ? 0 : n) as PlannerEval })} hitSlop={6}>
              <Ionicons name={(form.rating || 0) >= n ? 'star' : 'star-outline'} size={26} color={(form.rating || 0) >= n ? '#E0A106' : theme.muted} />
            </Pressable>
          ))}
          <T size={12} color={theme.muted}>{evalLabel(form.rating || 0)}</T>
        </Row>
        <Field label="توضیح ارزیابی (اختیاری)" value={form.evalNote || ''} onChangeText={(t) => setForm({ ...form, evalNote: t })} placeholder="کیفیت اجرا، نقاط قوت و نکات اصلاحی" multiline />

        <Button label={form.id ? 'ذخیرهٔ تغییرات' : 'ثبت کار'} icon="save-outline" onPress={saveForm} style={{ marginTop: 6 }} />
        {form.id ? <Button label="حذف کار" icon="trash-outline" variant="danger" onPress={() => { const target = form; setOpen(false); taskDelete.ask(target); }} style={{ marginTop: 10 }} /> : null}
      </Sheet>

      <DatePickerJalali visible={pickStart} value={form.startDate || today} onClose={() => setPickStart(false)} onPick={(k) => { setForm({ ...form, startDate: k }); setPickStart(false); }} title="شروع بازهٔ زمانی" />
      <DatePickerJalali visible={pickDue} value={form.dueDate || today} onClose={() => setPickDue(false)} onPick={(k) => { setForm({ ...form, dueDate: k }); setPickDue(false); }} title="تاریخ اجرا / پایان" />
    </View>
  );
}
