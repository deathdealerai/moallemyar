import React, { useState } from 'react';
import { View, ScrollView, Pressable, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, Field, Button, Sheet, useTheme, useLayout, SelectRow, SectionHeader, ListRow } from '../components/ui';
import { useStore, migrate, useFontScaleMode, useFontScaleSetter } from '../lib/store';
import { openExternalUrl } from '../lib/security/urls';
import { parseBackupText } from '../lib/security/backup';
import { AVATARS } from '../lib/avatars';
import { THEME_BY_AVATAR } from '../lib/theme';
import { downloadBackup, pickBackupFile, platformLabel } from '../lib/backup';
import { getAutoMeta, readAutoBackup, runAutoBackup, stampBackup, AutoMeta } from '../lib/autoBackup';
import { loadJSON, saveJSONStrict, removeKey } from '../lib/storage';
import { syncAlarms, alarmPermissionStatus, scheduledAlarmCount, alarmsSupported, syncDailyReminders, AlarmPermission } from '../lib/alarms';
import { dailyReminderSummaryFa, GREET_MORNING, GREET_EVENING } from '../lib/dailyReminders';
import { ensurePermission, notificationsSupported } from '../lib/notify';
import { toFa } from '../lib/persian';
// نسخه از «مرجع واحد» خوانده می‌شود تا دیگر عدد قدیمی در تنظیمات دیده نشود
import { APP_VERSION } from '../lib/updates';
import { useUndo } from '../components/kit/snackbar';
import { IS_STORE_BUILD, STORE_NAME, STORE_APP_URL } from '../lib/distribution';
import { APP_WEB_URL, PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { exportTransferFile, parseTransferFile, pickTransferFile, restoreTransferMedia, transferErrorMessage } from '../lib/dataTransferIO';
import type { DataTransferFormat } from '../lib/dataTransferRules';
import { countImportedRecords, mergeImportedData, sectionMeta, type TransferParseResult } from '../lib/dataTransferCore';

// نشانی شبکه‌های اجتماعی از «مرجع واحد» lib/social.ts خوانده می‌شود
const APP_URL = APP_WEB_URL;


import { useTourTarget } from '../components/tour/registry';
export type SettingsFocus = 'notifications' | 'avatar';

/**
 * تنظیمات — با focus می‌توان مستقیم روی یک بخش فرود آمد
 * (زنگولهٔ خانه ← اعلان‌ها، آواتار منوی همبرگری ← آواتار و تم).
 */
export function Settings({ onBack, onStartTour, focus, focusAt }: { onBack: () => void; onStartTour?: () => void; focus?: SettingsFocus | string; focusAt?: number }) {
  const theme = useTheme();
  const settingsScrollRef = React.useRef<any>(null);
  // جای عمودی بخش‌ها (برای پرش مستقیم از زنگوله/آواتار) — با onLayout اندازه‌گیری می‌شود
  const sectionY = React.useRef<Record<string, number>>({});
  const [glow, setGlow] = React.useState<SettingsFocus | null>(null);
  const focusKey = typeof focus === 'string' ? (focus as SettingsFocus) : undefined;
  const scrollBackupIntoView = React.useCallback(() => settingsScrollRef.current?.scrollToEnd?.({ animated: false }), []);
  const tBackup = useTourTarget('settings-backup', scrollBackupIntoView);
  const insets = useSafeAreaInsets();
  const { data, update, themeMode, setThemeMode, resetData, storageKB, saveError, clearSaveError, clearSampleData } = useStore();
  const snack = useUndo();
  const fontScaleMode = useFontScaleMode();
  const setFontScaleMode = useFontScaleSetter();
  const { contentWidth } = useLayout();
  const [calOpen, setCalOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [restoreConfirm, setRestoreConfirm] = useState<Record<string, any> | null>(null);
  const [hasPre, setHasPre] = useState(false);
  const [alarmPerm, setAlarmPerm] = useState<AlarmPermission>('unsupported');
  const [alarmCount, setAlarmCount] = useState(0);
  const [alarmsMsg, setAlarmsMsg] = useState('');
  const [autoMeta, setAutoMeta] = useState<AutoMeta>({ lastDay: '', lastAt: 0, count: 0 });
  const [busy, setBusy] = useState('');
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferPreview, setTransferPreview] = useState<TransferParseResult | null>(null);
  const [transferFileName, setTransferFileName] = useState('');
  const [transferMsg, setTransferMsg] = useState('');

  // پرش به بخش هدف پس از اندازه‌گیری چیدمان (تا چند تلاش کوتاه، بدون پرش اشتباه)
  React.useEffect(() => {
    if (focusKey !== 'notifications' && focusKey !== 'avatar') return;
    let alive = true;
    let tries = 0;
    const jump = () => {
      if (!alive) return;
      const y = sectionY.current[focusKey];
      if (typeof y === 'number') {
        settingsScrollRef.current?.scrollTo?.({ y: Math.max(0, y - 14), animated: true });
        setGlow(focusKey);
        setTimeout(() => { if (alive) setGlow(null); }, 2200);
        return;
      }
      if (tries++ < 14) setTimeout(jump, 110);
    };
    const t = setTimeout(jump, 80);
    return () => { alive = false; clearTimeout(t); };
  }, [focusKey, focusAt]);

  React.useEffect(() => {
    alarmPermissionStatus().then(setAlarmPerm).catch(() => undefined);
    scheduledAlarmCount().then(setAlarmCount).catch(() => undefined);
    loadJSON<any>('moallemyar.prerestore.v1', null).then((v) => setHasPre(!!v)).catch(() => undefined);
    getAutoMeta().then(setAutoMeta).catch(() => undefined);
  }, [data]);

  const resyncAlarms = async () => {
    setBusy('alarms');
    try {
      if (alarmsSupported()) {
        const res = await syncAlarms(data.events || [], {
          vibrate: data.calendarSettings?.alarmVibrate !== false,
          sound: data.calendarSettings?.alarmSound !== false,
          requestPermission: true,
        });
        setAlarmPerm(res.permission);
        setAlarmCount(await scheduledAlarmCount());
        if (res.permission === 'granted') {
          let daily = 0;
          if (data.calendarSettings?.dailyReminders !== false) daily = await syncDailyReminders(true, { sound: true });
          else await syncDailyReminders(false);
          const dailyMsg = data.calendarSettings?.dailyReminders !== false
            ? `${daily} یادآور روزانهٔ هفتگی زمان‌بندی شد.`
            : 'یادآورهای روزانه خاموش‌اند.';
          setAlarmsMsg(`${res.message} ${dailyMsg}`);
        } else {
          setAlarmsMsg(res.message);
        }
        return;
      }

      if (!notificationsSupported()) {
        setAlarmsMsg('اعلان‌های وب در این مرورگر پشتیبانی نمی‌شود؛ نسخهٔ نصب‌شدهٔ Android/iOS را برای اعلان پس‌زمینه استفاده کن.');
        return;
      }
      const granted = await ensurePermission();
      setAlarmPerm(granted ? 'granted' : 'denied');
      setAlarmsMsg(granted
        ? 'اجازهٔ اعلان فعال شد؛ آلارم‌ها و یادآورها در وب هنگام باز بودن این تب کار می‌کنند.'
        : 'اجازهٔ اعلان مرورگر داده نشد؛ اعلان وب فقط پس از فعال‌کردن اجازه کار می‌کند.');
    } catch {
      setAlarmsMsg('همگام‌سازی اعلان‌ها کامل نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy('');
    }
  };
  const doBackup = async () => {
    setBusy('backup');
    const res = await downloadBackup(stampBackup(data));
    setBusy('');
    setBackupMsg(res.ok ? `فایل «${res.fileName}» در ${res.location} ذخیره شد.` : 'امکان ذخیرهٔ پشتیبان در این دستگاه فراهم نشد.');
    setTimeout(() => setBackupMsg(''), 9000);
  };

  const doTransferExport = async (format: DataTransferFormat) => {
    setBusy('transfer-export');
    setTransferMsg('');
    const result = await exportTransferFile(data as any, format);
    setBusy('');
    setTransferMsg(result.ok
      ? `خروجی ${format.toUpperCase()} «${result.fileName}» در ${result.location} آماده شد.`
      : result.error === 'too-large' ? 'حجم خروجی از ۲۰ مگابایت بیشتر شد؛ فایل‌های صوتی را کوتاه یا کم کن و دوباره خروجی بگیر.'
        : 'ساخت یا ذخیرهٔ فایل در این دستگاه کامل نشد.');
  };

  const startTransfer = () => {
    setTransferPreview(null);
    setTransferFileName('');
    setTransferMsg('');
    setTransferOpen(true);
  };

  const pickTransfer = async () => {
    setBusy('transfer-import');
    setTransferMsg('');
    try {
      const file = await pickTransferFile();
      if (!file) return;
      const parsed = await parseTransferFile(file);
      setTransferFileName(file.name);
      setTransferPreview(parsed);
    } catch (error) {
      setTransferPreview(null);
      setTransferMsg(transferErrorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const applyTransferImport = async () => {
    if (!transferPreview) return;
    setBusy('transfer-apply');
    const preSaved = await saveJSONStrict('moallemyar.prerestore.v1', { ...data, _savedAt: new Date().toISOString() });
    if (preSaved) setHasPre(true);
    const restored = await restoreTransferMedia(transferPreview.data);
    const merged = mergeImportedData(data as any, restored.data);
    update(() => merged.data as any);
    const backupNote = preSaved ? '' : ' (نسخهٔ پیشین به‌علت محدودیت ذخیره‌سازی نگه‌داری نشد)';
    const mediaNote = restored.warnings.length ? ` ${restored.warnings.join(' ')}` : '';
    setBusy('');
    setTransferPreview(null);
    setTransferOpen(false);
    setTransferMsg(`ورود و ادغام انجام شد: ${toFa(merged.added)} تازه، ${toFa(merged.updated)} به‌روزشده و ${toFa(merged.skipped)} تکراری.${backupNote}${mediaNote}`);
  };

  const faWhen = (ts: number) => {
    if (!ts) return '—';
    const d = new Date(ts);
    const p2 = (n: number) => toFa(String(n).padStart(2, '0'));
    const sameDay = new Date().toDateString() === d.toDateString();
    const dayLabel = sameDay ? 'امروز' : `${toFa(d.getFullYear())}/${p2(d.getMonth() + 1)}/${p2(d.getDate())}`;
    return `${dayLabel} ساعت ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };

  /** ساخت نسخهٔ خودکار به‌صورت دستی (برای اطمینان پیش از کار حساس) */
  const doAutoBackupNow = async () => {
    setBusy('auto');
    const res = await runAutoBackup(data, true);
    setBusy('');
    setAutoMeta(await getAutoMeta());
    setBackupMsg(res.ok ? 'نسخهٔ خودکار همین حالا به‌روز شد.' : 'ساخت نسخهٔ خودکار ممکن نشد؛ فضای دستگاه را بررسی کن.');
    setTimeout(() => setBackupMsg(''), 5000);
  };

  /** بارگذاری نسخهٔ خودکار در همان مسیر بازیابی (با تأیید) */
  const restoreAuto = async () => {
    const snap = await readAutoBackup();
    if (!snap) {
      setBackupMsg('هنوز نسخهٔ خودکاری ساخته نشده است.');
      setTimeout(() => setBackupMsg(''), 4000);
      return;
    }
    setRestoreText(JSON.stringify(snap.data, null, 2));
    setRestoreOpen(true);
    setBackupMsg(`نسخهٔ خودکار ${faWhen(snap.at)} در کادر بازیابی بارگذاری شد.`);
  };

  const pickRestore = async () => { const t = await pickBackupFile(); if (t != null) setRestoreText(t); };
  const doRestore = () => {
    // اعتبارسنجی در لایهٔ امنیتی انجام می‌شود: ساختار، اندازه و کلیدهای خطرناک
    const result = parseBackupText(restoreText);
    if (result.ok) {
      // مرحلهٔ تأیید: بازیابی بدون پرسش، کل اطلاعات فعلی را جایگزین می‌کرد
      setRestoreConfirm(result.data);
      return;
    }
    setBackupMsg(
      result.reason === 'unreadable'
        ? 'خطا در خواندن فایل پشتیبان.'
        : result.reason === 'too-large'
          ? 'فایل پشتیبان بزرگ‌تر از حد مجاز است.'
          : 'فایل پشتیبان نامعتبر است.',
    );
    setTimeout(() => setBackupMsg(''), 3500);
  };

  /** بازیابی پس از تأیید — با گرفتن نسخهٔ پشتیبان خودکار از وضعیت فعلی */
  const applyRestore = async () => {
    if (!restoreConfirm) return;
    const { _app, _savedAt, ...clean } = restoreConfirm as any;
    // ۱) وضعیت فعلی به‌عنوان «پیش از بازیابی» نگه داشته می‌شود تا قابل بازگشت باشد
    await saveJSONStrict('moallemyar.prerestore.v1', { ...data, _savedAt: new Date().toISOString() });
    setHasPre(true);
    // ۲) اعمال نسخهٔ بازیابی‌شده با مهاجرت (نه ریختن خام)
    update(() => migrate(clean));
    setRestoreConfirm(null); setRestoreOpen(false); setRestoreText('');
    setBackupMsg('اطلاعات بازیابی شد. در صورت نیاز می‌توانی به «وضعیت پیش از بازیابی» برگردی.');
    setTimeout(() => setBackupMsg(''), 6000);
  };

  const undoRestore = async () => {
    const snap = await loadJSON<any>('moallemyar.prerestore.v1', null);
    if (!snap) return;
    update(() => migrate(snap));
    await removeKey('moallemyar.prerestore.v1');
    setHasPre(false);
    setBackupMsg('به وضعیت پیش از بازیابی برگشت.');
    setTimeout(() => setBackupMsg(''), 4000);
  };
  const setAvatar = (id: string, g: 'male' | 'female') => update((d) => ({ ...d, profile: { ...d.profile, avatarId: id, gender: g } }));
  const totalStudents = data.classes.reduce((a, c) => a + c.students.length, 0);
  const transferCounts = transferPreview ? countImportedRecords(transferPreview.data) : {};
  const transferSections = transferPreview ? transferPreview.sections.filter((key) => key !== 'transferMedia') : [];
  const transferTotal = Object.values(transferCounts).reduce((sum, count) => sum + count, 0);

  const fontSizes: { key: 'small' | 'normal' | 'large'; label: string; preview: number }[] = [
    { key: 'small', label: 'کوچک', preview: 13 },
    { key: 'normal', label: 'متوسط', preview: 17 },
    { key: 'large', label: 'بزرگ', preview: 21 },
  ];

  const modes: { key: 'system' | 'light' | 'dark'; label: string; icon: string }[] = [
    { key: 'light', label: 'روشن', icon: 'sunny-outline' },
    { key: 'dark', label: 'تیره', icon: 'moon-outline' },
    { key: 'system', label: 'خودکار', icon: 'phone-portrait-outline' },
  ];

  const SectionTitle = ({ t }: { t: string }) => <T size={13} weight="800" color={theme.muted} style={{ marginTop: 16, marginBottom: 8 }}>{t}</T>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="تنظیمات و پشتیبانی" subtitle="ظاهر، تقویم، اعلان‌ها، پشتیبان‌گیری و حریم خصوصی" onBack={onBack} />
      <ScrollView ref={settingsScrollRef} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionTitle t="ظاهر برنامه و اندازهٔ متن" />
        <Card style={{ padding: 8, marginBottom: 8 }}>
          <Row gap={6}>
            {modes.map((m) => {
              const active = themeMode === m.key;
              return (
                <Pressable key={m.key} onPress={() => setThemeMode(m.key)} style={{ flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: active ? theme.primary : 'transparent', alignItems: 'center', gap: 4 }}>
                  <Ionicons name={m.icon as any} size={20} color={active ? (theme.dark ? theme.bg : '#fff') : theme.muted} />
                  <T size={12} weight="700" color={active ? (theme.dark ? theme.bg : '#fff') : theme.subtext}>{m.label}</T>
                </Pressable>
              );
            })}
          </Row>
        </Card>
        <Card style={{ padding: 8, marginBottom: 8 }}>
          <Row gap={6}>
            {fontSizes.map((f) => {
              const active = fontScaleMode === f.key;
              return (
                <Pressable
                  key={f.key}
                  accessibilityRole="button"
                  accessibilityLabel={`اندازهٔ متن ${f.label}`}
                  onPress={() => setFontScaleMode(f.key)}
                  style={{ flex: 1, paddingVertical: 8, borderRadius: 12, backgroundColor: active ? theme.primarySoft : 'transparent', alignItems: 'center', gap: 4 }}
                >
                  <T size={f.preview} weight="800" color={active ? theme.primary : theme.subtext}>آ</T>
                  <T size={11.5} weight="700" color={active ? theme.primary : theme.muted}>{f.label}</T>
                </Pressable>
              );
            })}
          </Row>
        </Card>
        <View
          collapsable={false}
          onLayout={(e) => { sectionY.current.avatar = e.nativeEvent.layout.y; }}
          style={glow === 'avatar' ? { borderRadius: 16, borderWidth: 2, borderColor: theme.primary, padding: 4, backgroundColor: theme.primarySoft + '66' } : undefined}
        >
        {(['male', 'female'] as const).map((g) => (
          <View key={g} style={{ marginTop: 8, flexDirection: 'row-reverse', flexWrap: 'wrap', rowGap: 12, justifyContent: 'space-between' }}>
            {AVATARS.filter((a) => a.gender === g).map((a) => {
              const active = (data.profile.avatarId || (data.profile.gender === 'female' ? 'female-happy' : 'male-happy')) === a.id;
              const pair = THEME_BY_AVATAR[a.id];
              const ringColor = active ? theme.primary : theme.border;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAvatar(a.id, a.gender)}
                  accessibilityRole="button"
                  accessibilityLabel={`انتخاب آواتار ${a.id}`}
                  style={{ width: '15.5%', alignItems: 'center' }}
                >
                  <View style={{ width: '100%', aspectRatio: 1, borderRadius: 999, borderWidth: active ? 3 : 1.5, borderColor: ringColor, padding: 4, backgroundColor: theme.card }}>
                    <Image source={a.source} style={{ width: '100%', height: '100%', borderRadius: 999 }} />
                  </View>
                  {/* نشانهٔ کوچک رنگ تمِ همان آواتار */}
                  <View style={{ flexDirection: 'row-reverse', gap: 4, marginTop: 4 }}>
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pair.light.primary, borderWidth: active ? 1.5 : 0, borderColor: theme.text }} />
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pair.light.accent }} />
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pair.dark.primary }} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        </View>

        <View collapsable={false} onLayout={(e) => { sectionY.current.notifications = e.nativeEvent.layout.y; }}>
        <SectionHeader icon="notifications-outline" title="یادآورها و آلارم‌ها" subtitle={dailyReminderSummaryFa()} />
        <Card style={{ marginBottom: 8, ...(glow === 'notifications' ? { borderWidth: 2, borderColor: theme.primary } : null) }}>
          <ToggleRow theme={theme} label="یادآورهای روزانهٔ برنامه" value={data.calendarSettings?.dailyReminders !== false}
            onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, dailyReminders: v } }))} />
          <View style={{ gap: 4, marginTop: 8 }}>
            <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>۸:۰۰، شنبه تا چهارشنبه: «{GREET_MORNING}»</T>
            <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>۱۸:۰۰، جمعه تا سه‌شنبه: «{GREET_EVENING}»</T>
            <T size={10.5} color={theme.muted} style={{ lineHeight: 18 }}>Android و iOS: حتی با بسته‌بودن برنامه؛ وب: تا وقتی این تب باز است.</T>
          </View>
          <Button
            label={busy === 'alarms' ? 'در حال فعال‌سازی…' : 'اجازه و همگام‌سازی اعلان‌ها'}
            icon="notifications-outline"
            variant="soft"
            disabled={busy === 'alarms'}
            onPress={() => void resyncAlarms()}
            style={{ marginTop: 12 }}
          />
          <Button
            label="تنظیم تقویم، صدا و ویبره"
            icon="calendar-outline"
            variant="ghost"
            onPress={() => setCalOpen(true)}
            style={{ marginTop: 8 }}
          />
          {alarmsSupported() && alarmCount > 0 && <T size={10.5} color={theme.muted} style={{ marginTop: 8 }}>{toFa(alarmCount)} آلارم تقویم در گوشی زمان‌بندی شده است.</T>}
          {!!alarmsMsg && <T size={11} color={theme.primary} style={{ marginTop: 8, lineHeight: 19 }}>{alarmsMsg}</T>}
          {alarmPerm === 'denied' && <T size={10.5} color={theme.warning} style={{ marginTop: 4, lineHeight: 18 }}>اجازهٔ اعلان در تنظیمات دستگاه/مرورگر خاموش است.</T>}
        </Card>
        </View>

        <SectionHeader icon="cloud-upload-outline" title="داده‌ها و پشتیبان‌گیری" subtitle="پشتیبان دستی و خودکار، بازیابی و بازگشت امن به نسخهٔ پیشین" />
        <View ref={tBackup as any} collapsable={false}>
          <Card style={{ marginBottom: 8 }}>
            <InfoRow theme={theme} icon="time-outline" label="آخرین نسخهٔ خودکار" value={autoMeta.lastAt ? faWhen(autoMeta.lastAt) : 'هنوز ساخته نشده'} />
            <InfoRow theme={theme} icon="layers-outline" label="تعداد نسخه‌های خودکار" value={toFa(autoMeta.count)} last />
            <Row gap={8} style={{ marginTop: 8 }}>
              <Button label={busy === 'backup' ? 'در حال ذخیره…' : 'ذخیرهٔ پشتیبان'} icon="download-outline" disabled={!!busy} onPress={() => void doBackup()} style={{ flex: 1 }} />
              <Button label="بازیابی از فایل" icon="document-attach-outline" variant="soft" disabled={!!busy} onPress={() => setRestoreOpen(true)} style={{ flex: 1 }} />
            </Row>
            <Row gap={8} style={{ marginTop: 8 }}>
              <Button label={busy === 'auto' ? 'در حال ساخت…' : 'ساخت نسخهٔ خودکار'} icon="refresh-outline" variant="soft" disabled={!!busy} onPress={() => void doAutoBackupNow()} style={{ flex: 1 }} />
              <Button label="بازیابی خودکار" icon="cloud-download-outline" variant="ghost" disabled={!!busy} onPress={() => void restoreAuto()} style={{ flex: 1 }} />
            </Row>
            {hasPre && <Button label="بازگشت به وضعیت پیشین" icon="return-up-back-outline" variant="danger" disabled={!!busy} onPress={() => void undoRestore()} style={{ marginTop: 8 }} />}
            {!!backupMsg && <T size={11} color={theme.primary} style={{ marginTop: 8, lineHeight: 19 }}>{backupMsg}</T>}
          </Card>
        </View>

        <SectionHeader icon="swap-horizontal-outline" title="ورود و خروجی فایل" subtitle="انتقال همهٔ بخش‌ها و محتوای ذخیره‌شدهٔ برنامه" />
        <Card style={{ marginBottom: 8 }}>
          <T size={12.5} weight="700" color={theme.subtext} style={{ marginBottom: 8 }}>خروجی کامل داده‌ها</T>
          <Row gap={7} style={{ marginBottom: 8 }}>
            <Button label="JSON" icon="code-working-outline" variant="soft" disabled={!!busy} onPress={() => void doTransferExport('json')} style={{ flex: 1 }} />
            <Button label="XLSX" icon="grid-outline" variant="soft" disabled={!!busy} onPress={() => void doTransferExport('xlsx')} style={{ flex: 1 }} />
            <Button label="CSV" icon="document-text-outline" variant="soft" disabled={!!busy} onPress={() => void doTransferExport('csv')} style={{ flex: 1 }} />
          </Row>
          <Button label="ورود از فایل دستگاه" icon="cloud-download-outline" disabled={!!busy} onPress={startTransfer} />
          <T size={10.8} color={theme.muted} style={{ marginTop: 8, lineHeight: 19 }}>
            ورود فقط از JSON، XLSX و CSV انجام می‌شود و اطلاعات به‌صورت ادغامی به داده‌های فعلی افزوده می‌شود؛ سال تحصیلی برای انتخاب مقصد، فیلتر یا تفکیک ورود به‌کار نمی‌رود. یادداشت‌های صوتی جلسه هم همراه فایل انتقال می‌یابند؛ PDF، Word و تصویر از این بخش وارد نمی‌شوند.
          </T>
          {!!transferMsg && <T size={11} color={theme.primary} style={{ marginTop: 8, lineHeight: 20 }}>{transferMsg}</T>}
        </Card>

        <SectionHeader icon="shield-checkmark-outline" title="حریم خصوصی" subtitle="سیاست حریم خصوصی معلم‌یار" />
        <ListRow
          icon="document-text-outline"
          iconColor={theme.success}
          title="سیاست حریم خصوصی"
          subtitle="متن کامل سیاست حریم خصوصی و راه‌های تماس"
          onPress={() => openExternalUrl(PRIVACY_URL, false)}
          right={<Ionicons name="chevron-back" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="document-outline"
          iconColor={theme.primary}
          title="قوانین استفاده"
          subtitle="شرایط استفاده، امانت دادهٔ دانش‌آموزان و محدودیت مسئولیت"
          onPress={() => openExternalUrl(TERMS_URL, false)}
          right={<Ionicons name="chevron-back" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />

        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <Image source={require('../assets/icon-256.png')} style={{ width: 64, height: 64, borderRadius: 16, marginBottom: 8 }} accessibilityLabel="لوگوی معلم‌یار" />
          <T size={13} weight="700" color={theme.muted}>معلم‌یار</T>
          <T size={12} color={theme.muted}>معلم‌یار • دستیار هوشمند معلمان ایران • نسخه {toFa(APP_VERSION)}</T>
          <T size={12} weight="700" color={theme.subtext} style={{ marginTop: 8 }}>طراحی و توسعه: مهدی همتی علمدارلو</T>
          <T size={12} color={theme.muted} style={{ marginTop: 4 }}>© تمامی حقوق محفوظ است</T>
        </View>
      </ScrollView>

      <Sheet visible={confirmSample} onClose={() => setConfirmSample(false)} title="پاک کردن داده‌های نمونه">
        <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, backgroundColor: theme.primarySoft, borderRadius: 16, padding: 12, marginBottom: 12 }}>
          <Ionicons name="information-circle-outline" size={18} color={theme.primary} />
          <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
            فقط کلاس‌ها، دانش‌آموزان، نمرات، تکالیف، طرح درس‌ها، آزمون‌ها و جلسات نمونه حذف می‌شوند.
            {' '}<T size={12} weight="800" color={theme.primary}>هر چیزی که خودت اضافه کرده یا از فایل وارد کرده‌ای می‌ماند.</T>
            {' '}تقویم، تنظیمات و مشخصات معلم هم دست‌نخورده می‌مانند.
          </T>
        </View>
        <Button
          label="پاک کردن داده‌های نمونه"
          icon="layers-outline"
          variant="danger"
          onPress={() => {
            clearSampleData();
            setConfirmSample(false);
            snack.show('داده‌های نمونه پاک شد؛ اطلاعات خودت دست‌نخورده مانده', undefined, { icon: 'checkmark-circle-outline', ms: 3500, actionLabel: 'باشه' });
          }}
          style={{ marginBottom: 8 }}
        />
        <Button label="بی‌خیال" icon="close-outline" variant="soft" onPress={() => setConfirmSample(false)} />
        <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 8, lineHeight: 18 }}>
          برای اطمینان، پیش از این کار از «داده‌ها و پشتیبان‌گیری» یک فایل پشتیبان بگیر.
        </T>
      </Sheet>

      <Sheet visible={confirmReset} onClose={() => setConfirmReset(false)} title="بازنشانی داده‌ها">
        <T color={theme.subtext} style={{ marginBottom: 16, lineHeight: 24 }}>آیا مطمئن هستید؟ تمام داده‌های ثبت‌شده حذف و به داده‌های نمونه بازمی‌گردد.</T>
        <Button label="بله، بازنشانی کن" icon="trash-outline" variant="danger" onPress={() => { resetData(); setConfirmReset(false); }} />
      </Sheet>
      <Sheet visible={calOpen} onClose={() => setCalOpen(false)} title="تنظیم تقویم">
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 8 }}>تقویم پیش‌فرض</T>
        <SelectRow
          options={[{ label: 'شمسی (هجری خورشیدی)', value: 'jalali' }, { label: 'میلادی', value: 'gregorian' }]}
          value={data.calendarSettings?.mode || 'jalali'}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, mode: v as 'jalali' | 'gregorian' } }))}
        />
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 8 }}>شروع هفته</T>
        <SelectRow
          options={[{ label: 'شنبه', value: 'saturday' }, { label: 'یکشنبه', value: 'sunday' }]}
          value={data.calendarSettings?.weekStart || 'saturday'}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, weekStart: v as 'saturday' | 'sunday' } }))}
        />
        <ToggleRow theme={theme} label="نمایش مناسبت‌های رسمی" value={data.calendarSettings?.showOccasions !== false}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, showOccasions: v } }))} />
        <ToggleRow theme={theme} label="ارقام فارسی" value={data.calendarSettings?.persianDigits !== false}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, persianDigits: v } }))} />
        <ToggleRow theme={theme} label="ویبرهٔ آلارم" value={data.calendarSettings?.alarmVibrate !== false}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, alarmVibrate: v } }))} />
        <ToggleRow theme={theme} label="صدای آلارم" value={data.calendarSettings?.alarmSound !== false}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, alarmSound: v } }))} />
        <Button label="بستن" icon="checkmark" style={{ marginTop: 12 }} onPress={() => setCalOpen(false)} />
      </Sheet>

      <Sheet visible={restoreOpen} onClose={() => setRestoreOpen(false)} title="بازیابی اطلاعات">
        <T size={13} color={theme.subtext} style={{ marginBottom: 12, lineHeight: 22 }}>فایل پشتیبان (JSON) را انتخاب کنید یا محتوای آن را در کادر زیر جای‌گذاری کنید. با بازیابی، اطلاعات فعلی جایگزین می‌شود.</T>
        <Button label="انتخاب فایل پشتیبان از دستگاه" icon="document-attach-outline" variant="soft" onPress={pickRestore} style={{ marginBottom: 12 }} />
        <Field label="محتوای فایل پشتیبان" value={restoreText} onChangeText={setRestoreText} placeholder={'{ "classes": [...], ... }'} multiline />
        <Button label="بازیابی اطلاعات" icon="cloud-upload-outline" variant="danger" onPress={doRestore} />
      </Sheet>

      <Sheet visible={!!restoreConfirm} onClose={() => setRestoreConfirm(null)} title="تأیید بازیابی اطلاعات">
        <Card style={{ marginBottom: 12, backgroundColor: theme.warning + '14', borderColor: theme.warning + '40' }}>
          <Row gap={8} style={{ alignItems: 'flex-start' }}>
            <Ionicons name="alert-circle-outline" size={18} color={theme.warning} style={{ marginTop: 4 }} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>
              اطلاعات فعلی با محتوای فایل پشتیبان جایگزین می‌شود. پیش از جایگزینی، یک نسخهٔ خودکار از وضعیت فعلی نگه داشته می‌شود تا در صورت اشتباه بتوانی برگردی.
            </T>
          </Row>
        </Card>
        <Button label="بله، بازیابی کن" icon="cloud-upload-outline" variant="danger" onPress={() => void applyRestore()} style={{ marginBottom: 8 }} />
        <Button label="انصراف" icon="close" variant="soft" onPress={() => setRestoreConfirm(null)} />
      </Sheet>

      <Sheet visible={transferOpen} onClose={() => { setTransferOpen(false); setTransferPreview(null); }} title="ورود و خروجی فایل">
        <T size={12.5} color={theme.subtext} style={{ lineHeight: 22, marginBottom: 12 }}>
          یک فایل JSON، XLSX یا CSV از حافظهٔ دستگاه انتخاب کن. فایل بررسی و پیش‌نمایش می‌شود؛ تا وقتی تأیید نکنی، هیچ داده‌ای تغییر نمی‌کند.
        </T>
        <Button
          label={busy === 'transfer-import' ? 'در حال خواندن فایل…' : 'انتخاب JSON، XLSX یا CSV'}
          icon="document-attach-outline"
          variant="soft"
          disabled={!!busy}
          onPress={() => void pickTransfer()}
          style={{ marginBottom: 8 }}
        />
        {!!transferMsg && <T size={11.5} color={theme.warning} style={{ marginBottom: 8, lineHeight: 20 }}>{transferMsg}</T>}
        {transferPreview && (
          <>
            <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '35' }}>
              <T size={12} weight="800" color={theme.primary} style={{ marginBottom: 4 }}>پیش‌نمایش آماده است</T>
              {!!transferFileName && <T size={11} color={theme.subtext} style={{ marginBottom: 8 }}>{transferFileName}</T>}
              <T size={12} color={theme.subtext} style={{ lineHeight: 20 }}>
                {toFa(transferTotal)} رکورد/بخش قابل‌انتقال در {toFa(transferSections.length)} بخش پیدا شد. اطلاعات موجود حذف یا جایگزین نمی‌شود.
              </T>
              <T size={10.8} color={theme.muted} style={{ marginTop: 4, lineHeight: 18 }}>
                سال‌های درج‌شده در فایل برای مقصد، فیلتر یا تفکیک استفاده نمی‌شوند؛ رکوردهای سال‌های مختلف پذیرفته می‌شوند.
              </T>
            </Card>
            <Card style={{ marginBottom: 12 }}>
              {transferSections.map((key, index) => (
                <View key={key} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: index === transferSections.length - 1 ? 0 : 1, borderBottomColor: theme.border }}>
                  <T size={11.5} weight="700" color={theme.subtext}>{sectionMeta(key)?.label || key}</T>
                  <T size={11.5} color={theme.muted}>{toFa(transferCounts[key] || 0)} رکورد</T>
                </View>
              ))}
            </Card>
            {!!transferPreview.warnings.length && (
              <Card style={{ marginBottom: 12, backgroundColor: theme.warning + '12', borderColor: theme.warning + '35' }}>
                {transferPreview.warnings.map((warning, i) => <T key={i} size={10.8} color={theme.warning} style={{ lineHeight: 19 }}>{warning}</T>)}
              </Card>
            )}
            <Button
              label={busy === 'transfer-apply' ? 'در حال ادغام…' : 'تأیید و ادغام داده‌ها'}
              icon="checkmark-circle-outline"
              disabled={!!busy}
              onPress={() => void applyTransferImport()}
              style={{ marginBottom: 8 }}
            />
            <Button label="لغو ورود" icon="close-outline" variant="ghost" disabled={!!busy} onPress={() => setTransferPreview(null)} />
          </>
        )}
        <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 16, lineHeight: 18 }}>
          PDF، Word و تصویر برای خروجی چاپی/نمایشی هستند و در این بخش فایل ورودی محسوب نمی‌شوند.
        </T>
      </Sheet>
    </View>
  );
}

function InfoRow({ theme, icon, label, value, last }: { theme: any; icon: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.border }}>
      <Row gap={10}><Ionicons name={icon as any} size={18} color={theme.muted} /><T size={14} color={theme.subtext}>{label}</T></Row>
      <T size={14} weight="700">{value}</T>
    </View>
  );
}


/** ردیف سوییچ ساده برای تنظیمات */
function ToggleRow({ theme, label, value, onChange }: { theme: any; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
      <T size={13} weight="600">{label}</T>
      <View style={{ width: 44, height: 26, borderRadius: 16, backgroundColor: value ? theme.primary : theme.border, padding: 4, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 20, height: 20, borderRadius: 12, backgroundColor: '#fff' }} />
      </View>
    </Pressable>
  );
}
