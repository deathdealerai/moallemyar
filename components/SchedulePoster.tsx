import React, { forwardRef } from 'react';
import { View, Image } from 'react-native';
import { T } from './ui';
import { PosterData } from '../lib/schedulePoster';
import { toFa, weekDayNameOfKey, shortDateLabel, todayKeyJ } from '../lib/persian';

/**
 * پوستر برنامهٔ کلاسی برای گرفتن تصویر PNG در نسخهٔ بومی.
 * بیرون از دید کاربر رندر می‌شود (افست منفی) و با react-native-view-shot عکس گرفته می‌شود.
 */
export const SchedulePoster = forwardRef<View, { data: PosterData; width?: number }>(function SchedulePoster({ data, width = 1080 }, ref) {
  const colCount = data.columns.length;
  const periodW = 84;
  const colW = (width - 48 - periodW) / Math.max(1, colCount);
  const rowH = 76;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{ width, backgroundColor: '#FFFFFF', padding: 24, direction: 'rtl' } as any}
    >
      {/* سرصفحه */}
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start', borderBottomWidth: 3, borderBottomColor: '#4F7B7E', paddingBottom: 14, marginBottom: 16 }}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 14 }}>
          <Image source={require('../assets/icon.png')} style={{ width: 76, height: 76, borderRadius: 18 }} accessibilityLabel="لوگوی معلم‌یار" />
          <View>
            <T size={34} weight="800" color="#4F7B7E">معلم‌یار</T>
            <T size={16} color="#8A8AA3">دستیار هوشمند معلم</T>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T size={20} weight="700" color="#3A3A55" numberOfLines={1}>{data.school}</T>
          {data.teacherName ? <T size={15} color="#6B7280">معلم: {data.teacherName}</T> : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <T size={36} weight="800" color="#1B2559">{data.title}</T>
        <T size={20} weight="700" color="#4F7B7E">({data.subtitle})</T>
      </View>
      <T size={17} face="body" color="#6B7280" style={{ marginBottom: 16 }}>سال تحصیلی {toFa(data.year)}</T>

      {/* جدول */}
      <View style={{ borderWidth: 1, borderColor: '#D9E6E6', borderRadius: 14, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row-reverse', backgroundColor: '#4F7B7E' }}>
          <View style={{ width: periodW, paddingVertical: 12, alignItems: 'center' }}>
            <T size={17} weight="800" color="#fff">زنگ</T>
          </View>
          {data.columns.map((c) => (
            <View key={c.day} style={{ width: colW, paddingVertical: 12, alignItems: 'center', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.25)' }}>
              <T size={17} weight="800" color="#fff">{c.title}</T>
            </View>
          ))}
        </View>

        {data.periods.map((p, ri) => (
          <View key={p} style={{ flexDirection: 'row-reverse', backgroundColor: ri % 2 ? '#FFFFFF' : '#FAFCFC', borderTopWidth: 1, borderTopColor: '#D9E6E6' }}>
            <View style={{ width: periodW, height: rowH, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2F2' }}>
              <T size={22} weight="800" color="#4F7B7E">{toFa(p)}</T>
            </View>
            {data.columns.map((c) => {
              const cell = c.cells.find((x) => x.period === p);
              const meta = cell ? [cell.className, cell.room ? `کلاس ${cell.room}` : '', cell.teacher].filter(Boolean).join(' • ') : '';
              return (
                <View key={c.day} style={{ width: colW, height: rowH, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: '#D9E6E6', paddingHorizontal: 4 }}>
                  {cell ? (
                    <>
                      <T size={17} weight="800" color="#1B2559" numberOfLines={1}>{cell.subject}</T>
                      {meta ? <T size={12} color="#6B7280" numberOfLines={1}>{meta}</T> : null}
                    </>
                  ) : (
                    <T size={16} color="#DADAE6">—</T>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 14 }}>
        <T size={13} color="#8A8AA3">{data.footer}</T>
        <T size={13} color="#8A8AA3">تاریخ: {weekDayNameOfKey(todayKeyJ())} {shortDateLabel(todayKeyJ())}</T>
      </View>
    </View>
  );
});
