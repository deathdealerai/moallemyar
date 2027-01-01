/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * اطلاع‌رسانی به‌روزرسانی برنامه.
 *
 * وقتی نسخهٔ تازه‌ای روی سایت منتشر شود:
 *   • یک اعلان سیستمی (ناتیفیکیشن) نمایش داده می‌شود،
 *   • و یک پاپ‌آپ داخل برنامه با شمارهٔ نسخه و توضیح تغییرات باز می‌شود.
 * بررسی در شروع برنامه و هر ۶ ساعت یک‌بار انجام می‌شود؛ هیچ داده‌ای ارسال نمی‌شود.
 */
import React, { useEffect, useState } from 'react';
import { View, Pressable, Modal } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Button, useTheme } from './ui';
import { useEscapeToClose } from './kit/hooks';
import { notifyNow } from '../lib/alarms';
import { openExternalUrl } from '../lib/security/urls';
import {
  APP_VERSION,
  dismissUpdateVersion,
  dismissedUpdateVersion,
  fetchUpdateInfo,
  shouldAnnounce,
  UpdateInfo,
} from '../lib/updates';
import { toFa } from '../lib/persian';

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // هر ۶ ساعت
const FIRST_CHECK_DELAY_MS = 3000;

export function UpdateNotice() {
  const theme = useTheme();
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const check = async () => {
      const remote = await fetchUpdateInfo();
      if (!alive || !remote) return;
      const dismissed = await dismissedUpdateVersion();
      if (!shouldAnnounce(remote, dismissed, APP_VERSION)) return;
      setInfo(remote);
      // اعلان سیستمی — اگر کاربر اجازه داده باشد
      void notifyNow(
        'به‌روزرسانی معلم‌یار در دسترس است',
        `نسخهٔ ${remote.version} منتشر شد. برای دریافت، برنامه را باز کنید.`,
        { kind: 'moallemyar-update', version: remote.version },
      );
    };

    const first = setTimeout(check, FIRST_CHECK_DELAY_MS);
    timer = setInterval(check, CHECK_INTERVAL_MS);

    return () => {
      alive = false;
      clearTimeout(first);
      if (timer) clearInterval(timer);
    };
  }, []);

  if (!info) return null;

  const later = () => {
    void dismissUpdateVersion(info.version);
    setInfo(null);
  };
  const update = () => {
    if (info.url) openExternalUrl(info.url);
    void dismissUpdateVersion(info.version);
    setInfo(null);
  };

  useEscapeToClose(true, later);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={later}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }} onPress={later}>
        <Pressable style={{ backgroundColor: theme.bg, borderRadius: 24, padding: 20, width: '100%', maxWidth: 420, alignSelf: 'center' }} onPress={() => {}}>
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <View style={{ width: 62, height: 62, borderRadius: 28, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
              <Ionicons name="cloud-download-outline" size={30} color={theme.primary} />
            </View>
            <T size={17} weight="800" center>به‌روزرسانی در دسترس است</T>
            <T size={12.5} color={theme.muted} center style={{ marginTop: 8, lineHeight: 20 }}>
              نسخهٔ {toFa(info.version)} منتشر شده است. نسخهٔ فعلی شما {toFa(APP_VERSION)} است.
            </T>
          </View>

          {info.notes ? (
            <View style={{ backgroundColor: theme.cardAlt, borderRadius: 16, padding: 12, marginBottom: 16 }}>
              <T size={12} color={theme.subtext} style={{ lineHeight: 21 }}>{info.notes}</T>
            </View>
          ) : null}

          <Button label="دریافت نسخهٔ جدید" icon="download-outline" onPress={update} />
          <Pressable onPress={later} accessibilityRole="button" accessibilityLabel="بعداً" style={{ marginTop: 8, paddingVertical: 8, alignItems: 'center' }}>
            <T size={13} weight="700" color={theme.muted}>بعداً</T>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
