import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, Modal, ScrollView, StyleSheet, Animated, Platform } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Stagger } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { T, useTheme, Button, Card, Row } from './ui';
import { useEscapeToClose } from './kit/hooks';
import { primaryGradient } from '../lib/theme';
import { SortableList } from './SortableList';
import { useStore } from '../lib/store';
import { avatarSource } from '../lib/avatars';
import { useTourTarget } from './tour/registry';

export type DrawerAction = { kind: 'tab'; index: number } | { kind: 'screen'; name: string };
export type DrawerItem = { label: string; icon: string; action: DrawerAction };

/** منوی اصلی — ترتیب ثابت */
const MAIN_ITEMS: DrawerItem[] = [
  { label: 'خانه', icon: 'home-outline', action: { kind: 'tab', index: 0 } },
  { label: 'کلاس‌های من', icon: 'school-outline', action: { kind: 'tab', index: 1 } },
  { label: 'ابزارهای آموزشی', icon: 'construct-outline', action: { kind: 'tab', index: 2 } },
  { label: 'دستیار هوشمند', icon: 'sparkles-outline', action: { kind: 'tab', index: 3 } },
  { label: 'بیشتر', icon: 'apps-outline', action: { kind: 'tab', index: 4 } },
];

/** «سایر امکانات» — ترتیب این بخش توسط کاربر قابل چینش است */
const MORE_ITEMS: DrawerItem[] = [
  { label: 'پروفایل معلم', icon: 'person-outline', action: { kind: 'screen', name: 'Profile' } },
  { label: 'حضور و غیاب', icon: 'checkmark-done-outline', action: { kind: 'screen', name: 'Attendance' } },
  { label: 'دفتر نمرات', icon: 'document-text-outline', action: { kind: 'screen', name: 'GradeBook' } },
  { label: 'تکالیف', icon: 'book-outline', action: { kind: 'screen', name: 'Homework' } },
  { label: 'طرح درس', icon: 'school-outline', action: { kind: 'screen', name: 'LessonPlans' } },
  { label: 'آزمون‌ساز و بانک سؤال', icon: 'help-circle-outline', action: { kind: 'screen', name: 'ExamBuilder' } },
  { label: 'برنامه هفتگی', icon: 'calendar-outline', action: { kind: 'screen', name: 'TeacherSchedule' } },
  { label: 'آزمون‌های برنامه‌ریزی‌شده', icon: 'calendar-number-outline', action: { kind: 'screen', name: 'Exams' } },
  { label: 'کتابخانه منابع', icon: 'library-outline', action: { kind: 'screen', name: 'Library' } },
  { label: 'ارتباط با والدین', icon: 'chatbubbles-outline', action: { kind: 'screen', name: 'ParentComm' } },
  { label: 'برنامه‌ریز شخصی', icon: 'flag-outline', action: { kind: 'screen', name: 'Planner' } },
  { label: 'تقویم آموزشی', icon: 'calendar-outline', action: { kind: 'screen', name: 'Calendar' } },
  { label: 'پرونده حرفه‌ای', icon: 'trending-up-outline', action: { kind: 'screen', name: 'Growth' } },
  { label: 'گزارش‌ها', icon: 'analytics-outline', action: { kind: 'screen', name: 'Reports' } },
  { label: 'پیام به والدین', icon: 'mail-outline', action: { kind: 'screen', name: 'Sms' } },
  { label: 'ملاقات با والدین', icon: 'people-outline', action: { kind: 'screen', name: 'Meetings' } },
  { label: 'تنظیمات و پشتیبانی', icon: 'settings-outline', action: { kind: 'screen', name: 'Settings' } },
  { label: 'درباره ما', icon: 'information-circle-outline', action: { kind: 'screen', name: 'About' } },
];

const ROW_HEIGHT = 62;

export function Drawer({ visible, onClose, onTab, onScreen, activeTab, activeScreen }: { visible: boolean; onClose: () => void; onTab: (i: number) => void; onScreen: (name: string, params?: any) => void; activeTab?: number; activeScreen?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const slide = useRef(new Animated.Value(0)).current;
  // اهداف راهنمای تصویری
  const tMain = useTourTarget('drawer-main');
  const tMore = useTourTarget('drawer-more');
  const [orderOpen, setOrderOpen] = useState(false);

  useEffect(() => {
    if (!visible) { slide.setValue(0); return; }
    Animated.spring(slide, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      speed: 16,
      bounciness: 4,
    }).start();
  }, [visible, slide]);

  const run = (a: DrawerAction) => {
    onClose();
    if (a.kind === 'tab') onTab(a.index); else onScreen(a.name);
  };

  /** ترتیب ذخیره‌شدهٔ «سایر امکانات» (برچسب‌ها) */
  const moreItems = useMemo(() => {
    const order = data.moduleOrder || [];
    const rank = (label: string) => {
      const i = order.indexOf(label);
      return i === -1 ? 999 : i;
    };
    return MORE_ITEMS.map((it, i) => ({ it, i }))
      .sort((a, b) => (rank(a.it.label) - rank(b.it.label)) || (a.i - b.i))
      .map((x) => x.it);
  }, [data.moduleOrder]);

  const reorder = (labels: string[]) => update((d) => ({ ...d, moduleOrder: labels }));
  const resetOrder = () => { update((d) => ({ ...d, moduleOrder: undefined })); setOrderOpen(false); };
  const isActive = (action: DrawerAction) => action.kind === 'tab'
    ? !activeScreen && activeTab === action.index
    : activeScreen === action.name;

  const renderRow = (it: DrawerItem, _i: number, st: { dragging: boolean }) => (
    <View
      style={{
        flexDirection: 'row-reverse', alignItems: 'center', gap: 12,
        height: ROW_HEIGHT - 6, paddingHorizontal: 12, borderRadius: 16,
        backgroundColor: st.dragging || isActive(it.action) ? theme.primarySoft : theme.card,
        borderWidth: st.dragging || isActive(it.action) ? 1.5 : 1,
        borderColor: st.dragging || isActive(it.action) ? theme.primary : 'transparent',
        shadowColor: '#000', shadowOpacity: st.dragging ? 0.16 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
      }}
    >
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={it.icon as any} size={20} color={theme.primary} />
      </View>
      <T weight={isActive(it.action) ? '800' : '600'} size={15} color={isActive(it.action) ? theme.primary : theme.text} style={{ flex: 1 }} numberOfLines={1}>{it.label}</T>
      <Ionicons name="reorder-three-outline" size={20} color={theme.muted} />
    </View>
  );

  useEscapeToClose(visible, onClose);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row-reverse' }}>
        <Animated.View
          style={{
            width: '80%',
            maxWidth: 340,
            backgroundColor: theme.bg,
            paddingTop: insets.top,
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }],
            opacity: slide,
          }}
        >
          <LinearGradient
            colors={primaryGradient(theme)}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, borderBottomLeftRadius: 24, overflow: 'hidden' }}
          >
            <View style={{ alignItems: 'center', justifyContent: 'center', width: '100%' }}>
              <Image
                source={require('../assets/logo-transparent.png')}
                style={{ width: 112, height: 74, marginTop: 4, marginBottom: 8 }}
                contentFit="contain"
                transition={200}
                accessibilityLabel="معلم‌یار"
              />
            </View>
            <Pressable
              onPress={() => onScreen('Settings', { focus: 'avatar', at: Date.now() })}
              accessibilityRole="button"
              accessibilityLabel="تنظیم آواتار و تم برنامه"
              style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, opacity: pressed ? 0.85 : 1 })}
            >
              <Image source={avatarSource(data.profile.avatarId as any, data.profile.gender)} style={{ width: 64, height: 64, borderRadius: 28, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)' }} contentFit="cover" transition={250} />
              <View style={{ flex: 1 }}>
                <T size={17} weight="800" color="#fff">{data.profile.teacherName}</T>
                <T size={13} color="rgba(255,255,255,0.85)" style={{ marginTop: 4 }}>{(data.profile.schools && data.profile.schools[0]) || data.profile.school || data.profile.teachingGrades || 'معلم'}</T>
                <T size={10.5} color="rgba(255,255,255,0.72)" style={{ marginTop: 4 }}>آواتار و تم را از اینجا تغییر بده</T>
              </View>
              <Ionicons name="color-palette-outline" size={18} color="rgba(255,255,255,0.8)" />
            </Pressable>
          </LinearGradient>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20 }} scrollEnabled={!orderOpen}>
            <View ref={tMain} collapsable={false} style={{ marginBottom: 8 }}>
              <T size={12} weight="800" color={theme.muted} style={{ marginBottom: 8, marginTop: 8, paddingHorizontal: 8 }}>منوی اصلی</T>
              {MAIN_ITEMS.map((it, ii) => (
                <Stagger key={it.label} index={ii} step={22} offset={10}>
                  <Pressable
                    onPress={() => run(it.action)}
                    accessibilityRole="button"
                    accessibilityLabel={it.label}
                    accessibilityState={{ selected: isActive(it.action) }}
                    style={({ pressed }) => ({
                      flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12,
                      borderRadius: 16, marginBottom: 4,
                      backgroundColor: isActive(it.action) ? theme.primarySoft : pressed ? theme.cardAlt : theme.card,
                      borderWidth: 1, borderColor: isActive(it.action) ? theme.primary + '55' : 'transparent',
                    })}
                  >
                    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={it.icon as any} size={20} color={theme.primary} />
                    </View>
                    <T weight={isActive(it.action) ? '800' : '600'} size={15} color={isActive(it.action) ? theme.primary : theme.text} style={{ flex: 1 }}>{it.label}</T>
                    <Ionicons name="chevron-back" size={18} color={isActive(it.action) ? theme.primary : theme.muted} />
                  </Pressable>
                </Stagger>
              ))}
            </View>

            <View ref={tMore} collapsable={false} style={{ marginBottom: 8 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, marginBottom: 8, marginTop: 8 }}>
                <T size={12} weight="800" color={theme.muted}>سایر امکانات</T>
                <Pressable onPress={() => setOrderOpen(true)} hitSlop={8} accessibilityLabel="چینش سایر امکانات">
                  <Row gap={4} style={{ alignItems: 'center' }}>
                    <Ionicons name="swap-vertical-outline" size={13} color={theme.primary} />
                    <T size={11.5} weight="700" color={theme.primary}>چینش</T>
                  </Row>
                </Pressable>
              </Row>
              <SortableList
                items={moreItems}
                idOf={(it) => it.label}
                rowHeight={ROW_HEIGHT}
                onPress={(it) => run(it.action)}
                onReorder={reorder}
                onLongPressEdit={() => setOrderOpen(true)}
                renderRow={renderRow}
              />
              <T size={11.5} color={theme.muted} style={{ paddingHorizontal: 8, marginTop: 4, lineHeight: 18 }}>
                برای چینش، یک مورد را نگه دارید و بکشید.
              </T>
            </View>

            <View style={{ alignItems: 'center', marginTop: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }}>
              <T size={11.5} color={theme.muted}>معلم‌یار — دستیار هوشمند معلمان ایران</T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>طراحی و توسعه: مهدی همتی علمدارلو</T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 4 }}>© تمامی حقوق محفوظ است</T>
            </View>
          </ScrollView>
        </Animated.View>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="بستن منو"
        />
      </View>

      {orderOpen && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: insets.bottom + 14 }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 20, borderWidth: 1, borderColor: theme.border, padding: 16, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <T size={14} weight="800">چینش «سایر امکانات»</T>
              <Pressable onPress={() => setOrderOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={20} color={theme.muted} /></Pressable>
            </Row>
            <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
              <Row gap={8} style={{ alignItems: 'center' }}>
                <Ionicons name="swap-vertical-outline" size={18} color={theme.primary} />
                <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 21 }}>
                  هر مورد را نگه دارید و به بالا یا پایین بکشید؛ ترتیب همان‌طور ذخیره می‌شود.
                </T>
              </Row>
            </Card>
            <Button label="بازگشت به ترتیب پیش‌فرض" icon="refresh-outline" variant="soft" onPress={resetOrder} />
          </View>
        </View>
      )}
    </Modal>
  );
}
