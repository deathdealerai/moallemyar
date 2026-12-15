/**
 * معلم‌یار — یادآورهای روزانهٔ سلام (ناتیفیکیشن گوشی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * • شنبه تا چهارشنبه، ساعت ۸:۰۰ صبح: «صبح بخیر ، بیاد برنامه امروزت رو چک کردی؟»
 * • جمعه تا سه‌شنبه، ساعت ۱۸:۰۰: «وقت بخیر! برنامه فرداتو تنظیم کردی؟»
 *   (هر روزِ مدرسه یک یادآور شبِ قبلش دارد: پنجشنبه و جمعه تعطیل‌اند)
 *
 * زمان‌بندی هفتگی (Weekly) در سیستم‌عامل ثبت می‌شود؛ یعنی حتی با بسته بودن
 * برنامه، اعلان‌ها سرِ ساعت روی گوشی می‌آیند (اندروید/iOS). روی وب تا وقتی تب
 * باز است با تایمر دقیق اجرا می‌شود (محدودیت پلتفرم).
 */

export const DAILY_REMINDER_KIND = 'moallemyar-daily-greet';

/** متن‌های دقیق یادآور — همان چیزی که معلم خواسته است */
export const GREET_MORNING = 'صبح بخیر ، بیاد برنامه امروزت رو چک کردی؟';
export const GREET_EVENING = 'وقت بخیر! برنامه فرداتو تنظیم کردی؟';

/** روزهای هفته در expo-notifications: ۱=یکشنبه … ۷=شنبه */
export const MORNING_WEEKDAYS = [7, 1, 2, 3, 4]; // شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه
export const EVENING_WEEKDAYS = [6, 7, 1, 2, 3]; // جمعه، شنبه، یکشنبه، دوشنبه، سه‌شنبه

export type DailyReminder = {
  id: string;
  /** روز هفته با قرارداد expo (۱=یکشنبه … ۷=شنبه) */
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
};

/** برنامهٔ کامل یادآورها — ۵ صبح + ۵ عصر = ۱۰ اعلان هفتگی */
export function dailyReminderPlan(): DailyReminder[] {
  const out: DailyReminder[] = [];
  for (const wd of MORNING_WEEKDAYS) {
    out.push({ id: `moallemyar-greet-m-${wd}`, weekday: wd, hour: 8, minute: 0, title: 'یادآور معلم‌یار', body: GREET_MORNING });
  }
  for (const wd of EVENING_WEEKDAYS) {
    out.push({ id: `moallemyar-greet-e-${wd}`, weekday: wd, hour: 18, minute: 0, title: 'یادآور معلم‌یار', body: GREET_EVENING });
  }
  return out;
}

const WEEKDAY_FA: Record<number, string> = { 1: 'یکشنبه', 2: 'دوشنبه', 3: 'سه‌شنبه', 4: 'چهارشنبه', 5: 'پنجشنبه', 6: 'جمعه', 7: 'شنبه' };

/** خلاصهٔ فارسی برنامه برای نمایش در تنظیمات */
export function dailyReminderSummaryFa(): string {
  return 'شنبه تا چهارشنبه ساعت ۸:۰۰ صبح و جمعه تا سه‌شنبه ساعت ۱۸:۰۰';
}

export function weekdayFa(weekday: number): string {
  return WEEKDAY_FA[weekday] || '';
}
