/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * انتخابگر ساعت — همان تجربهٔ ساعت اندروید: صفحهٔ گرد با عقربه،
 * انتخاب ساعت (۰ تا ۲۳) و دقیقه (گام‌های ۵ دقیقه) و حالت «ورود دستی»
 * برای دقیقهٔ دقیق. مقدار ورودی/خروجی: رشتهٔ «HH:MM» با ارقام لاتین.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Ionicons } from '../lib/icons';
import { primaryActionColor, inkOn } from '../lib/theme';
import { T, useTheme } from './ui';
import { useEscapeToClose } from './kit/hooks';
import { toFa } from '../lib/persian';
import { parseTime, formatTime, resolveTime } from '../lib/domain/time';

export { parseTime, formatTime };

/** ساعت و دقیقهٔ «اکنون» — پیش‌فرض باز شدن انتخابگر */
function nowParts(): [number, number] {
  const d = new Date();
  return [d.getHours(), d.getMinutes()];
}

const DIAL = 280;
const CENTER = DIAL / 2;
const R_OUTER = 108;
const R_INNER = 74;

type Mode = 'hour' | 'minute';

/** موقعیت یک عدد روی صفحهٔ ساعت (۰ درجه در بالا، ساعتگرد) */
function dialPosition(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CENTER + Math.cos(rad) * radius, y: CENTER + Math.sin(rad) * radius };
}

function DialNumber({ label, angle, radius, selected, onPress, color, selectedBg }: {
  label: string; angle: number; radius: number; selected: boolean; onPress: () => void; color: string; selectedBg: string;
}) {
  const theme = useTheme();
  const { x, y } = dialPosition(angle, radius);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ position: 'absolute', left: x - 21, top: y - 21, width: 42, height: 42, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? selectedBg : 'transparent' }}>
        <T size={15} weight={selected ? '800' : '500'} color={selected ? inkOn(selectedBg, theme) : color}>{label}</T>
      </View>
    </Pressable>
  );
}

export function TimePicker({ visible, value, onClose, onPick, title = 'انتخاب ساعت' }: {
  visible: boolean;
  value: string;
  onClose: () => void;
  onPick: (time: string) => void;
  title?: string;
}) {
  const theme = useTheme();
  const [initialH, initialM] = resolveTime(value, nowParts());
  const [hour, setHour] = useState(initialH);
  const [minute, setMinute] = useState(initialM);
  const [mode, setMode] = useState<Mode>('hour');
  const [manual, setManual] = useState(false);
  const [manualText, setManualText] = useState('');

  // هر بار باز شدن، از مقدار فعلی شروع می‌کند
  useEffect(() => {
    if (!visible) return;
    const [h, m] = resolveTime(value, nowParts());
    setHour(h); setMinute(m); setMode('hour'); setManual(false); setManualText('');
  }, [visible, value]);

  const accent = primaryActionColor(theme);

  /** اعداد ساعت: نیم‌دایرهٔ بیرونی ۰..۱۱ و درونی ۱۲..۲۳ */
  const hourNumbers = useMemo(() => {
    const items: { label: string; value: number; angle: number; radius: number }[] = [];
    for (let i = 0; i < 12; i++) items.push({ label: toFa(i), value: i, angle: i * 30, radius: R_OUTER });
    for (let i = 12; i < 24; i++) items.push({ label: toFa(i), value: i, angle: (i - 12) * 30, radius: R_INNER });
    return items;
  }, []);

  /** اعداد دقیقه: گام‌های ۵ دقیقه‌ای روی حلقهٔ بیرونی */
  const minuteNumbers = useMemo(() => {
    const items: { label: string; value: number; angle: number; radius: number }[] = [];
    for (let i = 0; i < 12; i++) items.push({ label: toFa(i * 5).padStart(1, ''), value: i * 5, angle: i * 30, radius: R_OUTER });
    return items;
  }, []);

  const handAngle = mode === 'hour'
    ? (hour % 12) * 30
    : (minute / 5) * 30;
  const handRadius = mode === 'hour' && hour >= 12 ? R_INNER : R_OUTER;
  const hand = dialPosition(handAngle, handRadius - 14);

  const applyManual = () => {
    const [h, m] = parseTime(manualText);
    setHour(h); setMinute(m); setManual(false); setMode('hour');
  };

  const submit = () => { onPick(formatTime(hour, minute)); onClose(); };

  useEscapeToClose(visible, onClose);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* با کیبورد باز، کارت به بالا می‌رود تا کادر ورودی دستی پنهان نماند
          (اندروید ۱۵ با edge-to-edge پنجره را کوچک نمی‌کند) */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 }} onPress={onClose}>
        <Pressable style={{ backgroundColor: theme.bg, borderRadius: 24, overflow: 'hidden', width: '100%', maxWidth: 380, alignSelf: 'center' }} onPress={() => {}}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <T weight="800" size={15}>{title}</T>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="بستن انتخاب ساعت" style={{ width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
                  </View>
            </Pressable>
          </View>

          {/* نمایش ساعت و دقیقه — هر کدام قابل انتخاب */}
          {/* ترتیب نمایش: عدد ساعت در سمت چپ و عدد دقیقه در سمت راست
              (هم‌خوان با نوشتار «۰۹:۳۰») — درخواست کاربر در ۱٫۰٫۱۲ */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 16, paddingBottom: 8 }}>
            <Pressable onPress={() => { setMode('hour'); setManual(false); }} style={{ backgroundColor: mode === 'hour' ? theme.primarySoft : theme.cardAlt, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, borderWidth: mode === 'hour' ? 1.5 : 1, borderColor: mode === 'hour' ? theme.primary : theme.border }}>
              <T size={26} weight="800" color={mode === 'hour' ? theme.primary : theme.subtext}>{toFa(String(hour).padStart(2, '0'))}</T>
            </Pressable>
            <T size={26} weight="800" color={theme.muted}>:</T>
            <Pressable onPress={() => { setMode('minute'); setManual(false); }} style={{ backgroundColor: mode === 'minute' ? theme.primarySoft : theme.cardAlt, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, borderWidth: mode === 'minute' ? 1.5 : 1, borderColor: mode === 'minute' ? theme.primary : theme.border }}>
              <T size={26} weight="800" color={mode === 'minute' ? theme.primary : theme.subtext}>{toFa(String(minute).padStart(2, '0'))}</T>
            </Pressable>
          </View>

          {manual ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 }}>
              <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>ساعت را به شکل ۲۴ ساعته وارد کنید (مثال: ۱۴:۳۵)</T>
              <TextInput
                value={manualText}
                onChangeText={setManualText}
                placeholder="14:35"
                placeholderTextColor={theme.muted}
                keyboardType="numbers-and-punctuation"
                style={{
                  fontFamily: 'VazirmatnMedium', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
                  borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, color: theme.text,
                  textAlign: 'center', writingDirection: 'ltr', fontSize: 18,
                }}
              />
            </View>
          ) : (
            <View style={{ width: DIAL, height: DIAL, alignSelf: 'center', marginTop: 4 }}>
              <Svg width={DIAL} height={DIAL} style={{ position: 'absolute' }}>
                <Circle cx={CENTER} cy={CENTER} r={R_OUTER + 26} fill={theme.cardAlt} />
                <Circle cx={CENTER} cy={CENTER} r={5} fill={accent} />
                <Line x1={CENTER} y1={CENTER} x2={hand.x} y2={hand.y} stroke={accent} strokeWidth={3} strokeLinecap="round" />
              </Svg>
              {(mode === 'hour' ? hourNumbers : minuteNumbers).map((n) => (
                <DialNumber
                  key={`${mode}-${n.value}`}
                  label={n.label}
                  angle={n.angle}
                  radius={n.radius}
                  selected={mode === 'hour' ? hour === n.value : minute === n.value}
                  onPress={() => {
                    if (mode === 'hour') { setHour(n.value); setMode('minute'); }
                    else setMinute(n.value);
                  }}
                  color={theme.text}
                  selectedBg={accent}
                />
              ))}
            </View>
          )}

          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={manual ? 'بازگشت به صفحهٔ ساعت' : 'ورود دستی ساعت'}
              onPress={() => {
                if (manual) { applyManual(); return; }
                setManualText(formatTime(hour, minute));
                setManual(true);
              }}
              hitSlop={8}
              style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name={manual ? 'time-outline' : 'keypad-outline'} size={19} color={theme.subtext} />
            </Pressable>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
              <Pressable onPress={onClose} hitSlop={8} style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
                <T size={13} weight="700" color={theme.subtext}>انصراف</T>
              </Pressable>
              <Pressable onPress={submit} style={{ backgroundColor: primaryActionColor(theme), borderRadius: 12, paddingHorizontal: 20, paddingVertical: 8 }}>
                <T size={13} weight="800" color="#fff">تأیید</T>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
