/**
 * محافظ خطا — نسخهٔ ۱٫۰٫۱۰
 *
 * قبلاً هر خطای رندر یا رویداد، صفحهٔ سفید می‌داد و کاربر هیچ راهی نداشت
 * جز بستن برنامه (و اگر خطا هنگام ذخیره بود، نمی‌دانست چه شد).
 * اکنون: پیام فارسی روشن + دکمهٔ «تلاش دوباره» + ذخیرهٔ خطا برای پیگیری.
 */
import React from 'react';
import { View, Pressable, Platform } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '../lib/icons';
import { T, Card, Button } from './ui';
import { saveJSONStrict, loadJSON } from '../lib/storage';

type Props = { children: React.ReactNode };
type State = { error: Error | null; info: string; saved: boolean };

const CRASH_KEY = 'moallemyar.crashlog.v1';

/** نسخهٔ اجراشده — تا اسکرین‌شات خطا خودش بگوید کدام بیلد بوده */
const APP_VERSION =
  (Constants as any)?.expoConfig?.version ||
  (Constants as any)?.manifest2?.extra?.expoClient?.version ||
  '—';

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, info: '', saved: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const entry = {
      message: String(error?.message || error),
      stack: String(error?.stack || '').slice(0, 4000),
      componentStack: String(info?.componentStack || '').slice(0, 4000),
      at: new Date().toISOString(),
    };
    void (async () => {
      const prev = await loadJSON<any[]>(CRASH_KEY, []);
      const list = Array.isArray(prev) ? prev.slice(-9) : [];
      list.push(entry);
      const ok = await saveJSONStrict(CRASH_KEY, list);
      if (ok) this.setState({ saved: true });
    })();
  }

  private retry = () => this.setState({ error: null, info: '', saved: false });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={{ flex: 1, backgroundColor: '#F4F3FB', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Card style={{ width: '100%', maxWidth: 460 }}>
          <View style={{ alignItems: 'center', paddingVertical: 8 }}>
            <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: '#DC262618', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="warning-outline" size={30} color="#DC2626" />
            </View>
            <T weight="800" size={17} style={{ marginTop: 12, textAlign: 'center' }}>یک خطای پیش‌بینی‌نشده رخ داد</T>
            <T size={13} color="#6B7280" style={{ marginTop: 8, lineHeight: 22, textAlign: 'center' }}>
              اطلاعات ذخیره‌شدهٔ شما پاک نشده است. با «دوباره تلاش کن» برنامه ادامه می‌دهد؛ اگر تکرار شد، از تنظیمات
              یک نسخهٔ پشتیبان بگیرید و برنامه را دوباره باز کنید.
            </T>
            <T size={11.5} color="#9CA3AF" style={{ marginTop: 8, textAlign: 'center' }}>
              {String(error.message || error).slice(0, 160)}
            </T>
            {this.state.saved && (
              <T size={11.5} color="#0E9F6E" style={{ marginTop: 8 }}>گزارش خطا برای پیگیری ذخیره شد.</T>
            )}
            <Button label="دوباره تلاش کن" icon="refresh" style={{ marginTop: 16, alignSelf: 'stretch' }} onPress={this.retry} />
            <Pressable onPress={this.retry} accessibilityRole="button" accessibilityLabel="بازگشت به داشبورد" style={{ marginTop: 8 }}>
              <T size={12} color="#6B7280">بازگشت به داشبورد</T>
            </Pressable>
          </View>
        </Card>
      </View>
    );
  }
}
