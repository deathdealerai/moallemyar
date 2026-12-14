import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, Field, Button, Sheet, useTheme, useLayout, Dropdown, SelectRow, SectionHeader, ListRow, Pill } from '../components/ui';
import { useStore, academicYearOptions, migrate, useFontScaleMode, useFontScaleSetter } from '../lib/store';
import { openExternalUrl } from '../lib/security/urls';
import { parseBackupText } from '../lib/security/backup';
import { AVATARS } from '../lib/avatars';
import { THEME_BY_AVATAR } from '../lib/theme';
import { downloadBackup, pickBackupFile, shareApp, shareBackup, permissionsReport, platformLabel } from '../lib/backup';
import { getAutoMeta, readAutoBackup, runAutoBackup, stampBackup, AutoMeta } from '../lib/autoBackup';
import { loadJSON, saveJSONStrict, removeKey } from '../lib/storage';
import { syncAlarms, alarmPermissionStatus, ensureAlarmPermission, fireTestAlarm, scheduledAlarmCount, alarmsSupported, AlarmPermission } from '../lib/alarms';
import { toFa, todayJalali } from '../lib/persian';
// نسخه از «مرجع واحد» خوانده می‌شود تا دیگر عدد قدیمی در تنظیمات دیده نشود
import { APP_VERSION } from '../lib/updates';
import { useUndo } from '../components/kit/snackbar';
import { INSTAGRAM_URL, TELEGRAM_URL } from '../lib/social';
import { IS_STORE_BUILD, STORE_NAME, STORE_APP_URL } from '../lib/distribution';

// نشانی شبکه‌های اجتماعی از «مرجع واحد» lib/social.ts خوانده می‌شود
const INSTA = INSTAGRAM_URL;
const TELE = TELEGRAM_URL;
const GITHUB = 'https://github.com/deathdealerai';
const APP_URL = 'https://moallemyar-app.vercel.app/';
const PRIVACY_URL = `${APP_URL}privacy.html`;


import { useTourTarget } from '../components/tour/registry';
export function Settings({ onBack, onStartTour }: { onBack: () => void; onStartTour?: () => void }) {
  const theme = useTheme();
  const tBackup = useTourTarget('settings-backup');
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

  React.useEffect(() => {
    alarmPermissionStatus().then(setAlarmPerm).catch(() => undefined);
    scheduledAlarmCount().then(setAlarmCount).catch(() => undefined);
    loadJSON<any>('moallemyar.prerestore.v1', null).then((v) => setHasPre(!!v)).catch(() => undefined);
    getAutoMeta().then(setAutoMeta).catch(() => undefined);
  }, [data]);

  const resyncAlarms = async () => {
    const res = await syncAlarms(data.events || [], {
      vibrate: data.calendarSettings?.alarmVibrate !== false,
      sound: data.calendarSettings?.alarmSound !== false,
      requestPermission: true,
    });
    setAlarmPerm(res.permission);
    setAlarmCount(await scheduledAlarmCount());
    setAlarmsMsg(res.message);
  };
  const testAlarm = async () => {
    const ok = await fireTestAlarm(8);
    setAlarmsMsg(ok ? 'آلارم آزمایشی ۸ ثانیهٔ دیگر زنگ می‌زند؛ می‌توانی برنامه را هم ببندی.' : 'برای اعلان آزمایشی، اجازهٔ اعلان را بده یا از نسخهٔ نصب‌شده روی گوشی استفاده کن.');
    setAlarmPerm(await alarmPermissionStatus());
  };

  // فقط نشانی‌های امن باز می‌شوند؛ دامنهٔ بی‌طرح مثل قبل بدون https باز نمی‌شود
  const open = (url: string) => openExternalUrl(url, false);
  const [busy, setBusy] = useState('');
  const doBackup = async () => {
    setBusy('backup');
    const res = await downloadBackup(stampBackup(data));
    setBusy('');
    setBackupMsg(res.ok ? `فایل «${res.fileName}» در ${res.location} ذخیره شد.` : 'امکان ذخیرهٔ پشتیبان در این دستگاه فراهم نشد.');
    setTimeout(() => setBackupMsg(''), 9000);
  };
  const doShareApp = async () => {
    setBusy('app');
    const res = await shareApp();
    setBusy('');
    setBackupMsg(res.message);
    setTimeout(() => setBackupMsg(''), 7000);
  };
  const doShareBackup = async () => {
    setBusy('sharebackup');
    const res = await shareBackup(stampBackup(data));
    setBusy('');
    setBackupMsg(res.message);
    setTimeout(() => setBackupMsg(''), 9000);
  };
  /** زمان خوانا برای «آخرین پشتیبان خودکار» */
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
  const setYear = (y: string) => update((d) => ({ ...d, academicYear: y }));
  const setAvatar = (id: string, g: 'male' | 'female') => update((d) => ({ ...d, profile: { ...d.profile, avatarId: id, gender: g } }));
  const yearOptions = useMemo(() => {
    const [jy] = todayJalali();
    const opts = academicYearOptions(jy);
    if (!opts.includes(data.academicYear)) opts.unshift(data.academicYear);
    return opts;
  }, [data.academicYear]);

  const totalStudents = data.classes.reduce((a, c) => a + c.students.length, 0);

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

  const SectionTitle = ({ t }: { t: string }) => <T size={13} weight="800" color={theme.muted} style={{ marginTop: 18, marginBottom: 8 }}>{t}</T>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="تنظیمات و پشتیبانی" subtitle="تنظیمات معلم، پشتیبان‌گیری و حریم خصوصی" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SectionTitle t="مشخصات معلم" />
        <Card>
          <Row gap={12} style={{ marginBottom: 14 }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={24} color={theme.primary} /></View>
            <View style={{ flex: 1 }}>
              <T weight="800" size={16}>{data.profile.teacherName || 'معلم'}</T>
              <T size={13} color={theme.muted}>معلم • دستیار هوشمند معلمان ایران</T>
            </View>
          </Row>
          <InfoRow theme={theme} icon="business-outline" label="مدرسه/مدارس محل فعالیت" value={(data.profile.schools && data.profile.schools.length ? data.profile.schools.join('، ') : data.profile.school) || '—'} />
          <InfoRow theme={theme} icon="layers-outline" label="مقطع تحصیلی" value={data.profile.level || '—'} />
          <InfoRow theme={theme} icon="school-outline" label="پایه‌های تدریس" value={data.profile.teachingGrades || '—'} />
          <InfoRow theme={theme} icon="book-outline" label="دروس تدریسی" value={data.profile.teachingSubjects || '—'} />
          <InfoRow theme={theme} icon="location-outline" label="استان / شهرستان" value={[data.profile.province, data.profile.city].filter(Boolean).join(' • ') || '—'} />
          <InfoRow theme={theme} icon="call-outline" label="شماره تماس" value={data.profile.phone ? toFa(data.profile.phone) : '—'} />
          <InfoRow theme={theme} icon="easel-outline" label="تعداد کلاس‌ها" value={`${toFa(data.classes.length)} کلاس`} />
          <InfoRow theme={theme} icon="people-outline" label="تعداد کل دانش‌آموزان" value={`${toFa(totalStudents)} نفر`} last />
          <View style={{ paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.border, marginTop: 6 }}>
            <Row gap={10} style={{ marginBottom: 8 }}><Ionicons name="calendar-outline" size={18} color={theme.muted} /><T size={14} color={theme.subtext}>سال تحصیلی</T></Row>
            <Dropdown options={yearOptions.map((y) => ({ label: toFa(y), value: y }))} value={data.academicYear} onChange={setYear} placeholder="انتخاب سال تحصیلی" />
            <T size={11.5} color={theme.muted} style={{ marginTop: 10, lineHeight: 19 }}>ویرایش کامل نام، مدارس، پایه‌ها و دروس در بخش «پروفایل معلم» (برگهٔ بیشتر) انجام می‌شود.</T>
          </View>
        </Card>

        <SectionTitle t="ظاهر برنامه و اندازهٔ متن" />
        <Card style={{ padding: 6, marginBottom: 10 }}>
          <Row gap={6}>
            {modes.map((m) => {
              const active = themeMode === m.key;
              return (
                <Pressable key={m.key} onPress={() => setThemeMode(m.key)} style={{ flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: active ? theme.primary : 'transparent', alignItems: 'center', gap: 4 }}>
                  <Ionicons name={m.icon as any} size={20} color={active ? '#fff' : theme.muted} />
                  <T size={12} weight="700" color={active ? '#fff' : theme.subtext}>{m.label}</T>
                </Pressable>
              );
            })}
          </Row>
        </Card>
        <Card style={{ padding: 6, marginBottom: 10 }}>
          <Row gap={6}>
            {fontSizes.map((f) => {
              const active = fontScaleMode === f.key;
              return (
                <Pressable
                  key={f.key}
                  accessibilityRole="button"
                  accessibilityLabel={`اندازهٔ متن ${f.label}`}
                  onPress={() => setFontScaleMode(f.key)}
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: active ? theme.primarySoft : 'transparent', alignItems: 'center', gap: 3 }}
                >
                  <T size={f.preview} weight="800" color={active ? theme.primary : theme.subtext}>آ</T>
                  <T size={11.5} weight="700" color={active ? theme.primary : theme.muted}>{f.label}</T>
                </Pressable>
              );
            })}
          </Row>
        </Card>
        <Card style={{ backgroundColor: theme.primarySoft }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <Ionicons name="text-outline" size={18} color={theme.primary} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
            فقط کلاس‌ها، دانش‌آموزان، نمرات، تکالیف، طرح درس‌ها، آزمون‌ها، جلسات و اسناد نمونه حذف می‌شوند.
              اندازهٔ متن روی همهٔ صفحه‌ها اعمال می‌شود و ذخیره می‌ماند؛ برای خوانایی بیشتر روی گوشی یا تبلت مناسب است.
            </T>
          </Row>
        </Card>
        <Card style={{ backgroundColor: theme.primarySoft }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <Ionicons name="color-palette-outline" size={18} color={theme.primary} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              روی هر آواتار بزنید؛ ظاهر برنامه (رنگ‌ها و آیکون‌ها) بی‌درنگ با همان آواتار هم‌آهنگ می‌شود.
            </T>
          </Row>
        </Card>

        <View style={{ marginTop: 10, flexDirection: 'row-reverse', flexWrap: 'wrap', rowGap: 14, justifyContent: 'space-between' }}>
          {AVATARS.map((a) => {
            const active = (data.profile.avatarId || (data.profile.gender === 'female' ? 'female-happy' : 'male-happy')) === a.id;
            const pair = THEME_BY_AVATAR[a.id];
            const ringColor = active ? theme.primary : theme.border;
            return (
              <Pressable
                key={a.id}
                onPress={() => setAvatar(a.id, a.gender)}
                accessibilityLabel={`انتخاب آواتار ${a.id}`}
                style={{ width: '31%', alignItems: 'center' }}
              >
                <View style={{ width: '100%', aspectRatio: 1, borderRadius: 999, borderWidth: active ? 3.5 : 2, borderColor: ringColor, padding: 3, backgroundColor: theme.card }}>
                  <Image source={a.source} style={{ width: '100%', height: '100%', borderRadius: 999 }} />
                </View>
                {/* نشانهٔ کوچک رنگ تمِ همان آواتار */}
                <View style={{ flexDirection: 'row-reverse', gap: 4, marginTop: 6 }}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: pair.light.primary, borderWidth: active ? 2 : 0, borderColor: theme.text }} />
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: pair.light.accent }} />
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: pair.dark.primary }} />
                </View>
              </Pressable>
            );
          })}
        </View>

        <SectionTitle t="درباره اپلیکیشن" />
        <Card>
          <Row gap={12} style={{ marginBottom: 12 }}>
            <Image source={require('../assets/avatar.png')} style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: theme.primary }} />
            <View style={{ flex: 1 }}>
              <T weight="800" size={16}>مهدی همتی علمدارلو</T>
              <T size={13} color={theme.muted}>طراح و توسعه‌دهندهٔ معلم‌یار</T>
            </View>
          </Row>
          <View style={{ backgroundColor: theme.cardAlt, borderRadius: 12, padding: 14, borderRightWidth: 3, borderRightColor: theme.primary }}>
            <T size={14} color={theme.subtext} style={{ lineHeight: 26 }}>«با احترام، برای معلمان پرتلاش ایران که چراغ کلاس‌هایشان همیشه روشن است؛ امید به اینکه باری از دوشتان بردارد.»</T>
          </View>
          <T size={13} weight="700" color={theme.subtext} style={{ marginTop: 14, marginBottom: 8 }}>راه‌های ارتباطی</T>
          <Row gap={10}>
            <Pressable onPress={() => open(INSTA)} style={{ flex: 1 }}>
              <Row gap={6} style={{ backgroundColor: '#E1306C18', borderRadius: 12, paddingVertical: 12, justifyContent: 'center' }}><Ionicons name="logo-instagram" size={20} color="#E1306C" /><T weight="700" color="#E1306C" size={13}>اینستاگرام</T></Row>
            </Pressable>
            <Pressable onPress={() => open(TELE)} style={{ flex: 1 }}>
              <Row gap={6} style={{ backgroundColor: '#229ED918', borderRadius: 12, paddingVertical: 12, justifyContent: 'center' }}><Ionicons name="paper-plane" size={20} color="#229ED9" /><T weight="700" color="#229ED9" size={13}>تلگرام</T></Row>
            </Pressable>
            <Pressable onPress={() => open(GITHUB)} style={{ flex: 1 }}>
              <Row gap={6} style={{ backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 12, justifyContent: 'center' }}><Ionicons name="logo-github" size={20} color={theme.text} /><T weight="700" color={theme.text} size={13}>گیت‌هاب</T></Row>
            </Pressable>
          </Row>
          <Pressable onPress={() => open(PRIVACY_URL)} style={{ marginTop: 12 }}>
            <Row gap={8} style={{ backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12, justifyContent: 'center' }}>
              <Ionicons name="shield-checkmark-outline" size={18} color={theme.primary} />
              <T weight="700" color={theme.text} size={13}>سیاست حریم خصوصی</T>
            </Row>
          </Pressable>
        </Card>

        <SectionHeader icon="calendar-outline" title="تقویم و آلارم‌ها" subtitle="نمایش تاریخ، شروع هفته و هشدار آلارم‌ها" />
        <ListRow
          icon="options-outline"
          title="تنظیم تقویم"
          subtitle={`تقویم ${data.calendarSettings?.mode === 'gregorian' ? 'میلادی' : 'شمسی'} • شروع هفته از ${data.calendarSettings?.weekStart === 'sunday' ? 'یکشنبه' : 'شنبه'}${data.calendarSettings?.showOccasions ? ' • مناسبت‌ها روشن' : ''}`}
          onPress={() => setCalOpen(true)}
          right={<Ionicons name="chevron-back" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />

        <SectionHeader
          icon="alarm-outline"
          title="آلارم و اعلان"
          subtitle={
            alarmsSupported()
              ? `آلارم‌ها در گوشی زمان‌بندی می‌شوند و حتی با بسته بودن برنامه زنگ می‌زنند — ${toFa(alarmCount)} آلارم در انتظار`
              : 'در مرورگر، آلارم فقط تا وقتی این تب باز است کار می‌کند؛ برای آلارم واقعی از نسخهٔ نصب‌شده روی گوشی استفاده کنید'
          }
        />
        <ListRow
          icon={alarmPerm === 'granted' ? 'notifications' : 'notifications-off-outline'}
          iconColor={alarmPerm === 'granted' ? theme.success : theme.warning}
          title={alarmPerm === 'granted' ? 'اجازهٔ اعلان: داده شده' : 'اجازهٔ اعلان: داده نشده'}
          subtitle={alarmPerm === 'granted' ? 'اعلان متنی + صدا + ویبره روی دستگاه فعال است' : 'برای دریافت آلارم، اجازهٔ اعلان لازم است'}
          onPress={() => { void ensureAlarmPermission().then(setAlarmPerm); }}
          right={<Ionicons name="chevron-back" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="sync-outline"
          iconColor={theme.primary}
          title="همگام‌سازی آلارم‌ها با گوشی"
          subtitle="همهٔ آلارم‌های آیندهٔ تقویم از نو زمان‌بندی می‌شوند"
          onPress={() => void resyncAlarms()}
          right={<Ionicons name="refresh-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="play-circle-outline"
          iconColor={theme.accent}
          title="آلارم آزمایشی (۸ ثانیه بعد)"
          subtitle="برای اطمینان از کارکرد صدا و ویبره؛ می‌توانی برنامه را ببندی"
          onPress={() => void testAlarm()}
          right={<Ionicons name="alarm-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        {!!alarmsMsg && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.primarySoft, borderColor: theme.primary + '40' }}>
            <Row gap={8} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="alarm-outline" size={18} color={theme.primary} style={{ marginTop: 2 }} />
              <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>{alarmsMsg}</T>
            </Row>
          </Card>
        )}

        <View ref={tBackup as any} collapsable={false}>
        <SectionHeader icon="cloud-done-outline" title="داده‌ها و پشتیبان‌گیری" subtitle={`دستگاه فعلی: ${platformLabel()} • حجم داده: ${toFa(storageKB)} کیلوبایت • پشتیبان خودکار: ${autoMeta.lastAt ? faWhen(autoMeta.lastAt) : 'هنوز ساخته نشده'}`} />

        {onStartTour && (
          <ListRow
            icon="school-outline"
            iconColor={theme.accent}
            title="راهنمای تصویری برنامه"
            subtitle="آموزش گام‌به‌گام بخش‌های اصلی — هر وقت خواستی دوباره ببین"
            onPress={onStartTour}
            right={<Ionicons name="play-circle-outline" size={20} color={theme.muted} />}
            style={{ marginBottom: 8 }}
          />
        )}
        </View>
        <ListRow
          icon="cloud-download-outline"
          iconColor={theme.success}
          title={IS_STORE_BUILD ? `به‌روزرسانی از ${STORE_NAME}` : 'دریافت جدیدترین نسخه'}
          subtitle={IS_STORE_BUILD
            ? `نسخهٔ نصب‌شده: ${toFa(APP_VERSION)} — نسخهٔ تازه از صفحهٔ برنامه در ${STORE_NAME} نصب می‌شود`
            : `نسخهٔ نصب‌شده: ${toFa(APP_VERSION)} — بررسی و دریافت آخرین نسخه از سایت رسمی`}
          onPress={() => openExternalUrl(IS_STORE_BUILD ? STORE_APP_URL : `${APP_URL}?v=${APP_VERSION}`)}
          right={<Ionicons name="arrow-up-circle-outline" size={20} color={theme.success} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="save-outline"
          title="ذخیره اطلاعات"
          subtitle="تهیهٔ نسخهٔ پشتیبان و ذخیره در پوشهٔ دانلودهای دستگاه"
          onPress={busy ? undefined : doBackup}
          right={busy === 'backup' ? <T size={11.5} color={theme.muted}>در حال ساخت…</T> : <Ionicons name="download-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="cloud-upload-outline"
          title="بازیابی اطلاعات"
          subtitle="بازگردانی اطلاعات از فایل پشتیبان (JSON)"
          onPress={() => { setRestoreText(''); setRestoreOpen(true); }}
          right={<Ionicons name="chevron-back" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="shield-checkmark-outline"
          iconColor={theme.success}
          title="پشتیبان خودکار روزانه"
          subtitle={
            autoMeta.lastAt
              ? `آخرین نسخه: ${faWhen(autoMeta.lastAt)} • نسخهٔ ${toFa(autoMeta.count)} — هر بار که از برنامه خارج می‌شوی، خودکار به‌روز می‌شود`
              : 'هنوز نسخه‌ای ساخته نشده — با خارج‌شدن از برنامه، خودکار ساخته می‌شود'
          }
          onPress={busy ? undefined : doAutoBackupNow}
          right={busy === 'auto' ? <T size={11.5} color={theme.muted}>در حال ساخت…</T> : <Ionicons name="refresh-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="time-outline"
          title="بازگشت به پشتیبان خودکار"
          subtitle={autoMeta.lastAt ? `بازیابی نسخهٔ ${faWhen(autoMeta.lastAt)} — برای وقتی چیزی اشتباه پاک شده` : 'بدون نسخهٔ خودکار'}
          onPress={autoMeta.lastAt ? restoreAuto : undefined}
          right={<Ionicons name="chevron-back" size={20} color={autoMeta.lastAt ? theme.muted : theme.border} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="share-social-outline"
          iconColor={theme.accent}
          title="اشتراک‌گذاری برنامه"
          subtitle="ارسال نشانی/فایل نصب با پیام‌رسان‌ها، بلوتوث و شبکه‌های اجتماعی دستگاه"
          onPress={busy ? undefined : doShareApp}
          right={<Ionicons name="paper-plane-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        <ListRow
          icon="share-outline"
          iconColor={theme.accent}
          title="اشتراک‌گذاری بک‌آپ"
          subtitle="ارسال مستقیم فایل پشتیبان با برنامه‌های نصب‌شده روی دستگاه"
          onPress={busy ? undefined : doShareBackup}
          right={<Ionicons name="paper-plane-outline" size={20} color={theme.muted} />}
          style={{ marginBottom: 8 }}
        />
        {hasPre && (
          <ListRow
            icon="time-outline"
            iconColor={theme.warning}
            title="بازگشت به وضعیت پیش از بازیابی"
            subtitle="اگر بازیابی اشتباه بود، اطلاعات قبلی برمی‌گردد"
            onPress={() => void undoRestore()}
            right={<Ionicons name="arrow-undo-outline" size={20} color={theme.muted} />}
            style={{ marginBottom: 8 }}
          />
        )}
        {!!saveError && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.danger + '14', borderColor: theme.danger + '40' }}>
            <Row gap={8} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="warning-outline" size={18} color={theme.danger} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T size={12.5} weight="800" color={theme.danger} style={{ lineHeight: 20 }}>آخرین تغییرات ذخیره نشد</T>
                <T size={12} color={theme.subtext} style={{ lineHeight: 20 }}>حافظهٔ دستگاه پر شده است؛ ابتدا از اطلاعات پشتیبان بگیرید.</T>
              </View>
              <Pressable onPress={clearSaveError} hitSlop={10} accessibilityLabel="بستن هشدار"><Ionicons name="close" size={18} color={theme.muted} /></Pressable>
            </Row>
          </Card>
        )}
        {!!backupMsg && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.primarySoft, borderColor: theme.primary + '40' }}>
            <Row gap={8} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="information-circle-outline" size={18} color={theme.primary} style={{ marginTop: 2 }} />
              <T size={13} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>{backupMsg}</T>
            </Row>
          </Card>
        )}

        <Card style={{ marginBottom: 10 }}>
          <Row gap={8} style={{ marginBottom: 10 }}>
            <Ionicons name="lock-open-outline" size={18} color={theme.subtext} />
            <T weight="800" size={14}>دسترسی‌های لازم</T>
            <View style={{ flex: 1 }} />
            <Pill label={platformLabel()} color={theme.primary} bg={theme.primarySoft} />
          </Row>
          {permissionsReport().map((p, idx, arr) => (
            <Row key={p.label} gap={10} style={{ alignItems: 'flex-start', paddingVertical: 9, borderBottomWidth: idx === arr.length - 1 ? 0 : 1, borderBottomColor: theme.border }}>
              <Ionicons name={p.icon as any} size={17} color={p.state === 'unsupported' ? theme.muted : theme.success} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T size={13.5} weight="700">{p.label}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 2, lineHeight: 19 }}>{p.hint}</T>
              </View>
              <Pill
                label={p.state === 'granted' ? 'آماده' : p.state === 'ask' ? 'با تأیید شما' : 'در این سکو نیست'}
                color={p.state === 'granted' ? theme.success : p.state === 'ask' ? theme.warning : theme.muted}
                bg={(p.state === 'granted' ? theme.success : p.state === 'ask' ? theme.warning : theme.muted) + '18'}
              />
            </Row>
          ))}
          <T size={11.5} color={theme.muted} style={{ marginTop: 10, lineHeight: 19 }}>
            معلم‌یار هیچ دسترسی دائمی به فایل‌ها یا مخاطبین نمی‌گیرد؛ دسترسی فقط لحظه‌ای و به انتخاب خود شماست.
          </T>
        </Card>

        <Card accessibilityLabel="پاک کردن داده‌های نمونه" onPress={() => setConfirmSample(true)} style={{ marginBottom: 10 }}>
          <Row gap={12}><Ionicons name="layers-outline" size={22} color={theme.primary} /><View style={{ flex: 1 }}><T weight="700">پاک کردن داده‌های نمونه</T><T size={12} color={theme.muted}>فقط کلاس/دانش‌آموز/جلسه/کارهای نمونه حذف می‌شود — اطلاعات خودت می‌ماند</T></View></Row>
        </Card>

        <Card accessibilityLabel="بازنشانی داده‌ها" onPress={() => setConfirmReset(true)}>
          <Row gap={12}><Ionicons name="refresh-outline" size={22} color={theme.danger} /><View style={{ flex: 1 }}><T weight="700" color={theme.danger}>بازنشانی داده‌ها</T><T size={12} color={theme.muted}>حذف اطلاعات و بازگرداندن به حالت اولیه</T></View></Row>
        </Card>

        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <Image source={require('../assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 16, marginBottom: 10 }} accessibilityLabel="لوگوی معلم‌یار" />
          <T size={13} weight="700" color={theme.muted}>معلم‌یار</T>
          <T size={12} color={theme.muted}>معلم‌یار • دستیار هوشمند معلمان ایران • نسخه {toFa(APP_VERSION)}</T>
          <T size={12} weight="700" color={theme.subtext} style={{ marginTop: 6 }}>طراحی و توسعه: مهدی همتی علمدارلو</T>
          <T size={12} color={theme.muted} style={{ marginTop: 3 }}>© تمامی حقوق محفوظ است</T>
        </View>
      </ScrollView>

      <Sheet visible={confirmSample} onClose={() => setConfirmSample(false)} title="پاک کردن داده‌های نمونه">
        <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10, backgroundColor: theme.primarySoft, borderRadius: 14, padding: 12, marginBottom: 12 }}>
          <Ionicons name="information-circle-outline" size={18} color={theme.primary} />
          <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
            فقط کلاس‌ها، دانش‌آموزان، نمرات، تکالیف، طرح درس‌ها، آزمون‌ها، جلسات و اسناد نمونه حذف می‌شوند.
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
        <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 10, lineHeight: 18 }}>
          برای اطمینان، پیش از این کار از «داده‌ها و پشتیبان‌گیری» یک فایل پشتیبان بگیر.
        </T>
      </Sheet>

      <Sheet visible={confirmReset} onClose={() => setConfirmReset(false)} title="بازنشانی داده‌ها">
        <T color={theme.subtext} style={{ marginBottom: 16, lineHeight: 24 }}>آیا مطمئن هستید؟ تمام داده‌های ثبت‌شده حذف و به داده‌های نمونه بازمی‌گردد.</T>
        <Button label="بله، بازنشانی کن" icon="trash-outline" variant="danger" onPress={() => { resetData(); setConfirmReset(false); }} />
      </Sheet>
      <Sheet visible={calOpen} onClose={() => setCalOpen(false)} title="تنظیم تقویم">
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>تقویم پیش‌فرض</T>
        <SelectRow
          options={[{ label: 'شمسی (هجری خورشیدی)', value: 'jalali' }, { label: 'میلادی', value: 'gregorian' }]}
          value={data.calendarSettings?.mode || 'jalali'}
          onChange={(v) => update((d) => ({ ...d, calendarSettings: { ...d.calendarSettings, mode: v as 'jalali' | 'gregorian' } }))}
        />
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>شروع هفته</T>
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
            <Ionicons name="alert-circle-outline" size={18} color={theme.warning} style={{ marginTop: 2 }} />
            <T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>
              اطلاعات فعلی با محتوای فایل پشتیبان جایگزین می‌شود. پیش از جایگزینی، یک نسخهٔ خودکار از وضعیت فعلی نگه داشته می‌شود تا در صورت اشتباه بتوانی برگردی.
            </T>
          </Row>
        </Card>
        <Button label="بله، بازیابی کن" icon="cloud-upload-outline" variant="danger" onPress={() => void applyRestore()} style={{ marginBottom: 8 }} />
        <Button label="انصراف" icon="close" variant="soft" onPress={() => setRestoreConfirm(null)} />
      </Sheet>
    </View>
  );
}

function InfoRow({ theme, icon, label, value, last }: { theme: any; icon: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.border }}>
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
      <View style={{ width: 44, height: 26, borderRadius: 13, backgroundColor: value ? theme.primary : theme.border, padding: 3, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' }} />
      </View>
    </Pressable>
  );
}
