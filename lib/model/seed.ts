/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * دادهٔ نمونه (فقط برای نصب تازه) — منطق مهاجرت در migrate.ts است
 * ------------------------------------------------------------------ */
import { uid } from './ids';
import { todayKeyJ, tomorrowKeyJ, shiftKey } from '../persian';
import type { DataShape, Student } from './types';

// ---------- Seed ----------
export function seed(): DataShape {
  const YEAR = '1405-1406';
  const mkStudents = (rows: [string, string][], bdFirst = false): Student[] => rows.map(([name, parentPhone], i) => ({ id: uid(), name, parentPhone, ...(bdFirst && i === 0 ? { birthDate: bd(1390) } : {}) }));
  const TODAY = todayKeyJ();
  const TOMORROW = tomorrowKeyJ();
  const [, TM, TD] = TODAY.split('-');       // ماه و روزِ امروز برای تولد نمونه
  const bd = (year: number) => `${year}-${TM}-${TD}`;
  const shift = (n: number) => shiftKey(TODAY, n);
  const data: DataShape = {
    classes: [
      { id: 'c1', name: '۷ٰ١ الف', grade: 'هفتم', students: mkStudents([['علی رضایی','09120000001'],['محمد احمدی','09120000002'],['رضا کریمی','09120000003'],['امیر حسینی','09120000004'],['سعید مرادی','09120000005'],['مهدی نوری','09120000006'],['حسین رجبی','09120000007'],['ابوالفضل زارع','09120000008']], true) },
      { id: 'c2', name: '۷ٰ٢ ب', grade: 'هفتم', students: mkStudents([['یوسف سلیمی','09120000011'],['طاها موسوی','09120000012'],['آرمین دادی','09120000013'],['سام نجفی','09120000014'],['بنیامین راد','09120000015'],['کیان اسدی','09120000016']]) },
      { id: 'c3', name: '۸ٰ١ الف', grade: 'هشتم', students: mkStudents([['محمدجواد فرهادی','09120000021'],['علیرضا قاسمی','09120000022'],['دانیال حیدری','09120000023'],['پارسا شریفی','09120000024'],['متین عباسی','09120000025']]) },
    ],
    attendance: {},
    academicYears: ['1403-1404', '1404-1405', '1405-1406', '1406-1407'],
    academicYear: YEAR,
    schedulePeriods: {},
    teacherSchedule: [],
    teacherSchedulePeriods: 6,
    schedule: [
      { id: uid(), day: 0, period: 1, subject: 'ریاضی', className: '۷ٰ١ الف', room: '۱۰۲', teacher: 'مهدی همتی علمدارلو', year: YEAR },
      { id: uid(), day: 0, period: 2, subject: 'علوم', className: '۷ٰ٢ ب', room: '۱۰۳', teacher: 'مهدی همتی علمدارلو', year: YEAR },
      { id: uid(), day: 0, period: 3, subject: 'فارسی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: 'مهدی همتی علمدارلو', year: YEAR },
      { id: uid(), day: 1, period: 1, subject: 'عربی', className: '۷ٰ١ الف', room: '۱۰۲', teacher: '', year: YEAR },
      { id: uid(), day: 1, period: 2, subject: 'اجتماعی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: '', year: YEAR },
      { id: uid(), day: 2, period: 1, subject: 'زبان انگلیسی', className: '۷ٰ٢ ب', room: '۱۰۳', teacher: 'مهدی همتی علمدارلو', year: YEAR },
      { id: uid(), day: 2, period: 2, subject: 'ورزش', className: '۷ٰ١ الف', room: 'سالن', teacher: '', year: YEAR },
      { id: uid(), day: 3, period: 1, subject: 'دینی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: '', year: YEAR },
    ],
    exams: [
      { id: uid(), subject: 'ریاضی', className: '۷ٰ١ الف', date: TODAY, time: '10:00', type: 'مستمر', done: false },
      { id: uid(), subject: 'علوم', className: '۷ٰ٢ ب', date: TOMORROW, time: '08:00', type: 'مستمر', done: false },
      { id: uid(), subject: 'ادبیات فارسی', className: '۸ٰ١ الف', date: shift(4), time: '11:00', type: 'پایانی', done: false },
    ],
    meetings: [
      { id: uid(), parent: 'خانواده رضایی', student: 'علی رضایی', className: '۷ٰ١ الف', scope: 'student', date: '1405-09-18', time: '11:00', topic: 'پیشرفت تحصیلی', done: false },
    ],
    events: [
      { id: 'ev1', dateKey: TODAY, title: 'بررسی تکالیف کلاس ۷ٰ١ الف', type: 'event', time: '10:00' },
      { id: 'ev2', dateKey: TODAY, title: 'آماده‌سازی طرح درس فردا', type: 'event', time: '08:30' },
      { id: 'ev3', dateKey: TODAY, title: 'یادآوری ثبت حضور و غیاب امروز', type: 'alarm', time: '12:30' },
      { id: 'ev4', dateKey: TOMORROW, title: 'جلسهٔ اولیا و مربیان کلاس ۷ٰ٢ ب', type: 'event', time: '09:30' },
      { id: 'ev5', dateKey: TOMORROW, title: 'تحویل کاربرگ ریاضی', type: 'event', time: '17:00' },
      { id: 'ev6', dateKey: shift(3), title: 'مسابقهٔ قرآن و عترت', type: 'event', time: '09:00' },
    ],
    sms: [
      { id: uid(), title: 'غیبت دانش‌آموز', body: 'اولیای محترم، فرزند شما امروز در مدرسه غایب بود. لطفاً نسبت به پیگیری اقدام فرمایید. کار معلم' },
      { id: uid(), title: 'تأخیر در ورود', body: 'اولیای محترم، فرزند شما امروز با تأخیر وارد مدرسه شد. خواهشمند است در خصوص حضور به‌موقع همکاری فرمایید. کار معلم' },
      { id: uid(), title: 'دعوت جلسه اولیا', body: 'اولیای محترم، جهت شرکت در جلسه اولیا و مربیان دعوت می‌شوید.' },
      { id: uid(), title: 'تبریک موفقیت', body: 'کسب رتبه برتر فرزند عزیزتان را تبریک می‌گوییم.' },
    ],
    documents: [
      {
        id: 'd1',
        title: 'سند تحول بنیادین آموزش و پرورش',
        category: 'سند بالادستی',
        updated: 'آخرین نسخه مصوب شورای عالی انقلاب فرهنگی',
        summary: 'نقشه راه تحول نظام تعلیم و تربیت رسمی عمومی کشور مبتنی بر فلسفه تعلیم و تربیت اسلامی؛ شامل چشم‌انداز، اهداف، راهبردهای کلان و راهکارها.',
        url: 'https://sccr.ir',
        sections: [
          { id: 's1', title: 'چشم‌انداز', body: 'تربیت انسانی موحد، مؤمن و معتقد به معاد و آرمان‌های انقلاب اسلامی، برخوردار از وجدان کاری، انضباط، روحیه تعاون و کارآمد برای تحقق جامعه عدل مهدوی.' },
          { id: 's2', title: 'ساحت‌های شش‌گانه تربیت', body: 'ساحت تربیت اعتقادی، عبادی و اخلاقی؛ تربیت اجتماعی و سیاسی؛ تربیت زیستی و بدنی؛ تربیت زیبایی‌شناختی و هنری؛ تربیت اقتصادی و حرفه‌ای؛ تربیت علمی و فناورانه.' },
          { id: 's3', title: 'اهداف کلان', body: 'استقرار نظام اثربخش و کارآمد تعلیم و تربیت، ارتقای مستمر کیفیت، گسترش عدالت آموزشی و بهره‌مندی هوشمند از فناوری.' },
          { id: 's4', title: 'راهبردهای کلان', body: 'مدرسه‌محوری، مشارکت همه‌جانبه خانواده و نهادها، شایسته‌گزینی و توانمندسازی معلمان، و تمرکززدایی اداری و مالی.' },
        ],
      },
      {
        id: 'd2',
        title: 'آیین‌نامه اجرایی مدارس',
        category: 'آیین‌نامه',
        updated: 'آخرین ویرایش مصوب شورای عالی آموزش و پرورش',
        summary: 'ضوابط اداره مدارس شامل ارکان مدرسه، وظایف مدیر و معاونان، شوراها، حضور و غیاب، ارزشیابی و انضباط دانش‌آموزان.',
        url: 'https://www.medu.ir',
        sections: [
          { id: 's1', title: 'کلیات و تعاریف', body: 'مدرسه کانون تعلیم و تربیت و واحد اصلی نظام آموزشی است که بر اساس اهداف مصوب اداره می‌شود.' },
          { id: 's2', title: 'ارکان مدرسه', body: 'شورای مدرسه، شورای معلمان، انجمن اولیا و مربیان، شورای دانش‌آموزی و مدیر از ارکان اصلی مدرسه هستند.' },
          { id: 's3', title: 'حضور و غیاب', body: 'حضور به‌موقع دانش‌آموزان الزامی است؛ غیبت غیرموجه و تأخیر باید ثبت و به اطلاع اولیا رسانده شود.' },
          { id: 's4', title: 'ارزشیابی و انضباط', body: 'ارزشیابی پیشرفت تحصیلی بر اساس آیین‌نامه ارزشیابی و رعایت انضباط بر پایه شیوه‌نامه انضباطی انجام می‌شود.' },
        ],
      },
      {
        id: 'd3',
        title: 'قانون رسیدگی به تخلفات اداری',
        category: 'قانون',
        updated: 'قانون و آیین‌نامه اجرایی مصوب',
        summary: 'قانون ناظر بر رسیدگی به تخلفات اداری کارمندان دولت شامل تعریف تخلفات، مجازات‌ها و ساختار هیأت‌های رسیدگی.',
        url: 'https://rc.majlis.ir',
        sections: [
          { id: 's1', title: 'نمونه تخلفات اداری', body: 'اهمال و کم‌کاری، ترک خدمت، عدم رعایت حجاب و شئونات اداری، سوءاستفاده از مقام و اختلاس از مصادیق تخلف اداری است.' },
          { id: 's2', title: 'مجازات‌ها', body: 'از اخطار کتبی و توبیخ، کسر حقوق، تنزل مقام تا بازخرید، بازنشستگی اجباری و انفصال موقت یا دائم از خدمات دولتی.' },
          { id: 's3', title: 'هیأت‌های رسیدگی', body: 'رسیدگی به تخلفات توسط هیأت‌های بدوی و تجدیدنظر انجام می‌شود و آرا قابل اعتراض و پیگیری قانونی است.' },
        ],
      },
    ],
    calendarSettings: { mode: 'jalali', weekStart: 'saturday', showOccasions: true, persianDigits: true, alarmVibrate: true, alarmSound: true, dailyReminders: true },
    grades: [],
    homework: [],
    portfolio: [],
    lessonPlans: [],
    questions: [],
    teacherExams: [],
    plans: [
      { id: uid(), title: 'آماده‌سازی طرح درس هفتهٔ بعد', note: 'دستورکار: بررسی نتایج آزمون‌های مستمر و مباحث نیازمند تقویت', priority: 'high', status: 'doing', startDate: TODAY, dueDate: TOMORROW, rating: 0 },
      { id: uid(), title: 'تهیهٔ گزارش ماهانهٔ حضور و غیاب', priority: 'medium', status: 'todo', startDate: TOMORROW, dueDate: shift(5), rating: 0 },
    ],
    profile: { school: '', teacherName: 'مهدی همتی علمدارلو', level: 'دوره اول متوسطه', gender: 'male', avatarId: 'male-happy', degreeLevel: 'کارشناسی ارشد', degreeField: 'مدیریت آموزشی', degreeOrientation: '', officialYears: '', phone: '' },
  };
  // شناسنامهٔ دادهٔ نمونه — «حذف داده‌های نمونه» فقط همین‌ها را پاک می‌کند
  // تا دانش‌آموزان/محتوایی که معلم بعداً اضافه کرده از بین نرود.
  const ids = (arr?: { id: string }[]) => (arr || []).map((x) => String(x.id));
  data.sampleIds = {
    classes: ids(data.classes),
    students: data.classes.flatMap((c) => ids(c.students)),
    schedule: ids(data.schedule),
    exams: ids(data.exams),
    meetings: ids(data.meetings),
    events: ids(data.events),
    documents: ids(data.documents),
    sms: ids(data.sms),
    plans: ids(data.plans),
  };
  return data;
}

