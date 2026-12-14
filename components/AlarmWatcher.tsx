import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useStore } from '../lib/store';
import { alarmAlert, ensurePermission } from '../lib/notify';
import { syncAlarms, upcomingAlarms, alarmsSupported, ALARM_KIND } from '../lib/alarms';
import { nowHM, todayKeyJ, toEn } from '../lib/persian';

/**
 * همگام‌ساز آلارم‌ها
 *
 *  • اندروید/iOS: همهٔ آلارم‌های آیندهٔ تقویم در سیستم‌عامل زمان‌بندی می‌شوند،
 *    پس با بسته بودن برنامه هم با زنگ و ویبره اعلان می‌شوند.
 *  • وب: تا وقتی تب باز است تایمر دقیق (محدودیت پلتفرم) + همان اعلان/صدا/ویبره.
 *
 * هر بار که آلارم‌ها یا تنظیماتشان تغییر کند، همگام‌سازی تکرار می‌شود؛
 * بنابراین ویرایش/حذف آلارم هیچ‌وقت اعلان یتیم باقی نمی‌گذارد.
 */
export function AlarmWatcher() {
  const { data, ready } = useStore();
  const fired = useRef<Set<string>>(new Set());
  const webTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastSync = useRef<string>('');

  /* ---------------- همگام‌سازی سیستمی (بومی) ---------------- */
  useEffect(() => {
    if (!ready) return;
    const alarms = (data.events || []).filter((e) => e.type === 'alarm');
    const s = data.calendarSettings;
    const fingerprint = JSON.stringify({
      a: alarms.map((e) => [e.id, e.dateKey, e.time, e.title]),
      v: s?.alarmVibrate !== false,
      snd: s?.alarmSound !== false,
    });
    if (fingerprint === lastSync.current) return;
    lastSync.current = fingerprint;

    if (alarmsSupported()) {
      void syncAlarms(data.events || [], {
        vibrate: s?.alarmVibrate !== false,
        sound: s?.alarmSound !== false,
        requestPermission: false,
      });
      return;
    }

    /* ---------------- وب: تایمر تا وقتی تب باز است ---------------- */
    ensurePermission().catch(() => undefined);
    webTimers.current.forEach(clearTimeout);
    webTimers.current = [];
    const now = Date.now();
    upcomingAlarms(data.events || [], { horizonDays: 2 }).forEach(({ event, when }) => {
      const ms = when.getTime() - now;
      if (ms <= 0) return;
      const id = setTimeout(() => {
        alarmAlert('⏰ آلارم معلم‌یار', event.title, {
          vibrate: s?.alarmVibrate !== false,
          sound: s?.alarmSound !== false,
        });
      }, ms);
      webTimers.current.push(id);
    });
    return () => {
      webTimers.current.forEach(clearTimeout);
      webTimers.current = [];
    };
  }, [ready, data.events, data.calendarSettings]);

  /* ---------------- تور ایمنی: بررسی دقیقه‌ای هنگام باز بودن برنامه ---------------- */
  useEffect(() => {
    if (!ready || Platform.OS !== 'web') return;
    const s = data.calendarSettings;
    const tick = () => {
      const { h, m } = nowHM();
      const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const today = todayKeyJ();
      (data.events || []).forEach((e) => {
        if (e.type !== 'alarm' || e.dateKey !== today || !e.time) return;
        const t = toEn(e.time).replace(/[^\d:]/g, '');
        if (t !== hhmm) return;
        const key = `${e.id}-${today}-${hhmm}`;
        if (fired.current.has(key)) return;
        fired.current.add(key);
        alarmAlert('⏰ آلارم معلم‌یار', e.title, {
          vibrate: s?.alarmVibrate !== false,
          sound: s?.alarmSound !== false,
        });
      });
    };
    const id = setInterval(tick, 20000);
    return () => clearInterval(id);
  }, [ready, data.events, data.calendarSettings]);

  return null;
}

export { ALARM_KIND };
