/**
 * شیت «تماس با اولیا».
 *
 * چرا؟ در نسخهٔ وب، تمس روی نام (که راهنما می‌گوید «برای تماس/پیامک بزنید»)
 * فقط نشانی `sms:` را باز می‌کرد؛ اگر برنامهٔ پیامک نبود، هیچ اتفاقی نمی‌افتاد
 * و کاربر فکر می‌کرد دکمه خراب است. حالا هر سه راه پیش رو گذاشته می‌شود:
 * تماس، پیامک و کپی شماره (با پیام «کپی شد»).
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Sheet, useTheme } from './ui';
import { useUndo } from './kit/snackbar';
import { openExternalUrl } from '../lib/security/urls';
import { copyText } from '../lib/clipboard';
import { toFa } from '../lib/persian';

export type ContactTarget = { name?: string; phone: string; smsBody?: string };

const Ctx = createContext<{ open: (t: ContactTarget) => void }>({ open: () => undefined });

/** قلاب استفاده در صفحه‌ها: const contact = useContact(); contact.open({ phone, name }) */
export function useContact() {
  return useContext(Ctx);
}

/** شماره را برای نمایش زیبا و ارقام فارسی آماده می‌کند */
const pretty = (phone: string) => toFa(String(phone || '').replace(/[^\d+]/g, ''));

export function ContactSheetProvider({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const undo = useUndo();
  const [target, setTarget] = useState<ContactTarget | null>(null);

  const open = useCallback((t: ContactTarget) => {
    if (!t || !t.phone) return;
    setTarget(t);
  }, []);

  const close = () => setTarget(null);

  const call = () => {
    if (!target) return;
    openExternalUrl(`tel:${target.phone}`);
    const isWeb = Platform.OS === 'web';
    close();
    if (isWeb) undo.show('اگر برنامهٔ تماس باز نشد، شماره را با «کپی شماره» بردارید', undefined, { icon: 'call-outline', ms: 4500, actionLabel: 'باشه' });
  };

  const sms = () => {
    if (!target) return;
    const body = target.smsBody ? `?body=${encodeURIComponent(target.smsBody)}` : '';
    openExternalUrl(`sms:${target.phone}${body}`);
    const isWeb = Platform.OS === 'web';
    close();
    if (isWeb) undo.show('اگر برنامهٔ پیامک باز نشد، متن را با «کپی شماره» بردارید', undefined, { icon: 'chatbubble-outline', ms: 4500, actionLabel: 'باشه' });
  };

  const copy = async () => {
    if (!target) return;
    const text = target.smsBody ? `${target.phone}\n${target.smsBody}` : target.phone;
    const ok = await copyText(text);
    close();
    undo.show(ok ? (target.smsBody ? 'شماره و متن پیامک کپی شد' : 'شماره کپی شد') : 'کپی نشد؛ شماره را دستی بردارید', undefined, {
      icon: ok ? 'copy-outline' : 'alert-circle-outline',
      ms: 3200,
      actionLabel: 'باشه',
    });
  };

  const value = useMemo(() => ({ open }), [open]);

  const rowStyle = {
    flexDirection: 'row-reverse' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 12,
    paddingVertical: 13,
    marginBottom: 9,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <Sheet visible={!!target} onClose={close} title="تماس و پیامک">
        {target && (
          <>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person-outline" size={21} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={14} weight="800" numberOfLines={1}>{target.name || 'مخاطب'}</T>
                <T size={13} color={theme.subtext}>{pretty(target.phone)}</T>
              </View>
            </View>

            <Pressable accessibilityRole="button" accessibilityLabel={`تماس با ${target.name || 'مخاطب'}`} onPress={call} style={rowStyle}>
              <Ionicons name="call-outline" size={20} color={theme.success} />
              <T size={13.5} weight="700" style={{ flex: 1 }}>تماس تلفنی</T>
              <Ionicons name="chevron-back" size={16} color={theme.muted} />
            </Pressable>

            <Pressable accessibilityRole="button" accessibilityLabel={`ارسال پیامک به ${target.name || 'مخاطب'}`} onPress={sms} style={rowStyle}>
              <Ionicons name="chatbubble-ellipses-outline" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <T size={13.5} weight="700">ارسال پیامک</T>
                {target.smsBody ? <T size={11.5} color={theme.muted} numberOfLines={1}>{target.smsBody}</T> : null}
              </View>
              <Ionicons name="chevron-back" size={16} color={theme.muted} />
            </Pressable>

            <Pressable accessibilityRole="button" accessibilityLabel="کپی شماره" onPress={copy} style={[rowStyle, { marginBottom: 0 }]}>
              <Ionicons name="copy-outline" size={20} color={theme.subtext} />
              <T size={13.5} weight="700" style={{ flex: 1 }}>{target.smsBody ? 'کپی شماره و متن' : 'کپی شماره'}</T>
              <Ionicons name="chevron-back" size={16} color={theme.muted} />
            </Pressable>

            <T size={11.5} color={theme.muted} style={{ marginTop: 12, lineHeight: 19 }}>
              {Platform.OS === 'web'
                ? 'در مرورگر، تماس و پیامک فقط وقتی باز می‌شوند که برنامهٔ مربوط روی دستگاه نصب باشد؛ در غیر این صورت از «کپی» استفاده کنید.'
                : 'با انتخاب «ارسال پیامک»، برنامهٔ پیامک گوشی با متن آماده باز می‌شود.'}
            </T>
          </>
        )}
      </Sheet>
    </Ctx.Provider>
  );
}
