import React, { useMemo, useState, useRef, useEffect } from 'react';
import { View, ScrollView, Pressable, Platform, Linking, FlatList, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { primaryActionColor, inkOn, R, type Theme } from '../lib/theme';
import { useTourTarget } from '../components/tour/registry';
import { Header } from '../components/Header';
import { T, Card, Row, Button, Sheet, useTheme, useLayout, SelectRow } from '../components/ui';
import { useStore, AttendStatus, Student } from '../lib/store';
import { todayJalali, formatJalali, jalaliKey, toGregorian, toJalali, toFa } from '../lib/persian';
import { startVoice, isVoiceSupported, VoiceHandle, findCandidates, PART_LABEL, MatchPart, voiceErrorFa } from '../lib/voice';
import { classDay, setStatus as setStatusPure, markAll as markAllPure, countStatuses } from '../lib/domain/attendance';
import { DateField } from '../components/Fields';
import { shareText } from '../lib/share';
import {
  rangeFor,
  rangeLabel,
  summarizeAttendance,
  buildAttendanceReportText,
  type RangeMode,
} from '../lib/domain/attendanceReport';

/**
 * کار ۵۵ — رنگ وضعیت‌ها از توکن‌های معنایی تم می‌آید، نه هگز دستی.
 * پیش‌تر `#16A34A` روی سفید ۳٫۳:۱ و `#E5A50A` ۲٫۲:۱ بود (نقض WCAG AA)؛
 * در تم تیره هم `#991B1B` روی کارت ۲٫۰:۱ می‌شد. توکن‌های success/warning/danger
 * برای هر دو تم تنظیم‌شده‌اند (≥۴٫۵:۱).
 */
const statusesOf = (theme: Theme) => ([
  { key: 'present' as AttendStatus, label: 'حاضر', icon: 'checkmark', color: theme.success },
  { key: 'absent' as AttendStatus, label: 'غایب', icon: 'close', color: theme.danger },
  { key: 'late' as AttendStatus, label: 'تأخیر', icon: 'time', color: theme.warning },
  { key: 'excused' as AttendStatus, label: 'غیبت موجه', icon: 'document-text-outline', color: theme.warning },
  { key: 'unexcused' as AttendStatus, label: 'غیبت غیرموجه', icon: 'alert-circle-outline', color: theme.danger },
]);

export function Attendance({ embedded = false, onBack }: { embedded?: boolean; onBack?: () => void } = {}) {
  // اهداف راهنمای تصویری (نورافکن روی همان عناصر واقعی)
  const tClass = useTourTarget('att-class');
  const tVoice = useTourTarget('att-voice');
  const tCounts = useTourTarget('att-counts');
  const tQuick = useTourTarget('att-quick');
  const tReport = useTourTarget('att-report');
  const theme = useTheme();
  const STATUSES = useMemo(() => statusesOf(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  // در گوشی‌های باریک، پنج دکمهٔ وضعیت نباید نام دانش‌آموز را ببلعند
  const statusBox = winWidth < 375 ? 42 : 44;
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');
  const [offset, setOffset] = useState(0); // days from today

  const { key, label } = useMemo(() => {
    const [ty, tm, td] = todayJalali();
    const [gy, gm, gd] = toGregorian(ty, tm, td);
    const d = new Date(gy, gm - 1, gd + offset);
    const [jy2, jm2, jd2] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return { key: jalaliKey(jy2, jm2, jd2), label: formatJalali(jy2, jm2, jd2) };
  }, [offset]);

  const cls = data.classes.find((c) => c.id === classId);
  const dayData = classDay(data.attendance, key, classId);

  const setStatus = (studentId: string, status: AttendStatus) => {
    update((d) => ({ ...d, attendance: setStatusPure(d.attendance, key, classId, studentId, status, true) }));
  };

  const setStatusForce = (studentId: string, status: AttendStatus) => {
    update((d) => ({ ...d, attendance: setStatusPure(d.attendance, key, classId, studentId, status) }));
  };

  const markAll = (status: AttendStatus) => {
    if (!cls) return;
    const studentIds = cls.students.map((s) => s.id);
    update((d) => ({ ...d, attendance: markAllPure(d.attendance, key, classId, studentIds, status) }));
  };

  const counts = useMemo(() => countStatuses(dayData), [dayData]);

  // ---------- Voice ----------
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<AttendStatus>('absent');
  const [matches, setMatches] = useState<{ id: string; name: string; classId: string; className: string; score: number; part: MatchPart }[]>([]);
  const [voiceLog, setVoiceLog] = useState<string[]>([]);
  const [voiceError, setVoiceError] = useState<string>('');
  const handleRef = useRef<VoiceHandle | null>(null);
  const supported = isVoiceSupported();

  useEffect(() => () => { handleRef.current?.stop(); }, []);

  // همهٔ دانش‌آموزان مدرسه به‌همراه کلاسشان — تا اگر نام کامل گفته نشد، کاندیدها نمایش داده شوند
  const allStudents = useMemo(
    () => data.classes.flatMap((c) => c.students.map((st) => ({ id: st.id, name: st.name, classId: c.id, className: c.name }))),
    [data.classes],
  );

  const computeMatches = (text: string) => {
    const found = findCandidates(text, allStudents, 55, 6).map((m) => ({
      id: m.item.id,
      name: m.item.name,
      classId: m.item.classId,
      className: m.item.className,
      score: m.score,
      part: m.part,
    }));
    setMatches(found);
  };

  const beginListen = () => {
    setTranscript(''); setMatches([]);
    const h = startVoice(
      (text) => { setTranscript(text); computeMatches(text); },
      () => setListening(false),
      (code) => { setListening(false); setVoiceError(voiceErrorFa(code)); },
    );
    if (h) { handleRef.current = h; setListening(true); }
  };
  const stopListen = () => { handleRef.current?.stop(); setListening(false); };

  const applyPick = (m: { id: string; name: string; classId: string; className: string }, status: AttendStatus) => {
    update((d) => {
      const att = { ...d.attendance };
      const day = { ...(att[key] || {}) };
      const clsRec = { ...(day[m.classId] || {}) };
      clsRec[m.id] = status;
      day[m.classId] = clsRec;
      att[key] = day;
      return { ...d, attendance: att };
    });
    const lbl = STATUSES.find((s) => s.key === status)!.label;
    const sameClass = m.classId === classId;
    setVoiceLog((l) => [`${m.name}${sameClass ? '' : ` (${m.className})`} ← ${lbl}`, ...l].slice(0, 8));
    setTranscript(''); setMatches([]);
  };

  const openVoice = () => { setVoiceOpen(true); setVoiceLog([]); setTranscript(''); setMatches([]); setVoiceError(''); };

  // ---------- تهیهٔ گزارش حضور و غیاب (درخواست کاربر در ۱٫۰٫۱۲) ----------
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMode, setReportMode] = useState<RangeMode>('day');
  const [reportAnchor, setReportAnchor] = useState(key); // روز شروع (یا تک‌روز)
  const [reportTo, setReportTo] = useState(key);
  const [reportMsg, setReportMsg] = useState('');

  const openReport = () => {
    setReportAnchor(key);
    setReportTo(key);
    setReportMode('day');
    setReportMsg('');
    setReportOpen(true);
  };

  const reportRange = useMemo(() => rangeFor(reportMode, reportAnchor, reportTo), [reportMode, reportAnchor, reportTo]);

  const reportSummary = useMemo(
    () =>
      summarizeAttendance(
        data.attendance,
        reportRange,
        data.classes.map((c) => ({ id: c.id, name: c.name, studentIds: c.students.map((st) => st.id) })),
      ),
    [data.attendance, data.classes, reportRange],
  );

  const shareReport = async () => {
    const text = buildAttendanceReportText(reportSummary, {
      school: data.profile.school,
      teacherName: data.profile.teacherName,
      mode: reportMode,
    });
    const res = await shareText('گزارش حضور و غیاب', text);
    setReportMsg(res === 'shared' ? 'گزارش برای اشتراک‌گذاری باز شد.' : res === 'copied' ? 'متن گزارش کپی شد؛ در پیام‌رسان بچسبانید.' : 'اشتراک‌گذاری ممکن نشد.');
  };
  const closeVoice = () => { stopListen(); setVoiceOpen(false); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && <Header onBack={onBack} title="حضور و غیاب" subtitle="ثبت روزانه حضور دانش‌آموزان" right={<Pressable onPress={openVoice} hitSlop={10} accessibilityRole="button" accessibilityLabel="ثبت با صدا" style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="mic" size={22} color="#fff" /></Pressable>} />}
      {/* فهرست دانش‌آموزان با FlatList — نسخهٔ ۱٫۰٫۱۰:
          قبلاً همهٔ ردیف‌ها یک‌جا رندر می‌شدند و در کلاس‌های پرجمعیت کند می‌شد */}
      <FlatList
        data={cls?.students || []}
        keyExtractor={(st) => st.id}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <>
            <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="روز قبل" onPress={() => setOffset((o) => o - 1)} style={{ padding: 8, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-forward" size={22} color={theme.primary} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="رفتن به امروز" onPress={() => setOffset(0)} hitSlop={8} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}><T weight="700" color={offset === 0 ? theme.primary : theme.text}>{offset === 0 ? 'امروز' : label}</T></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="روز بعد" onPress={() => setOffset((o) => o + 1)} style={{ padding: 8, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={22} color={theme.primary} /></Pressable>
            </Row>

            <View ref={tClass} collapsable={false}>
              <SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} />
            </View>

            <Pressable ref={tVoice} collapsable={false} accessibilityRole="button" accessibilityLabel="ثبت غیبت با صدا" onPress={openVoice} style={{ marginBottom: 12 }}>
              <Row gap={10} style={{ backgroundColor: theme.primarySoft, borderRadius: 16, padding: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: primaryActionColor(theme), alignItems: 'center', justifyContent: 'center' }}><Ionicons name="mic" size={22} color="#fff" /></View>
                <View style={{ flex: 1 }}><T weight="700" color={theme.primary}>ثبت غیبت با صدا</T><T size={12} color={theme.subtext}>نام دانش‌آموز را بگویید تا بدون جستجو ثبت شود</T></View>
                <Ionicons name="chevron-back" size={20} color={theme.primary} />
              </Row>
            </Pressable>

            <View ref={tCounts} collapsable={false} style={{ flexDirection: 'row-reverse', gap: 8, marginBottom: 12 }}>
              {STATUSES.map((s) => (
                <View key={s.key} style={{ flex: 1, backgroundColor: theme.card, borderRadius: 12, borderWidth: 1, borderColor: theme.border, paddingVertical: 8, alignItems: 'center' }}>
                  <T weight="800" size={18} color={s.color}>{toFa(counts[s.key])}</T>
                  <T size={11.5} color={theme.muted}>{s.label}</T>
                </View>
              ))}
            </View>

            <View ref={tQuick} collapsable={false}>
            <Row style={{ marginBottom: 12 }} gap={8}>
              <Pressable accessibilityRole="button" accessibilityLabel="همه حاضر" onPress={() => markAll('present')} style={{ flex: 1, backgroundColor: theme.primarySoft, paddingVertical: 12, borderRadius: 12, alignItems: 'center' }}><T weight="700" color={theme.primary} size={13}>همه حاضر</T></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="همه غایب" onPress={() => markAll('absent')} style={{ flex: 1, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, borderRadius: 12, alignItems: 'center' }}><T weight="700" color={theme.subtext} size={13}>همه غایب</T></Pressable>
            </Row>
            </View>

            {/* تهیه گزارش: روز، هفته، ماه یا بازهٔ دلخواه */}
            <Pressable
              ref={tReport}
              collapsable={false}
              accessibilityRole="button"
              accessibilityLabel="تهیه گزارش حضور و غیاب"
              onPress={openReport}
              style={{ marginBottom: 12, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}
            >
              <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="share-social-outline" size={18} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="700" size={13.5}>تهیه گزارش</T>
                <T size={11.5} color={theme.muted}>آمار غیبت‌ها برای اشتراک‌گذاری در پیام‌رسان‌ها</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.primary} />
            </Pressable>
          </>
        }
        renderItem={({ item: st, index: i }) => {
          const cur = dayData[st.id];
          return (
            <Card style={{ marginBottom: 8, paddingVertical: 12 }}>
              {/* نام در سطر خودش می‌آید و دکمه‌های وضعیت زیر آن؛ در گوشی ۳۲۰px
                  هم نام کامل دیده می‌شود و هم پنج دکمه جای انگشت دارند. */}
              <Row gap={10} style={{ marginBottom: 8 }}>
                <View style={{ width: 34, height: 34, borderRadius: 20, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}><T size={13} weight="700" color={theme.subtext}>{toFa(i + 1)}</T></View>
                <T weight="700" size={14} numberOfLines={1} style={{ flex: 1, minWidth: 0, alignSelf: 'center' }}>{st.name}</T>
              </Row>
              <Row gap={6} style={{ flexShrink: 0 }}>
                {STATUSES.map((s) => {
                  const active = cur === s.key;
                  return (
                    <Pressable
                      key={s.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.label} — ${st.name}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setStatus(st.id, s.key)}
                      style={{ flex: 1, height: statusBox, borderRadius: 12, backgroundColor: active ? s.color : theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name={s.icon as any} size={19} color={active ? inkOn(s.color, theme) : theme.muted} />
                    </Pressable>
                  );
                })}
              </Row>
            </Card>
          );
        }}
        ListEmptyComponent={
          <Card style={{ paddingVertical: 24, alignItems: 'center' }}>
            <T size={13} color={theme.muted}>کلاسی انتخاب نشده یا دانش‌آموزی ندارد.</T>
          </Card>
        }
      />

      <Sheet visible={reportOpen} onClose={() => setReportOpen(false)} title="تهیه گزارش حضور و غیاب">
        <T size={12.5} color={theme.muted} style={{ marginBottom: 8, lineHeight: 20 }}>
          بازهٔ گزارش را انتخاب کنید؛ آمار از ثبت‌های همین دستگاه محاسبه و به‌صورت متن آمادهٔ اشتراک می‌شود.
        </T>

        {/* انتخاب بازه */}
        <View style={{ flexDirection: 'row-reverse', gap: 8, marginBottom: 12 }}>
          {([['day', 'یک روز'], ['week', 'یک هفته'], ['month', 'ماهانه'], ['custom', 'بازهٔ دلخواه']] as [RangeMode, string][]).map(([m, label]) => {
            const active = reportMode === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={`گزارش ${label}`}
                accessibilityState={{ selected: active }}
                onPress={() => setReportMode(m)}
                style={{ flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
              >
                <T size={12} weight={active ? '800' : '600'} color={active ? inkOn(theme.primary, theme) : theme.subtext}>{label}</T>
              </Pressable>
            );
          })}
        </View>

        <DateField
          label={reportMode === 'custom' ? 'از تاریخ' : reportMode === 'month' ? 'ماهی که گزارش می‌خواهید' : reportMode === 'week' ? 'یکی از روزهای آن هفته' : 'روز مورد نظر'}
          value={reportAnchor}
          onChange={(k) => { setReportAnchor(k); if (reportMode === 'custom' && (!reportTo || reportTo < k)) setReportTo(k); }}
          title="انتخاب تاریخ گزارش"
        />
        {reportMode === 'custom' && (
          <DateField label="تا تاریخ" value={reportTo} onChange={setReportTo} title="انتخاب پایان بازه" />
        )}

        <Card style={{ backgroundColor: theme.cardAlt, marginBottom: 12 }}>
          {/* face="body" لازم است: قلم BTitr ارقام را کنار واژه‌های فارسی درست نمی‌چیند */}
          <T weight="800" size={13} face="body" style={{ marginBottom: 4 }}>{rangeLabel(reportRange, reportMode)}</T>
          <T size={11.5} color={theme.muted} style={{ marginBottom: 8 }}>
            {toFa(reportSummary.recordedDays)} روز از {toFa(reportSummary.days)} روزِ این بازه ثبت شده است
          </T>
          <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
            {STATUSES.map((st) => (
              <View key={st.key} style={{ flex: 1, backgroundColor: theme.card, borderRadius: 12, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: theme.border }}>
                <T weight="800" size={16} color={st.color}>{toFa(reportSummary.totals[st.key])}</T>
                <T size={11} color={theme.muted}>{st.label}</T>
              </View>
            ))}
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <T size={12} color={theme.subtext}>درصد حضور مدرسه</T>
            <T size={12} weight="800" color={theme.primary}>{toFa(reportSummary.totals.presentPercent)}٪</T>
          </Row>
        </Card>

        {reportSummary.classes.filter((c) => c.recorded > 0).length === 0 ? (
          <Card style={{ marginBottom: 12, backgroundColor: theme.warning + '12', borderColor: theme.warning + '33' }}>
            <Row gap={8}>
              <Ionicons name="information-circle-outline" size={18} color={theme.warning} />
              <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
                در این بازه هیچ حضوری ثبت نشده است. بازهٔ دیگری انتخاب کنید یا ابتدا حضور روز را ثبت کنید.
              </T>
            </Row>
          </Card>
        ) : (
          reportSummary.classes.filter((c) => c.recorded > 0).map((c) => (
            <Row key={c.classId} style={{ justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border }}>
              <View style={{ flex: 1 }}>
                <T weight="700" size={12.5}>{c.className}</T>
                <T size={11} color={theme.muted}>حاضر {toFa(c.present)} · غایب {toFa(c.absent)} · تأخیر {toFa(c.late)}</T>
              </View>
              <T size={12} weight="800" color={theme.primary}>{toFa(c.presentPercent)}٪</T>
            </Row>
          ))
        )}

        {!!reportMsg && (
          <T size={12} color={theme.primary} style={{ textAlign: 'center', marginBottom: 8 }}>{reportMsg}</T>
        )}

        <Button label="اشتراک‌گذاری گزارش" icon="share-social-outline" onPress={shareReport} style={{ marginTop: 4 }} />
        <Button label="بستن" variant="soft" onPress={() => setReportOpen(false)} style={{ marginTop: 8 }} />
      </Sheet>

      <Sheet visible={voiceOpen} onClose={closeVoice} title="ثبت حضور با صدا">
        <T size={13} color={theme.muted} style={{ marginBottom: 8 }}>وضعیت مورد نظر را انتخاب و سپس نام دانش‌آموز را به فارسی بگویید.</T>
        {Platform.OS !== 'web' && (
          <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
            <Ionicons name="shield-checkmark-outline" size={13} color={theme.muted} />
            <T size={11.5} color={theme.muted} style={{ flex: 1, lineHeight: 17 }}>
              گفتار برای تبدیل به متن به سرویس تشخیص گفتار دستگاه (گوگل/اپل) فرستاده می‌شود؛ معلم‌یار صدای شما را ذخیره نمی‌کند.
            </T>
          </Row>
        )}
        <SelectRow options={STATUSES.map((s) => ({ label: s.label, value: s.key }))} value={voiceStatus} onChange={(v) => setVoiceStatus(v as AttendStatus)} />

        {!supported ? (
          <Card style={{ marginBottom: 12 }}>
            <Row gap={8}><Ionicons name="information-circle-outline" size={20} color={theme.warning} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>تشخیص گفتار در این دستگاه/مرورگر پشتیبانی نمی‌شود. در نسخهٔ نصبی، اپ را با آخرین بیلد نصب کنید (ماژول تشخیص گفتار سیستم). در ادامه می‌توانید نام را تایپ کنید.</T></Row>
          </Card>
        ) : (
          <Pressable onPress={listening ? stopListen : beginListen} style={{ alignItems: 'center', marginBottom: 16 }}>
            <View style={{ width: 92, height: 92, borderRadius: 28, backgroundColor: listening ? theme.danger : theme.primary, alignItems: 'center', justifyContent: 'center', shadowColor: listening ? theme.danger : theme.primary, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
              <Ionicons name={listening ? 'stop' : 'mic'} size={40} color="#fff" />
            </View>
            <T weight="700" color={listening ? theme.danger : theme.primary} style={{ marginTop: 8 }}>{listening ? 'در حال شنیدن... (برای توقف بزنید)' : 'برای صحبت لمس کنید'}</T>
          </Pressable>
        )}

        {/* جستجوی دستی — همیشه در دسترس */}
        <ManualSearch students={allStudents} onPick={(m) => applyPick(m, voiceStatus)} theme={theme} />

        {!!voiceError && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.danger + '12', borderColor: theme.danger + '30' }}>
            <Row gap={8}>
              <Ionicons name="warning-outline" size={18} color={theme.danger} />
              <T size={12} color={theme.danger} style={{ flex: 1, lineHeight: 20 }}>{voiceError}</T>
            </Row>
          </Card>
        )}

        {!!transcript && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.cardAlt }}>
            <Row gap={8}><Ionicons name="chatbox-ellipses-outline" size={18} color={theme.muted} /><T style={{ flex: 1 }}>{transcript}</T></Row>
          </Card>
        )}

        {matches.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
              <Ionicons name="people-outline" size={15} color={theme.subtext} />
              <T size={13} weight="700" color={theme.subtext}>کاندیدهای مشابه — برای چه کسی و با چه وضعیتی ثبت شود؟</T>
            </Row>
            {matches.map((m) => {
              const sameClass = m.classId === classId;
              return (
                <Card key={m.id} style={{ marginBottom: 8, paddingVertical: 12 }}>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Row gap={9} style={{ flex: 1 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 20, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="person" size={17} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T weight="700" numberOfLines={1}>{m.name}</T>
                        <Row gap={5} style={{ alignItems: 'center', marginTop: 4 }}>
                          <T size={11.5} color={theme.muted}>{sameClass ? m.className : `${m.className}`} · {PART_LABEL[m.part]}</T>
                          <View style={{ backgroundColor: m.part === 'full' ? theme.success + '18' : theme.warning + '18', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 4 }}>
                            <T size={11.5} weight="700" color={m.part === 'full' ? theme.success : theme.warning}>{toFa(String(m.score))}٪</T>
                          </View>
                        </Row>
                      </View>
                    </Row>
                    <Row gap={6}>
                      <Pressable onPress={() => applyPick(m, 'absent')} style={{ backgroundColor: theme.danger + '16', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8 }}>
                        <T size={11.5} weight="800" color={theme.danger}>غیبت</T>
                      </Pressable>
                      <Pressable onPress={() => applyPick(m, 'late')} style={{ backgroundColor: theme.warning + '18', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8 }}>
                        <T size={11.5} weight="800" color={theme.warning}>تأخیر</T>
                      </Pressable>
                    </Row>
                  </Row>
                </Card>
              );
            })}
          </View>
        )}

        {voiceLog.length > 0 && (
          <View style={{ marginTop: 8 }}>
            <T size={13} weight="700" color={theme.subtext} style={{ marginBottom: 8 }}>ثبت‌شده‌ها:</T>
            {voiceLog.map((l, i) => (
              <Row key={i} gap={8} style={{ marginBottom: 4 }}><Ionicons name="checkmark-circle" size={16} color={theme.success} /><T size={13} color={theme.subtext}>{l}</T></Row>
            ))}
          </View>
        )}
        <Button label="پایان" icon="checkmark-done-outline" variant="soft" onPress={closeVoice} style={{ marginTop: 8 }} />
      </Sheet>
    </View>
  );
}

function ManualSearch({ students, onPick, theme }: { students: { id: string; name: string; classId: string; className: string }[]; onPick: (st: { id: string; name: string; classId: string; className: string }) => void; theme: any }) {
  const [q, setQ] = useState('');
  const res = students.filter((s) => s.name.includes(q) || q === '').slice(0, 6);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <View style={{ flex: 1 }}>
          <TextInputFa value={q} onChangeText={setQ} theme={theme} placeholder="جستجوی نام دانش‌آموز" />
        </View>
      </View>
      {q.length > 0 && res.map((s) => (
        <Pressable key={s.id} onPress={() => { onPick(s); setQ(''); }}>
          <Card style={{ marginTop: 8 }}><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T weight="600">{s.name}</T><T size={11.5} color={theme.muted}>{s.className}</T></View><View style={{ backgroundColor: primaryActionColor(theme), paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 }}><T size={12} weight="700" color="#fff">ثبت</T></View></Row></Card>
        </Pressable>
      ))}
    </View>
  );
}

function TextInputFa({ value, onChangeText, placeholder, theme }: { value: string; onChangeText: (t: string) => void; placeholder: string; theme: any }) {
  const { TextInput } = require('react-native');
  return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} style={{ fontFamily: 'BTitr', paddingVertical: 12, color: theme.text, textAlign: 'right', fontSize: 16 }} />;
}
