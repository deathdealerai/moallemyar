import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const IS_WEB = Platform.OS === 'web';

/** پردهٔ شروع برنددار — تا وقتی فونت‌ها آماده شوند، به‌جای صفحهٔ سفید نمایش داده می‌شود. */
export function Splash({ fading }: { fading: boolean }) {
  const op = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, useNativeDriver: !IS_WEB, speed: 10, bounciness: 9 }).start();
  }, [pop]);

  useEffect(() => {
    if (!fading) return;
    Animated.timing(op, { toValue: 0, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: !IS_WEB }).start();
  }, [fading, op]);

  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: op }} pointerEvents={fading ? 'none' : 'auto'}>
      <LinearGradient colors={['#4F7B7E', '#3A5E61']} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: '12%', left: '-15%', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        <View style={{ position: 'absolute', bottom: '8%', right: '-18%', width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(255,255,255,0.06)' }} />

        <Animated.View
          style={{
            opacity: pop,
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
            alignItems: 'center',
          }}
        >
          <Image source={require('../assets/logo-transparent.png')} style={{ width: 300, height: 199 }} resizeMode="contain" />
          <View style={{ height: 6 }} />
          <Animated.Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', letterSpacing: 1 }}>معلم‌یار</Animated.Text>
          <View style={{ height: 8 }} />
          <Animated.Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>دستیار هوشمند معلمان ایران</Animated.Text>
          <View style={{ height: 14 }} />
          <Animated.Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>طراحی و توسعه: مهدی همتی علمدارلو</Animated.Text>
          <Animated.Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 3 }}>© تمامی حقوق محفوظ است</Animated.Text>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}
