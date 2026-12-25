import { parseAiQuestions } from '../lib/domain/teacher';
const samples: Record<string,string> = {
  plain: '۱. سؤال اول چیست؟\nالف) یک\nب) دو\n۲. سؤال دوم چیست؟\nالف) سه\nب) چهار\n\nپاسخ‌نامه:\n۱. یک\n۲. سه',
  mdBold: '**۱.** سؤال اول چیست؟\n**الف)** یک\n**ب)** دو\n**۲.** سؤال دوم چیست؟',
  mdHeading: '### سؤال ۱\nمحاسبه کنید ۲+۲ چند است؟\n### سؤال ۲\nعدد اول بعد از ۷ کدام است؟',
  dash: '- ۱) سؤال اول چیست؟\n- ۲) سؤال دوم چیست؟',
  qWord: 'سؤال ۱: پایتخت ایران کجاست؟\nالف) تهران\nب) شیراز\nسؤال ۲: بزرگ‌ترین سیاره کدام است؟\nالف) مشتری\nب) زمین',
  numOnly: '۱\nمحاسبه کنید: ۵×۳\n۲\nمحاسبه کنید: ۷+۸',
  arabicDigits: '1. سؤال اول چیست؟\n2. سؤال دوم چیست؟',
  withTitles: '## آزمون ریاضی ششم\n\n۱) سؤال اول؟\nالف) ۱\nب) ۲\n\n۲) سؤال دوم؟\nالف) ۳\nب) ۴\n\n### بارم‌بندی\nهر سؤال ۱ نمره',
  questionMarks: '- چه چیزی یاد گرفتید؟\n- چرا این‌طور است؟',
};
for (const [k,v] of Object.entries(samples)) {
  const r = parseAiQuestions(v);
  console.log(k.padEnd(14), r.length, JSON.stringify(r.map(x=>x.text.slice(0,18))));
}
