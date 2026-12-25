/**
 * معلم‌یار — نگه‌داشتن طولانی برای حذف (با تأیید) + فرصت بازگرداندن
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * درخواست معلم: «امتحانات و طرح درس‌های ساخته‌شده با هوش مصنوعی و وارد‌شده‌ها را
 * با سه ثانیه نگه‌داشتن دست روی آن حذف کن، قبل از حذف تأیید بگیر و بعد از حذف
 * پنج ثانیه فرصت بازگرداندن بده.»
 *
 * این فایل سه چیز می‌دهد:
 *   • LONG_PRESS_MS       → مدت نگه‌داشتن (۳ ثانیه) برای همهٔ صفحه‌ها یکسان
 *   • ConfirmDeleteSheet  → شیت تأیید حذف (نمایش نام آیتم، هشدار، دو دکمه)
 *   • useDeleteFlow       → حذف + اسنک‌بار «بازگرداندن» با پنج ثانیه فرصت
 */
import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { Button, Sheet } from '../ui';
import { T } from './typography';
import { Row } from './layout';
import { useTheme } from './hooks';
import { useUndo } from './snackbar';

/** مدت نگه‌داشتن برای باز شدن تأیید حذف (میلی‌ثانیه) */
export const LONG_PRESS_MS = 3000;
/** مدت فرصت بازگرداندن پس از حذف (میلی‌ثانیه) */
export const UNDO_MS = 5000;

/** راهنمای کوتاه زیر سرتیتر لیست‌ها */
export function HoldToDeleteHint({ label = 'برای حذف، ۳ ثانیه روی آن نگه دارید' }: { label?: string }) {
  const theme = useTheme();
  return (
    <Row gap={5} style={{ alignItems: 'center', marginBottom: 8 }}>
      <Ionicons name="finger-print-outline" size={14} color={theme.muted} />
      <T size={11.5} color={theme.muted}>{label}</T>
    </Row>
  );
}

/**
 * شیت تأیید حذف. دکمهٔ «حذف» قرمز است و دکمهٔ «انصراف» همیشه در دسترس می‌ماند
 * (طبق سیاست دیالوگ‌ها، Escape هرگز برای بستن استفاده نمی‌شود).
 */
export function ConfirmDeleteSheet({
  visible, title = 'حذف', name, note, onCancel, onConfirm, cancelLabel = 'انصراف', confirmLabel = 'حذف کن',
}: {
  visible: boolean;
  title?: string;
  /** نام آیتمی که حذف می‌شود */
  name?: string;
  /** توضیح پیامد حذف */
  note?: string;
  onCancel: () => void;
  onConfirm: () => void;
  cancelLabel?: string;
  confirmLabel?: string;
}) {
  const theme = useTheme();
  return (
    <Sheet
      visible={visible}
      onClose={onCancel}
      title={title}
      footer={(
        <Row gap={10}>
          <View style={{ flex: 1 }}><Button label={confirmLabel} icon="trash-outline" variant="danger" onPress={onConfirm} /></View>
          <View style={{ flex: 1 }}><Button label={cancelLabel} icon="arrow-undo-outline" variant="ghost" onPress={onCancel} /></View>
        </Row>
      )}
    >
      <View style={{ backgroundColor: theme.danger + '12', borderRadius: 14, padding: 12, gap: 8, borderWidth: 1, borderColor: theme.danger + '33' }}>
        <Row gap={8} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="alert-circle" size={20} color={theme.danger} />
          <T size={12.5} weight="700" color={theme.danger} style={{ flex: 1, textAlign: 'right', lineHeight: 21 }}>
            {name ? `«${name}» حذف شود؟` : 'این مورد حذف شود؟'}
          </T>
        </Row>
        <T size={12} color={theme.subtext} style={{ lineHeight: 20, textAlign: 'right' }}>
          {note || 'پس از حذف، تا ۵ ثانیه فرصت بازگرداندن داری؛ بعد از آن حذف قطعی می‌شود.'}
        </T>
      </View>
    </Sheet>
  );
}

/**
 * جریان حذف با بازگرداندن:
 *   const flow = useDeleteFlow();
 *   …
 *   onLongPress={() => flow.ask(item)}
 *   …
 *   <ConfirmDeleteSheet visible={!!flow.pending} name={flow.pending?.title} onCancel={flow.cancel} onConfirm={flow.confirm} />
 *
 * `flow.confirm()` خودِ حذف را انجام نمی‌دهد؛ `onConfirm` شما را صدا می‌زند و
 * اسنک‌بارِ بازگرداندن را با همان ۵ ثانیه نمایش می‌دهد.
 */
export function useDeleteFlow<T>(opts: {
  labelOf: (item: T) => string;
  /** انجام حذف؛ باید اسنپ‌شات بازگردانی را برگرداند */
  remove: (item: T) => () => void;
  /** پیام اسنک‌بار */
  message?: (item: T) => string;
  /** پس از پایان ۵ ثانیه (اگر بازگردانی نشد) اجرا می‌شود — مثلاً پاک‌کردن فایل صوتی */
  afterExpire?: (item: T) => void;
}) {
  const undo = useUndo();
  const [pending, setPending] = React.useState<T | null>(null);

  const ask = React.useCallback((item: T) => setPending(item), []);
  const cancel = React.useCallback(() => setPending(null), []);
  const confirm = React.useCallback(() => {
    const item = pending;
    setPending(null);
    if (!item) return;
    const restore = opts.remove(item);
    undo.show(
      opts.message ? opts.message(item) : `«${opts.labelOf(item)}» حذف شد`,
      restore,
      { ms: UNDO_MS, actionLabel: 'بازگرداندن', onExpire: opts.afterExpire ? () => opts.afterExpire!(item) : undefined },
    );
  }, [pending, opts, undo]);

  return { pending, ask, cancel, confirm, labelOf: opts.labelOf };
}
