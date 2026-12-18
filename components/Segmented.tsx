import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { primaryActionColor } from '../lib/theme';
import { T, useTheme } from './ui';
import { useHaptics } from './motion';
import { useTourTarget } from './tour/registry';

export type SegItem = { key: string; label: string; icon?: string; /** اندازهٔ قلم برچسب */ size?: number };

function SegCell({ item, active, tourId, onPress }: { item: SegItem; active: boolean; tourId?: string; onPress: () => void }) {
  const theme = useTheme();
  const ref = useTourTarget(tourId || `seg-unused-${item.key}`);
  return (
    <View style={{ flex: 1 }} collapsable={false} ref={tourId ? (ref as any) : undefined}>
      <Pressable
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: active }}
        style={{ minHeight: 44, paddingVertical: 10, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5 }}
      >
        {item.icon ? <Ionicons name={item.icon as any} size={(item.size || 12.5) + 2.5} color={active ? '#fff' : theme.muted} /> : null}
        <T weight="700" size={item.size || 12.5} color={active ? '#fff' : theme.subtext} numberOfLines={1}>{item.label}</T>
      </Pressable>
    </View>
  );
}

/** کنترل بخش‌بندی‌شدهٔ راست‌به‌چپ با نشانگر متحرک */
export function Segmented({ items, value, onChange, style, tourPrefix }: { items: SegItem[]; value: string; onChange: (k: string) => void; style?: any; /** با دادن پیشوند، هر گزینه هدف نورافکن راهنما می‌شود (مثل edu-attendance) */ tourPrefix?: string }) {
  const theme = useTheme();
  const haptics = useHaptics();
  const idx = Math.max(0, items.findIndex((i) => i.key === value));
  const anim = useRef(new Animated.Value(idx)).current;
  const [w, setW] = React.useState(0);

  useEffect(() => {
    Animated.spring(anim, { toValue: idx, useNativeDriver: false, speed: 18, bounciness: 5 }).start();
  }, [idx, anim]);

  const cell = w ? w / items.length : 0;

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[
        { backgroundColor: theme.card, borderRadius: 16, padding: 5, borderWidth: 1, borderColor: theme.border, overflow: 'hidden' },
        style,
      ]}
    >
      {cell > 0 && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 5,
            bottom: 5,
            width: cell - 4,
            borderRadius: 12,
            backgroundColor: primaryActionColor(theme),
            // RTL: خانهٔ اول از سمت راست
            right: 3,
            transform: [{ translateX: anim.interpolate({ inputRange: [0, items.length - 1 || 1], outputRange: [0, -(cell) * (items.length - 1)] }) }],
          }}
        />
      )}
      <View style={{ flexDirection: 'row-reverse' }}>
        {items.map((it) => (
          <SegCell
            key={it.key}
            item={it}
            active={it.key === value}
            tourId={tourPrefix ? `${tourPrefix}-${it.key}` : undefined}
            onPress={() => { haptics('light'); onChange(it.key); }}
          />
        ))}
      </View>
    </View>
  );
}
