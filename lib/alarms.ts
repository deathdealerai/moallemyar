/**
 * موتور آلارم معلم‌یار — اعلان واقعی سیستمی، حتی وقتی برنامه بسته است
 *
 * ┌──────────────┬───────────────────────────────────────────────────────────┐
 * │ اندروید/iOS  │ expo-notifications → زمان‌بندی در سیستم‌عامل (AlarmManager) │
 * │              │ زنگ آلارم سفارشی + الگوی ویبره + اعلان متنی، در پس‌زمینه │
 * ├──────────────┼───────────────────────────────────────────────────────────┤
 * │ وب           │ تا وقتی تب باز است: Notification API + تایمر دقیق         │
 * │              │ (محدودیت پلتفرم؛ برای گوشی از نسخهٔ نصب‌شده استفاده شود)  │
 * └──────────────┴───────────────────────────────────────────────────────────┘
 *
 * کلید طراحی: «همگام‌سازی کامل» — هر بار که برنامه بالا می‌آید یا آلارم‌ها
 * تغییر می‌کنند، همهٔ آلارم‌های زمان‌بندی‌شدهٔ معلم‌یار لغو و از نو چیده می‌شوند.
 * این‌گونه ویرایش/حذف/تغییر ساعت هیچ‌وقت آلارم یتیم باقی نمی‌گذارد.
 */
import { Platform } from 'react-native';
import type { CalEvent } from './store';
import { alarmDate, upcomingAlarms, ALARM_HORIZON_DAYS, ALARM_MAX_SCHEDULED } from './alarmMath';
import { dailyReminderPlan, DAILY_REMINDER_KIND } from './dailyReminders';

export { alarmDate, upcomingAlarms };
export const HORIZON_DAYS = ALARM_HORIZON_DAYS;

export const ALARM_CHANNEL_ID = 'moallemyar-alarm-v2';
export const ALARM_SOUND = 'alarm.wav';
export const ALARM_KIND = 'moallemyar-alarm';

/** حداکثر آلارم آینده‌ای که همگام می‌شود (سقف امن iOS = ۶۴ اعلان در انتظار) */
/** افق زمان‌بندی: ۹۰ روز آینده */

type NotifModule = typeof import('expo-notifications');
let cached: NotifModule | null = null;

function isNative(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

/** ماژول اعلان را فقط روی سکوهای بومی و فقط یک‌بار بارگذاری می‌کند */
async function notif(): Promise<NotifModule | null> {
  if (!isNative()) return null;
  if (cached) return cached;
  try {
    const mod = await import('expo-notifications');
    // در حالت باز بودن برنامه هم باید بنر، صدا و ویبره اجرا شود
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      } as any),
    });
    cached = mod;
    return mod;
  } catch {
    return null;
  }
}

/** آیا دستگاه از آلارم پس‌زمینه پشتیبانی می‌کند؟ (وب: خیر) */
export function alarmsSupported(): boolean {
  return isNative();
}

/* ------------------------------------------------------------------ */
/* کانال اندروید: اهمیت حداکثر، صدا و ویبرهٔ آلارم                      */
/* ------------------------------------------------------------------ */
async function ensureChannel(opts: { vibrate: boolean; sound: boolean }) {
  const mod = await notif();
  if (!mod || Platform.OS !== 'android') return;
  try {
    const AudioUsage: any = (mod as any).AndroidAudioUsage || {};
    await mod.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
      name: 'آلارم‌های معلم‌یار',
      description: 'یادآوری‌های زمانی تقویم با زنگ و ویبره',
      importance: mod.AndroidImportance.MAX,
      // حتی در حالت «مزاحم نشوید» هم آلارم شنیده شود
      bypassDnd: true,
      lockscreenVisibility: mod.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: opts.vibrate,
      vibrationPattern: opts.vibrate ? [0, 600, 300, 600, 300, 1000] : undefined,
      sound: opts.sound ? ALARM_SOUND : null,
      audioAttributes: {
        usage: AudioUsage.ALARM ?? 4,
        contentType: (mod as any).AndroidAudioContentType?.SONIFICATION ?? 2,
      },
    } as any);
  } catch {
    // اگر ساخت کانال شکست خورد، آلارم با کانال پیش‌فرض زمان‌بندی می‌شود
  }
}

/* ------------------------------------------------------------------ */
/* مجوزها                                                              */
/* ------------------------------------------------------------------ */
export type AlarmPermission = 'granted' | 'denied' | 'unsupported';

export async function ensureAlarmPermission(): Promise<AlarmPermission> {
  const mod = await notif();
  if (!mod) return 'unsupported';
  try {
    const cur = await mod.getPermissionsAsync();
    if (cur.granted) return 'granted';
    if (!cur.canAskAgain) return 'denied';
    const req = await mod.requestPermissionsAsync();
    return req.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function alarmPermissionStatus(): Promise<AlarmPermission> {
  const mod = await notif();
  if (!mod) return 'unsupported';
  try {
    const cur = await mod.getPermissionsAsync();
    return cur.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/* ------------------------------------------------------------------ */
/* زمان‌بندی                                                           */
/* ------------------------------------------------------------------ */
export type SyncResult = {
  supported: boolean;
  permission: AlarmPermission;
  scheduled: number;
  total: number;
  message: string;
};

/** لغو همهٔ آلارم‌های زمان‌بندی‌شدهٔ معلم‌یار (نه اعلان‌های دیگر برنامه) */
async function cancelAllScheduled(mod: NotifModule) {
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => (n.content?.data as any)?.kind === ALARM_KIND)
        .map((n) => mod.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined))
    );
  } catch {
    // بی‌صدا؛ ادامهٔ زمان‌بندی مهم‌تر است
  }
}

/**
 * همگام‌سازی کامل: همهٔ آلارم‌های آیندهٔ تقویم را در سیستم‌عامل می‌چیند.
 * روی وب فقط تعداد قابل‌استفاده را برمی‌گرداند (همان تایمر AlarmWatcher).
 */
export async function syncAlarms(
  events: CalEvent[],
  opts: { vibrate: boolean; sound: boolean; requestPermission?: boolean }
): Promise<SyncResult> {
  const mod = await notif();
  const list = upcomingAlarms(events);

  if (!mod) {
    return {
      supported: false,
      permission: 'unsupported',
      scheduled: 0,
      total: list.length,
      message: list.length
        ? 'آلارم پس‌زمینه فقط در نسخهٔ نصب‌شده روی گوشی (اندروید/iOS) کار می‌کند.'
        : 'آلارمی برای آینده ثبت نشده است.',
    };
  }

  await ensureChannel({ vibrate: opts.vibrate, sound: opts.sound });

  let perm = await alarmPermissionStatus();
  if (perm !== 'granted' && opts.requestPermission) perm = await ensureAlarmPermission();
  if (perm !== 'granted') {
    return {
      supported: true,
      permission: perm,
      scheduled: 0,
      total: list.length,
      message: 'اجازهٔ اعلان داده نشده است؛ آلارم‌ها نمایش داده نمی‌شوند.',
    };
  }

  await cancelAllScheduled(mod);

  let scheduled = 0;
  for (const { event, when } of list) {
    try {
      await mod.scheduleNotificationAsync({
        content: {
          title: '⏰ آلارم معلم‌یار',
          body: event.title || 'یادآوری',
          sound: opts.sound ? ALARM_SOUND : undefined,
          priority: mod.AndroidNotificationPriority.MAX,
          vibrate: opts.vibrate ? [0, 600, 300, 600, 300, 1000] : undefined,
          color: '#4F7B7E',
          data: { kind: ALARM_KIND, eventId: event.id, dateKey: event.dateKey, time: event.time },
          ...(Platform.OS === 'android' ? { channelId: ALARM_CHANNEL_ID } : {}),
        } as any,
        trigger: {
          type: 'date',
          date: when,
          channelId: ALARM_CHANNEL_ID,
        } as any,
      });
      scheduled += 1;
    } catch {
      // یک آلارم خراب نباید بقیه را متوقف کند
    }
  }

  return {
    supported: true,
    permission: perm,
    scheduled,
    total: list.length,
    message: list.length
      ? `${scheduled} آلارم در گوشی زمان‌بندی شد (تا ${HORIZON_DAYS} روز آینده).`
      : 'آلارمی برای آینده ثبت نشده است.',
  };
}

/**
 * یادآورهای روزانهٔ سلام — زمان‌بندی هفتگی در سیستم‌عامل (حتی با بسته بودن برنامه).
 * شنبه تا چهارشنبه ۸:۰۰ صبح + جمعه تا سه‌شنبه ۱۸:۰۰ (lib/dailyReminders.ts).
 * با kind جداگانه ثبت می‌شوند تا همگام‌سازی آلارم‌های تقویم آن‌ها را لغو نکند.
 */
export async function syncDailyReminders(enabled: boolean, opts?: { sound?: boolean }): Promise<number> {
  const mod = await notif();
  if (!mod) return -1; // وب: تایمر AlarmWatcher
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => (n.content?.data as any)?.kind === DAILY_REMINDER_KIND)
        .map((n) => mod.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined))
    );
  } catch {
    // بی‌صدا
  }
  if (!enabled) return 0;
  const perm = await alarmPermissionStatus();
  if (perm !== 'granted') return 0;

  await ensureInfoChannel();
  const sound = opts?.sound !== false;
  let scheduled = 0;
  for (const r of dailyReminderPlan()) {
    try {
      await mod.scheduleNotificationAsync({
        content: {
          title: r.title,
          body: r.body,
          sound: sound ? 'default' : undefined,
          priority: mod.AndroidNotificationPriority.DEFAULT,
          color: '#4F7B7E',
          data: { kind: DAILY_REMINDER_KIND, reminderId: r.id },
          ...(Platform.OS === 'android' ? { channelId: INFO_CHANNEL_ID } : {}),
        } as any,
        trigger: {
          type: 'weekly',
          weekday: r.weekday,
          hour: r.hour,
          minute: r.minute,
          channelId: INFO_CHANNEL_ID,
        } as any,
      });
      scheduled += 1;
    } catch {
      // یک یادآور خراب نباید بقیه را متوقف کند
    }
  }
  return scheduled;
}

/** لغو آلارم یک رویداد مشخص پس از حذف/ویرایش */
export async function cancelAlarm(eventId: string) {
  const mod = await notif();
  if (!mod) return;
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => (n.content?.data as any)?.eventId === eventId)
        .map((n) => mod.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined))
    );
  } catch {
    // بی‌صدا
  }
}

/** آلارم آزمایشی چند ثانیهٔ آینده — برای اینکه کاربر مطمئن شود صدا/ویبره کار می‌کند */
export async function fireTestAlarm(seconds = 8): Promise<boolean> {
  const mod = await notif();
  if (!mod) return false;
  const perm = await ensureAlarmPermission();
  if (perm !== 'granted') return false;
  await ensureChannel({ vibrate: true, sound: true });
  try {
    await mod.scheduleNotificationAsync({
      content: {
        title: '⏰ آلارم آزمایشی معلم‌یار',
        body: 'اگر این اعلان را با صدا و ویبره دیدی، آلارم‌ها درست کار می‌کنند.',
        sound: ALARM_SOUND,
        priority: mod.AndroidNotificationPriority.MAX,
        vibrate: [0, 600, 300, 600, 300, 1000],
        color: '#4F7B7E',
        data: { kind: `${ALARM_KIND}-test` },
        ...(Platform.OS === 'android' ? { channelId: ALARM_CHANNEL_ID } : {}),
      } as any,
      trigger: { type: 'timeInterval', seconds: Math.max(2, seconds), channelId: ALARM_CHANNEL_ID } as any,
    });
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* اعلان فوری «اطلاع‌رسانی» (بدون زنگ آلارم)                            */
/* ------------------------------------------------------------------ */

export const INFO_CHANNEL_ID = 'moallemyar-info-v1';

/** کانال اطلاعاتی برای اعلان‌های معمولی (به‌روزرسانی برنامه و مانند آن) */
async function ensureInfoChannel() {
  const mod = await notif();
  if (!mod || Platform.OS !== 'android') return;
  try {
    await mod.setNotificationChannelAsync(INFO_CHANNEL_ID, {
      name: 'اطلاع‌رسانی معلم‌یار',
      description: 'خبر به‌روزرسانی و پیام‌های اطلاع‌رسانی برنامه',
      importance: mod.AndroidImportance.DEFAULT,
      enableVibrate: true,
      vibrationPattern: [0, 220, 160, 220],
      sound: 'default',
    } as any);
  } catch {
    // در صورت خطا، اعلان با کانال پیش‌فرض نمایش داده می‌شود
  }
}

/**
 * نمایش اعلان فوری (همان لحظه).
 * روی وب از Notification API استفاده می‌شود و روی اندروید/iOS از کانال اطلاعاتی.
 */
export async function notifyNow(title: string, body: string, data?: Record<string, unknown>): Promise<boolean> {
  const mod = await notif();
  if (mod) {
    const perm = await ensureAlarmPermission();
    if (perm !== 'granted') return false;
    await ensureInfoChannel();
    try {
      await mod.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: 'default',
          data: data || {},
          ...(Platform.OS === 'android' ? { channelId: INFO_CHANNEL_ID } : {}),
        } as any,
        trigger: null as any,
      });
      return true;
    } catch {
      return false;
    }
  }
  // وب: اگر کاربر اجازه داده باشد
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && (window as any).Notification.permission === 'granted') {
      new (window as any).Notification(title, { body });
      return true;
    }
  } catch {
    // بی‌صدا نادیده گرفته می‌شود
  }
  return false;
}

/** چند آلارم زمان‌بندی‌شده در سیستم‌عامل منتظرند؟ (برای نمایش وضعیت در تنظیمات) */
export async function scheduledAlarmCount(): Promise<number> {
  const mod = await notif();
  if (!mod) return 0;
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    return all.filter((n) => (n.content?.data as any)?.kind === ALARM_KIND).length;
  } catch {
    return 0;
  }
}
