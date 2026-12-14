# معماری فنی معلم‌یار (بر اساس PRD ۱٫۱)

## وضعیت امروز (۰٫۲٫۰)
- **کلاینت:** Expo/React Native (یک کدبیس برای Android، iOS و Web/PWA؛ ویندوز از
  PWA قابل نصب و در فاز دسکتاپ با بسته‌بندی خروجی وب). در وبِ عریض، منو نوار کناری است.
- **داده:** محلی و آفلاین‌محور (IndexedDB در وب / AsyncStorage در موبایل) با ذخیرهٔ
  بخش‌بخشی؛ هر بخش معلم (کلاس، دانش‌آموز، حضور، نمرات، تکالیف، طرح درس، سؤال‌ها،
  پرونده) کلید جدا دارد. پشتیبان‌گیری و بازیابی موجود است.
- **هوش مصنوعی:** قرارداد واحد `generateTeacherAI(prompt, mode, ctx)` در
  `lib/teacher/aiLocal.ts`؛ فعلاً موتور آفلاین قالب‌ساز + فرمان صوتی فارسی.
  بک‌اند دقیقاً پشت همین قرارداد می‌نشیند و هیچ صفحه‌ای عوض نمی‌شود.

## معماری هدف — Modular Monolith (PRD بخش ۸)
```
Client (PWA / React Native)
   │  HTTPS + OTP session
API (Node.js / NestJS) ── ماژول‌ها:
   auth · teacher-profile · schools/classes · students · attendance
   assessments/grades · assignments · lesson-plans · exams/questions
   ai-gateway · resources/files · parent-communication · planner
   professional-portfolio · archive · reports · notifications · audit
   ├── PostgreSQL (داده، با tenant = teacher_id روی همهٔ جدول‌ها)
   ├── Object Storage (فایل اسناد، نمونه‌کار، پیوست پرونده)
   ├── OCR worker (اسکن اسناد → متن قابل جستجو)
   └── AI gateway (واسط مستقل چند مدل؛ بدون ارسال شناسهٔ دانش‌آموز)
```

### قواعد کلیدی
- **فقط نقش معلم**؛ هر رکورد با `teacher_id` جدا می‌شود و کنترل دسترسی سمت سرور است.
- احراز هویت: موبایل + OTP، نشست‌های امن، خروج از همهٔ دستگاه‌ها، ثبت سوابق (`audit_logs`).
- هوش مصنوعی: لایهٔ واسط مدل‌ها؛ پیش از ارسال، شناسه‌های دانش‌آموز حذف/ناشناس می‌شوند؛
  خروجی حساس فقط با تأیید انسانی معلم نهایی می‌شود؛ دادهٔ شناسایی‌شده برای آموزش عمومی مدل استفاده نمی‌شود.
- همگام‌سازی: کلاینت آفلاین کار می‌کند و با `updated_at` و شناسهٔ پایدار سرور سینک می‌شود؛
  تعارض با «آخرین ویرایش معلم» حل می‌شود و سوابق حضور/نمره هرگز خودکار حذف نمی‌شوند.
- فایل‌ها در Object Storage با کلید `teachers/{teacherId}/...`؛ جست‌وجوی متن اسکن از OCR.

## نگاشت مدل محلی فعلی ← جدول‌های PostgreSQL
| مدل محلی (۰٫۲٫۰) | جدول هدف |
|---|---|
| `profile` (+ province/city/schools/teachingGrades/teachingSubjects) | `users`, `teacher_profiles`, `schools`, `teacher_schools`, `teacher_subjects` |
| `classes[].students` | `classes`, `students`, `class_enrollments`, `teaching_assignments` |
| `attendance` (پنج وضعیت PRD) | `attendance` |
| `grades` (توصیفی/مستمر/پایانی) | `assessments`, `grades`, `rubrics` |
| `homework` + تحویل | `assignments`, `submissions` |
| `lessonPlans` | `lesson_plans`, `lesson_activities` |
| `questions`, `teacherExams` | `questions`, `question_options`, `exams`, `exam_questions`, `exam_results` |
| خروجی دستیار | `ai_conversations`, `ai_messages`, `ai_outputs`, `ai_jobs` |
| کاتالوگ کتابخانه | `resource_library`, `resource_tags`, `files`, `folders` |
| `sms`, `meetings` | `communication_templates`, `communication_drafts`, `parent_contact_notes`, `meetings` |
| `events`, `plans` | `events`, `tasks`, `reminders`, `notifications` |
| `portfolio` | `portfolio_items`, `qualifications`, `work_experiences`, `certificates`, `publications`, `professional_profiles` |
| پشتیبان/رضایت/دسترسی | `backup_records`, `consents`, `audit_logs`, `user_sessions` |

قاعدهٔ عمومی همهٔ جدول‌ها: `id` (UUID)، `teacher_id`، `created_at`، `updated_at`.
حذف حساب = حذف `cascade` همهٔ دادهٔ همان معلم + فایل‌های Object Storage او.

## ترتیب ساخت بک‌اند
1. `auth` (موبایل/OTP) + پروفایل معلم + مدارس/پایه/درس.
2. کلاس و دانش‌آموز + حضور (پنج وضعیت) + نمرات/تکالیف + همگام‌سازی آفلاین.
3. `ai-gateway` (همان قرارداد کلاینت) + طرح درس/آزمون + تصحیح عینی.
4. فایل و بایگانی + OCR + کتابخانه.
5. گزارش‌ها (PDF/Excel)، اعلان Push، حسابرسی و حذف حساب.

معلم‌یار — دستیار هوشمند معلمان ایران
طراحی و توسعه: مهدی همتی علمدارلو · © تمامی حقوق محفوظ است.
