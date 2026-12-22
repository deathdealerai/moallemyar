/**
 * نمایش متن پاسخ هوش مصنوعی به‌صورت خوانا (مارک‌داون سبک)
 *
 * چرا؟ در تصویر واقعیِ گفت‌وگو، ستاره‌های مارک‌داون (`**هدف:**`) عیناً روی
 * صفحه دیده می‌شدند و خواندن پاسخ را زشت می‌کردند. این‌جا فقط همان چیزی
 * رندر می‌شود که مدل‌های زبانی معمولاً می‌فرستند و کاربر انتظار دیدنش را دارد:
 *   **پررهنگ**  →  متن پررهنگ
 *   `کد`       →  متن با پس‌زمینهٔ ملایم
 *   ### عنوان   →  خط عنوان
 *   - / * / •   →  فهرست نقطه‌ای
 * بدون افزودن وابستگی جدید؛ فقط پارس خط‌به‌خط.
 */
import React from 'react';
import { View } from 'react-native';
import { T, useTheme } from './ui';

type Piece = { text: string; bold: boolean; code: boolean };

/** تقسیم یک خط به تکه‌های پررهنگ/کد/معمولی */
function parseInline(line: string): Piece[] {
  const out: Piece[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), bold: false, code: false });
    const tok = m[0];
    if (tok.startsWith('**')) out.push({ text: tok.slice(2, -2), bold: true, code: false });
    else out.push({ text: tok.slice(1, -1), bold: false, code: true });
    last = m.index + tok.length;
  }
  if (last < line.length) out.push({ text: line.slice(last), bold: false, code: false });
  return out.length ? out : [{ text: line, bold: false, code: false }];
}

/** پاک‌سازی نشانه‌هایی که مدل‌ها گاهی جا می‌گذارند */
function tidy(raw: string): string {
  return String(raw || '')
    .replace(/\r/g, '')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/\*\*\*/g, '**')
    .replace(/^\s*_{2,}/gm, '');
}

export function RichText({
  text,
  size = 13.5,
  lineHeight = 26,
  color,
}: {
  text: string;
  size?: number;
  lineHeight?: number;
  color?: string;
}) {
  const theme = useTheme();
  const lines = tidy(text)
    .split('\n')
    // خطوط جداکنندهٔ مارک‌داون (---، ***، ___) چیزی برای کاربر ندارند
    .filter((l) => !/^\s*([-*_]\s*){3,}$/.test(l));

  return (
    <View style={{ gap: 2 }}>
      {lines.map((rawLine, i) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) return <View key={`b${i}`} style={{ height: lineHeight * 0.35 }} />;

        const bullet = /^\s*[-*•]\s+/.test(line);
        const numbered = /^\s*\d+[.)]\s+/.test(line);
        const body = bullet ? line.replace(/^\s*[-*•]\s+/, '') : line;

        return (
          <View
            key={`l${i}`}
            style={{
              flexDirection: 'row-reverse',
              alignItems: 'flex-start',
              gap: 6,
              paddingRight: bullet || numbered ? 2 : 0,
            }}
          >
            {bullet ? (
              <T size={size} color={theme.primary} style={{ lineHeight }}>•</T>
            ) : null}
            <View style={{ flex: 1, flexDirection: 'row-reverse', flexWrap: 'wrap' }}>
              {parseInline(body).map((p, j) => (
                <T
                  key={`p${j}`}
                  size={size}
                  weight={p.bold ? '800' : '500'}
                  color={p.code ? theme.primary : color || theme.text}
                  style={{
                    lineHeight,
                    textAlign: 'right',
                    ...(p.code
                      ? { backgroundColor: theme.cardAlt, paddingHorizontal: 5, borderRadius: 6 }
                      : null),
                  }}
                  selectable
                >
                  {p.text}
                </T>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}
