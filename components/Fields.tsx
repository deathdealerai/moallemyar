/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * فیلدهای «تاریخ» و «ساعت».
 *
 * به‌جای تایپ دستی، هر جا روز لازم باشد تقویم شمسی و هر جا ساعت لازم باشد
 * صفحهٔ ساعت باز می‌شود (درخواست کاربر در نسخهٔ ۱٫۰٫۱۱).
 * ظاهر فیلد هم‌خانوادهٔ Field است تا فرم‌ها یکدست بمانند.
 */
import React, { useState } from 'react';
import { View, Pressable, Keyboard } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, useTheme } from './ui';
import { DatePickerJalali } from './DatePickerJalali';
import { TimePicker, parseTime, formatTime } from './TimePicker';
import { prettyDateKey, toDateKeyDigits, todayDateKey } from '../lib/domain/dateKey';
import { toFa } from '../lib/persian';

function FieldShell({ label, hint, icon, text, empty, onPress, placeholder }: {
  label: string; hint?: string; icon: any; text: string; empty: boolean; onPress: () => void; placeholder?: string;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 5 }}>
        <T size={12.5} weight="600" color={focused ? theme.primary : theme.subtext}>{label}</T>
        {hint ? <T size={11.5} color={theme.muted}>({hint})</T> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => { Keyboard.dismiss(); onPress(); }}
        onPressIn={() => setFocused(true)}
        onPressOut={() => setFocused(false)}
        style={{
          flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          backgroundColor: theme.card,
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 12,
          paddingHorizontal: 14,
          minHeight: 48,
        }}
      >
        <T size={15} color={empty ? theme.muted : theme.text} numberOfLines={1} style={{ flex: 1 }}>
          {empty ? (placeholder || 'انتخاب کنید') : text}
        </T>
        <Ionicons name={icon} size={19} color={theme.primary} />
      </Pressable>
    </View>
  );
}

/** فیلد تاریخ شمسی با تقویم پاپ‌آپ */
export function DateField({ label, value, onChange, hint, placeholder = 'انتخاب تاریخ', title = 'انتخاب تاریخ' }: {
  label: string;
  /** کلید تاریخ شمسی؛ ارقام فارسی هم پذیرفته می‌شود */
  value: string;
  onChange: (key: string) => void;
  hint?: string;
  placeholder?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const normalized = toDateKeyDigits(value);
  const shown = normalized.length === 10 ? prettyDateKey(normalized) : String(value || '');
  return (
    <>
      <FieldShell
        label={label}
        hint={hint}
        icon="calendar-outline"
        text={shown}
        empty={!shown}
        placeholder={placeholder}
        onPress={() => setOpen(true)}
      />
      <DatePickerJalali
        visible={open}
        value={normalized || todayDateKey()}
        title={title}
        onClose={() => setOpen(false)}
        onPick={(key) => onChange(key)}
      />
    </>
  );
}

/** فیلد ساعت با صفحهٔ ساعت پاپ‌آپ */
export function TimeField({ label, value, onChange, hint, placeholder = 'انتخاب ساعت', title = 'انتخاب ساعت' }: {
  label: string;
  /** «HH:MM» با ارقام لاتین یا فارسی */
  value: string;
  onChange: (time: string) => void;
  hint?: string;
  placeholder?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const has = !!String(value || '').trim();
  const [h, m] = parseTime(value);
  const shown = has ? toFa(formatTime(h, m)) : '';
  return (
    <>
      <FieldShell
        label={label}
        hint={hint}
        icon="time-outline"
        text={shown}
        empty={!shown}
        placeholder={placeholder}
        onPress={() => setOpen(true)}
      />
      <TimePicker
        visible={open}
        value={has ? formatTime(h, m) : ''}
        title={title}
        onClose={() => setOpen(false)}
        onPick={(t) => onChange(t)}
      />
    </>
  );
}
