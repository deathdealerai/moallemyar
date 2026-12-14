import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, PanResponder, Animated, StyleProp, ViewStyle } from 'react-native';

/**
 * فهرست قابل مرتب‌سازی با کشیدن + ویرایش با نگه‌داشتن ۴ ثانیه‌ای.
 * — لمس کوتاه: انتخاب (onPress)
 * — نگه‌داشتن ~۳۰۰ms و کشیدن: جابه‌جایی ترتیب نمایش
 * — نگه‌داشتن ۴ ثانیه بدون حرکت: ویرایش (onLongPressEdit)
 */
type Props<T> = {
  items: T[];
  idOf: (item: T) => string;
  renderRow: (item: T, index: number, state: { dragging: boolean }) => React.ReactNode;
  onPress?: (item: T) => void;
  onReorder: (ids: string[]) => void;
  onLongPressEdit?: (item: T) => void;
  rowHeight?: number;
  style?: StyleProp<ViewStyle>;
};

export function SortableList<T>({
  items, idOf, renderRow, onPress, onReorder, onLongPressEdit, rowHeight = 68, style,
}: Props<T>) {
  const [order, setOrder] = useState<string[]>(() => items.map(idOf));
  const [dragId, setDragId] = useState<string | null>(null);
  const dy = useRef(new Animated.Value(0)).current;

  const dragIdRef = useRef<string | null>(null);
  const startIndex = useRef(0);
  const liveIndex = useRef(0);
  const moved = useRef(false);
  const editTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;

  // هم‌گام‌سازی با props وقتی کشیدن در جریان نیست
  useEffect(() => {
    if (dragIdRef.current) return;
    const next = items.map(idOf);
    setOrder((prev) => (prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next));
  }, [items, idOf]);

  const byId = new Map(items.map((it) => [idOf(it), it]));
  const ordered = order.map((id) => byId.get(id)).filter(Boolean) as T[];

  const clearTimers = () => {
    if (editTimer.current) clearTimeout(editTimer.current);
    if (armTimer.current) clearTimeout(armTimer.current);
    editTimer.current = null;
    armTimer.current = null;
  };

  const endDrag = useCallback(() => {
    const id = dragIdRef.current;
    clearTimers();
    dragIdRef.current = null;
    setDragId(null);
    dy.setValue(0);
    if (!id) return;
    if (moved.current) onReorder(orderRef.current);
  }, [dy, onReorder]);

  const move = useCallback((delta: number) => {
    if (!dragIdRef.current) return;
    dy.setValue(delta);
    if (Math.abs(delta) > 8) moved.current = true;
    const to = Math.max(0, Math.min(ordered.length - 1, startIndex.current + Math.round(delta / rowHeight)));
    if (to !== liveIndex.current) {
      const from = liveIndex.current;
      liveIndex.current = to;
      setOrder((prev) => {
        const arr = [...prev];
        const [it] = arr.splice(from, 1);
        arr.splice(to, 0, it);
        return arr;
      });
    }
  }, [dy, ordered.length, rowHeight]);

  const moveRef = useRef(move);
  const endRef = useRef(endDrag);
  moveRef.current = move;
  endRef.current = endDrag;

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: () => !!dragIdRef.current,
      onPanResponderMove: (_e, g) => moveRef.current(g.dy),
      onPanResponderRelease: () => endRef.current(),
      onPanResponderTerminate: () => endRef.current(),
    }),
  ).current;

  const onPressInRow = (id: string) => {
    clearTimers();
    moved.current = false;
    armTimer.current = setTimeout(() => {
      const idx = orderRef.current.indexOf(id);
      startIndex.current = idx;
      liveIndex.current = idx;
      dragIdRef.current = id;
      setDragId(id);
    }, 300);
    editTimer.current = setTimeout(() => {
      if (!moved.current && dragIdRef.current === id) {
        dragIdRef.current = null;
        setDragId(null);
        dy.setValue(0);
        onLongPressEdit?.(items.find((it) => idOf(it) === id) as T);
      }
    }, 4000);
  };

  return (
    <View style={style} {...responder.panHandlers}>
      {ordered.map((item, index) => {
        const id = idOf(item);
        const isDragging = dragId === id;
        return (
          <Animated.View
            key={id}
            style={{
              zIndex: isDragging ? 20 : 1,
              elevation: isDragging ? 8 : 0,
              transform: isDragging
                ? [{ translateY: dy }, { scale: 1.02 }]
                : [{ translateY: 0 }, { scale: 1 }],
              opacity: isDragging ? 0.97 : 1,
              height: rowHeight,
            }}
          >
            <Pressable
              onPress={() => { if (!moved.current) onPress?.(item); }}
              onPressIn={() => onPressInRow(id)}
              onPressOut={clearTimers}
              style={{ flex: 1 }}
            >
              {renderRow(item, index, { dragging: isDragging })}
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}
