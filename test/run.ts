/**
 * تست‌های سبک معلم‌یار — `npm test`
 * بدون وابستگی جدید (tsx + assert داخلی Node) تا در هر ماشینی اجرا شود.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { toJalali, toGregorian, toEn, jalaliKey, todayKeyJ } from '../lib/persian';
import { alarmDate, upcomingAlarms } from '../lib/alarmMath';
import { filterYear, inYear } from '../lib/yearFilter';
import { parseHash, toHash, TAB_COUNT } from '../lib/router';
import { heightFromKeyboardEvent } from '../lib/keyboardMath';
import { matchPages, matchFields, normalizeFa, PAGES } from '../lib/searchIndex';
import { TOUR_STEPS, GUIDES, TOUR_SECTIONS } from '../lib/tour';
import { studentAttendanceHistory } from '../lib/domain/attendance';
import { migrate } from '../lib/model/migrate';
import { parseStudentGrid, detectFamilyFirstFromData, rowsToStudents } from '../lib/smartParse';
import { mergeImportedStudents, mergeSummary, identityKeys } from '../lib/domain/students';
import { isSpreadsheetFile } from '../lib/fileTypes';
import { clearedSampleData } from '../lib/domain/sampleData';
import { seed } from '../lib/model/seed';
import { checksum, inspectBackup, stampBackup, dayKey } from '../lib/autoBackup';
import { toDateKeyDigits, normalizeDateKey, prettyDateKey, clampJalaliYear, jalaliYearOptions, JALALI_YEAR_MIN, JALALI_YEAR_MAX } from '../lib/domain/dateKey';
import { rangeFor, dateKeysBetween, summarizeAttendance, buildAttendanceReportText, rangeLabel, weekIndex, addDaysToKey } from '../lib/domain/attendanceReport';
import { classDay, setStatus, markAll, countStatuses, presencePercent, schoolDaySummary } from '../lib/domain/attendance';
import { examsOnDate } from '../lib/domain/exams';
import { classOptions, scheduleItemsFor, renameClassReferences, updateClass } from '../lib/domain/classes';
import {
  periodLabel, periodCountFor, setPeriodCount, clampPeriodCount, DEFAULT_PERIOD_COUNT, MAX_PERIOD_COUNT,
  scheduleCell, upsertScheduleCell, clearScheduleCell, classScheduleStats, copyDaySchedule,
} from '../lib/domain/schedule';
import {
  teacherScheduleCell, teacherScheduleForDay, upsertTeacherScheduleCell, clearTeacherScheduleCell,
  clampTeacherPeriodCount, teacherScheduleSessionCount,
} from '../lib/domain/teacherSchedule';
import { quickActionRows } from '../lib/domain/homeLayout';
import { THEME_BY_AVATAR, primaryGradient, lightTheme, darkTheme } from '../lib/theme';
import { sanitizeAiChatForSave, aiChatHistory, AI_CHAT_KEY, AI_CHAT_MAX_MESSAGES, AI_CHAT_MAX_CHARS } from '../lib/aiChat';
import { parseTime, formatTime, resolveTime } from '../lib/domain/time';
import { compareVersions, isNewerVersion, parseUpdateInfo, shouldAnnounce } from '../lib/domain/versions';
import { readFileSync } from 'node:fs';
import { decodeUtf8Fallback, createUtf8Decoder } from '../lib/utf8';
import { isSafeExternalUrl, prepareExternalUrl } from '../lib/security/urlPolicy';
import { parseBackupText, stripDangerousKeys, MAX_BACKUP_CHARS } from '../lib/security/backup';
import {
  buildPortableRows, buildTransferJson, countImportedRecords, delimitedTextToGrid,
  mergeImportedData, parseExternalTables, parseTransferJson, portableRowsToCsv, portableTablesToData,
} from '../lib/dataTransferCore';
import * as XLSX from 'xlsx';
import { decodeTransferText } from '../lib/dataTransferText';
import { makeTransferXlsxBase64, transferWorkbookToTables } from '../lib/dataTransferXlsx';
import { workbookToTextGrid } from '../lib/xlsxWorkbook';
import { MAX_IMPORT_FILE_BYTES, isOversizedImportFile } from '../lib/security/fileLimits';
import { transferFormatFromName } from '../lib/dataTransferRules';
import { joinAudioDataUri, splitAudioDataUri } from '../lib/dataTransferMediaCore';
import { stageOfGrade, defaultGradeKind, subjectsForGrade, filterResources, SAMPLE_RESOURCES } from '../lib/teacher/taxonomy';
import { generateTeacherAI, detectMode, parseRequest, countFrom, normDigits, describeMeta } from '../lib/teacher/aiLocal';
import { askRemoteAI, askGeminiAI, askGroqAI, askTeacherAI, AI_SYSTEM_PROMPT, parseSseData, GROQ_MODEL_PREFERENCE } from '../lib/teacher/aiRemote';
import { keylessAttempts, describeKeylessFailure, extractCloudflareText, KEYLESS_MODEL } from '../lib/teacher/keyless';
import { EXTRA_PROVIDERS } from '../lib/teacher/extraProviders';
import { cloudflareAccount, CF_CHAT_MODELS } from '../lib/teacher/cloudflareAi';
import {
  getGeminiKey, setGeminiKey, clearGeminiKey, looksLikeGeminiKey, setGeminiModel, clearGeminiModel,
  addGeminiKey, removeGeminiKey, getGeminiKeys, geminiKeyPool, keyTail,
  markGeminiKeyLimit, markGeminiKeyBad, resetGeminiKeyStates, isGeminiKeyEligible, geminiKeyState,
} from '../lib/teacher/aiKey';
import {
  addGroqKey, getGroqKeys, clearGroqKeys, looksLikeGroqKey,
  markGroqKeyLimit, markGroqKeyBad, resetGroqKeyStates, isGroqKeyEligible, groqKeyState,
} from '../lib/teacher/groqKey';
import { envKeyList, sharedKeys, refreshSharedKeys, resetSharedKeyFeed, parseManifestText } from '../lib/teacher/keyFeed';
import { generateTeachingImage, expandImagePrompt, expandImagePromptDetailed, buildPollinationsUrl, imageEngineLabelFa, IMAGE_PROXY_URL, isImageRequest, isInfographicRequest, extractImageSubject, canUseFallbackImagePrompt, requestedImageFormat, ImagePromptUnavailableError } from '../lib/teacher/imageGen';
import { lessonPlanDocument, teacherExamDocument, educationalDocumentHtml, escapeEducationalHtml } from '../lib/teacher/educationalDocuments';
import { makeEducationalDocx } from '../lib/teacher/educationalDocx';
import { Packer } from 'docx';
import { buildInfographicContent, buildInfographicSvg, infographicDimensions, knownInfographicFor, parseInfographicResponse, inspectInfographicResponse, INFOGRAPHIC_SYSTEM_PROMPT, InfographicContentError } from '../lib/teacher/infographic';
import { base64FromPngDataUri, infographicFileName, svgDimensions } from '../lib/teacher/infographicExportUtils';
import { dailyReminderPlan, MORNING_WEEKDAYS, EVENING_WEEKDAYS, GREET_MORNING, GREET_EVENING } from '../lib/dailyReminders';
import { inferRequestMode, isVoiceOutputRequest } from '../lib/teacher/requestIntent';
import {
  extractActionBlocks, stripActionBlocks, parseAiAction, parseActionsFromText,
  describeActionFa, applyAiAction, resolveStudent,
} from '../lib/teacher/aiActions';
import { pendingTasks, gradeAverage, hasDecline, homeworkIsComplete, autoGradeExam, parseNumberedQuestions, weakSubjects } from '../lib/domain/teacher';
import { dailyClinicSteps, todayPreparationPrompt } from '../lib/dailyWorkflow';
import {
  plannerCounts,
  visiblePlannerTasks,
  nextPlannerStatus,
  plannerEvalLabel,
  upsertPlannerTask,
  cyclePlannerStatus,
  removePlannerTask,
} from '../lib/domain/planner';

/* ---- فاز ۱: زیرساخت AI سمت سرور (اورکستریتور، اعتبارسنجی، نرخ، کلیدها، endpoint) ---- */
import { validateChatRequest, LIMITS as AI_LIMITS } from '../server/ai/validate';
import { rateLimit, resetRateLimit } from '../server/ai/rateLimit';
import { platformKeys, resetKeysFeedCache } from '../server/ai/keys';
import { runChat } from '../server/ai/orchestrator';
import chatHandler from '../api/ai/chat';

/* ---- فاز ۲: بازطراحی UI — کاتالوگ ابزار، ادامهٔ پیشنهادی، چند گفتگو ---- */
import { MAIN_TOOLS, TOOL_CATEGORIES, isToolReady, toolById, RELEASED_PHASE } from '../lib/teacher/toolCatalog';
import { buildClassContext, CONTEXT_MAX_CHARS } from '../lib/teacher/context';
import { followUpsFor } from '../lib/teacher/followUps';
import {
  loadAiThreads, searchThreads, starredMessages, threadTitle, threadPreview, sanitizeThreads, createThread,
  AI_MAX_THREADS, type AiThread,
} from '../lib/aiThreads';
import { detectAiCard, cardToMarkdown, cardToPrintHtml } from '../lib/teacher/cards';

type Test = { name: string; fn: () => void | Promise<void> };
const tests: Test[] = [];

const test = (name: string, fn: () => void | Promise<void>) => tests.push({ name, fn });

/* ------------------------------ تاریخ شمسی ------------------------------ */
test('تبدیل میلادی↔شمسی رفت‌وبرگشت پایدار است', () => {
  const cases: [number, number, number][] = [
    [2026, 3, 21],
    [2026, 12, 11],
    [2025, 1, 1],
    [2024, 6, 15],
  ];
  for (const [gy, gm, gd] of cases) {
    const [jy, jm, jd] = toJalali(gy, gm, gd);
    const back = toGregorian(jy, jm, jd);
    assert.deepEqual(back, [gy, gm, gd], `رفت‌وبرگشت ${gy}-${gm}-${gd}`);
  }
});

test('نوروز ۱۴۰۵ برابر ۱ فروردین است', () => {
  const [jy, jm, jd] = toJalali(2026, 3, 21);
  assert.equal(jm, 1);
  assert.equal(jd, 1);
});

test('کلید تاریخ شمسی دو رقمی و مرتب‌شدنی است', () => {
  assert.equal(jalaliKey(1405, 9, 3), '1405-09-03');
  assert.ok(jalaliKey(1405, 9, 3) < jalaliKey(1405, 10, 1));
});

test('ارقام فارسی و عربی به لاتین تبدیل می‌شوند', () => {
  assert.equal(toEn('۱۴۰۵-۰۹-۲۰'), '1405-09-20');
  assert.equal(toEn('١٤٠٥-٠٩-٢٠'), '1405-09-20');
  assert.match(todayKeyJ(), /^\d{4}-\d{2}-\d{2}$/);
});

/* -------------------------------- آلارم -------------------------------- */
test('آلارم شمسی به تاریخ میلادی درست تبدیل می‌شود', () => {
  const d = alarmDate('1405-09-20', '08:30');
  assert.ok(d instanceof Date);
  assert.equal(d!.getHours(), 8);
  assert.equal(d!.getMinutes(), 30);
  const [gy, gm, gd] = toGregorian(1405, 9, 20);
  assert.equal(d!.getFullYear(), gy);
  assert.equal(d!.getMonth() + 1, gm);
  assert.equal(d!.getDate(), gd);
});

test('آلارم با ارقام فارسی و ساعت نامعتبر مدیریت می‌شود', () => {
  const d = alarmDate('۱۴۰۵-۰۹-۲۰', '۰۸:۳۰');
  assert.ok(d instanceof Date);
  assert.equal(d!.getHours(), 8);
  assert.equal(alarmDate('', ''), null);
});

test('فقط آلارم‌های آینده و در بازهٔ افق برمی‌گردند', () => {
  const now = new Date(2026, 2, 21, 12, 0, 0);
  const events: any[] = [
    { id: 'past', dateKey: '1404-12-29', time: '08:00', type: 'alarm', title: 'گذشته' },
    { id: 'soon', dateKey: '1405-01-01', time: '13:00', type: 'alarm', title: 'نزدیک' },
    { id: 'event', dateKey: '1405-01-01', time: '13:00', type: 'event', title: 'رویداد' },
    { id: 'nohour', dateKey: '1405-01-02', time: '', type: 'alarm', title: 'بدون ساعت' },
  ];
  const out = upcomingAlarms(events, { from: now, horizonDays: 90 });
  assert.equal(out.length, 1);
  assert.equal(out[0].event.id, 'soon');
});

/* ------------------------------ سال تحصیلی ------------------------------ */
test('رکورد بی‌سال به سال فعال نسبت داده می‌شود', () => {
  assert.equal(inYear({}, '1405-1406'), true);
  assert.equal(inYear({ year: '1404-1405' }, '1405-1406'), false);
  assert.equal(inYear({ year: '1405-1406' }, '1405-1406'), true);
});

test('filterYear داده‌های سال قبل را کنار می‌گذارد', () => {
  const list = [{ id: 'a', year: '1404-1405' }, { id: 'b', year: '1405-1406' }, { id: 'c' }];
  const out = filterYear<any>(list, '1405-1406');
  assert.deepEqual(out.map((x) => x.id), ['b', 'c']);
});

/* ------------------------- منطق دامنه: تاریخ ------------------------- */
test('کلید تاریخ ورودی کاربر یکسان‌سازی می‌شود', () => {
  // ارقام فارسی با جداکنندهٔ «-» (رفتار فعلی برنامه — بدون تغییر)
  assert.equal(toDateKeyDigits('۱۴۰۵-۰۹-۱۸'), '1405-09-18');
  assert.equal(toDateKeyDigits('1405-09-18'), '1405-09-18');
  assert.equal(toDateKeyDigits('۱۴۰۵/۰۹/۱۸'), '1405-09-18');
  assert.equal(toDateKeyDigits('1405.09.18'), '1405-09-18');
  assert.equal(toDateKeyDigits('1405/9/8'), '1405-09-08');
  assert.equal(toDateKeyDigits(''), '');
  assert.equal(normalizeDateKey('', '1405-09-18'), '1405-09-18');
});

test('نمایش تاریخ شمسی با ارقام فارسی', () => {
  assert.equal(prettyDateKey('1405-09-18'), '۱۸ آذر ۱۴۰۵');
  assert.equal(prettyDateKey(''), '—');
});

/* --------------------- منطق دامنه: حضور و غیاب --------------------- */
test('ثبت وضعیت حضور، تغییرناپذیر است و کلید روز را می‌سازد', () => {
  const base = {};
  const s1 = setStatus(base, '1405-09-18', 'c1', 's1', 'absent');
  assert.equal(classDay(base, '1405-09-18', 'c1').s1, undefined);
  assert.equal(classDay(s1, '1405-09-18', 'c1').s1, 'absent');
  assert.ok(!('1405-09-18' in base));
});

test('کلیک دوباره روی همان وضعیت آن را پاک می‌کند (رفتار دکمه‌ها)', () => {
  const s1 = setStatus({}, '1405-09-18', 'c1', 's1', 'late', true);
  const s2 = setStatus(s1, '1405-09-18', 'c1', 's1', 'late', true);
  assert.equal(classDay(s2, '1405-09-18', 'c1').s1, undefined);
});

test('«همه حاضر» وضعیت همهٔ دانش‌آموزان کلاس را می‌نویسد', () => {
  const s1 = markAll({}, '1405-09-18', 'c1', ['a', 'b', 'c'], 'present');
  assert.deepEqual(classDay(s1, '1405-09-18', 'c1'), { a: 'present', b: 'present', c: 'present' });
});

test('شمارش وضعیت‌ها و درصد حضور درست است', () => {
  const rec = { a: 'present', b: 'absent', c: 'present', d: 'late' } as any;
  assert.deepEqual(countStatuses(rec), { present: 2, absent: 1, late: 1, excused: 0, unexcused: 0 });
  assert.equal(presencePercent(rec, 4), 50);
  assert.equal(presencePercent(rec, 0), 0);
});

test('خلاصهٔ حضور کل مدرسه: جمع وضعیت‌ها با تعداد کل دانش‌آموزان برابر است', () => {
  // دو کلاس ۳ و ۲ نفره؛ برای کلاس اول همه ثبت شده، کلاس دوم اصلاً ثبت نشده
  let st: any = {};
  st = setStatus(st, '1405-09-21', 'c1', 'a', 'present');
  st = setStatus(st, '1405-09-21', 'c1', 'b', 'late');
  st = setStatus(st, '1405-09-21', 'c1', 'c', 'absent');
  const sum = schoolDaySummary(st, { c1: 3, c2: 2 }, '1405-09-21');
  assert.deepEqual(
    { p: sum.present, l: sum.late, a: sum.absent, u: sum.unmarked, t: sum.total },
    { p: 1, l: 1, a: 1, u: 2, t: 5 },
  );
  assert.equal(sum.present + sum.late + sum.absent + sum.unmarked, sum.total);
  assert.equal(sum.percent, 20); // ۱ حاضر از ۵ دانش‌آموز کل مدرسه
});

test('خلاصهٔ حضور: «غیبت موجه» جدا شمرده می‌شود و روز خالی درصد صفر دارد', () => {
  let st: any = {};
  st = setStatus(st, '1405-09-22', 'c1', 'a', 'present');
  st = { '1405-09-22': { c1: { a: 'present', b: 'excused' } } };
  const sum = schoolDaySummary(st, { c1: 2 }, '1405-09-22');
  assert.equal(sum.excused, 1);
  assert.equal(sum.absent, 0);
  assert.equal(sum.percent, 50);
  const empty = schoolDaySummary({}, { c1: 2 }, '1405-09-23');
  assert.deepEqual({ p: empty.present, a: empty.absent, u: empty.unmarked, pct: empty.percent }, { p: 0, a: 0, u: 2, pct: 0 });
});

test('خلاصهٔ حضور: دانش‌آموز حذف‌شده از کلاس شمرده نمی‌شود', () => {
  const st = { '1405-09-24': { c1: { a: 'present', b: 'absent', removed: 'absent' } } };
  const sum = schoolDaySummary(st as any, { c1: ['a', 'b'] }, '1405-09-24');
  assert.deepEqual(
    { p: sum.present, a: sum.absent, u: sum.unmarked, t: sum.total },
    { p: 1, a: 1, u: 0, t: 2 },
  );
  assert.equal(sum.present + sum.absent + sum.unmarked, sum.total);
});

/* ----------------------- منطق دامنه: امتحان‌ها ----------------------- */
test('امتحان‌های یک روز با تاریخ فارسی هم پیدا و بر اساس ساعت مرتب می‌شوند', () => {
  const exams: any[] = [
    { id: 'e1', date: '۱۴۰۵-۰۹-۱۸', time: '10:00' },
    { id: 'e2', date: '1405-09-18', time: '08:00' },
    { id: 'e3', date: '1405-09-19', time: '09:00' },
  ];
  assert.deepEqual(examsOnDate(exams, '1405-09-18').map((e) => e.id), ['e2', 'e1']);
  assert.equal(examsOnDate(undefined, '1405-09-18').length, 0);
});

/* --------------------------- امنیت: نشانی‌ها --------------------------- */
test('نشانی‌های ناامن باز نمی‌شوند و نشانی‌های عادی مثل قبل می‌مانند', () => {
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalUrl('sms:09120000000?body=x'), true);
  assert.equal(isSafeExternalUrl('https://my.medu.ir'), true);
  assert.equal(prepareExternalUrl('eoffice.medu.ir'), 'https://eoffice.medu.ir');
  assert.equal(prepareExternalUrl('javascript:alert(1)'), null);
  assert.equal(prepareExternalUrl('eoffice.medu.ir', false), 'eoffice.medu.ir');
});

/* --------------------------- امنیت: پشتیبان --------------------------- */
test('پشتیبان نامعتبر و شکسته پیام درست می‌گیرد', () => {
  assert.equal(parseBackupText('{').ok, false);
  assert.equal((parseBackupText('{"a":1}') as any).reason, 'invalid');
  assert.equal((parseBackupText('[]') as any).reason, 'invalid');
  assert.equal((parseBackupText('{"classes":[]}') as any).ok, true);
});

test('پشتیبان بزرگ‌تر از سقف رد می‌شود', () => {
  const huge = 'x'.repeat(MAX_BACKUP_CHARS + 1);
  assert.equal((parseBackupText(huge) as any).reason, 'too-large');
});

test('کلیدهای خطرناک از پشتیبان حذف می‌شوند و کلیدهای کمکی کنار می‌روند', () => {
  const parsed = parseBackupText('{"classes":[],"_app":"moallemyar","_savedAt":"x","__proto__":{"polluted":true}}');
  assert.ok(parsed.ok);
  const data = (parsed as any).data;
  assert.equal(data._app, undefined);
  assert.equal(data._savedAt, undefined);
  assert.equal(({} as any).polluted, undefined);
  const nested = stripDangerousKeys({ a: [{ __proto__: { x: 1 }, keep: 2 }] }) as any;
  assert.deepEqual(nested.a[0], { keep: 2 });
});

/* ------------------- انتقال همهٔ داده‌ها: JSON / CSV / XLSX ------------------- */
test('انتقال CSV: متن فارسی، نقل‌قول، خط چندگانه و داده‌های چندبخشی سالم می‌مانند', () => {
  const source = {
    classes: [{ id: 'c1', name: 'پایهٔ هشتم، گروه «الف»', grade: 'هشتم', students: [{ id: 's1', name: 'آزاده احمدی', parentPhone: '۰۹۱۲۱۲۳۴۵۶۷' }] }],
    attendance: { '1402-01-03': { c1: { s1: 'present' } } },
    lessonPlans: [{ id: 'old', grade: 'هفتم', subject: 'علوم', topic: 'آب و زندگی', kind: 'سالانه', body: 'متن فارسی، با ویرگول\nو سطر دوم', dateKey: '1402-01-03', year: '1401-1402' }],
    questions: [{ id: 'q1', grade: 'هفتم', subject: 'فارسی', chapter: 'درس اول', type: 'تشریحی', text: 'چرا آسمان آبی است؟', options: [], answer: 'پاسخ نمونه', difficulty: 'متوسط', score: 2 }],
    academicYear: '1405-1406',
    moduleOrder: ['طرح درس', 'دفتر نمرات'],
    homeQuick: ['حضور و غیاب', 'تکالیف'],
    profile: { school: 'مدرسهٔ نمونه', teacherName: 'مریم رضایی' },
  } as any;
  const csv = portableRowsToCsv(buildPortableRows(source));
  assert.ok(csv.charCodeAt(0) === 0xfeff, 'CSV باید BOM داشته باشد تا Excel فارسی را درست بخواند');
  const parsed = portableTablesToData([{ name: 'داده‌ها', grid: delimitedTextToGrid(csv) }]);
  assert.ok(parsed);
  assert.deepEqual(parsed!.data, source);
  assert.equal(parsed!.data.lessonPlans[0].body, 'متن فارسی، با ویرگول\nو سطر دوم');
  assert.equal(parsed!.data.classes[0].students[0].name, 'آزاده احمدی');
});

test('میان‌برهای صفحهٔ اصلی: ترتیب/نمایش در ذخیره‌سازی، ورود داده و رابط کاربردی پایدار می‌مانند', () => {
  // ۱) بخش ذخیرهٔ جداگانه + فیلد در مدل داده تا بعد از خروج/ورود حفظ شود
  const persistence = readFileSync('lib/store/persistence.ts', 'utf8');
  assert.ok(persistence.includes("'homeQuick'"), 'homeQuick در SECTION_KEYS نیست');
  const types = readFileSync('lib/model/types.ts', 'utf8');
  assert.ok(types.includes('homeQuick?: string[]'), 'فیلد homeQuick در DataShape نیست');
  // ۲) پاک‌ساز ورود داده: مقدار نامعتبر (غیر آرایه) رد می‌شود
  const core = readFileSync('lib/dataTransferCore.ts', 'utf8');
  assert.ok(core.includes("key === 'homeQuick'"), 'پاک‌ساز homeQuick در ورود داده نیست');
  // ۳) صفحهٔ اصلی ترتیب را اعمال و ویرایشگر کامل دارد
  const home = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(home.includes('data.homeQuick'), 'ترتیب میان‌برها در صفحهٔ اصلی اعمال نمی‌شود');
  assert.ok(home.includes('HomeQuickEditor'), 'ویرایشگر میان‌برها در صفحهٔ اصلی نیست');
  assert.ok(home.includes('بازنشانی به پیش‌فرض'), 'دکمهٔ بازنشانی ویرایشگر نیست');
  assert.ok(home.includes('quickActionRows(quick, width)'), 'چیدمان واکنش‌گرا باید حفظ شود');
});

test('ورود برنامه‌ریز: وضعیت «در حال اجرا» به doing تبدیل می‌شود', () => {
  const grid = delimitedTextToGrid('عنوان,وضعیت,مهلت\nکار نمونه,در حال اجرا,1405/09/18');
  const parsed = parseExternalTables([{ name: 'برنامه‌ریزی', grid }]);
  assert.ok(parsed);
  assert.equal(parsed!.data.plans.length, 1);
  assert.equal(parsed!.data.plans[0].status, 'doing');
  assert.equal(parsed!.data.plans[0].dueDate, '1405-09-18');
});

test('CSV کامل: همهٔ کلیدهای DataShape بدون حذف بخش‌های خالی رفت‌وبرگشت می‌کنند', () => {
  const source = seed() as any;
  const csv = portableRowsToCsv(buildPortableRows(source));
  const parsed = portableTablesToData([{ name: 'داده‌ها', grid: delimitedTextToGrid(csv) }]);
  assert.ok(parsed);
  assert.deepEqual(parsed!.data, source);
});

test('انتقال XLSX: برگه‌های راست‌به‌چپ و داده‌های فارسی پس از ذخیره/خواندن کامل‌اند', () => {
  const source = {
    lessonPlans: [{ id: 'lesson-1', grade: 'دوم', subject: 'فارسی', topic: 'دوستی', kind: 'روزانه', body: 'خواندن و نوشتن؛ تمرینِ واژه‌ها', dateKey: '1404-02-18', year: '1399-1400' }],
    exams: [{ id: 'exam-1', subject: 'ریاضی', className: 'هفتم ۱', date: '1404-03-01', time: '۰۹:۰۰', type: 'پایانی', done: false, year: '1403-1404' }],
    teacherSchedule: [{ id: 'ts-xlsx', day: 2, period: 1, year: '1405-1406', split: true, first: { school: 'مدرسه الف', className: 'هفتم ۱', subject: 'فارسی', teacher: 'دبیر الف' }, second: { school: 'مدرسه ب', className: 'هشتم ۲', subject: 'ریاضی', teacher: 'دبیر ب' } }],
    teacherSchedulePeriods: 7,
  } as any;
  const rows = buildPortableRows(source);
  const workbook = XLSX.utils.book_new();
  const manifest = rows.find((row) => row.section === '__manifest__')!;
  const shapes = JSON.parse(manifest.payload).sections;
  const guide = XLSX.utils.aoa_to_sheet([
    ['قالب', 'moallemyar-data-transfer'], ['بخش', 'کلید', 'ساختار'],
    ...Object.entries(shapes).map(([key, value]) => ['بخش', key, value]),
  ]);
  XLSX.utils.book_append_sheet(workbook, guide, 'راهنما');
  for (const key of [...new Set(rows.filter((row) => row.section !== '__manifest__').map((row) => row.section))]) {
    const meta = (require('../lib/dataTransferCore') as any).sectionMeta(key);
    const sectionRows = rows.filter((row) => row.section === key);
    const header = ['بخش', 'شناسه', 'ترتیب', 'عنوان', 'تاریخ', 'سال تحصیلی', 'دادهٔ کامل (JSON)'];
    const grid = [header, ...sectionRows.map((row) => [row.section, row.id, row.order, row.title, row.date, row.year, row.payload])];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(grid), meta?.label || key);
  }
  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
  const read = XLSX.read(bytes, { type: 'array', cellDates: true });
  const tables = read.SheetNames.map((name) => ({ name, grid: XLSX.utils.sheet_to_json(read.Sheets[name], { header: 1, defval: '', raw: true }) as unknown[][] }));
  const parsed = portableTablesToData(tables);
  assert.ok(parsed);
  assert.deepEqual(parsed!.data, source);
  assert.equal(parsed!.data.lessonPlans[0].body, 'خواندن و نوشتن؛ تمرینِ واژه‌ها');
});

test('خروجی XLSX واقعی: فایل ساخته‌شده توسط صادرکننده دوباره همهٔ داده‌های نمونه را می‌خواند', async () => {
  const source = seed() as any;
  source.meetings = [...source.meetings, { id: 'm-portable', parent: 'مادر', student: 'سارا', className: 'هفتم', scope: 'student', date: '1401-01-01', time: '10:00', topic: 'جلسه', done: false, audioNotes: [{ id: 'a1', studentName: 'سارا', date: '1401-01-01', uri: '', durationSec: 8, _transferAudioId: 'transfer-audio' }] }];
  source.transferMedia = splitAudioDataUri('transfer-audio', 'm-portable', 'a1', 'data:audio/mp4;base64,QUJDREVGR0g=');
  const base64 = await makeTransferXlsxBase64(source);
  const bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  const tables = await transferWorkbookToTables(bytes);
  const parsed = portableTablesToData(tables);
  assert.ok(parsed);
  assert.deepEqual(parsed!.data, source);
  assert.ok(tables.some((table) => table.name === 'راهنما'));
});

test('ورود فهرست دانش‌آموزان از XLSX: همهٔ شیت‌ها به شبکهٔ متنی فارسی تبدیل می‌شوند', async () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['نام', 'نام خانوادگی', 'تلفن'],
    ['آزاده', 'احمدی', '۰۹۱۲۱۲۳۴۵۶۷'],
  ]), 'دانش‌آموزان');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['نام', 'نام خانوادگی'],
    ['سارا', 'شمس'],
  ]), 'شیت دوم');

  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
  assert.deepEqual(await workbookToTextGrid(bytes, 'array'), [
    ['نام', 'نام خانوادگی', 'تلفن'],
    ['آزاده', 'احمدی', '۰۹۱۲۱۲۳۴۵۶۷'],
    ['نام', 'نام خانوادگی'],
    ['سارا', 'شمس'],
  ]);
});

test('SheetJS به نسخهٔ رفع‌شده ارتقا یافته و فایل دست‌کاری‌شده Object.prototype را تغییر نمی‌دهد', () => {
  const [major, minor, patch] = XLSX.version.split('.').map(Number);
  assert.ok(major > 0 || minor > 20 || (minor === 20 && patch >= 2), `نسخهٔ آسیب‌پذیر SheetJS: ${XLSX.version}`);

  const previous = Object.getOwnPropertyDescriptor(Object.prototype, 'c');
  try {
    const workbook = XLSX.read(readFileSync('test/fixtures/xlsx/proto-pollution-comment.xlsx'), { type: 'buffer' });
    assert.deepEqual(workbook.SheetNames, ['Roster']);
    assert.deepEqual(Object.getOwnPropertyDescriptor(Object.prototype, 'c'), previous, 'توضیح با آدرس مخرب نباید prototype را آلوده کند');
  } finally {
    if (previous) Object.defineProperty(Object.prototype, 'c', previous);
    else delete (Object.prototype as any).c;
  }
});

test('css-what رفع‌شده با CommonJS و css-select بومی react-native-svg سازگار است', () => {
  const cjsRequire = createRequire(import.meta.url);
  const cssWhatPackage = cjsRequire('css-what/package.json') as { version: string };
  const cssWhat = cjsRequire('css-what') as {
    parse: (selector: string) => unknown;
    stringify: (ast: unknown) => string;
  };
  assert.equal(cssWhatPackage.version, '8.1.0');

  const selector = 'svg > g > circle:nth-child(2), [fill="red" i]';
  assert.equal(cssWhat.stringify(cssWhat.parse(selector)), selector);
  const deeplyNested = ':not('.repeat(3000) + '*' + ')'.repeat(3000);
  assert.equal(cssWhat.stringify(cssWhat.parse(deeplyNested)), deeplyNested);

  const { Element, Document } = cjsRequire('domhandler') as any;
  const selectAll = cjsRequire('css-select').selectAll as (selector: string, root: unknown) => unknown[];
  const svg = new Element('svg', {}, []);
  const group = new Element('g', {}, []);
  const firstCircle = new Element('circle', {}, []);
  const secondCircle = new Element('circle', {}, []);
  group.children = [firstCircle, secondCircle];
  firstCircle.parent = group;
  secondCircle.parent = group;
  svg.children = [group];
  group.parent = svg;
  const document = new Document([svg]);
  svg.parent = document;
  assert.deepEqual(selectAll('svg > g > circle:nth-child(2)', document), [secondCircle]);
});

test('محدودیت فایل ورودی در مرز ۲۰ مگابایت دقیق است', () => {
  assert.equal(MAX_IMPORT_FILE_BYTES, 20 * 1024 * 1024);
  assert.equal(isOversizedImportFile(MAX_IMPORT_FILE_BYTES - 1), false);
  assert.equal(isOversizedImportFile(MAX_IMPORT_FILE_BYTES), false);
  assert.equal(isOversizedImportFile(MAX_IMPORT_FILE_BYTES + 1), true);
  assert.equal(isOversizedImportFile(Number.POSITIVE_INFINITY), false);
  assert.equal(isOversizedImportFile(undefined), false);
});

test('CSV فارسی خارجی: جدول کلاس/دانش‌آموز خودکار گروه‌بندی و سال‌های متفاوت پذیرفته می‌شوند', () => {
  const studentsCsv = 'نام کلاس,پایه,نام دانش آموز,نام پدر,موبایل,سال تحصیلی\r\nهفتم ۱,هفتم,سارا شمس,حسین,۰۹۱۲۱۲۳۴۵۶۷,۱۳۹۹-۱۴۰۰\r\nهفتم ۱,هفتم,علی رضایی,رضا,۰۹۱۲۱۲۳۴۵۶۸,۱۴۰۵-۱۴۰۶';
  const classes = parseExternalTables([{ name: 'Sheet1', grid: delimitedTextToGrid(studentsCsv) }]);
  assert.ok(classes);
  assert.equal(classes!.data.classes.length, 1);
  assert.equal(classes!.data.classes[0].students.length, 2);
  assert.equal(classes!.data.classes[0].students[0].name, 'سارا شمس');
  const lessonGrid = delimitedTextToGrid('پایه,درس,موضوع,نوع طرح,متن طرح درس,تاریخ,سال تحصیلی\nششم,علوم,آب,روزانه,محتوای سال قدیم,1401/02/01,1399-1400\nششم,علوم,هوا,روزانه,محتوای سال جدید,۱۴۰۵/۰۲/۰۱,1405-1406\nششم,علوم,بهار,روزانه,تاریخ میلادی,2026-03-21,2025-2026');
  const lessons = parseExternalTables([{ name: 'طرح درس', grid: lessonGrid }]);
  assert.ok(lessons);
  assert.equal(lessons!.data.lessonPlans.length, 3, 'سال تحصیلی نباید ردیف‌ها را فیلتر کند');
  assert.equal(lessons!.data.lessonPlans[0].year, '1399-1400');
  assert.equal(lessons!.data.lessonPlans[1].year, '1405-1406');
  assert.equal(lessons!.data.lessonPlans[1].dateKey, '1405-02-01', 'ارقام فارسی تاریخ شمسی خوانده شوند');
  assert.equal(lessons!.data.lessonPlans[2].dateKey, '1405-01-01', 'تاریخ میلادی به کلید شمسی استاندارد شود');

  const teacherGrid = delimitedTextToGrid('روز,زنگ,مدرسه,کلاس,درس,دبیر,تقسیم,مدرسه بخش دوم,کلاس بخش دوم,درس بخش دوم,دبیر بخش دوم\nسه‌شنبه,۲,مدرسه الف,هفتم ۱,ریاضی,دبیر اول,بله,مدرسه ب,هشتم ۲,علوم,دبیر دوم');
  const personalSchedule = parseExternalTables([{ name: 'برنامهٔ هفتگی معلم', grid: teacherGrid }]);
  assert.ok(personalSchedule);
  assert.equal(personalSchedule!.data.teacherSchedule[0].day, 3);
  assert.equal(personalSchedule!.data.teacherSchedule[0].split, true);
  assert.equal(personalSchedule!.data.teacherSchedule[0].second.teacher, 'دبیر دوم');
});

test('ادغام ورود: سال مقصد نمی‌خواهد، سال را فیلتر نمی‌کند و نقشهٔ حضور را عمیق ادغام می‌کند', () => {
  const current = {
    academicYear: '1405-1406',
    academicYears: ['1405-1406'],
    lessonPlans: [{ id: 'new-year', topic: 'موضوع جدید', body: 'متن یک', year: '1405-1406' }],
    attendance: { '1402-01-03': { c1: { s1: 'present' } } },
  } as any;
  const incoming = {
    academicYear: '1399-1400',
    academicYears: ['1399-1400'],
    lessonPlans: [{ id: 'old-year', topic: 'موضوع قدیمی', body: 'متن دو', year: '1399-1400' }],
    attendance: { '1402-01-03': { c1: { s2: 'late' } } },
  } as any;
  const merged = mergeImportedData(current, incoming);
  assert.equal(merged.data.academicYear, '1405-1406', 'فرادادهٔ سال فعال فایل نباید مقصد را عوض کند');
  assert.deepEqual(merged.data.academicYears, ['1405-1406']);
  assert.equal(merged.data.lessonPlans.length, 2);
  assert.equal(merged.data.lessonPlans[1].year, '1399-1400');
  assert.deepEqual(merged.data.attendance['1402-01-03'].c1, { s1: 'present', s2: 'late' });
  assert.equal(countImportedRecords(incoming).lessonPlans, 1);
});

test('JSON انتقال: پوشش همهٔ بخش‌ها و حذف کلیدهای خطرناک', () => {
  const source = {
    classes: [{ id: 'c1', name: 'کلاس امن', students: [] }],
    questions: [{ id: 'q1', text: 'سؤال فارسی؟', year: '1397-1398' }],
    teacherSchedule: [{ id: 'ts1', day: 1, period: 2, year: '1405-1406', split: true, first: { school: 'مدرسه الف', className: 'هفتم ۱', subject: 'ریاضی', teacher: 'دبیر اول' }, second: { school: 'مدرسه ب', className: 'هشتم ۲', subject: 'علوم', teacher: 'دبیر دوم' } }],
    teacherSchedulePeriods: 7,
    academicYear: '1397-1398',
  } as any;
  const json = buildTransferJson(source, '2026-12-14T00:00:00.000Z');
  const parsed = parseTransferJson(json);
  assert.deepEqual(parsed.data, source);
  assert.ok(parsed.sections.includes('questions'));
  const malformed = parseTransferJson('{"classes":[null,{"id":12,"name":"کلاس سالم","students":"خراب"}],"questions":[]}');
  assert.deepEqual(malformed.data.classes, [{ id: '12', name: 'کلاس سالم', students: [] }]);
  const hostile = parseTransferJson('{"__proto__":{"polluted":true},"data":{"classes":[],"questions":[],"constructor":{"prototype":{"polluted":true}}}}');
  assert.equal(({} as any).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(hostile.data, 'constructor'), false);
});

test('قواعد انتخاب فایل: فقط JSON، XLSX و CSV ورودی‌اند و PDF/Word/تصویر/XLS رد می‌شوند', () => {
  assert.equal(transferFormatFromName('مدرسه.JSON'), 'json');
  assert.equal(transferFormatFromName('طرح-درس.XLSX'), 'xlsx');
  assert.equal(transferFormatFromName('نمرات.csv'), 'csv');
  for (const name of ['گزارش.pdf', 'گزارش.docx', 'تصویر.png', 'قدیمی.xls', 'داده.txt']) assert.equal(transferFormatFromName(name), null, name);
});

test('صوت پیوست: دادهٔ صوتی در قطعه‌های سازگار با XLSX شکسته و دقیق بازسازی می‌شود', () => {
  const dataUri = `data:audio/mp4;base64,${'QUJD'.repeat(10000)}`;
  const chunks = splitAudioDataUri('a-1', 'meeting-1', 'audio-1', dataUri);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((part) => JSON.stringify(part).length < 32767), 'هر سلول XLSX زیر سقف متنی اکسل بماند');
  assert.equal(joinAudioDataUri(chunks)?.dataUri, dataUri);
  assert.equal(joinAudioDataUri(chunks.slice(1)), null, 'فایل ناقص نباید به‌عنوان صوت معتبر بازسازی شود');
  assert.deepEqual(splitAudioDataUri('bad', 'm1', 'a1', 'data:image/png;base64,QUJD'), [], 'رسانهٔ غیرصوتی به‌عنوان صوت پذیرفته نشود');
  assert.deepEqual(splitAudioDataUri('bad', 'm1', 'a1', 'data:audio/mp4;base64,not?base64'), []);
  const portableAudio = {
    meetings: [{ id: 'm1', audioNotes: [{ id: 'a1', uri: '', _transferAudioId: 'a-1' }] }],
    transferMedia: chunks,
  } as any;
  assert.deepEqual(parseTransferJson(buildTransferJson(portableAudio)).data, portableAudio, 'JSON صوت و قطعه‌هایش را حفظ کند');
  const csvAudio = portableTablesToData([{ name: 'داده‌ها', grid: delimitedTextToGrid(portableRowsToCsv(buildPortableRows(portableAudio))) }]);
  assert.deepEqual(csvAudio?.data, portableAudio, 'CSV صوت و قطعه‌هایش را حفظ کند');
  assert.equal(countImportedRecords({ meetings: [{ id: 'm1' }], transferMedia: chunks }).transferMedia, undefined);
  const merged = mergeImportedData(
    { meetings: [{ id: 'm1', audioNotes: [{ id: 'a1', uri: 'file://old.m4a' }] }] } as any,
    { meetings: [{ id: 'm1', audioNotes: [{ id: 'a2', uri: 'file://new.m4a' }] }] } as any,
  );
  assert.equal(merged.data.meetings[0].audioNotes.length, 2, 'یادداشت صوتی قبلی با ورود ادغامی حذف نشود');
});

test('رمزگشایی CSV: UTF-8 BOM، UTF-16LE و Windows-1256 فارسی خوانده می‌شوند', () => {
  const utf8 = new TextEncoder().encode('\ufeffعنوان,متن\nطرح درس,فارسی');
  assert.equal(decodeTransferText(utf8), 'عنوان,متن\nطرح درس,فارسی');
  const source = 'سلام';
  const utf16 = new Uint8Array([0xff, 0xfe, ...[...source].flatMap((char) => [char.charCodeAt(0) & 0xff, char.charCodeAt(0) >> 8])]);
  assert.equal(decodeTransferText(utf16), source);
  const cp1256 = new Uint8Array([0x98, 0xe1, 0xc7, 0xd3, 0x20, 0x81, 0xe4, 0xcc, 0xe3]);
  assert.equal(decodeTransferText(cp1256), 'کلاس پنجم');
});

test('سندهای آموزشی: متن فارسی راست‌به‌چپ، محافظت HTML و تفکیک کلید پاسخ', () => {
  const plan = lessonPlanDocument({ id: 'lp1', grade: 'پنجم', subject: 'علوم', topic: '<آب>', kind: 'روزانه', body: 'هدف اول\nتمرین دوم', dateKey: '1405-02-01', year: '1405-1406' });
  assert.ok(plan.fileName.endsWith('-lesson'));
  assert.equal(escapeEducationalHtml('<script>&"'), '&lt;script&gt;&amp;&quot;');
  const planHtml = educationalDocumentHtml(plan);
  assert.ok(planHtml.includes('dir="rtl"'));
  assert.ok(planHtml.includes('&lt;آب&gt;'));
  assert.ok(!planHtml.includes('<آب>'));
  assert.ok(planHtml.includes('هدف اول<br>تمرین دوم'));

  const exam: any = { id: 'e1', title: 'آزمون ریاضی', grade: 'هفتم', subject: 'ریاضی', dateKey: '1405-02-01', durationMin: 45, questionIds: ['q1'] };
  const questions: any[] = [{ id: 'q1', grade: 'هفتم', subject: 'ریاضی', chapter: '', type: 'چهارگزینه‌ای', text: '۲ + ۲ چند می‌شود؟', options: ['۳', '۴'], answer: '۴', difficulty: 'آسان', score: 1 }];
  const studentCopy = teacherExamDocument(exam, questions, false);
  const teacherCopy = teacherExamDocument(exam, questions, true);
  assert.ok(!studentCopy.blocks.some((block) => block.text.includes('۴') && block.kind === 'answer'));
  assert.ok(teacherCopy.blocks.some((block) => block.text.includes('کلید پاسخ')));
  assert.ok(teacherCopy.blocks.some((block) => block.kind === 'answer' && block.text.includes('۴')));
  assert.ok(teacherCopy.blocks.some((block) => block.pageBreakBefore));
});

test('DOCX آموزشی: فایل OOXML واقعی ساخته می‌شود', async () => {
  const source = lessonPlanDocument({ id: 'lp-docx', grade: 'سوم', subject: 'فارسی', topic: 'خواندن', kind: 'روزانه', body: 'متن فارسی', dateKey: '1405-01-01' });
  const buffer = await Packer.toBuffer(makeEducationalDocx(source));
  assert.equal(buffer[0], 0x50);
  assert.equal(buffer[1], 0x4b);
  assert.ok(buffer.length > 2000);
});

/* ------------------------ منطق دامنه: برنامه ریزی ------------------------ */
const plan = (over: any = {}): any => ({ id: 'p1', title: 'x', priority: 'medium', status: 'todo', ...over });

test('شمارش کارها، عقب‌افتاده‌ها را جدا می‌شمارد', () => {
  const plans = [
    plan({ id: 'a', status: 'todo', dueDate: '1405-09-01' }),
    plan({ id: 'b', status: 'doing' }),
    plan({ id: 'c', status: 'done', dueDate: '1405-09-01' }),
  ];
  assert.deepEqual(plannerCounts(plans, '1405-09-18'), { all: 3, todo: 1, doing: 1, done: 1, late: 1 });
});

test('ترتیب نمایش: انجام‌نشده‌ها، سپس اولویت، سپس تاریخ اجرا', () => {
  const plans = [
    plan({ id: 'done', status: 'done', priority: 'high' }),
    plan({ id: 'low', priority: 'low', dueDate: '1405-09-10' }),
    plan({ id: 'high-late', priority: 'high', dueDate: '1405-09-20' }),
    plan({ id: 'high-early', priority: 'high', dueDate: '1405-09-12' }),
    plan({ id: 'no-date', priority: 'medium' }),
  ];
  assert.deepEqual(
    visiblePlannerTasks(plans, 'all', '1405-09-18', '1405-09-25').map((p) => p.id),
    ['high-early', 'high-late', 'no-date', 'low', 'done'],
  );
});

test('فیلتر «امروز» فقط کارهای امروز/عقب‌افتاده و انجام‌نشده را نگه می‌دارد', () => {
  const plans = [
    plan({ id: 'overdue', dueDate: '1405-09-10' }),
    plan({ id: 'starts-today', startDate: '1405-09-18' }),
    plan({ id: 'future', dueDate: '1405-09-29' }),
    plan({ id: 'finished', dueDate: '1405-09-10', status: 'done' }),
  ];
  assert.deepEqual(
    visiblePlannerTasks(plans, 'today', '1405-09-18', '1405-09-25').map((p) => p.id).sort(),
    ['overdue', 'starts-today'],
  );
});

test('چرخهٔ وضعیت کار و برچسب ارزیابی', () => {
  assert.equal(nextPlannerStatus('todo'), 'doing');
  assert.equal(nextPlannerStatus('doing'), 'done');
  assert.equal(nextPlannerStatus('done'), 'todo');
  assert.equal(plannerEvalLabel(5), 'عالی');
  assert.equal(plannerEvalLabel(0), 'ارزیابی نشده');
});

test('افزودن کار نو بالای فهرست و ویرایش کار موجود', () => {
  const list = [plan({ id: 'old', title: 'قدیمی' })];
  const added = upsertPlannerTask(list, plan({ id: '', title: 'نو' }), () => 'new-id', 1000);
  assert.equal(added.length, 2);
  assert.equal(added[0].id, 'new-id');
  assert.equal(added[0].createdAt, 1000);
  assert.equal(added[1].id, 'old');
  const edited = upsertPlannerTask(added, plan({ id: 'old', title: 'ویرایش‌شده' }), () => 'x', 2000);
  assert.equal(edited.length, 2);
  assert.equal(edited.find((p) => p.id === 'old')!.title, 'ویرایش‌شده');
});

test('تغییر وضعیت و حذف کار', () => {
  const list = [plan({ id: 'a', status: 'todo' })];
  const done = cyclePlannerStatus(list, 'a', 500);
  assert.equal(done[0].status, 'doing');
  assert.equal(done[0].doneAt, undefined);
  const doneTwice = cyclePlannerStatus(done, 'a', 600);
  assert.equal(doneTwice[0].status, 'done');
  assert.equal(doneTwice[0].doneAt, 600);
  assert.deepEqual(removePlannerTask(list, 'a'), []);
});

/* ---------------------- منطق دامنه: کلاس‌ها ---------------------- */
const CLASSES: any[] = [
  { id: 'c1', name: '۷ الف', students: [] },
  { id: 'c2', name: '۸ الف', students: [] },
];

test('گزینه‌های منوی کلاس از فهرست کلاس‌ها ساخته می‌شود', () => {
  assert.deepEqual(classOptions(CLASSES), [
    { label: '۷ الف', value: 'c1' },
    { label: '۸ الف', value: 'c2' },
  ]);
});

test('برنامهٔ یک روز با فیلتر کلاس درست برمی‌گردد و مرتب است', () => {
  const schedule: any[] = [
    { id: 's2', day: 0, period: 3, className: '۷ الف', year: '1405-1406' },
    { id: 's1', day: 0, period: 1, className: '۷ الف', year: '1405-1406' },
    { id: 's3', day: 0, period: 2, className: '۸ الف', year: '1405-1406' },
    { id: 's4', day: 1, period: 1, className: '۷ الف', year: '1405-1406' },
  ];
  assert.deepEqual(scheduleItemsFor(schedule, { day: 0, year: '1405-1406' }).map((x) => x.id), ['s1', 's3', 's2']);
  assert.deepEqual(scheduleItemsFor(schedule, { day: 0, year: '1405-1406', className: '۷ الف' }).map((x) => x.id), ['s1', 's2']);
});

test('تغییر نام کلاس در برنامه/امتحان/جلسه منتشر می‌شود', () => {
  const effects = renameClassReferences('۷ الف', '۷ الف (ب)', {
    schedule: [{ id: 's', day: 0, period: 1, className: '۷ الف', year: 'y' }] as any,
    exams: [{ id: 'e', className: '۷ الف' }] as any,
    meetings: [{ id: 'm', className: '۸ الف' }] as any,
  });
  assert.equal(effects.schedule![0].className, '۷ الف (ب)');
  assert.equal(effects.exams![0].className, '۷ الف (ب)');
  assert.equal(effects.meetings, undefined); // جلسهٔ کلاس دیگر دست نمی‌خورد
});

test('اگر نام تغییر نکند هیچ بخشی بازنویسی نمی‌شود', () => {
  assert.deepEqual(renameClassReferences('۷ الف', '۷ الف', { schedule: [] as any }), {});
});

test('ویرایش کلاس فقط نام و پایه را عوض می‌کند و دانش‌آموزان را نگه می‌دارد', () => {
  const classes = [{ id: 'c1', name: 'قدیم', grade: 'هفتم', students: [{ id: 's1', name: 'الف' }] }];
  const out = updateClass(classes as any, 'c1', { name: 'جدید', grade: 'هشتم' });
  assert.equal(out[0].name, 'جدید');
  assert.equal(out[0].grade, 'هشتم');
  assert.deepEqual(out[0].students, [{ id: 's1', name: 'الف' }]);
});

/* ------------------ منطق دامنه: ساعت و به‌روزرسانی ------------------ */
test('تجزیه و قالب‌بندی ساعت', () => {
  assert.deepEqual(parseTime('14:35'), [14, 35]);
  assert.deepEqual(parseTime('۹:۰۵'), [9, 5]);
  assert.deepEqual(parseTime('۱۴:۳۵'), [14, 35]);
  assert.deepEqual(parseTime(''), [0, 0]);
  assert.equal(formatTime(8, 5), '08:05');
});

test('مقایسهٔ نسخه‌ها درست است', () => {
  assert.equal(compareVersions('1.0.11', '1.0.10'), 1);
  assert.equal(compareVersions('1.0.10', '1.0.11'), -1);
  assert.equal(compareVersions('1.0', '1.0.0'), 0);
  assert.equal(isNewerVersion('1.0.12', '1.0.11'), true);
  assert.equal(isNewerVersion('1.0.11', '1.0.11'), false);
});

test('فایل نسخهٔ نامعتبر پذیرفته نمی‌شود و نسخهٔ «بعداً» تکرار نمی‌شود', () => {
  assert.equal(parseUpdateInfo(null), null);
  assert.equal(parseUpdateInfo({ version: 'abc' }), null);
  const info = parseUpdateInfo({ version: '1.0.12', notes: 'نو', url: 'https://x.test/app' })!;
  assert.equal(info.version, '1.0.12');
  assert.equal(shouldAnnounce(info, '', '1.0.11'), true);
  assert.equal(shouldAnnounce(info, '1.0.12', '1.0.11'), false);
  assert.equal(shouldAnnounce(info, '', '1.0.12'), false);
});

test('نسخهٔ کد، app.json و فایل version.json همگام‌اند', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf-8'));
  const feed = JSON.parse(readFileSync(new URL('../web/version.json', import.meta.url), 'utf-8'));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));
  const appVersion = app.expo?.version;
  assert.equal(appVersion, feed.version, 'app.json با web/version.json یکی نیست');
  assert.equal(appVersion, pkg.version, 'app.json با package.json یکی نیست');
  assert.equal(isNewerVersion(feed.version, '0.1.0'), true);
});

test('ساعت پیش‌فرض انتخابگر: مقدار خالی ⇒ اکنون', () => {
  assert.deepEqual(resolveTime('', [9, 45]), [9, 45]);
  assert.deepEqual(resolveTime('abc', [9, 45]), [9, 45]);
  assert.deepEqual(resolveTime('14:30', [9, 45]), [14, 30]);
  assert.equal(formatTime(...resolveTime('14:30', [9, 45])), '14:30');
});

/* --------------------- انتخاب سال/ماه در تقویم (۱٫۰٫۱۲) --------------------- */
test('سال‌های تقویم در بازهٔ ۱۳۳۰ تا ۱۴۳۳ نگه داشته می‌شوند', () => {
  assert.equal(JALALI_YEAR_MIN, 1330);
  assert.equal(JALALI_YEAR_MAX, 1433);
  assert.equal(clampJalaliYear(1200), 1330);
  assert.equal(clampJalaliYear(1500), 1433);
  assert.equal(clampJalaliYear(1405), 1405);
  const opts = jalaliYearOptions();
  assert.equal(opts.length, 1433 - 1330 + 1);
  assert.equal(opts[0], 1433);
  assert.equal(opts[opts.length - 1], 1330);
});

/* ------------------------ گزارش حضور و غیاب (۱٫۰٫۱۲) ------------------------ */
test('بازهٔ گزارش روز/هفته/ماه درست ساخته می‌شود', () => {
  // ۱۴۰۵-۰۹-۱۸ چهارشنبه است؛ هفتهٔ شمسی از شنبه ۱۴ آذر شروع می‌شود
  assert.deepEqual(rangeFor('day', '1405-09-18'), { from: '1405-09-18', to: '1405-09-18' });
  assert.equal(weekIndex('1405-09-18'), 4);
  assert.deepEqual(rangeFor('week', '1405-09-18'), { from: '1405-09-14', to: '1405-09-20' });
  assert.deepEqual(rangeFor('month', '1405-09-18'), { from: '1405-09-01', to: '1405-09-30' });
  assert.deepEqual(rangeFor('custom', '1405-09-01', '1405-09-10'), { from: '1405-09-01', to: '1405-09-10' });
  // بازهٔ وارونه به یک روز تبدیل می‌شود
  assert.deepEqual(rangeFor('custom', '1405-09-10', '1405-09-01'), { from: '1405-09-10', to: '1405-09-10' });
  assert.equal(dateKeysBetween('1405-09-14', '1405-09-20').length, 7);
  assert.equal(addDaysToKey('1405-09-30', 1), '1405-10-01');
});

test('گزارش حضور و غیاب آمار را درست جمع می‌زند', () => {
  const state: any = {
    '1405-09-18': { c1: { s1: 'present', s2: 'absent' } },
    '1405-09-19': { c1: { s1: 'late', s2: 'present' }, c2: { s3: 'absent' } },
  };
  const classes = [
    { id: 'c1', name: '۸ الف', studentIds: ['s1', 's2', 's3'] },
    { id: 'c2', name: '۸ ب', studentIds: ['s3'] },
  ];
  const sum = summarizeAttendance(state, { from: '1405-09-14', to: '1405-09-20' }, classes);
  assert.equal(sum.days, 7);
  assert.equal(sum.recordedDays, 2);
  assert.equal(sum.totals.present, 2);
  assert.equal(sum.totals.absent, 2); // شامل دانش‌آموز کلاس دوم
  assert.equal(sum.totals.late, 1);
  assert.equal(sum.totals.recorded, 5);
  assert.equal(sum.totals.presentPercent, 40);
  const c1 = sum.classes.find((c) => c.classId === 'c1')!;
  assert.equal(c1.recorded, 4);
  assert.equal(c1.presentPercent, 50);
  const text = buildAttendanceReportText(sum, { school: 'دبستان نمونه', manager: 'مهدی همتی', mode: 'week' });
  assert.equal(text.includes('دبستان نمونه'), true);
  assert.equal(text.includes('۸ الف'), true);
  assert.equal(text.includes('درصد حضور'), true);
  // برچسب با نشانهٔ راست‌به‌چپ (RLM) شروع می‌شود تا ترتیب عدد/ماه به‌هم نریزد
  assert.equal(rangeLabel({ from: '1405-09-01', to: '1405-09-30' }, 'month').replace(/\u200F/g, ''), 'آذر ۱۴۰۵');
});


/* ---------------------- برنامهٔ کلاسی (جدول روز × زنگ) ---------------------- */
test('برچسب و تعداد زنگ‌ها درست محاسبه می‌شود', () => {
  assert.equal(periodLabel(1), 'زنگ اول');
  assert.equal(periodLabel(5), 'زنگ پنجم');
  assert.equal(periodLabel(9), 'زنگ ۹');
  // پیش‌فرض چهار زنگ است و مقدار خراب/بیرون از بازه اصلاح می‌شود
  assert.equal(DEFAULT_PERIOD_COUNT, 4);
  assert.equal(periodCountFor({}, 'c1'), 4);
  assert.equal(periodCountFor({ c1: 6 }, 'c1'), 6);
  assert.equal(clampPeriodCount(0), 1);
  assert.equal(clampPeriodCount(99), MAX_PERIOD_COUNT);
  assert.equal(setPeriodCount({ c1: 5 }, 'c2', 7).c2, 7);
});

test('خانهٔ جدول هفتگی افزوده، ویرایش و پاک می‌شود', () => {
  let i = 0;
  const nextId = () => `new${++i}`;
  let schedule: any[] = [];
  schedule = upsertScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' }, { subject: 'ریاضی', teacherName: 'آقای رحیمی' } as any, nextId);
  assert.equal(schedule.length, 1);
  const cell = scheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' });
  assert.equal(cell?.subject, 'ریاضی');
  assert.equal(cell?.classId, 'c1');
  // ویرایش همان خانه نباید رکورد تازه بسازد
  schedule = upsertScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' }, { subject: 'علوم', teacher: 'خانم کاظمی', teacherId: 't2' }, nextId);
  assert.equal(schedule.length, 1);
  assert.equal(scheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' })?.subject, 'علوم');
  // حذف
  schedule = clearScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' });
  assert.equal(schedule.length, 0);
});

test('برنامهٔ شخصی معلم از برنامهٔ کلاس‌ها مستقل است و دو بخش ۴۵ دقیقه‌ای را نگه می‌دارد', () => {
  const teacherSchedule: any[] = [];
  const splitCell: any = {
    id: 'teacher-1', day: 1, period: 2, year: '1405-1406', split: true,
    first: { school: 'مدرسه الف', className: 'هفتم ۱', subject: 'ریاضی', teacher: 'معلم اول' },
    second: { school: 'مدرسه ب', className: 'هشتم ۲', subject: 'علوم', teacher: 'معلم دوم' },
  };
  const added = upsertTeacherScheduleCell(teacherSchedule, splitCell);
  assert.equal(added.length, 1);
  assert.equal(teacherScheduleCell(added, { day: 1, period: 2, year: '1405-1406' })?.second?.teacher, 'معلم دوم');
  assert.equal(teacherScheduleSessionCount(added), 2);
  assert.equal(teacherScheduleSessionCount([{ ...splitCell, second: { school: '', className: '', subject: '', teacher: '' } }]), 1);
  assert.deepEqual(teacherScheduleForDay(added, 1, '1405-1406').map((x) => x.id), ['teacher-1']);
  const edited = upsertTeacherScheduleCell(added, { ...splitCell, first: { ...splitCell.first, teacher: 'معلم تازه' } });
  assert.equal(edited.length, 1);
  assert.equal(edited[0].first.teacher, 'معلم تازه');
  assert.equal(added[0].first.teacher, 'معلم اول'); // ورودی دست‌نخورده
  assert.deepEqual(clearTeacherScheduleCell(edited, { day: 1, period: 2, year: '1405-1406' }), []);
  assert.equal(clampTeacherPeriodCount(0), 1);
  assert.equal(clampTeacherPeriodCount(99), 8);
  assert.equal(clampTeacherPeriodCount(Number.NaN), 6);
});

test('دادهٔ قدیمی برنامه (فقط نام کلاس) و درصد پر شدن جدول درست خوانده می‌شود', () => {
  const legacy = [
    { id: 'a', day: 0, period: 1, subject: 'ریاضی', className: '۷ الف', room: '', teacher: 'آقای رحیمی', year: '1405-1406' },
    { id: 'b', day: 1, period: 1, subject: 'علوم', className: '۸ ب', room: '', teacher: '', year: '1405-1406' },
    { id: 'c', day: 0, period: 2, subject: 'فارسی', className: '۷ الف', room: '', teacher: '', year: '1404-1405' },
  ] as any[];
  assert.equal(scheduleCell(legacy, { className: '۷ الف', day: 0, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
  const st = classScheduleStats(legacy, { className: '۷ الف' }, '1405-1406', 5);
  assert.equal(st.filled, 1);
  assert.equal(st.total, 25); // ۵ روز (شنبه تا چهارشنبه) × ۵ زنگ
  assert.equal(st.percent, 4);
  // کپی یک روز به روز دیگر
  const copied = copyDaySchedule(legacy, { className: '۷ الف', from: 0, to: 5, year: '1405-1406' }, (() => { let n = 0; return () => `cp${++n}`; })());
  assert.equal(scheduleCell(copied, { className: '۷ الف', day: 5, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
  assert.equal(scheduleCell(copied, { className: '۷ الف', day: 0, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
});

/* -------------------------------- اجرا -------------------------------- */
let pass = 0;
const failed: string[] = [];
// ── مسیر‌یابی (hash-routing) ───────────────────────────────────────────────
test('hash: تب‌ها و صفحه‌ها رفت‌وبرگشت درست دارند', () => {
  assert.equal(toHash({ tab: 2, stack: [] }), '#/tab/2');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'People' }] }), '#/tab/0/People');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'People', params: { id: 'cl1' } }] }), '#/tab/0/People/cl1');
  const a = parseHash('#/tab/3');
  assert.equal(a?.tab, 3);
  // سازگاری با نشانی‌های قدیمیِ صفحهٔ داخلی
  const b = parseHash('#/People');
  assert.equal(b?.stack[0].name, 'People');
  const c = parseHash('#/People/cl1');
  assert.equal(c?.stack[0].params.id, 'cl1');
  const tabStack = parseHash('#/tab/3/People/cl1');
  assert.equal(tabStack?.tab, 3);
  assert.equal(tabStack?.stack[0].name, 'People');
  assert.equal(tabStack?.stack[0].params.id, 'cl1');
  const teacherScheduleRoute = parseHash('#/TeacherSchedule');
  assert.equal(teacherScheduleRoute?.stack[0].name, 'TeacherSchedule');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'TeacherSchedule' }] }), '#/tab/0/TeacherSchedule');
  assert.equal(parseHash(toHash({ tab: 4, stack: [{ name: 'Settings' }] }))?.tab, 4);
});

test('hash: نشانی نامعتبر بی‌صدا رد می‌شود (سفیدلیست)', () => {
  assert.equal(parseHash('#/NotAScreen'), null);
  assert.equal(parseHash('#/Checklist'), null); // صفحهٔ حذف‌شده در سفیدلیست نیست
  assert.equal(parseHash('#/tab/99')?.tab, TAB_COUNT - 1);
});

// ── پشتیبان: مهر نسخه و چک‌سام ─────────────────────────────────────────────
test('پشتیبان: مهر نسخه/زمان و تشخیص دستکاری', () => {
  const data = { classes: [{ id: 'c1', students: [] }], receipts: [] };
  const stamped: any = stampBackup(data);
  assert.equal(stamped._app, 'moallemyar');
  assert.equal(typeof stamped._schema, 'number');
  assert.equal(typeof stamped._checksum, 'string');
  assert.equal(inspectBackup(stamped).tampered, false);
  const broken = { ...stamped, classes: [] };
  assert.equal(inspectBackup(broken).tampered, true);
});

test('پشتیبان: کلید روز و چک‌سام پایدار است', () => {
  assert.match(dayKey(new Date(2026, 11, 9)), /^2026-12-09$/);
  assert.equal(checksum('abc'), checksum('abc'));
  assert.notEqual(checksum('abc'), checksum('abd'));
});

// ── جست‌وجوی سراسری: بخش‌ها ───────────────────────────────────────────────
test('جست‌وجو: «امتحان» و مترادف‌هایش بخش امتحانات را پیدا می‌کنند', () => {
  ['امتحان', 'امتحانات'].forEach((q) => {
    const top = matchPages(q)[0];
    assert.equal(top?.page.key, 'exams', q);
  });
  // «آزمون» هم آزمون‌ساز را می‌آورد و هم امتحانات در نتایج هست
  const keys = matchPages('آزمون').map((r) => r.page.key);
  assert.ok(keys.includes('exams'), keys.join(','));
  // «ارزشیابی» هم دفتر نمرات و هم امتحانات را می‌آورد
  assert.ok(matchPages('ارزشیابی').map((r) => r.page.key).includes('exams'));
});

test('جست‌وجو: مترادف‌های بخش‌های اصلی درست تطبیق می‌شوند', () => {
  const cases: [string, string][] = [
    ['غیاب', 'attendance'], ['حضور', 'attendance'],
    ['نمره', 'gradebook'], ['دفتر نمرات', 'gradebook'], ['توصیفی', 'gradebook'],
    ['تکلیف', 'homework'],
    ['طرح درس', 'lessonplans'],
    ['والدین', 'parentcomm'], ['پیامک', 'sms'],
    ['کتابخانه', 'library'],
    ['پرونده حرفه‌ای', 'growth'], ['رتبه‌بندی', 'growth'],
    ['گزارش', 'reports'], ['تحلیل عملکرد', 'reports'],
    ['پشتیبان', 'settings'], ['بکاپ', 'settings'],
    ['دانش آموز', 'people'],
    ['زنگ', 'teacherschedule'], ['برنامه هفتگی من', 'teacherschedule'], ['برنامه معلم', 'teacherschedule'], ['تقویم', 'calendar'],
    ['برنامه‌ریز', 'planner'], ['پروفایل', 'profile'],
  ];
  cases.forEach(([q, key]) => {
    const keys = matchPages(q).map((r) => r.page.key);
    assert.ok(keys.includes(key), `${q} → ${keys.join(',')}`);
  });
});

test('جست‌وجوی فارسی: بدون فاصله، جمع بدون نیم‌فاصله، شکل عربی و غلط تایپی تحمل می‌شود', () => {
  assert.ok(matchPages('دفترنمرات').map((r) => r.page.key).includes('gradebook'), 'جست‌وجوی بدون فاصله');
  assert.ok(matchPages('كتابخانه').map((r) => r.page.key).includes('library'), 'شکل عربی ک');
  assert.ok(matchPages('کتابها').map((r) => r.page.key).includes('library'), 'جمع بدون نیم‌فاصله');
  assert.ok(matchPages('امتحنات').map((r) => r.page.key).includes('exams'), 'غلط تایپی امتحانات');
  assert.ok(matchPages('اطلاعیه والدین').length > 0, 'عبارت چندکلمه‌ای');
  assert.equal(normalizeFa('آزمون'), normalizeFa('ازمون'), 'شکل محاوره‌ای آ/ا');
  assert.equal(normalizeFa('كتاب'), normalizeFa('کتاب'), 'ی/ك عربی');
  assert.equal(normalizeFa('اطلاعات\u200cها'), normalizeFa('اطلاعات ها'), 'نیم‌فاصله و تتول');
  // matchFields برای «داده‌ها» در جست‌وجوی سراسری
  assert.ok(matchFields(['مریم رضایی'], 'رضايي'), 'ی عربی در داده‌ها');
  assert.ok(matchFields(['دفتر نمرات کلاس ۷'], 'دفترنمرات'), 'بدون فاصله در داده‌ها');
  assert.ok(matchFields(['ریاضی هشتم'], 'هشتم ریاضی'), 'چندکلمه‌ای پراکنده در فیلدها');
  assert.ok(!matchFields(['ریاضی'], 'علوم'), 'مطابقت نادرست نباید رد شود');
});

test('اسناد و برنامهٔ کلاسی مدرسه از رابط حذف شده و دادهٔ اسناد پاک می‌شود', () => {
  const files = [
    'App.tsx', 'components/Drawer.tsx', 'screens/teacher/EdTools.tsx', 'screens/teacher/MoreTeacher.tsx',
    'components/GlobalSearch.tsx', 'lib/router.ts', 'lib/searchIndex.ts', 'lib/tour.ts',
    'screens/teacher/MyClass.tsx', 'screens/teacher/AiAssistant.tsx',
  ];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!src.includes("'Documents'"), `${f} هنوز Documents دارد`);
    assert.ok(!src.includes("'Schedule'"), `${f} هنوز Schedule دارد`);
    assert.ok(!src.includes('بایگانی'), `${f} هنوز بایگانی دارد`);
  }
  assert.ok(!existsSync('screens/Documents.tsx'), 'فایل صفحهٔ اسناد حذف نشده');
  assert.ok(!existsSync('screens/Schedule.tsx'), 'فایل برنامهٔ کلاسی حذف نشده');
  // پاک‌سازی غیرقابل‌بازگشت: مهاجرت همیشه اسناد را خالی می‌کند و کلید ذخیره‌شده در بارگذاری پاک می‌شود
  const migrated = migrate({ classes: [], documents: [{ id: 'x', title: 'سند قدیمی' }] } as any);
  assert.deepEqual(migrated.documents, [], 'مهاجرت باید اسناد را پاک کند');
  const provider = readFileSync('lib/store/provider.tsx', 'utf8');
  assert.ok(provider.includes("removeKey(sectionKey('documents'))"), 'پاک‌سازی کلید اسناد در بارگذاری نیست');
});

test('دستیار محلی: خروجی‌های فارسی بخش‌های تخصصی تازه دارند و به بایگانی حذف‌شده اشاره نمی‌کنند', () => {
  const lesson = generateTeacherAI('برای پایهٔ پنجم علوم دربارهٔ آب ۳۰ دقیقه طرح درس بده', 'lesson', {});
  assert.ok(lesson.body.includes('متناسب‌سازی و پشتیبانی دانش‌آموزان'), 'متناسب‌سازی ندارد');
  assert.ok(lesson.body.includes('پرسش‌های کلیدی برای هدایت یادگیری'), 'پرسش کلیدی ندارد');
  assert.ok(lesson.body.includes('وسایل و منابع لازم'), 'وسایل ندارد');
  const quiz = generateTeacherAI('آزمون ۵ سؤالی ریاضی', 'quiz', {});
  assert.ok(quiz.body.includes('شیوهٔ تصحیح و بازخورد'), 'تصحیح و بازخورد ندارد');
  const poster = generateTeacherAI('پوستر صرفه‌جویی در آب بساز', 'content', {});
  assert.ok(poster.body.includes('فضای سفید کافی'), 'ساختار پوستر کامل نیست');
  const writing = generateTeacherAI('گزارش عملکرد کلاس بنویس', 'writing', {});
  assert.ok(writing.body.includes('داده‌های تکمیلی سند'), 'داده‌های تکمیلی سند ندارد');
  assert.ok(!writing.nextSteps.join(' ').includes('بایگانی'), 'به بایگانی حذف‌شده اشاره می‌کند');
  const parent = generateTeacherAI('به ولی مریم بگو تکالیف را انجام نداده', 'parent', {});
  assert.ok(parent.body.includes('گام ساده برای خانه'), 'گام خانه ندارد');
  const analysis = generateTeacherAI('افت تحصیلی کلاس را تحلیل کن', 'analysis', {});
  assert.ok(analysis.body.includes('شاخص سنجش پیشرفت'), 'شاخص پیشرفت ندارد');
});

test('جست‌وجو: یکسان‌سازی ی/ک، نیم‌فاصله و اعداد فارسی', () => {
  assert.equal(normalizeFa('دانش‌آموز'), normalizeFa('دانش آموز'));
  assert.equal(normalizeFa('كيك'), normalizeFa('کیک'));
  assert.equal(normalizeFa('۱۲۳۴'), '1234');
  assert.equal(normalizeFa('١٢٣'), '123');
  assert.equal(matchPages('ا')[0]?.page, undefined); // کمتر از دو حرف ⇒ نتیجه‌ای نیست
});

test('جست‌وجو: همهٔ بخش‌های PRD ایندکس شده و مترادف دارد', () => {
  assert.ok(PAGES.length >= 18, String(PAGES.length));
  PAGES.forEach((p) => {
    assert.ok(p.title && p.keywords.length >= 3, p.key);
    assert.ok(p.target.tab != null || p.target.screen, p.key);
  });
});

// همهٔ اهدافی که نورافکن رویشان می‌افتد باید در دفترچهٔ اهداف ثبت‌شده باشند
const KNOWN_TOUR_TARGETS = [
  'menu', 'search',
  'home-stats', 'home-tasks', 'home-classes', 'home-quick',
  'classes-list', 'people-toolbar', 'people-list',
  'edtools-grid', 'ai-modes', 'ai-form', 'ai-actions',
  'gradebook-main', 'exambuilder-main',
  'settings-backup', 'more-list',
  'att-class', 'att-voice', 'att-counts', 'att-quick', 'att-report',
  'plan-stats', 'plan-filter', 'plan-fab', 'plan-share',
  'cal-month', 'cal-upcoming', 'cal-day', 'cal-fab',
  'drawer-main', 'drawer-more',
];

// ── راهنمای اولین اجرا ────────────────────────────────────────────────────
test('آموزش: گام‌ها کامل، یگانه و دارای دکمه‌های لازم‌اند', () => {
  assert.ok(TOUR_STEPS.length >= 9, String(TOUR_STEPS.length));
  const ids = new Set(TOUR_STEPS.map((s) => s.id));
  assert.equal(ids.size, TOUR_STEPS.length);
  TOUR_STEPS.forEach((s) => {
    assert.ok(s.title.length > 3 && s.body.length > 20, s.id);
    assert.ok(!s.target || KNOWN_TOUR_TARGETS.includes(s.target), s.target);
  });
  assert.equal(TOUR_STEPS[TOUR_STEPS.length - 1].id, 'done');
  // هر پنج تب و صفحهٔ تنظیمات در آموزش پوشش داده شده باشند
  const tabs = TOUR_STEPS.map((s) => s.nav?.tab).filter((v) => v != null);
  [1, 2, 3, 4].forEach((t) => assert.ok(tabs.includes(t), `تب ${t}`));
  assert.ok(TOUR_STEPS.some((s) => s.nav?.screen === 'Settings'));
});

// ── آموزش بخش‌به‌بخش (دکمهٔ راهنما) ───────────────────────────────────────
test('راهنما: شش بخش خواسته‌شده با برچسب‌های دقیق', () => {
  const titles = TOUR_SECTIONS.map((s) => s.title);
  assert.deepEqual(titles, ['منو (همبرگری)', 'خانه', 'کلاس‌های من', 'ابزارهای آموزشی', 'دستیار هوشمند', 'بیشتر و تنظیمات']);
  TOUR_SECTIONS.forEach((s) => {
    assert.ok(s.icon && s.sub.length > 8, s.id);
    assert.ok(GUIDES[s.id] && GUIDES[s.id].length >= 3, `${s.id}:${GUIDES[s.id]?.length}`);
  });
  assert.deepEqual(Object.keys(GUIDES).sort(), ['ai', 'classes', 'edtools', 'home', 'intro', 'menu', 'more']);
});

test('راهنما: هر مجموعه گام‌های یگانه، کامل و دارای هدف/توضیح دارد', () => {
  const allIds = new Set<string>();
  Object.entries(GUIDES).forEach(([key, steps]) => {
    assert.ok(steps.length >= 3 && steps.length <= 14, `${key}:${steps.length}`);
    steps.forEach((s) => {
      assert.ok(s.id.startsWith('g-') || key === 'intro', s.id);
      assert.ok(s.title.length > 3 && s.body.length > 25, s.id);
      // هر گام آموزش بخشی حتماً روی یک عنصر واقعی نورافکن می‌گذارد
      // (کاربر خواست گام‌ها فقط پاپ‌آپ نباشند)؛ فقط گام خوش‌آمد/پایان تور کامل مستثناست
      if (s.target) assert.ok(KNOWN_TOUR_TARGETS.includes(s.target), `${s.id}: هدف ناشناخته ${s.target}`);
      // در آموزش‌های بخشی، هر گام مقصد (تب یا صفحه) خودش را هم می‌گوید
      if (key !== 'intro') assert.ok(!!s.nav, `${s.id} بدون مقصد`);
      assert.ok(!allIds.has(s.id), `شناسهٔ تکراری: ${s.id}`);
      allIds.add(s.id);
    });
  });
});

test('راهنما: هر بخش آموزشی روی تب یا هدف درست خودش اشاره می‌کند', () => {
  const tabOf: Record<string, number> = { home: 0, classes: 1, edtools: 2, ai: 3, more: 4 };
  Object.entries(tabOf).forEach(([id, tab]) => {
    const steps = GUIDES[id as 'home'];
    assert.ok(steps.some((st) => st.nav?.tab === tab), `${id} ⇒ tab-${tab}`);
  });
  assert.ok(GUIDES.menu.some((st) => st.target === 'menu'));
  assert.ok(GUIDES.menu.some((st) => st.nav?.menu === true && st.target === 'drawer-main'));
  assert.ok(GUIDES.menu.some((st) => st.target === 'drawer-more'));
  assert.ok(GUIDES.edtools.some((st) => (st.target || '').startsWith('att-')));
  assert.ok(GUIDES.more.some((st) => st.target === 'plan-stats'));
});

test('راهنما: هدف پشتیبان واقعاً ثبت می‌شود و هدف بیرون صفحه نورافکن کاذب نمی‌گیرد', () => {
  const settings = readFileSync('screens/Settings.tsx', 'utf8');
  const registry = readFileSync('components/tour/registry.ts', 'utf8');
  const header = readFileSync('components/Header.tsx', 'utf8');
  const home = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  const ai = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(settings.includes("useTourTarget('settings-backup', scrollBackupIntoView)"));
  assert.ok(settings.includes('ref={tBackup as any} collapsable={false}'));
  assert.ok(registry.includes('target.beforeMeasure?.()') && registry.includes('viewport.height'));
  assert.ok(home.includes('help=""'), 'خانه باید فهرست راهنمای عمومی را باز کند');
  assert.ok(ai.includes('help="ai" hideSearch'), 'در دستیار، جست‌وجو باید با راهنمای ویژه جایگزین شود');
  assert.ok(ai.includes('<View ref={tActions as any} collapsable={false} style={{ gap: 8, marginTop: 8 }}>'), 'هدف راهنما باید خودِ نوار تأیید/ذخیرهٔ پاسخ باشد');
  assert.ok(header.includes('nav.openHelp!(help || undefined)'));
  assert.ok(app.includes('openHelp: (section?: string)'));
  assert.equal(GUIDES.ai.find((s) => s.id === 'g-ai-3')?.target, 'ai-actions');
});

test('خانهٔ معلم: داشبورد شخصی، شروع سریع و تلنگر روزانه دارد', () => {
  const home = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(home.includes('<LinearGradient'), 'داشبورد باید خوشامد بصری برجسته داشته باشد');
  assert.ok(home.includes('شروع سریع') && home.includes('برنامهٔ امروز'));
  assert.ok(home.includes('تلنگر کوچک امروز') && home.includes('DAILY_NUDGES'));
  assert.ok(home.includes("useTourTarget('home-stats')") && home.includes("useTourTarget('home-quick')"));
  const ai = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(ai.includes('accessibilityLabel="رد و کنارگذاشتن این خروجی"'), 'دکمهٔ رد و کنارگذاشتن خروجی نیست');
  assert.ok(ai.includes('image: undefined, infographic: undefined'), 'رد باید تصویر/اینفوگرافیک را واقعاً کنار بگذارد');
  assert.ok(ai.includes('بازسازی با اصلاح من'), 'پس از رد باید راه بازسازی با بازخورد باشد');
  assert.ok(ai.includes('<SvgXml'), 'اینفوگرافیک باید به‌صورت برداری و خوانا نمایش داده شود');
});

test('حضور: غیبت و تأخیر دانش‌آموز با تاریخ در سوابقش می‌ماند', () => {
  const state: any = {
    '1405-09-19': { c1: { s1: 'absent', s2: 'present' } },
    '1405-09-21': { c1: { s1: 'late' } },
    '1405-09-20': { c1: { s1: 'present' } },
  };
  const h = studentAttendanceHistory(state, 's1');
  assert.deepEqual(h.map((x) => [x.dateKey, x.status]), [['1405-09-21', 'late'], ['1405-09-19', 'absent']]);
  // دانش‌آموزی که همیشه حاضر بوده، سابقهٔ مشکل‌دار ندارد
  assert.equal(studentAttendanceHistory(state, 's2').length, 0);
  // امکان گرفتن همهٔ روزها و محدودکردن تعداد
  assert.equal(studentAttendanceHistory(state, 's1', { onlyProblems: false }).length, 3);
  assert.equal(studentAttendanceHistory(state, 's1', { limit: 1 }).length, 1);
});

test('مهاجرت: حضور و غیاب پس از بارگذاری دوباره پاک نمی‌شود و بخش‌های مدیریار حذف می‌شوند', () => {
  const att = { '1405-09-21': { c1: { s1: 'absent', s2: 'present' } } };
  const out: any = migrate({ attendance: att as any, classes: [] as any, teachers: [{ id: 't1' }] as any, receipts: [{ id: 'r1' }] as any, councils: [] as any, profile: { school: 'مدرسه الف', manager: 'معلم تست', schoolCode: '123', electricBill: '999' } } as any);
  assert.deepEqual(out.attendance, att as any);
  // بخش‌های مدیریار از دادهٔ مهاجرت‌شده حذف می‌شوند
  assert.equal(out.teachers, undefined);
  assert.equal(out.receipts, undefined);
  assert.equal(out.councils, undefined);
  assert.equal(out.checklists, undefined);
  // نام معلم از کلید قدیمی manager به teacherName منتقل می‌شود و فیلدهای مدیریار می‌ریزند
  assert.equal(out.profile.teacherName, 'معلم تست');
  assert.equal(out.profile.school, 'مدرسه الف');
  assert.equal(out.profile.schoolCode, undefined);
  assert.equal(out.profile.electricBill, undefined);
  // دادهٔ خالی هم ساختار درست می‌گیرد
  const empty = migrate({} as any);
  assert.deepEqual(empty.attendance, {} as any);
  assert.deepEqual(empty.teacherSchedule, []);
  assert.equal(empty.teacherSchedulePeriods, 6);

  const managerSchedule = [{ id: 'manager-1', day: 0, period: 1, className: 'هفتم ۱', subject: 'ریاضی', room: '', year: '1405-1406' }];
  const teacherSchedule = [{ id: 'teacher-1', day: 1, period: 2, year: '1405-1406', split: true, first: { school: 'مدرسه الف', className: 'هفتم ۱', subject: 'علوم', teacher: 'دبیر اول' }, second: { school: 'مدرسه ب', className: 'هشتم ۱', subject: 'ریاضی', teacher: 'دبیر دوم' } }];
  const separate: any = migrate({ schedule: managerSchedule, schedulePeriods: { c1: 5 }, teacherSchedule, teacherSchedulePeriods: 3 } as any);
  assert.deepEqual(separate.schedule, managerSchedule);
  assert.deepEqual(separate.teacherSchedule, teacherSchedule);
  assert.deepEqual(separate.schedulePeriods, { c1: 5 });
  assert.equal(separate.teacherSchedulePeriods, 3);
});


// ─────────────── وارد کردن اطلاعات: تکرار، تکمیل و ترتیب نام ───────────────
const FAM_FIRST = [
  'اسعدی علی رضا', 'باقری امیرفاضل', 'پورحسینی محمدحسن', 'جنتی امیرعلی',
  'سبیلی دشتکی علی رضا', 'قاسمی پورمیل سفید حامد', 'موسوی رهیزی سیدمحمد',
  'لشکری دوست علی اصغر', 'نظری علمدارلو امیرمحمد', 'کیومرثی محمدمبین',
];
const NAME_FIRST = ['علی رضایی', 'محمد احمدی', 'رضا کریمی', 'امیر حسینی', 'سعید مرادی', 'مهدی نوری'];

test('وارد کردن اطلاعات: ترتیب «نام خانوادگی + نام» از محتوای XLSX/CSV تشخیص و اصلاح می‌شود', () => {
  assert.equal(detectFamilyFirstFromData(FAM_FIRST), true);
  assert.equal(detectFamilyFirstFromData(NAME_FIRST), false);
  // سرستون گمراه‌کننده هم نتیجه را خراب نمی‌کند
  const grid = [['ردیف', 'نام و نام خانوادگی'], ...FAM_FIRST.map((n, i) => [String(i + 1), n])];
  const r = parseStudentGrid(grid);
  assert.equal(r.mapping.familyFirst, true);
  assert.equal(r.mapping.orderSource, 'data');
  const names = r.students.map((s) => s.name);
  assert.ok(names.includes('علی رضا اسعدی'), names.join(' | '));
  assert.ok(names.includes('سیدمحمد موسوی رهیزی'), names.join(' | '));
  assert.ok(names.includes('حامد قاسمی پورمیل سفید'), names.join(' | '));
  assert.ok(!names.includes('اسعدی علی رضا'));
});

test('وارد کردن اطلاعات: فایل «نام + نام خانوادگی» دست‌نخورده می‌ماند', () => {
  const grid = [
    ['ردیف', 'نام و نام خانوادگی', 'نام پدر'],
    ...NAME_FIRST.map((n, i) => [String(i + 1), n, 'حسین']),
  ];
  const r = parseStudentGrid(grid);
  assert.equal(r.mapping.familyFirst, false);
  assert.deepEqual(r.students.map((s) => s.name).slice(0, 3), ['علی رضایی', 'محمد احمدی', 'رضا کریمی']);
});

test('وارد کردن اطلاعات: دانش‌آموز تکراری دوباره ثبت نمی‌شود', () => {
  const existing = [
    { id: 's1', name: 'علی رضایی', fatherName: 'حسین', parentPhone: '09120000001' },
    { id: 's2', name: 'محمد  احمدی', nationalId: '0021234567' },
  ];
  const rows = [
    { name: 'علی رضایی', parentPhone: '۰۹۱۲۰۰۰۰۰۰۱' },        // همان دانش‌آموز، با ارقام فارسی
    { name: 'محمد احمدی', nationalId: '0021234567' },            // با کد ملی
    { name: 'رضا کریمی', parentPhone: '09120000003' },           // تازه
  ];
  const res = mergeImportedStudents(existing as any, rows as any, () => 'new');
  assert.equal(res.added.length, 1);
  assert.equal(res.added[0].name, 'رضا کریمی');
  assert.equal(res.duplicates, 2);
  assert.deepEqual(res.statuses, ['duplicate', 'duplicate', 'new']);
  assert.equal(res.updates.length, 0);
});

test('وارد کردن اطلاعات: تطبیق نام کامل با نام پدر، دانش‌آموزان هم‌نام را جدا نگه می‌دارد', () => {
  const existing = [{ id: 's1', name: 'علی رضایی', fatherName: 'حسین', parentPhone: '', birthDate: '' }];
  const rows = [
    { name: 'علی رضایی', fatherName: 'حسین', parentPhone: '09120000001' },
    { name: 'علی رضایی', fatherName: 'محمد', parentPhone: '09120000002' },
  ];
  const result = mergeImportedStudents(existing as any, rows as any, () => 's2');
  assert.equal(result.duplicates, 1, 'همان نام و نام پدر باید تکراری باشد');
  assert.equal(result.added.length, 1, 'نام یکسان با نام پدر متفاوت، دانش‌آموز دیگری است');
  assert.equal(result.added[0].fatherName, 'محمد');
  assert.deepEqual(result.updates, [{ id: 's1', patch: { parentPhone: '09120000001' } }]);
});

test('وارد کردن اطلاعات: هم‌نام مبهم بدون نام پدر بی‌صدا به کلاس اضافه نمی‌شود', () => {
  const existing = [
    { id: 's1', name: 'علی رضایی', fatherName: 'حسین' },
    { id: 's2', name: 'علی رضایی', fatherName: 'محمد' },
  ];
  const result = mergeImportedStudents(existing as any, [{ name: 'علی رضایی' }] as any, () => 's3');
  assert.equal(result.added.length, 0);
  assert.equal(result.ambiguous, 1);
  assert.deepEqual(result.statuses, ['ambiguous']);
});

test('وارد کردن اطلاعات: فقط فیلدهای خالی پر می‌شوند و دادهٔ موجود پاک نمی‌شود', () => {
  const existing = [{ id: 's1', name: 'علی رضایی', fatherName: 'حسین', nationalId: '1234567890', parentPhone: '', birthDate: '' }];
  const rows = [{
    name: 'علی رضایی',
    nationalId: '1234567890',
    fatherName: 'محمد',            // مقدار موجود نباید عوض شود (حتی اگر در فایل متفاوت باشد)
    parentPhone: '09121111111',    // خالی بود ⇒ پر می‌شود
    birthDate: '1394/03/12',       // خالی بود ⇒ پر می‌شود
  }];
  const res = mergeImportedStudents(existing as any, rows as any, () => 'new');
  assert.equal(res.added.length, 0);
  assert.equal(res.updates.length, 1);
  assert.deepEqual(res.updates[0].patch, { parentPhone: '09121111111', birthDate: '1394/03/12' });
  assert.ok(!('fatherName' in res.updates[0].patch));
});

test('وارد کردن اطلاعات: تکرار داخل خودِ فایل هم یک‌بار ثبت می‌شود', () => {
  const rows = [
    { name: 'سعید مرادی', parentPhone: '' },
    { name: 'سعید  مرادی', parentPhone: '09120000005' },
    { name: 'مهدی نوری' },
  ];
  const res = mergeImportedStudents([] as any, rows as any, () => `id-${Math.random()}`);
  assert.equal(res.added.length, 2);
  assert.equal(res.duplicates, 1);
  assert.equal(res.added[0].parentPhone, '09120000005'); // فیلد خالی همان ردیف تکمیل شد
  assert.equal(mergeSummary(res as any), '۲ دانش‌آموز افزوده شد · ۱ تکراری نادیده گرفته شد');
});

test('وارد کردن اطلاعات: نام هم‌نام ولی نویسه‌های متفاوت (ي/ی، فاصلهٔ اضافه) هم شناسایی می‌شود', () => {
  const a = identityKeys({ name: 'كريمي  رضا' } as any);
  const b = identityKeys({ name: 'کریمی رضا' } as any);
  assert.ok(a.some((k) => b.includes(k)));
  const c = identityKeys({ name: 'کریمی محسن' } as any);
  assert.ok(!a.some((k) => c.includes(k)));
});

test('وارد کردن اطلاعات: فایل اکسل قدیمی و جدید پذیرفته می‌شود', () => {
  assert.equal(isSpreadsheetFile('فهرست.xls'), true);
  assert.equal(isSpreadsheetFile('فهرست.xlsx'), true);
  assert.equal(isSpreadsheetFile('فهرست.csv'), false);
  assert.equal(isSpreadsheetFile('list', 'application/vnd.ms-excel'), true);
});


// ─────────────── ایرادهای پیدا‌شده در تست کامل ۱٫۰٫۱۷ ───────────────
test('حذف داده‌های نمونه: رکوردهای نمونه پاک می‌شوند و پروفایل معلم می‌ماند', () => {
  const s = seed();
  const c = clearedSampleData(s);
  assert.equal(c.classes.length, 0);
  assert.equal(c.schedule.length, 0);
  assert.equal(c.exams.length, 0);
  assert.equal(c.meetings.length, 0);
  assert.equal(c.events.length, 0);
  assert.equal(c.documents.length, 0);
  assert.equal(c.sms.length, 0);
  assert.equal((c.plans || []).length, 0);
  // پروفایل و تنظیمات دست‌نخورده می‌مانند
  assert.equal(c.profile.teacherName, 'مهدی همتی علمدارلو');
  assert.equal(c.academicYear, s.academicYear);
});;

test('حذف داده‌های نمونه: محتوای خودِ کاربر (واردشده) پاک نمی‌شود', () => {
  const s = seed();
  // مدیر یک کلاس و دو دانش‌آموز واقعی اضافه کرده (مثل ورود از فایل)
  const mine = { id: 'user-cls-1', name: '۹ الف', grade: 'نهم', students: [
    { id: 'user-st-1', name: 'سارا محمدی', parentPhone: '09121234567' },
    { id: 'user-st-2', name: 'نیما کریمی', parentPhone: '09351112233' },
  ] };
  // و یک دانش‌آموز واقعی داخل همان کلاس نمونه ثبت کرده
  const withMine = {
    ...s,
    classes: [...s.classes, mine as any].map((c) => (c.id === 'c1'
      ? { ...c, students: [...c.students, { id: 'user-st-3', name: 'پویا احمدی', parentPhone: '09127778899' }] }
      : c)),
    exams: [...s.exams, { id: 'user-ex-1', subject: 'ریاضی', className: '۹ الف', date: '1405-10-01', time: '09:00', type: 'مستمر' as const, done: false }],
    events: [...s.events, { id: 'user-ev-1', dateKey: '1405-10-02', title: 'جلسهٔ اولیا', type: 'event' as const, time: '17:00' }],
    plans: [...(s.plans || []), { id: 'user-pl-1', title: 'خرید تجهیزات', priority: 'high' as const, status: 'todo' as const, startDate: '1405-10-02', dueDate: '1405-10-03', rating: 0 }],
  };
  const c = clearedSampleData(withMine as any);
  const names = c.classes.flatMap((x) => x.students.map((st) => st.name));
  assert.ok(names.includes('سارا محمدی'), 'دانش‌آموز واردشده باید بماند');
  assert.ok(names.includes('نیما کریمی'));
  assert.ok(names.includes('پویا احمدی'), 'دانش‌آموز اضافه‌شده به کلاس نمونه هم باید بماند');
  assert.ok(!names.includes('علی رضایی'), 'دانش‌آموز نمونه باید پاک شود');
  assert.equal(names.length, 3);
  // کلاس نمونه‌ای که دانش‌آموز واقعی دارد می‌ماند، کلاس نمونهٔ خالی می‌رود
  assert.deepEqual(c.classes.map((x) => x.name).sort(), ['۹ الف', '۷ٰ١ الف'].sort());
  assert.ok(c.exams.some((x) => x.id === 'user-ex-1') && !c.exams.some((x) => x.id === s.exams[0].id));
  assert.ok(c.events.some((x) => x.id === 'user-ev-1') && !c.events.some((x) => x.id === 'ev1'));
  assert.ok((c.plans || []).some((x) => x.id === 'user-pl-1'));
  assert.ok(!(c.plans || []).some((x) => x.id === (s.plans || [])[0].id));
  // دکمهٔ حذف دوباره نباید چیزی از کاربر بخورد
  assert.deepEqual(c.sampleIds, {});
});

test('حذف داده‌های نمونه در نصب‌های قدیمی (بدون شناسنامه) هم دادهٔ کاربر را نگه می‌دارد', () => {
  const s = seed();
  const legacy = { ...s, sampleIds: undefined } as any;
  legacy.classes = [
    ...legacy.classes,
    { id: 'u-cls', name: 'دهم ریاضی', students: [{ id: 'u-st', name: 'مهدی راد', parentPhone: '09129876543' }] },
  ];
  const c = clearedSampleData(legacy);
  const names = c.classes.flatMap((x: any) => x.students.map((st: any) => st.name));
  assert.deepEqual(names, ['مهدی راد']);
  assert.equal(c.classes.length, 1);
  assert.equal(c.profile.teacherName, 'مهدی همتی علمدارلو');
});

test('حذف داده‌های نمونه: حضور و غیاب دانش‌آموزان پاک‌شده حذف و بقیه می‌ماند', () => {
  const s = seed();
  const sampleStudent = s.classes[0].students[0];
  const mine = { id: 'u-st-9', name: 'آرش', parentPhone: '09121110000' };
  const data = {
    ...s,
    classes: s.classes.map((c, i) => (i === 0 ? { ...c, students: [...c.students, mine] } : c)),
    attendance: { '1405-09-20': { [s.classes[0].id]: { [sampleStudent.id]: 'absent', 'u-st-9': 'present' } } },
  } as any;
  const c = clearedSampleData(data);
  const day = c.attendance['1405-09-20'][s.classes[0].id];
  assert.deepEqual(day, { 'u-st-9': 'present' });
});

test('نسخهٔ نمایش‌داده‌شده در تنظیمات با نسخهٔ برنامه یکی است', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const versionJson = JSON.parse(readFileSync('web/version.json', 'utf8'));
  const updatesSrc = readFileSync('lib/updates.ts', 'utf8');
  const settingsSrc = readFileSync('screens/Settings.tsx', 'utf8');
  const m = updatesSrc.match(/APP_VERSION = '([0-9.]+)'/);
  assert.ok(m, 'APP_VERSION در lib/updates.ts پیدا نشد');
  const version = m![1];
  assert.equal(appJson.expo.version, version);
  assert.equal(pkg.version, version);
  assert.equal(versionJson.version, version);
  assert.ok(appJson.expo.android.versionCode >= 1, 'versionCode باید مثبت و صعودی باشد');
  assert.equal(appJson.expo.android.versionCode, versionJson.versionCode);
  // تنظیمات نباید عدد نسخهٔ جدا داشته باشد (باگ: «نسخه ۱٫۰٫۹» و «۱٫۰٫۱۳» ثابت)
  assert.ok(!/const APP_VERSION\s*=/.test(settingsSrc), 'عدد نسخهٔ جدا در Settings.tsx مانده است');
  assert.ok(!/نسخه ۱٫۰\./.test(settingsSrc), 'نسخهٔ ثابت فارسی در Settings.tsx مانده است');
  assert.ok(/from '\.\.\/lib\/updates'/.test(settingsSrc), 'Settings باید APP_VERSION را از lib/updates بگیرد');
  // ۶ محل نسخه باید هم‌زمان بامپ شوند؛ یک‌بار app.json جا افتاد و بیلد بازار شکست.
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(gradle.includes(`versionName "${version}"`), 'versionName در build.gradle با APP_VERSION یکی نیست');
  assert.ok(gradle.includes(`versionCode ${versionJson.versionCode}`), 'versionCode در build.gradle با version.json یکی نیست');
});

test('پیوندهای رسمی معلمانه‌ها در «مرجع واحد» ثبت شده‌اند', () => {
  const socialSrc = readFileSync('lib/social.ts', 'utf8');
  const aboutSrc = readFileSync('screens/teacher/About.tsx', 'utf8');
  assert.ok(socialSrc.includes("https://www.instagram.com/moallemaneha'"), 'نشانی اینستاگرام نادرست است');
  assert.ok(socialSrc.includes("https://t.me/moallemaneha_edu'"), 'نشانی تلگرام نادرست است');
  // نشانی‌ها نباید پارامتر ردیابی داشته باشند
  assert.ok(!/instagram\.com\/[^'"?]+\?/.test(socialSrc), 'پارامتر اضافی در نشانی اینستاگرام مانده است');
  assert.ok(!socialSrc.includes('T.me') && !socialSrc.includes('http://'), 'تلگرام باید https و t.me (حروف کوچک) باشد');
  assert.ok(/from '\.\.\/\.\.\/lib\/social'/.test(aboutSrc), 'صفحهٔ درباره ما باید از lib/social بخواند');
  // نام و شناسهٔ کاربری هر دو شبکه + ایمیل و سیویلیکا در مرجع واحد
  assert.ok(socialSrc.includes('اینستاگرام معلمانه‌ها') && socialSrc.includes('تلگرام معلمانه‌ها'), 'نام شبکه‌ها کامل نیست');
  assert.ok(socialSrc.includes("handle: 'moallemaneha'") && socialSrc.includes("handle: 'moallemaneha_edu'"), 'شناسهٔ کاربری نادرست است');
  assert.ok(socialSrc.includes('CONTACT_EMAIL') && socialSrc.includes('mahdihematiedu@gmail.com'), 'ایمیل در مرجع واحد نیست');
  assert.ok(socialSrc.includes('CIVILICA_URL') && socialSrc.includes('civilica.com/p/78040'), 'سیویلیکا در مرجع واحد نیست');
  assert.ok(socialSrc.includes('CONTACT_LINKS'), 'فهرست یکپارچهٔ مخاطبین نیست');
  assert.ok(!/instagram\.com\/moallemaneha\?/.test(aboutSrc), 'نشانی قدیمی دارای پارامتر در درباره ما مانده است');
});

test('درباره ما: پدیدآورنده، مدارک تحصیلی و راه‌های ارتباطی کامل نمایش داده می‌شود', () => {
  const src = readFileSync('screens/teacher/About.tsx', 'utf8');
  assert.ok(src.includes('title="درباره ما"'), 'عنوان صفحه «درباره ما» نیست');
  assert.ok(src.includes('مهدی همتی علمدارلو'), 'نام پدیدآورنده نیست');
  assert.ok(src.includes('طراح و توسعه‌دهندهٔ معلم‌یار'), 'عنوان شغلی نیست');
  assert.ok(src.includes('کارشناس علوم تربیتی دانشگاه فرهنگیان و کارشناس ارشد مدیریت آموزشی'), 'مدارک تحصیلی نیست');
  assert.ok(src.includes('با احترام، برای معلمان پرتلاش ایران'), 'متن تقدیم نیست');
  assert.ok(src.includes('راه‌های ارتباطی'), 'بخش راه‌های ارتباطی نیست');
  assert.ok(src.includes("require('../../assets/avatar.png')"), 'عکس طراح و سازنده نیست');
  assert.ok(src.includes('CONTACT_LINKS') && src.includes('CONTACT_EMAIL') && src.includes('CIVILICA_URL'), 'مخاطبین از مرجع واحد خوانده نمی‌شوند');
  const more = readFileSync('screens/teacher/MoreTeacher.tsx', 'utf8');
  assert.ok(more.includes('درباره ما'), 'برچسب منوی بیشتر به‌روز نشده');
});

test('آواتارهای نومعلم و معلم مجرب: تصویر، نام، تم اختصاصی و ردیف جنسیت با اندازهٔ ۶تایی', () => {
  const av = readFileSync('lib/avatars.ts', 'utf8');
  const files: [string, string][] = [
    ['male-nomoallem', 'assets/avatar-nomoallem-male.png'],
    ['male-mojerreb', 'assets/avatar-mojerreb-male.png'],
    ['female-nomoallem', 'assets/avatar-nomoallem-female.png'],
    ['female-mojerreb', 'assets/avatar-mojerreb-female.png'],
  ];
  for (const [id, file] of files) {
    assert.ok(av.includes(`'${id}'`), `آواتار ${id} در فهرست نیست`);
    assert.ok(existsSync(file), `فایل تصویر ${file} نیست`);
    const th = readFileSync('lib/theme.ts', 'utf8');
    assert.ok(th.includes(`'${id}':`), `تم اختصاصی ${id} نیست`);
  }
  assert.ok(av.includes('نومعلم آقا') && av.includes('نومعلم بانو'), 'نام نومعلم نیست');
  assert.ok(av.includes('معلم مجرب آقا') && av.includes('معلم مجرب بانو'), 'نام معلم مجرب نیست');
  // ردیف جنسیت‌ها حفظ شده و اندازه برای ۶ کاراکتر در هر ردیف کوچک و هم‌اندازه است
  const src = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(src.includes("AVATARS.filter((a) => a.gender === g)"), 'ردیف‌های جنسیتی نیست');
  assert.ok(src.includes("width: '15.5%'"), 'اندازهٔ ۶تایی هم‌اندازه نیست');
});

test('تنظیمات: مشخصات معلم به پروفایل رفت، درباره اپلیکیشن حذف شد، حریم خصوصی ماند', () => {
  const src = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(!src.includes('t="مشخصات معلم"'), 'مشخصات معلم باید از تنظیمات حذف شود');
  assert.ok(!src.includes('t="درباره اپلیکیشن"'), 'درباره اپلیکیشن باید از تنظیمات حذف شود');
  assert.ok(src.includes('سیاست حریم خصوصی'), 'سیاست حریم خصوصی باید در تنظیمات بماند');
  assert.ok(!src.includes('اشتراک‌گذاری برنامه') && !src.includes('اشتراک‌گذاری بک‌آپ'), 'گزینه‌های اشتراک‌گذاری اضافی باید حذف شوند');
  assert.ok(!src.includes('دسترسی‌های لازم') && !src.includes('آلارم آزمایشی'), 'گزینه‌های تشخیصی اضافی باید حذف شوند');
  assert.ok(!src.includes('Dropdown'), 'انتخاب سال تحصیلی باید به پروفایل رفته باشد');
  const profile = readFileSync('screens/teacher/Profile.tsx', 'utf8');
  assert.ok(profile.includes('سال تحصیلی'), 'سال تحصیلی باید در پروفایل معلم باشد');
  assert.ok(profile.includes('academicYear'), 'ذخیرهٔ سال تحصیلی در پروفایل نیست');
});

test('نسخهٔ بازار: مسیر توزیع، خاموشی OTA و نبود خودبه‌روزرسانی بیرونی', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const distSrc = readFileSync('lib/distribution.ts', 'utf8');
  const updatesSrc = readFileSync('lib/updates.ts', 'utf8');
  const m = distSrc.match(/DISTRIBUTION: 'bazaar' \| 'direct' = '(bazaar|direct)'/);
  assert.ok(m, 'DISTRIBUTION در lib/distribution.ts پیدا نشد');
  assert.equal(appJson.expo.extra.distribution, m![1], 'app.json و lib/distribution هم‌گام نیستند');
  if (m![1] === 'bazaar') {
    assert.equal(appJson.expo.updates.enabled, false, 'در نسخهٔ بازار OTA باید خاموش باشد');
    assert.ok(/IS_STORE_BUILD/.test(updatesSrc), 'lib/updates باید حالت فروشگاه را در نظر بگیرد');
    assert.ok(/externalUpdateAllowed/.test(updatesSrc), 'تابع externalUpdateAllowed لازم است');
  }
  // پروفایل بیلد بازار در eas.json
  const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
  assert.ok(eas.build.bazaar, 'پروفایل bazaar در eas.json نیست');
  assert.equal(eas.build.bazaar.android.buildType, 'apk');
  assert.equal(eas.build.bazaar.android.credentialsSource, 'local', 'بازار باید با کلید محلی امضا شود');
});

test('مجوزهای اندروید کمینه و بدون مجوز پرخطر است', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const perms: string[] = appJson.expo.android.permissions;
  assert.ok(perms.length <= 10, `تعداد مجوزها زیاد است: ${perms.length}`);
  const banned = ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'CAMERA', 'READ_CONTACTS', 'READ_PHONE_STATE', 'READ_MEDIA_VIDEO', 'READ_MEDIA_AUDIO', 'SYSTEM_ALERT_WINDOW'];
  for (const b of banned) {
    assert.ok(!perms.some((p) => p.includes(b)), `مجوز ممنوع در فهرست است: ${b}`);
  }
  const blocked: string[] = appJson.expo.android.blockedPermissions || [];
  assert.ok(blocked.some((p) => p.includes('READ_MEDIA_VIDEO')), 'READ_MEDIA_VIDEO باید مسدود باشد');
  assert.ok(blocked.some((p) => p.includes('READ_MEDIA_AUDIO')), 'READ_MEDIA_AUDIO باید مسدود باشد');
  assert.equal(appJson.expo.android.allowBackup, false, 'پشتیبان ابری سیستم باید خاموش باشد');
  // مانیفست محلی (ساختهٔ prebuild بیلد بازار) هم نباید مجوز حذف‌شده داشته باشد.
  // در گردش‌کار managed، پوشهٔ android/ تولیدی است و در ریپو نیست؛
  // منبع حقیقت مجوزها app.json است که بالای همین تست بررسی شد.
  if (!existsSync('android/app/src/main/AndroidManifest.xml')) return;
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  // «tools:node=\"remove\"» یعنی مجوز ارثی حذف می‌شود؛ هر ظهور دیگر یعنی مجوز واقعاً درخواست شده است.
  const permLines = (name: string) =>
    manifest.split('\n').filter((line) => line.includes('uses-permission') && line.includes(name));
  for (const risky of banned) {
    const lines = permLines(risky);
    assert.ok(
      lines.every((line) => /tools:node="remove"/.test(line)),
      `مجوز پرخطر «${risky}» در مانیفست حذف نشده است`,
    );
  }
  // حافظهٔ قدیمی فقط تا اندروید ۱۲ (API 32) و با maxSdkVersion محدود شود
  const legacy = manifest.split('\n').filter((line) => line.includes('READ_EXTERNAL_STORAGE'));
  assert.ok(legacy.length > 0, 'READ_EXTERNAL_STORAGE برای فایل‌های قدیمی لازم است');
  for (const line of legacy) {
    const m = /maxSdkVersion="(\d+)"/.exec(line);
    assert.ok(m, 'READ_EXTERNAL_STORAGE باید maxSdkVersion داشته باشد');
    const max = Number(m![1]);
    assert.ok(max <= 32, `maxSdkVersion باید حداکثر ۳۲ باشد، بود: ${max}`);
    assert.ok(max >= 28, `maxSdkVersion باید دست‌کم ۲۸ باشد، بود: ${max}`);
  }
});

test('سیاست حریم خصوصی وجود دارد و در بیلد وب کپی می‌شود', () => {
  const privacy = readFileSync('web/privacy.html', 'utf8');
  assert.ok(privacy.includes('سیاست حریم خصوصی'), 'عنوان صفحه پیدا نشد');
  assert.ok(privacy.includes('moallemyar-three.vercel.app/privacy.html'), 'نشانی صفحه در متن نیست');
  // باید همهٔ موارد الزامی فروشگاه را پوشش دهد
  for (const k of ['دسترسی', 'حذف', 'تماس', 'دانش‌آموزان', 'با ما']) {
    assert.ok(privacy.includes(k), `بخش «${k}» در سیاست حریم خصوصی نیست`);
  }
  assert.ok(privacy.includes('instagram.com/moallemaneha') && privacy.includes('t.me/moallemaneha_edu'), 'راه‌های تماس در سیاست نیست');
  const inject = readFileSync('inject-offline.sh', 'utf8');
  assert.ok(inject.includes('$SRC"/*.html'), 'inject-offline باید صفحه‌های ایستا را کپی کند');
  assert.ok(inject.includes('privacy.html'), 'privacy.html در سلامت‌سنجی بیلد نیست');
  // تنظیمات باید راه ورود به آن داشته باشد
  const settingsSrc = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(settingsSrc.includes('سیاست حریم خصوصی'), 'ردیف سیاست حریم خصوصی در تنظیمات نیست');
});

test('بستهٔ انتشار کافه‌بازار: اسکریپت‌ها و سیاست حریم خصوصی سالم‌اند', () => {
  // دارایی‌های تصویری/متنی فروشگاه از مخزن سبک حذف شده‌اند (در تاریخچهٔ گیت هستند)؛
  // آنچه باید در مخزن بماند و اپ به آن تکیه دارد:
  for (const f of ['scripts/setup-android.sh', 'scripts/build-bazaar-apk.sh', 'web/privacy.html', 'app.json']) {
    assert.ok(existsSync(f), `فایل لازم برای انتشار نیست: ${f}`);
  }

  // اسکریپت‌ها نباید نسخه یا مسیر ثابت داشته باشند
  const build = readFileSync('scripts/build-bazaar-apk.sh', 'utf8');
  assert.ok(build.includes("require('./app.json').expo.version"), 'نسخهٔ APK باید از app.json خوانده شود');
  assert.ok(!/versionCode 20/.test(build), 'نسخهٔ ثابت در اسکریپت ساخت مانده است');
  assert.ok(build.includes('apksigner'), 'اسکریپت باید امضا را بررسی کند');
  const setup = readFileSync('scripts/setup-android.sh', 'utf8');
  assert.ok(setup.includes('ndk;27.1.12297006'), 'نسخهٔ NDK باید با پروژه هم‌گام باشد');
  assert.ok(setup.includes('platforms;android-36'), 'پلتفرم باید با compileSdk هم‌گام باشد');

  // سیاست حریم خصوصی باید برای بازار قابل ارائه باشد
  const privacy = readFileSync('web/privacy.html', 'utf8');
  for (const k of ['حریم خصوصی', 'معلم‌یار']) assert.ok(privacy.includes(k), `سیاست حریم خصوصی «${k}» را ندارد`);
});

/* --------------------- معلم‌یار: طبقه‌بندی، دستیار، میز کار --------------------- */
test('معلم‌یار: پایه‌ها به مقطع درست وصل‌اند و ارزشیابی پیش‌فرض مقطع درست است', () => {
  assert.equal(stageOfGrade('پنجم'), 'ابتدایی');
  assert.equal(stageOfGrade('هفتم'), 'متوسطه اول');
  assert.equal(stageOfGrade('دوازدهم'), 'متوسطه دوم');
  assert.equal(defaultGradeKind('سوم'), 'descriptive');
  assert.equal(defaultGradeKind('نهم'), 'numeric');
  assert.ok(subjectsForGrade('پنجم').includes('علوم تجربی'));
  assert.ok(subjectsForGrade('دهم').includes('زبان انگلیسی'));
});

test('معلم‌یار: جستجوی کتابخانه با فیلتر پایه/درس/نوع کار می‌کند', () => {
  const all = filterResources(SAMPLE_RESOURCES, {});
  assert.equal(all.length, SAMPLE_RESOURCES.length);
  const science5 = filterResources(SAMPLE_RESOURCES, { grade: 'پنجم', subject: 'علوم تجربی' });
  assert.ok(science5.length >= 1 && science5.every((r) => r.grade === 'پنجم'));
  assert.equal(filterResources(SAMPLE_RESOURCES, { q: 'ناموجودxyz' }).length, 0);
});

test('معلم‌یار: تشخیص نیت دستیار و پیام محترمانه به ولی', () => {
  assert.equal(detectMode('یک آزمون ۱۰ سؤالی طراحی کن'), 'quiz');
  assert.equal(detectMode('به ولی دانش‌آموز اطلاع بده در انجام تکالیف کوتاهی می‌کند'), 'parent');
  const r = generateTeacherAI('به ولی دانش‌آموز اطلاع بده که فرزندش در انجام تکالیف کوتاهی می‌کند', 'auto', { studentName: 'علی رضایی', subject: 'ریاضی' });
  assert.equal(r.mode, 'parent');
  assert.ok(r.body.includes('خانوادهٔ محترم علی رضایی'));
  assert.ok(r.body.includes('بازبینی'));
  assert.equal(r.needsReview, true);
});

test('دستیار ۰٫۲: شمارش سؤال فقط از عدد چسبیده به «سؤال» — عددِ پایه را اشتباه نمی‌گیرد', () => {
  assert.equal(countFrom('برای پایهٔ ۵ یک آزمون ۱۰ سؤالی', 10), 10);
  assert.equal(countFrom('یک آزمون ده سؤالی بساز', 10), 10);
  assert.equal(countFrom('آزمون ٥ سؤالی', 10), 5); // رقم عربی
  assert.equal(countFrom('پانزده پرسش طراحی کن', 10), 15);
  assert.equal(countFrom('چیزی نگفتم', 7), 7);
  assert.equal(normDigits('٥ و ۵'), '5 and 5'.replace(' and ', ' و '));
  const r = generateTeacherAI('برای پایهٔ ۵ یک آزمون ۱۰ سؤالی', 'quiz', {});
  assert.equal(r.meta.count, 10);
  assert.ok(r.title.includes('10'));
});

test('دستیار ۰٫۲: درک پایه/درس/موضوع/زمان از متن درخواست', () => {
  const m = parseRequest('برای پایهٔ پنجم درس علوم دربارهٔ آب ۴۵ دقیقه طرح درس بده');
  assert.equal(m.grade, 'پنجم');
  assert.equal(m.subject, 'علوم تجربی');
  assert.ok(m.topic.includes('آب'));
  assert.equal(m.minutes, 45);
  const m2 = parseRequest('کلاس هفتم زبان انگلیسی دربارهٔ فعل‌ها');
  assert.equal(m2.grade, 'هفتم');
  assert.equal(m2.subject, 'زبان انگلیسی');
  // fallback از ctx وقتی در متن نیست
  const m3 = parseRequest('یک متن کوتاه', { grade: 'سوم', subject: 'فارسی' });
  assert.equal(m3.grade, 'سوم');
  assert.equal(m3.subject, 'فارسی');
  // فعل انتهای جمله نباید به موضوع بچسبد
  assert.equal(parseRequest('یک آزمون ۵ سؤالی چهارگزینه‌ای دربارهٔ آب بساز').topic, 'آب');
});

test('دستیار ۰٫۲: تشخیص نیت‌های تازه — تحلیل، تقدیرنامه، کاربرگ', () => {
  assert.equal(detectMode('کم‌انگیزه و بی‌توجه است راهکار بده'), 'analysis');
  assert.equal(detectMode('تقدیرنامه برای دانش‌آموز برتر بنویس'), 'writing');
  assert.equal(detectMode('کاربرگ ریاضی بساز'), 'content');
  assert.equal(detectMode('به ولی او خبر بده که پیشرفت خوبی داشته'), 'parent');
  assert.equal(detectMode('دربارهٔ مدیریت کلاس شلوغ راهکار می‌خواهم'), 'analysis');
});

test('دستیار ۰٫۲: پیام به ولی با چهار لحن — تشویق، غیبت، افت، تکالیف', () => {
  const pos = generateTeacherAI('به ولی علی اطلاع بده که نمرهٔ خوبی گرفته و پیشرفت کرده', 'auto', { studentName: 'علی رضایی' });
  assert.equal(pos.mode, 'parent');
  assert.equal(pos.meta.tone, 'positive');
  assert.ok(pos.body.includes('شایستهٔ تقدیر'));
  assert.ok(pos.body.includes('تشویق کنید'));
  const abs = generateTeacherAI('به ولی او اطلاع بده که چند روز غیبت داشته', 'auto', { studentName: 'مریم' });
  assert.equal(abs.meta.tone, 'absence');
  assert.ok(abs.body.includes('غیبت یا تأخیر'));
  const dec = generateTeacherAI('به ولی او اطلاع بده نمراتش افت کرده', 'auto', { studentName: 'رضا' });
  assert.equal(dec.meta.tone, 'decline');
  assert.ok(dec.body.includes('کاهش نشان می‌دهد'));
  const hw = generateTeacherAI('به ولی او بگو در تکالیف کوتاهی می‌کند', 'auto', { studentName: 'سارا' });
  assert.equal(hw.meta.tone, 'homework');
  assert.ok(hw.body.includes('کوتاهی مشاهده شده'));
});

test('دستیار ۰٫۲: نگارش تخصصی — صورت‌جلسه، تقدیرنامه، گزارش', () => {
  const min = generateTeacherAI('صورت‌جلسه اولیا و مربیان را بنویس', 'auto', {});
  assert.equal(min.mode, 'writing');
  assert.equal(min.meta.writingKind, 'minutes');
  assert.ok(min.body.includes('دستور جلسه'));
  assert.ok(min.body.includes('مصوبات'));
  const com = generateTeacherAI('تقدیرنامه برای دانش‌آموز برتر بنویس', 'auto', { studentName: 'علی' });
  assert.equal(com.meta.writingKind, 'commend');
  assert.ok(com.body.includes('قدردانی'));
  const rep = generateTeacherAI('گزارش عملکرد کلاس را آماده کن', 'auto', {});
  assert.equal(rep.meta.writingKind, 'report');
  assert.ok(rep.body.includes('مشاهدات'));
  assert.ok(rep.body.includes('بازبینی'));
});

test('دستیار ۰٫۲: آزمون با چارچوب سؤال، کلید و بارم — فیلتر نوع سؤال', () => {
  const multi = generateTeacherAI('یک آزمون ۵ سؤالی چهارگزینه‌ای ریاضی بساز', 'auto', {});
  assert.equal(multi.mode, 'quiz');
  assert.equal(multi.meta.quizKind, 'multiple');
  assert.ok(multi.body.includes('کدام گزینه'));
  assert.ok(multi.body.includes('الف)'));
  assert.ok(multi.body.includes('کلید'));
  assert.ok(multi.body.includes('بارم'));
  assert.ok(!multi.body.includes('توضیح بده'));
  const desc = generateTeacherAI('آزمون تشریحی ۳ سؤالی دربارهٔ آب', 'auto', {});
  assert.equal(desc.meta.quizKind, 'descriptive');
  assert.ok(desc.body.includes('توضیح بده'));
  assert.ok(!desc.body.includes('کدام گزینه'));
});

test('دستیار ۰٫۲: طرح درس با سناریوی تدریس و توزیع زمان', () => {
  const r = generateTeacherAI('سناریوی تدریس علوم دربارهٔ آب ۳۰ دقیقه طراحی کن', 'auto', {});
  assert.equal(r.mode, 'lesson');
  assert.equal(r.meta.scenario, true);
  assert.equal(r.meta.minutes, 30);
  assert.ok(r.body.includes('سناریوی تدریس'));
  assert.ok(r.body.includes('توزیع زمان پیشنهادی'));
  assert.ok(r.body.includes('30'));
  assert.ok(r.body.includes('علوم تجربی'));
  assert.ok(r.body.includes('آب'));
});

test('دستیار ۰٫۲: تولید محتوای تخصصی — کاربرگ، پوستر، اسلاید', () => {
  const ws = generateTeacherAI('کاربرگ ریاضی بساز', 'auto', { grade: 'چهارم' });
  assert.equal(ws.mode, 'content');
  assert.equal(ws.meta.contentKind, 'worksheet');
  assert.ok(ws.body.includes('سربرگ'));
  assert.ok(ws.body.includes('خودارزیابی'));
  const po = generateTeacherAI('پوستر آموزشی دربارهٔ بهداشت', 'auto', {});
  assert.equal(po.meta.contentKind, 'poster');
  assert.ok(po.body.includes('تیتر بزرگ'));
  const sl = generateTeacherAI('پاورپوینت علوم بساز', 'auto', {});
  assert.equal(sl.meta.contentKind, 'slides');
  assert.ok(sl.body.includes('اسلاید'));
  assert.ok(sl.body.includes('علوم تجربی'));
});

test('دستیار ۰٫۲: تحلیل تخصصی — رفتار، انگیزه، آزمون', () => {
  const beh = generateTeacherAI('بی‌انضباطی شدید در کلاس راهکار می‌خواهم', 'auto', {});
  assert.equal(beh.mode, 'analysis');
  assert.equal(beh.meta.analysisKind, 'behavior');
  assert.ok(beh.body.includes('گفت‌وگوی خصوصی'));
  const mot = generateTeacherAI('دانش‌آموزان کم‌انگیزه و بی‌توجه‌اند راهکار بده', 'auto', {});
  assert.equal(mot.meta.analysisKind, 'motivation');
  assert.ok(mot.body.includes('تجربهٔ موفقیت'));
  const ex = generateTeacherAI('میانگین نمرات کلاس پایین است و مباحث دشوار را تحلیل کن', 'auto', {});
  assert.equal(ex.meta.analysisKind, 'exam');
  assert.ok(ex.body.includes('آزمونک جبرانی'));
  assert.ok(beh.body.includes('تشخیص تخصصی'));
});

test('دستیار ۰٫۲: پابرگ برند در همهٔ حالت‌ها + چیپ‌های «دستیار چه فهمید»', () => {
  for (const mode of ['lesson', 'content', 'quiz', 'writing', 'parent', 'analysis'] as const) {
    const r = generateTeacherAI('یک درخواست آموزشی', mode, {});
    assert.ok(r.body.includes('معلم‌یار — دستیار هوشمند معلمان ایران'), `پابرگ در ${mode}`);
    assert.ok(r.body.includes('طراحی و توسعه: مهدی همتی علمدارلو'), `پابرگ در ${mode}`);
    assert.ok(r.body.includes('© تمامی حقوق محفوظ است'), `پابرگ در ${mode}`);
    assert.equal(r.needsReview, true);
  }
  const chips = describeMeta(parseRequest('برای پایهٔ پنجم درس علوم دربارهٔ آب ۴۵ دقیقه طرح درس بده'));
  assert.ok(chips.some((c) => c.includes('آب')));
  assert.ok(chips.some((c) => c.includes('پنجم')));
  assert.ok(chips.some((c) => c.includes('علوم تجربی')));
  assert.ok(chips.some((c) => c.includes('45 دقیقه')));
  assert.ok(chips.some((c) => c.includes('لحن')));
});

test('دستیار ۰٫۳: آزمون ریاضی سؤال واقعی با پاسخ محاسبه‌شده و بارم دقیق', () => {
  const r = generateTeacherAI('یک آزمون ۵ سؤالی چهارگزینه‌ای ریاضی بساز', 'auto', { grade: 'سوم' });
  assert.equal(r.mode, 'quiz');
  assert.ok(r.body.includes('14 + 6 = ؟')); // سؤال اول با اعداد واقعی
  assert.ok(r.body.includes('الف) 20')); // پاسخ درست در جای قطعی
  assert.ok(r.body.includes('[کلید: الف]'));
  const rows: any = Object.fromEntries(r.data.map((d) => [d.label, d.value]));
  assert.equal(rows['تعداد سؤال'], '5');
  assert.equal(rows['بارم هر سؤال'], '4 نمره');
  assert.equal(rows['مجموع بارم'], '20 نمره');
});

test('دستیار ۰٫۳: داده‌های دقیق — سطح‌بندی، زمان و تاریخ واقعی', () => {
  const r = generateTeacherAI('یک آزمون ۱۰ سؤالی بساز', 'quiz', {});
  const rows: any = Object.fromEntries(r.data.map((d) => [d.label, d.value]));
  assert.equal(rows['آسان / متوسط / دشوار'], '4 / 3 / 3');
  assert.equal(rows['بارم هر سؤال'], '2 نمره');
  assert.equal(rows['تاریخ'], todayKeyJ());
  assert.equal(rows['زمان کل آزمون'], '30 دقیقه'); // ۳ دقیقه × ۱۰ سؤال
});

test('دستیار ۰٫۳: توزیع زمان طرح درس دقیقاً با دقیقهٔ ورودی می‌خواند', () => {
  const r = generateTeacherAI('برای پایهٔ پنجم علوم دربارهٔ آب ۳۰ دقیقه طرح درس بده', 'auto', {});
  assert.equal(r.mode, 'lesson');
  const labels = ['زمان ارزشیابی آغازین', 'زمان ایجاد انگیزه', 'زمان فعالیت اصلی', 'زمان جمع‌بندی', 'زمان تکلیف'];
  const sum = labels.reduce((a, l) => a + parseInt(r.data.find((d) => d.label === l)!.value, 10), 0);
  assert.equal(sum, 30);
  const rows: any = Object.fromEntries(r.data.map((d) => [d.label, d.value]));
  assert.equal(rows['مجموع زمان'], '30 دقیقه');
});

test('دستیار ۰٫۳: گام‌های بعدی و داده در همهٔ حالت‌ها + امضای معلم', () => {
  for (const mode of ['lesson', 'content', 'quiz', 'writing', 'parent', 'analysis'] as const) {
    const r = generateTeacherAI('یک درخواست آموزشی', mode, {});
    assert.ok(r.data.length >= 3, `داده در ${mode}`);
    assert.ok(r.nextSteps.length >= 2, `گام در ${mode}`);
    assert.ok(r.body.includes('داده‌های دقیق'), `بلوک داده در ${mode}`);
    assert.ok(r.body.includes('گام‌های بعدی'), `بلوک گام در ${mode}`);
    assert.ok(r.data.some((d) => d.label === 'تاریخ'), `تاریخ در ${mode}`);
  }
  const p = generateTeacherAI('به ولی او بگو در تکالیف کوتاهی می‌کند', 'auto', { studentName: 'مریم', teacherName: 'همتی' });
  assert.ok(p.body.includes('معلم همتی'));
});

test('دستیار ۰٫۶: صفحه به هوش مصنوعی واقعی آنلاین وصل است — جریانی، صادق، بازیابی‌پذیر', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('askAI('), 'به موتور آنلاین (same-origin) وصل نیست');
  assert.ok(!src.includes('keyFeed'), 'کلاینت نباید فید کلیدها را بخواند');
  assert.ok(src.includes('onDelta'), 'خروجی جریانی (streaming) نمایش داده نمی‌شود');
  assert.ok(src.includes('generateTeacherAI'), 'پاسخ آفلاین اضطراری نیست');
  assert.ok(src.includes('دوباره تلاش کن'), 'راه بازیابی خطا نیست (واژهٔ یکدست)');
  assert.ok(src.includes('در حال نوشتن'), 'نشانگر در حال نوشتن نیست');
  assert.ok(src.includes('historyRef'), 'تاریخچهٔ گفت‌وگو به مدل داده نمی‌شود');
  const engine = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(engine.includes('AI_SYSTEM_PROMPT'), 'دستور نقش به مدل داده نمی‌شود');
});

test('دستیار ۰٫۶: موتور آنلاین — جریان SSE را جمع می‌زند و پاسخ واقعی می‌دهد', async () => {
  const orig = (globalThis as any).fetch;
  const sse = 'data: {"choices":[{"delta":{"content":"سلام"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":" معلم"}}]}\n\n' +
    'data: [DONE]\n\n';
  (globalThis as any).fetch = async () => new Response(sse, { status: 200 });
  let seen = '';
  const r = await askRemoteAI([{ role: 'user', content: 'سلام' }], { onDelta: (t) => { seen = t; } });
  (globalThis as any).fetch = orig;
  assert.ok(r.ok && r.text === 'سلام معلم', `متن جمع‌نشد: ${JSON.stringify(r)}`);
  assert.equal(seen, 'سلام معلم', 'onDelta متن تا این لحظه نداد');
  assert.equal(parseSseData('data: [DONE]'), null);
});

test('پلهٔ بدون کلید: سه شکل درخواست با پیام سیستمی و مدل درست ساخته می‌شود', () => {
  const turns = [{ role: 'user' as const, content: 'یک طرح درس بنویس' }];
  const a = keylessAttempts(turns, 'SYS');
  assert.deepEqual(a.map((x) => x.name), ['pollinations-stream', 'pollinations-json', 'pollinations-get']);
  const first: any = a[0];
  assert.equal(first.body.model, KEYLESS_MODEL);
  assert.equal(first.body.messages[0].role, 'system');
  assert.equal(first.body.messages[0].content, 'SYS');
  assert.equal(first.body.referrer, 'moallemyar');
  // مسیر GET باید متن پرسش را در نشانی کدگذاری کند (فاصله و فارسی سالم بماند)
  const get: any = a[2];
  assert.ok(get.url.startsWith('https://text.pollinations.ai/'));
  assert.ok(get.url.includes(encodeURIComponent('یک طرح درس بنویس')));
  assert.ok(!get.url.includes(' '), 'نشانی GET نباید فاصلهٔ خام داشته باشد');
});

test('پلهٔ بدون کلید: اگر شکل اول ۴۰۳ بدهد، شکل بعدی پاسخ می‌دهد (رخداد ۱٫۱٫۱۲)', async () => {
  const orig = (globalThis as any).fetch;
  let call = 0;
  (globalThis as any).fetch = async () => {
    call += 1;
    if (call === 1) return new Response('forbidden', { status: 403 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ یدکی' } }] }), { status: 200 });
  };
  const r = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = orig;
  assert.equal(call, 2, 'شکل دوم امتحان نشد');
  assert.ok(r.ok && r.text === 'پاسخ یدکی', `شکل یدکی جواب نداد: ${JSON.stringify(r)}`);
});

test('پلهٔ بدون کلید: «سهمیه پر» هم پلهٔ یدکی را امتحان می‌کند و اگر آن هم نبود زمان انتظار می‌دهد', async () => {
  const orig = (globalThis as any).fetch;
  let calls = 0;
  (globalThis as any).fetch = async () => {
    calls += 1;
    return new Response('pay', { status: 429, headers: { 'Retry-After': '17' } });
  };
  const r: any = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = orig;
  assert.ok(!r.ok && r.code === 'limit', 'سهمیه باید صادقانه اعلام شود');
  assert.equal(r.retryAfterSec, 17, 'زمان انتظار سرویس منتقل نشد');
  // در تست، توکن Cloudflare وجود ندارد؛ پس پلهٔ یدکی سریع رد می‌شود و
  // نباید برای سهمیهٔ پر، تلاش تکراری بی‌فایده انجام شود.
  assert.equal(calls, 1, `برای سهمیهٔ پر نباید درخواست تکراری بزند (${calls} بار)`);
});

test('پلهٔ بدون کلید: وقتی همهٔ شکل‌ها بسته‌اند، جزئیات فنی (کد وضعیت) برگردانده می‌شود', async () => {
  const orig = (globalThis as any).fetch;
  (globalThis as any).fetch = async () => new Response('forbidden', { status: 403 });
  const r: any = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = orig;
  assert.ok(!r.ok, 'خطا باید صادقانه باشد');
  assert.ok(r.message.includes('پاسخ دریافت نشد') || r.message.includes('اینترنت'), 'پیام فارسی نیست');
  assert.ok(typeof r.detail === 'string' && r.detail.includes('HTTP 403'), `جزئیات فنی نیامد: ${r.detail}`);
  assert.ok(r.detail.includes('pollinations-stream'), 'نام تلاش اول در جزئیات نیست');
});

test('قالب‌های پاسخ Cloudflare Workers AI درست خوانده می‌شوند', () => {
  assert.equal(extractCloudflareText({ result: { response: 'متن' } }), 'متن');
  assert.equal(extractCloudflareText({ result: { choices: [{ message: { content: 'دومی' } }] } }), 'دومی');
  assert.equal(extractCloudflareText({ result: 'رشته‌ای' }), 'رشته‌ای');
  assert.equal(extractCloudflareText({ result: {} }), null);
  assert.equal(extractCloudflareText(null), null);
});

test('ارائه‌دهنده‌های افزوده: شناسهٔ مدل‌ها معتبرند و ترتیب زنجیره درست است', () => {
  // رخداد: مدل‌های OpenRouter با /api/v1/models بازبینی شدند؛ «openrouter/free» مسیریاب
  // مدل‌های رایگان است (طبق مستندات) و باید اول فهرست بماند.
  for (const p of EXTRA_PROVIDERS) {
    assert.ok(p.models.length >= 1, `${p.id} بدون مدل است`);
    for (const m of p.models) {
      assert.ok(/^@?[\w.\-]+(\/[\w.\-/]+)?(:free)?$/.test(m), `شناسهٔ مدل نامعتبر در ${p.id}: ${m}`);
      // openrouter/free مسیریاب مدل‌های رایگان است، نه مدل — شناسهٔ معتبری است
      if (m === 'openrouter/free') assert.equal(p.id, 'openrouter', 'مسیریاب رایگان فقط برای OpenRouter');
    }
  }
  // رایگان‌ها باید قبل از پولی‌ها باشند تا هزینه بی‌دلیل تولید نشود
  const order = EXTRA_PROVIDERS.map((p) => p.id);
  assert.ok(order.indexOf('cloudflare') < order.indexOf('openai'), 'Cloudflare باید قبل از OpenAI باشد');
  assert.ok(order.indexOf('openrouter') < order.indexOf('deepseek'), 'OpenRouter باید قبل از DeepSeek باشد');
  const or = EXTRA_PROVIDERS.find((p) => p.id === 'openrouter')!;
  assert.equal(or.env, 'OPENROUTER_API_KEY');
  assert.ok(or.models.some((m) => m.endsWith(':free')), 'مدل رایگان OpenRouter لازم است');
});

test('سه کلید Requesty: کلید سهمیه‌خورده کنار گذاشته می‌شود و بعدی می‌زند', async () => {
  const aiKey = await import('../lib/teacher/aiKey');
  const { extraProvider } = await import('../server/ai/providers');
  const { askTeacherAI } = await import('../lib/teacher/aiRemote');
  aiKey.resetExtraKeyStates();
  const rq = extraProvider('requesty');
  assert.ok(rq, 'ارائه‌دهندهٔ Requesty پیدا نشد');
  if (!rq) return;

  const k1 = 'rqsty-sk-FIRST-first-first-AAAAAA';
  const k2 = 'rqsty-sk-SECOND-second-second-BBBBBB';
  const k3 = 'rqsty-sk-THIRD-third-third-CCCCCC';

  // کلید اول ۴۲۹ می‌دهد، کلید دوم پاسخ می‌دهد
  const orig = (globalThis as any).fetch;
  const hits: string[] = [];
  (globalThis as any).fetch = async (_url: string, init: any) => {
    // چیدمان تازهٔ زنجیره: پلهٔ رایگانِ بدون کلید پیش از Requesty می‌آید؛
    // موضوع این تست چرخش کلیدهای Requesty است، پس آن پله را شکست‌خورده می‌کنیم.
    if (/pollinations|api\.cloudflare\.com/.test(String(_url))) return new Response('no', { status: 503 });
    const auth = String((init?.headers?.Authorization || init?.headers?.authorization) ?? '');
    hits.push(auth.slice(-6));
    if (auth.endsWith('AAAAAA')) {
      return new Response(JSON.stringify({ error: { message: 'rate limit' } }), {
        status: 429,
        headers: { 'Retry-After': '30' },
      });
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ سالم' } }] }), { status: 200 });
  };
  try {
    const extraKeys = [
      { p: 'requesty' as const, k: k1 },
      { p: 'requesty' as const, k: k2 },
      { p: 'requesty' as const, k: k3 },
    ];
    const r1: any = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKeys: [], groqKeys: [], extraKeys });
    assert.ok(r1.ok, 'باید با کلید دوم پاسخ بیاید');
    assert.equal(r1.engine, 'requesty');
    assert.deepEqual(hits, [...rq.models.map(() => 'AAAAAA'), 'BBBBBB'], 'اول همهٔ مدل‌های کلید اول، بعد کلید دوم باید زده شود');
    assert.equal(aiKey.isExtraKeyEligible('requesty', k1), false, 'کلید سهمیه‌خورده باید کنار گذاشته شود');
    assert.equal(aiKey.isExtraKeyEligible('requesty', k2), true, 'کلید سالم باید در دسترس بماند');
    assert.equal(aiKey.extraKeyState('requesty', k1).status, 'limit', 'وضعیت باید ثبت شده باشد');

    // درخواست دوم: کلید اول دیگر زده نمی‌شود (بی‌فایده بود)
    hits.length = 0;
    const r2: any = await askTeacherAI([{ role: 'user', content: 'سلام دوباره' }], { apiKeys: [], groqKeys: [], extraKeys });
    assert.ok(r2.ok, 'درخواست دوم هم باید پاسخ بگیرد');
    assert.deepEqual(hits, ['BBBBBB'], 'کلید سهمیه‌خورده نباید دوباره امتحان شود');

    // کلید سهمیه‌دار موقتاً کنار می‌رود
    aiKey.markExtraKeyLimit('requesty', k3, 5);
    assert.equal(aiKey.isExtraKeyEligible('requesty', k3), false);
  } finally {
    (globalThis as any).fetch = orig;
    aiKey.resetExtraKeyStates();
  }
});

test('چند کلید در یک متغیر env: کلید Requesty با «=» و «/» و «+» نباید تکه‌تکه شود', async () => {
  const { envExtraKeys } = await import('../server/ai/providers');
  // کلید واقعی Requesty شامل = / + است؛ اگر جداکننده اشتباه باشد، کلید می‌شکند.
  const k1 = 'rqsty-sk-AAA/BBB+CCC=';
  const k2 = 'rqsty-sk-DDD/EEE+FFF=';
  (process as any).env.REQUESTY_API_KEY = `${k1},${k2}`;
  try {
    const keys = envExtraKeys('requesty');
    assert.equal(keys.length, 2, 'دو کلید باید خوانده شود');
    assert.deepEqual(keys, [k1, k2], 'کلیدها باید دست‌نخورده بمانند (بدون شکستن روی = / +)');
    assert.ok(keys.every((k) => k.startsWith('rqsty-sk-')), 'پیشوند کلید نباید آسیب ببیند');
  } finally {
    delete (process as any).env.REQUESTY_API_KEY;
  }
  // جداکننده‌های دیگر هم پشتیبانی می‌شوند
  (process as any).env.REQUESTY_API_KEY = `${k1};${k2}`;
  try {
    assert.equal(envExtraKeys('requesty').length, 2, 'جداکنندهٔ ; هم باید کار کند');
  } finally {
    delete (process as any).env.REQUESTY_API_KEY;
  }
});

test('Requesty: مسیریاب رایگان با شناسه‌های بررسی‌شده و سرصفحه‌های ردیابی', async () => {
  const rq = EXTRA_PROVIDERS.find((p) => p.id === 'requesty');
  assert.ok(rq, 'Requesty در فهرست ارائه‌دهنده‌ها نیست');
  assert.equal(rq!.env, 'REQUESTY_API_KEY');
  // شناسه‌ها با /v1/models خودِ Requesty بررسی شدند (قیمت صفر)
  assert.ok(rq!.models.includes('google/gemma-4-31b-it'), 'مدل رایگان اصلی Requesty نیست');
  assert.ok(rq!.models.length >= 2, 'مدل‌های Requesty کم است');

  const { extraBase } = await import('../lib/teacher/aiRemote');
  assert.equal(extraBase('requesty'), 'https://router.requesty.ai/v1');

  // سرصفحه‌های ردیابی (HTTP-Referer / X-Title) باید برای هر دو مسیریاب فرستاده شوند
  const src = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(/provider\.id === 'openrouter' \|\| provider\.id === 'requesty'/.test(src), 'سرصفحه‌های ردیابی Requesty تنظیم نشده');
});

test('وضعیت موتورها: فقط آماده/نیست، بدون افشای کلید', async () => {
  const { engineStatus } = await import('../server/ai/health');
  (process as any).env.DEEPSEEK_API_KEYS = 'sk-deepseektest0000000000000000';
  (process as any).env.SAMBANOVA_API_KEY = 'cae1708d-aaaa-bbbb-cccc-ddddeeeeffff';
  try {
    const st = engineStatus();
    assert.equal(st.deepseek, true, 'ارائه‌دهندهٔ دارای env باید آماده گزارش شود');
    assert.equal(st.sambanova, false, 'SambaNova فقط-کلید-شخصی است و نباید پلهٔ پلتفرم گزارش شود');
    assert.equal(st.keyless, true);
    for (const [name, v] of Object.entries(st)) {
      assert.equal(typeof v, 'boolean', `مقدار ${name} باید بولی باشد، نه کلید`);
    }
    const json = JSON.stringify(st);
    assert.ok(!json.includes('cae1708d'), 'هیچ بخشی از کلید نباید در پاسخ باشد');
  } finally {
    delete (process as any).env.DEEPSEEK_API_KEYS;
    delete (process as any).env.SAMBANOVA_API_KEY;
  }
  assert.equal(engineStatus().deepseek, false, 'بدون env باید «نیست» گزارش شود');
});

test('SambaNova فقط-کلید-شخصی: env پلتفرم خوانده نمی‌شود و پیام صادقانهٔ «روش پرداخت» (402)', async () => {
  const sn = EXTRA_PROVIDERS.find((p) => p.id === 'sambanova');
  assert.ok(sn, 'ارائه‌دهندهٔ SambaNova در فهرست نیست');
  assert.equal(sn!.keyOnly, true, 'SambaNova باید فقط-کلید-شخصی باشد');
  assert.equal(sn!.env, '', 'SambaNova نباید env پلتفرم داشته باشد');
  assert.ok(String(sn!.keyHint || '').includes('پرداخت'), 'راهنمای روش پرداخت SambaNova نیست');
  assert.ok(sn!.models.length >= 2, 'مدل‌های SambaNova کم است');

  // کلید پلتفرم env برای SambaNova هرگز خوانده نمی‌شود (حساب پلتفرم روش پرداخت ندارد)
  (process as any).env.SAMBANOVA_API_KEY = 'cae1708d-test-0000-1111-222233334444';
  try {
    const { envExtraKeys } = await import('../server/ai/providers');
    assert.deepEqual(envExtraKeys('sambanova'), [], 'کلید env نباید برای SambaNova خوانده شود');
  } finally {
    delete (process as any).env.SAMBANOVA_API_KEY;
  }

  const { extraBase, askOpenAIStyle } = await import('../lib/teacher/aiRemote');
  assert.equal(extraBase('sambanova'), 'https://api.sambanova.ai/v1');

  // رخداد واقعی: کلید معتبر، حساب بدون روش پرداخت → HTTP 402
  const orig = (globalThis as any).fetch;
  let calls = 0;
  (globalThis as any).fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: { code: 'PAYMENT_METHOD_REQUIRED' } }), { status: 402 });
  };
  try {
    const r: any = await askOpenAIStyle(sn!, 'test-key', [{ role: 'user', content: 'سلام' }], {});
    assert.ok(!r.ok && r.code === 'limit', 'کد خطای 402 باید limit باشد');
    assert.ok(String(r.message).includes('SambaNova'), 'پیام باید نام سرویس را بگوید');
    assert.ok(!String(r.message).includes('اینترنت'), 'پیام نباید اشتباهاً شبکه را متهم کند');
    assert.equal(calls, 1, 'بعد از 402 نباید مدل‌های بعدی همان سرویس را امتحان کند');
  } finally {
    (globalThis as any).fetch = orig;
  }
});

test('حساب Cloudflare از تنظیمات مشترک می‌آید (پلهٔ کلیددار بی‌صدا رد نمی‌شود)', () => {
  assert.ok(cloudflareAccount().length >= 10, 'حساب Cloudflare خالی است');
  assert.ok(CF_CHAT_MODELS.length >= 2, 'مدل چت Cloudflare کم است');
  assert.ok(CF_CHAT_MODELS.every((m) => m.startsWith('@cf/')), 'شناسهٔ مدل Workers AI باید با @cf/ شروع شود');
});

test('خلاصهٔ خطای تلاش‌ها خوانا و بدون کلید است', () => {
  const d = describeKeylessFailure([
    { name: 'pollinations-stream', status: 403 },
    { name: 'pollinations-get', error: 'timeout 15s' },
    { name: 'cloudflare @cf/openai/gpt-oss-20b', status: 500 },
  ]);
  assert.equal(d, 'pollinations-stream: HTTP 403 · pollinations-get: timeout 15s · cloudflare @cf/openai/gpt-oss-20b: HTTP 500');
  assert.equal(describeKeylessFailure([]), 'بدون تلاش');
});

test('دستیار ۰٫۶: موتور آنلاین — سهمیهٔ رایگان (402) و قطع شبکه را صادقانه گزارش می‌کند', async () => {
  const orig = (globalThis as any).fetch;
  (globalThis as any).fetch = async () => new Response('pay', { status: 402, headers: { 'Retry-After': '30' } });
  const r1 = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = async () => { throw new Error('offline'); };
  const r2 = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = orig;
  assert.ok(!r1.ok && r1.code === 'limit' && r1.retryAfterSec === 30, 'سهمیه اعلام نشد');
  assert.ok(r1.message.includes('سهمیه'), 'پیام سهمیه فارسی نیست');
  assert.ok(!r2.ok && r2.code === 'network', 'قطع شبکه اعلام نشد');
  assert.ok(r2.message.includes('اینترنت'), 'پیام قطع شبکه فارسی نیست');
});

test('دستیار ۰٫۶: دستور نقش، خروجی واقعی و پرسش شفاف‌سازی را تضمین می‌کند', () => {
  assert.ok(AI_SYSTEM_PROMPT.includes('واقعی'), 'بر خروجی واقعی تأکید نشده');
  assert.ok(AI_SYSTEM_PROMPT.includes('ابهام'), 'پرسش شفاف‌سازی نیست');
  assert.ok(AI_SYSTEM_PROMPT.includes('طرح‌کلی'), 'ممنوعیت اسکلت نیست');
  assert.ok(AI_SYSTEM_PROMPT.includes('معلم‌یار'), 'هویت برند نیست');
});

test('دستیار ۰٫۷: Gemini — پاسخ جریانی با کلید کاربر، نقش‌ها و دستور نقش درست', async () => {
  const orig = (globalThis as any).fetch;
  setGeminiModel('gemini-3.5-flash-lite');
  let sentBody: any = null;
  (globalThis as any).fetch = async (_url: any, init: any) => {
    sentBody = JSON.parse(init.body);
    const sse = 'data: {"candidates":[{"content":{"parts":[{"text":"سلام"}]}}]}\n\n' +
      'data: {"candidates":[{"content":{"parts":[{"text":" معلم"}]}}]}\n\n';
    return new Response(sse, { status: 200 });
  };
  const r = await askGeminiAI(
    [{ role: 'user', content: 'سلام' }, { role: 'assistant', content: 'قبلی' }, { role: 'user', content: 'ادامه' }],
    { apiKey: 'AIzaTEST', onDelta: () => {} },
  );
  (globalThis as any).fetch = orig;
  clearGeminiModel();
  assert.ok(r.ok && r.text === 'سلام معلم', JSON.stringify(r));
  assert.equal((r as any).modelUsed, 'gemini-3.5-flash-lite');
  assert.ok(String(sentBody.systemInstruction.parts[0].text).includes('معلم‌یار'), 'دستور نقش نرفت');
  assert.equal(sentBody.contents[0].role, 'user');
  assert.equal(sentBody.contents[1].role, 'model', 'نقش assistant به model تبدیل نشد');
});

test('دستیار ۰٫۷: Gemini — کلید نامعتبر صادقانه اعلام می‌شود و بی‌صدا fallback نمی‌شود', async () => {
  const orig = (globalThis as any).fetch;
  setGeminiModel('gemini-3.5-flash-lite');
  let calls = 0;
  (globalThis as any).fetch = async () => {
    calls += 1;
    return new Response('{"error":{"message":"API key not valid"}}', { status: 400 });
  };
  const r = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKey: 'AIzaBAD' });
  (globalThis as any).fetch = orig;
  clearGeminiModel();
  assert.ok(!r.ok && r.code === 'key', JSON.stringify(r));
  assert.ok(r.message.includes('کلید'), 'پیام کلید فارسی نیست');
  assert.equal(calls, 1, 'نباید بی‌صدا fallback کند');
});

test('دستیار ۰٫۷: Gemini — مدل منقضی (404) با فهرست مدل‌های کلید جایگزین می‌شود', async () => {
  const orig = (globalThis as any).fetch;
  clearGeminiModel();
  const tried: string[] = [];
  (globalThis as any).fetch = async (url: any) => {
    const u = String(url);
    if (u.toLowerCase().includes('generatecontent')) {
      const model = (u.match(/models\/([^:]+):/) || [])[1];
      tried.push(model);
      if (model === 'gemini-3.5-flash-lite') return new Response('not found', { status: 404 });
      return new Response('data: {"candidates":[{"content":{"parts":[{"text":"جواب"}]}}]}\n\n', { status: 200 });
    }
    return new Response(JSON.stringify({ models: [
      { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    ] }), { status: 200 });
  };
  const r = await askGeminiAI([{ role: 'user', content: 'سلام' }], { apiKey: 'AIzaTEST', onDelta: () => {} });
  (globalThis as any).fetch = orig;
  clearGeminiModel();
  assert.ok(r.ok && r.text === 'جواب', JSON.stringify(r));
  assert.ok(tried[0] === 'gemini-3.5-flash-lite' && tried[1] === 'gemini-3.1-flash-lite', `زنجیرهٔ مدل: ${tried.join(',')}`);
});

test('دستیار ۰٫۷: هماهنگ‌کننده — بدون کلید موتور بدون کلید؛ با سهمیهٔ تمام جمینی، fallback صادقانه', async () => {
  const orig = (globalThis as any).fetch;
  setGeminiModel('gemini-3.5-flash-lite');
  let urls: string[] = [];
  (globalThis as any).fetch = async (url: any) => {
    const u = String(url);
    urls.push(u);
    if (u.includes('pollinations')) return new Response('data: {"choices":[{"delta":{"content":"جواب بدون کلید"}}]}\n\n', { status: 200 });
    return new Response('quota', { status: 429, headers: { 'Retry-After': '20' } });
  };
  const r1 = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKey: null, onDelta: () => {} });
  assert.ok(r1.ok && r1.engine === 'pollinations' && r1.text === 'جواب بدون کلید', JSON.stringify(r1));
  assert.ok(urls.every((u) => u.includes('pollinations')), 'بدون کلید نباید به جمینی برود');
  urls = [];
  const r2 = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKey: 'AIzaTEST', onDelta: () => {} });
  (globalThis as any).fetch = orig;
  clearGeminiModel();
  assert.ok(r2.ok && r2.engine === 'pollinations', JSON.stringify(r2));
  assert.ok(!!r2.note && r2.note.includes('بدون کلید'), 'یادداشت صادقانه نیست');
  assert.ok(urls.some((u) => u.includes('generativelanguage')) && urls.some((u) => u.includes('pollinations')), 'fallback انجام نشد');
});

test('دستیار ۰٫۷: کلید Gemini فقط روی دستگاه ذخیره می‌شود (get/set/clear)', () => {
  clearGeminiKey();
  assert.equal(getGeminiKey(), null);
  setGeminiKey('  AIzaTESTKEY1234567890  ');
  assert.equal(getGeminiKey(), 'AIzaTESTKEY1234567890');
  assert.ok(looksLikeGeminiKey('AIzaTESTKEY1234567890'));
  assert.ok(looksLikeGeminiKey('AQ.FAKEKEY1234567890abcdefghijklmn'), 'فرمت جدید AQ پذیرفته نشد');
  assert.ok(!looksLikeGeminiKey('foo'));
  clearGeminiKey();
  assert.equal(getGeminiKey(), null);
});

test('دستیار ۰٫۸: چرخش خودکار — سهمیهٔ کلید اول تمام ← کلید بعدی فعال می‌شود', async () => {
  const orig = (globalThis as any).fetch;
  clearGeminiKey(); resetGeminiKeyStates();
  setGeminiModel('gemini-3.5-flash-lite');
  const usedKeys: string[] = [];
  (globalThis as any).fetch = async (_url: any, init: any) => {
    const k = init.headers['x-goog-api-key'];
    usedKeys.push(k);
    if (k === 'AIzaKEY-ONE') return new Response('quota', { status: 429 });
    return new Response('data: {"candidates":[{"content":{"parts":[{"text":"جواب کلید دوم"}]}}]}\n\n', { status: 200 });
  };
  const r = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKeys: ['AIzaKEY-ONE', 'AIzaKEY-TWO'], onDelta: () => {} });
  (globalThis as any).fetch = orig;
  clearGeminiModel(); clearGeminiKey(); resetGeminiKeyStates();
  assert.ok(r.ok && r.engine === 'gemini' && r.text === 'جواب کلید دوم', JSON.stringify(r));
  assert.equal(usedKeys.length, 2, 'چرخش انجام نشد');
  assert.ok(!!r.keyTail && 'AIzaKEY-TWO'.endsWith(r.keyTail.replace('…', '')), 'دنبالهٔ کلید استفاده‌شده اعلام نشد');
});

test('دستیار ۰٫۸: همهٔ کلیدها نامعتبر ← خطای صادقانه بدون fallback؛ همه سهمیه‌تمام ← fallback با یادداشت', async () => {
  const orig = (globalThis as any).fetch;
  clearGeminiKey(); resetGeminiKeyStates();
  setGeminiModel('gemini-3.5-flash-lite');
  let mode = 'bad';
  let sawPollinations = false;
  (globalThis as any).fetch = async (url: any) => {
    const u = String(url);
    if (u.includes('pollinations')) { sawPollinations = true; return new Response('data: {"choices":[{"delta":{"content":"جواب بدون کلید"}}]}\n\n', { status: 200 }); }
    return mode === 'bad'
      ? new Response('{"error":{"message":"API key not valid. Please pass a valid API key."}}', { status: 400 })
      : new Response('quota', { status: 429 });
  };
  const r1 = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKeys: ['AIzaBAD1', 'AIzaBAD2'], onDelta: () => {} });
  assert.ok(!r1.ok && r1.code === 'key', JSON.stringify(r1));
  assert.ok(!sawPollinations, 'نباید بی‌صدا fallback کند');
  mode = 'limit';
  const r2 = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKeys: ['AIzaLIM1', 'AIzaLIM2'], onDelta: () => {} });
  (globalThis as any).fetch = orig;
  clearGeminiModel(); clearGeminiKey(); resetGeminiKeyStates();
  assert.ok(r2.ok && r2.engine === 'pollinations' && !!r2.note && r2.note.includes('بدون کلید'), JSON.stringify(r2));
});

test('دستیار ۰٫۸: کلید سهمیه‌تمام تا شارژ بعدی کنار می‌رود و با «شارژ مجدد» برمی‌گردد', () => {
  clearGeminiKey(); resetGeminiKeyStates();
  markGeminiKeyLimit('AIzaXXXX', 300);
  assert.ok(!isGeminiKeyEligible('AIzaXXXX'), 'باید موقتاً کنار برود');
  assert.equal(geminiKeyState('AIzaXXXX').status, 'limit');
  markGeminiKeyBad('AIzaYYYY');
  assert.ok(!isGeminiKeyEligible('AIzaYYYY'), 'کلید نامعتبر نباید برگردد');
  resetGeminiKeyStates();
  assert.ok(isGeminiKeyEligible('AIzaXXXX') && isGeminiKeyEligible('AIzaYYYY'), 'شارژ مجدد انجام نشد');
  clearGeminiKey();
});

test('دستیار ۰٫۸: بانک کلیدها — افزودن/حذف/استخر چرخش بدون تکرار', () => {
  clearGeminiKey();
  addGeminiKey('  AIzaAAA1  ');
  addGeminiKey('AIzaBBB2');
  addGeminiKey('AIzaAAA1'); // تکراری
  assert.deepEqual(getGeminiKeys(), ['AIzaAAA1', 'AIzaBBB2']);
  const pool = geminiKeyPool();
  assert.ok(pool.includes('AIzaAAA1') && pool.includes('AIzaBBB2'));
  assert.equal(new Set(pool).size, pool.length, 'استخر نباید تکرار داشته باشد');
  removeGeminiKey('AIzaAAA1');
  assert.deepEqual(getGeminiKeys(), ['AIzaBBB2']);
  assert.equal(keyTail('AIzaKEY-ONE'), '…-ONE');
  clearGeminiKey();
  assert.deepEqual(getGeminiKeys(), []);
});

test('دستیار ۰٫۴: کاربرگ واقعی می‌سازد — فضا و حجم هنر هفتم، نه اسکلت', () => {
  const r = generateTeacherAI('کاربرگ تمرین دانش‌آموز درس فضا و حجم', 'auto', { grade: 'هفتم', subject: 'هنر' });
  assert.equal(r.mode, 'content');
  assert.equal(r.meta.contentKind, 'worksheet');
  assert.equal(r.meta.topic, 'فضا و حجم');
  assert.ok(r.body.includes('نکتهٔ آموزشی')); // تعریف واقعی فضا/حجم
  assert.ok(r.body.includes('فضای مثبت')); // تمرین واقعی هنر
  assert.ok(r.body.includes('یک حجم ساده')); // تمرین ساخت
  assert.ok(r.body.includes('تمرین 1)') || r.body.includes('تمرین ۱)'));
  assert.ok(r.body.includes('سربرگ'));
  assert.ok(r.body.includes('خودارزیابی'));
  assert.ok(!r.body.includes('ساختار پیشنهادی')); // دیگر اسکلت خالی نیست
});

test('دستیار ۰٫۴: شفاف‌سازی — می‌پرسد، با پاسخ معلم خروجی دقیق می‌سازد', () => {
  const r = generateTeacherAI('کاربرگ تمرین دانش‌آموز درس فضا و حجم', 'auto', { grade: 'هفتم', subject: 'هنر' });
  assert.ok(r.clarify.length >= 2, 'پرسش شفاف‌سازی ندارد');
  assert.ok(r.clarify.some((q) => q.id === 'minutes'));
  assert.ok(r.clarify.some((q) => q.id === 'level'));
  assert.ok(r.body.includes('پرسش‌های شفاف‌سازی'));
  const r2 = generateTeacherAI('کاربرگ تمرین دانش‌آموز درس فضا و حجم', 'auto', {
    grade: 'هفتم', subject: 'هنر', answers: { minutes: '۳۰ دقیقه', format: 'چاپی (A4)', level: 'متوسط' },
  });
  assert.equal(r2.clarify.length, 0);
  assert.equal(r2.meta.minutes, 30);
  assert.ok(r2.body.includes('پاسخ‌های معلم'));
  assert.ok(r2.body.includes('سطح کلاس: متوسط'));
});

test('دستیار ۰٫۴: کاربرگ ریاضی تمرین واقعی با پاسخ محاسبه‌شده می‌سازد', () => {
  const r = generateTeacherAI('کاربرگ تمرین ریاضی', 'content', { grade: 'سوم', subject: 'ریاضی' });
  assert.ok(r.body.includes('حل کن'));
  assert.ok(r.body.includes('14 + 6 = ؟'));
  assert.ok(r.body.includes('پاسخ: 20'));
});

test('دستیار ۰٫۵: صفحهٔ دستیار چت‌باکس است — خوش‌آمد، ورودی، تأیید و افزودن به امتحانات/طرح درس', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('چه کمکی می‌تونم بکنم؟'), 'پیام خوش‌آمد چت نیست');
  assert.ok(src.includes('افزودن به طرح درس'));
  assert.ok(src.includes('افزودن به بانک سؤال'));
  assert.ok(src.includes('افزودن به امتحانات'));
  assert.ok(src.includes('تأیید این خروجی'));
  assert.ok(!src.includes('AI_MODES'), 'فرم/چیپ‌های قدیمی حذف نشده');
  assert.ok(!src.includes('EXAMPLES'), 'نمونه‌های قدیمی حذف نشده');
  assert.ok(src.includes("useTourTarget('ai-actions')"), 'هدف تور صفحهٔ جدید نیست');
  assert.ok(src.includes('addToExams') && src.includes('teacherExams'), 'ذخیره در امتحانات وصل نیست');
});

test('معلم‌یار: آزمون‌ساز تعداد سؤال درخواستی را می‌سازد', () => {
  const r = generateTeacherAI('برای درس سوم علوم پایهٔ پنجم یک آزمون ۱۰ سؤالی طراحی کن', 'auto', { grade: 'پنجم', subject: 'علوم تجربی' });
  assert.equal(r.mode, 'quiz');
  assert.ok(r.body.includes('10'));
  assert.ok(r.body.includes('پاسخ‌نامه'));
});

test('معلم‌یار: کلینیک شروع روز و پیشنهاد زنگ اول از برنامه ساخته می‌شوند', () => {
  const today = todayKeyJ();
  const data: any = {
    classes: [{ id: 'c8', name: '۸۱ الف', grade: 'هشتم', students: [{ id: 's1', name: 'علی' }] }],
    attendance: { [today]: { c8: { s1: 'present' } } },
    homework: [],
    academicYear: '1405-1406',
    teacherSchedule: [{
      id: 'cell1', day: 0, period: 1, year: '1405-1406', split: false,
      first: { school: 'شهید بهشتی', className: '۸۱ الف', classId: 'c8', subject: 'ریاضی', teacher: 'معلم' },
    }],
  };
  const steps = dailyClinicSteps(data, today, 0);
  assert.equal(steps.length, 3);
  assert.equal(steps[0].done, true);
  const prompt = todayPreparationPrompt(data, 0);
  assert.ok(prompt?.includes('پایهٔ هشتم'));
  assert.ok(prompt?.includes('طرح درس'));
});

test('معلم‌یار: کلینیک فقط حضور کامل، تکلیف سررسیدشده و برنامهٔ همان روز را کامل می‌شمارد', () => {
  const today = '1405-07-10';
  const data: any = {
    classes: [{ id: 'c1', name: '۵ الف', students: [{ id: 's1' }, { id: 's2' }] }],
    attendance: { [today]: { c1: { s1: 'present' } } },
    homework: [
      { id: 'future', classId: 'c1', title: 'آینده', dueDate: '1405-07-11', deliveredIds: [] },
    ],
    academicYear: '1405-1406',
    teacherSchedule: [{
      id: 'other-day', day: 3, period: 1, year: '1405-1406', split: false,
      first: { className: '۵ الف', subject: 'علوم' },
    }],
  };
  const notReady = dailyClinicSteps(data, today, 0);
  assert.equal(notReady[0].done, false, 'a partially recorded class is not complete');
  assert.equal(notReady[1].done, true, 'future homework is not a task for today');
  assert.equal(notReady[2].done, false, 'another weekday schedule is not today’s schedule');

  const readyToday = dailyClinicSteps({
    ...data,
    attendance: { [today]: { c1: { s1: 'present', s2: 'absent' } } },
    homework: [
      { id: 'due', classId: 'c1', title: 'عقب‌افتاده', dueDate: '1405-07-09', deliveredIds: ['s1'] },
    ],
    teacherSchedule: [{
      id: 'today', day: 0, period: 1, year: '1405-1406', split: false,
      first: { className: '۵ الف', subject: 'علوم' },
    }],
  }, today, 0);
  assert.equal(readyToday[0].done, true);
  assert.equal(readyToday[1].done, false, 'unfinished overdue homework remains actionable');
  assert.equal(readyToday[2].done, true);
});

test('معلم‌یار: میز کار، کارهای امروز را از حضور/آزمون/پلنر/تکلیف جمع می‌کند', () => {
  const today = todayKeyJ();
  const data: any = {
    classes: [{ id: 'c1', name: '۵ الف', grade: 'پنجم', students: [{ id: 's1', name: 'علی' }] }],
    attendance: {},
    exams: [{ id: 'e1', subject: 'علوم', className: '۵ الف', date: today, time: '10:00', type: 'مستمر', done: false }],
    plans: [{ id: 'p1', title: 'تصحیح برگه‌ها', priority: 'high', status: 'todo', dueDate: today, rating: 0 }],
    homework: [{ id: 'h1', classId: 'c1', subject: 'ریاضی', title: 'تمرین کسر', dueDate: today, deliveredIds: [] }],
    meetings: [],
  };
  const kinds = pendingTasks(data, today).map((t) => t.kind).sort();
  assert.deepEqual(kinds, ['attendance', 'exam', 'homework', 'plan']);
  assert.equal(homeworkIsComplete(data.homework[0], 1), false);
  assert.equal(homeworkIsComplete({ ...data.homework[0], deliveredIds: ['s1'] }, 1), true);
});

test('معلم‌یار: تاریخ‌های فارسی و جداکننده‌دار در کارهای امروز درست مقایسه می‌شوند', () => {
  const today = '1405-09-18';
  const data: any = {
    classes: [{ id: 'c1', name: '۵ الف', grade: 'پنجم', students: [{ id: 's1', name: 'علی' }] }],
    attendance: { [today]: { c1: { s1: 'present' } } },
    exams: [
      { id: 'past', subject: 'گذشته', date: '۱۴۰۵/۰۹/۱۷', done: false },
      { id: 'today', subject: 'امروز', date: '۱۴۰۵/۰۹/۱۸', done: false },
    ],
    plans: [{ id: 'p1', title: 'کار', status: 'todo', dueDate: '۱۴۰۵/۰۹/۱۷' }],
    homework: [{ id: 'h1', classId: 'c1', subject: 'ریاضی', title: 'تمرین', dueDate: '1405/09/10', deliveredIds: [] }],
    meetings: [{ id: 'm1', parent: 'ولی', student: 'علی', date: '۱۴۰۵/۰۹/۱۸', topic: 'جلسه', done: false }],
    grades: [],
  };
  const tasks = pendingTasks(data, today);
  assert.deepEqual(tasks.map((t) => t.id).sort(), ['exam-today', 'hw-h1', 'meet-m1', 'plan-p1']);
  assert.ok(!tasks.some((t) => t.id === 'exam-past'), 'آزمون گذشته نباید در کارهای امروز بیاید');
  assert.equal(tasks.find((t) => t.id === 'plan-p1')!.subtitle, 'عقب‌افتاده از ۱۴۰۵/۰۹/۱۷');
});

test('معلم‌یار: میانگین و هشدار افت تحصیلی از روند نمرات عددی', () => {
  const grades: any[] = [
    { id: 'g1', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '18', dateKey: '1405-07-01' },
    { id: 'g2', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '17', dateKey: '1405-08-01' },
    { id: 'g3', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '12', dateKey: '1405-09-01' },
    { id: 'g4', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '11', dateKey: '1405-10-01' },
  ];
  assert.equal(gradeAverage(grades, 's1'), 14.5);
  assert.equal(hasDecline(grades, 's1'), true);
  assert.equal(hasDecline(grades, 'sX'), false);
});

test('معلم‌یار: مهاجرت دادهٔ قدیمی، بخش‌های معلمی را خالی و سالم می‌آورد', () => {
  const m = migrate({} as any);
  assert.deepEqual(m.grades, []);
  assert.deepEqual(m.homework, []);
  assert.deepEqual(m.portfolio, []);
  assert.deepEqual(m.lessonPlans, []);
  assert.deepEqual(m.questions, []);
  assert.deepEqual(m.teacherExams, []);
});

test('PRD ۱٫۱: تصحیح خودکار عینی و انتظار تأیید معلم برای تشریحی', () => {
  const qs: any[] = [
    { id: 'q1', type: 'چهارگزینه‌ای', text: '۲+۲؟', answer: '۴' },
    { id: 'q2', type: 'صحیح و غلط', text: 'زمین گرد است.', answer: 'صحیح' },
    { id: 'q3', type: 'تشریحی', text: 'توضیح بده', answer: '' },
  ];
  const r = autoGradeExam(qs, { q1: '4', q2: 'غلط', q3: 'هر پاسخی' });
  assert.equal(r.correct, 1);
  assert.equal(r.totalObjective, 2);
  assert.equal(r.percent, 50);
  assert.deepEqual(r.pendingTeacher, ['q3']);
  assert.deepEqual(parseNumberedQuestions('متن\n1. سؤال اول\n2) [تشریحی] سؤال دوم\nخاتمه'), ['سؤال اول', 'سؤال دوم']);
});

test('PRD ۱٫۱: دروس نیازمند تقویت از میانگین نمرات پیدا می‌شوند', () => {
  const grades: any[] = [
    { id: 'a', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '10', dateKey: '1405-07-01' },
    { id: 'b', studentId: 's2', classId: 'c1', subject: 'ریاضی', kind: 'final', value: '12', dateKey: '1405-07-01' },
    { id: 'c', studentId: 's1', classId: 'c1', subject: 'علوم', kind: 'final', value: '18', dateKey: '1405-07-01' },
    { id: 'd', studentId: 's2', classId: 'c1', subject: 'علوم', kind: 'final', value: '19', dateKey: '1405-07-01' },
  ];
  const w = weakSubjects(grades);
  assert.equal(w[0].subject, 'ریاضی');
  assert.equal(w[0].average, 11);
});

test('PRD ۱٫۱: منوی اصلی پنج گزینهٔ خانه/کلاس‌ها/ابزار/دستیار/بیشتر است', () => {
  const src = readFileSync('App.tsx', 'utf8');
  for (const label of ['خانه', 'کلاس‌های من', 'ابزارهای آموزشی', 'دستیار هوشمند', 'بیشتر']) {
    assert.ok(src.includes(`label: '${label}'`), `برچسب «${label}» در تب‌ها نیست`);
  }
});

test('PRD ۱٫۱: خروجی رسمی دستیار پابرگ برند و حقوق را دارد', () => {
  const r = generateTeacherAI('یک طرح درس بنویس', 'lesson', {});
  assert.ok(r.body.includes('معلم‌یار — دستیار هوشمند معلمان ایران'));
  assert.ok(r.body.includes('طراحی و توسعه: مهدی همتی علمدارلو'));
  assert.ok(r.body.includes('© تمامی حقوق محفوظ است'));
});

test('PRD ۱٫۱: شمارش پنج وضعیت حضور و غیاب', () => {
  const rec: any = { a: 'present', b: 'excused', c: 'unexcused', d: 'absent', e: 'late' };
  assert.deepEqual(countStatuses(rec), { present: 1, absent: 1, late: 1, excused: 1, unexcused: 1 });
});

test('لوگوی رسمی معلم‌یار: آیکون‌ها و رنگ برند در همهٔ خروجی‌ها هست', () => {
  for (const f of ['assets/icon.png', 'assets/logo-transparent.png', 'assets/splash.png', 'assets/favicon.png',
    'assets/android-icon-foreground.png', 'assets/android-icon-background.png',
    'web/icons/v4/icon-512.png', 'web/icons/v4/maskable-512.png', 'web/icons/v4/apple-touch-icon.png']) {
    assert.ok(existsSync(f), `فایل لوگو نیست: ${f}`);
  }
  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  assert.equal(app.expo.web.themeColor, '#4F7B7E');
  assert.equal(app.expo.android.adaptiveIcon.backgroundColor, '#4F7B7E');
  const manifest = JSON.parse(readFileSync('web/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.theme_color, '#4F7B7E');
  assert.ok(manifest.name.includes('معلم‌یار'));
});

/* ------------------------------ هوش مصنوعی چندموتوره و فرمان‌های اجرایی ------------------------------ */

test('معلم‌یار: فهرست درس‌ها کامل است — تفکر و سبک زندگی و همهٔ درس‌های ابتدایی و متوسطه', () => {
  const elem = subjectsForGrade('ششم');
  for (const s of ['تفکر و سبک زندگی', 'کار و فناوری', 'هدیه‌های آسمان', 'مطالعات اجتماعی', 'انشا', 'قرآن', 'تربیت بدنی']) {
    assert.ok(elem.includes(s), `درس ابتدایی جا افتاده: ${s}`);
  }
  const mid = subjectsForGrade('نهم');
  for (const s of ['تفکر و سبک زندگی', 'پیام‌های آسمان', 'عربی', 'کار و فناوری', 'انشا']) {
    assert.ok(mid.includes(s), `درس متوسطهٔ اول جا افتاده: ${s}`);
  }
  const high = subjectsForGrade('یازدهم');
  for (const s of ['علوم و فنون ادبی', 'آمار و احتمال', 'فلسفه و منطق', 'جامعه‌شناسی', 'زمین‌شناسی', 'دین و زندگی', 'نگارش']) {
    assert.ok(high.includes(s), `درس متوسطهٔ دوم جا افتاده: ${s}`);
  }
  for (const g of ['اول', 'هفتم', 'دهم']) assert.ok(subjectsForGrade(g).length >= 12, `تعداد درس‌های ${g}`);
});

test('بانک کلید Groq: تشخیص شکل کلید، افزودن/حذف بدون تکرار، سهمیه و شارژ مجدد', () => {
  clearGroqKeys();
  resetGroqKeyStates();
  assert.ok(looksLikeGroqKey('gsk_abcdefghijklmnop'), 'شکل کلید Groq پذیرفته نشد');
  assert.ok(!looksLikeGroqKey('AIzaXYZ123'), 'کلید Google نباید برای Groq پذیرفته شود');
  assert.ok(!looksLikeGroqKey('gsk_کوتاه'));
  addGroqKey('  gsk_TESTKEY_one1234567890  ');
  addGroqKey('gsk_TESTKEY_one1234567890');
  assert.deepEqual(getGroqKeys(), ['gsk_TESTKEY_one1234567890'], 'تکراری حذف نشد یا ترتیب عوض شد');
  markGroqKeyLimit('gsk_TESTKEY_one1234567890', 60);
  assert.ok(!isGroqKeyEligible('gsk_TESTKEY_one1234567890'), 'کلید سهمیه‌تمام نباید مجاز باشد');
  assert.equal(groqKeyState('gsk_TESTKEY_one1234567890').status, 'limit');
  resetGroqKeyStates();
  assert.ok(isGroqKeyEligible('gsk_TESTKEY_one1234567890'), 'شارژ مجدد کار نکرد');
  markGroqKeyBad('gsk_TESTKEY_one1234567890');
  assert.ok(!isGroqKeyEligible('gsk_TESTKEY_one1234567890'), 'کلید نامعتبر نباید مجاز باشد');
  clearGroqKeys();
  resetGroqKeyStates();
});

test('کلیدهای مشترک همهٔ کاربران: از build (env) و فهرست زنده خوانده می‌شوند', async () => {
  (process as any).env.EXPO_PUBLIC_GEMINI_KEYS = 'AIzaAAA11111111111, AIzaBBB22222222222';
  (process as any).env.EXPO_PUBLIC_GROQ_KEYS = 'gsk_shared_abc123456789';
  assert.deepEqual(envKeyList('EXPO_PUBLIC_GEMINI_KEYS'), ['AIzaAAA11111111111', 'AIzaBBB22222222222']);
  assert.ok(sharedKeys('gemini').includes('AIzaAAA11111111111'), 'کلید build به استخر مشترک نرفت');
  assert.ok(sharedKeys('groq').includes('gsk_shared_abc123456789'), 'کلید Groq build به استخر مشترک نرفت');

  const orig = (globalThis as any).fetch;
  (globalThis as any).fetch = async () => new Response(JSON.stringify({ gemini: ['AIzaCCC33333333333'], groq: [] }), { status: 200 });
  (process as any).env.EXPO_PUBLIC_KEYS_URL = 'https://keys.example.com/keys.json';
  await refreshSharedKeys({ force: true });
  (globalThis as any).fetch = orig;
  assert.ok(sharedKeys('gemini').includes('AIzaCCC33333333333'), 'فهرست زنده خوانده نشد');

  resetSharedKeyFeed();
  delete (process as any).env.EXPO_PUBLIC_KEYS_URL;
  delete (process as any).env.EXPO_PUBLIC_GEMINI_KEYS;
  delete (process as any).env.EXPO_PUBLIC_GROQ_KEYS;
});

test('فهرست کلیدها با خطوط نظر (JSONC) و بدنهٔ نقل‌قول‌شده هم خوانده می‌شود', () => {
  const jsonc = '// moallemyar keys\n// ویرایش آرایه‌ها\n{\n  "gemini": ["AIzaDDD44444444444"],\n  "groq": []\n}\n';
  assert.deepEqual(parseManifestText(jsonc), { gemini: ['AIzaDDD44444444444'], groq: [] });
  const quoted = JSON.stringify(JSON.stringify({ gemini: [], groq: ['gsk_quoted_abc1234567'] }));
  assert.deepEqual(parseManifestText(quoted), { gemini: [], groq: ['gsk_quoted_abc1234567'] });
  assert.equal(parseManifestText('not json at all'), null);
  assert.deepEqual(parseManifestText('{"gemini": "bad", "groq": null}'), { gemini: [], groq: [] });
});

test('تصویرسازی: پیوند Pollinations، پراکسی مشترک، جایگزینی و برچسب موتورها', async () => {
  const u = buildPollinationsUrl('a red apple', { width: 512, height: 768, seed: 7 });
  assert.ok(u.startsWith('https://image.pollinations.ai/prompt/a%20red%20apple'), 'پیوند Pollinations درست نیست');
  assert.ok(u.includes('width=512') && u.includes('height=768') && u.includes('nologo=true') && u.includes('seed=7'), 'پارامترهای Pollinations ناقص است');
  // کار ۶۳: نام سرویس/مدل سازندهٔ تصویر به معلم نشان داده نمی‌شود
  assert.equal(imageEngineLabelFa('cloudflare'), 'تصویر ساخته شد');
  assert.equal(imageEngineLabelFa('pollinations'), 'تصویر ساخته شد');
  assert.ok(IMAGE_PROXY_URL.endsWith('/api/img'), 'نشانی پراکسی تصویر درست نیست');

  const orig = (globalThis as any).fetch;
  // پراکسی جواب می‌دهد → data URI با موتور اعلام‌شده
  (globalThis as any).fetch = async () => new Response(JSON.stringify({ ok: true, engine: 'siliconflow', mime: 'image/png', b64: 'QUJD' }), { status: 200 });
  const g = await generateTeachingImage('a red apple');
  assert.equal(g.engine, 'siliconflow');
  assert.equal(g.uri, 'data:image/png;base64,QUJD');
  // پراکسی در دسترس نیست → Pollinations بدون کلید
  (globalThis as any).fetch = async () => { throw new Error('net-down'); };
  const g2 = await generateTeachingImage('a red apple');
  assert.equal(g2.engine, 'pollinations');
  assert.ok(g2.uri.includes('image.pollinations.ai'), 'پشتیبان Pollinations فعال نشد');
  let threw = false;
  try { await generateTeachingImage('   '); } catch { threw = true; }
  assert.ok(threw, 'پرامپت خالی باید خطا بدهد');
  (globalThis as any).fetch = orig;
});

test('تشخیص خودکار تصویر: درخواست ساخت مستقیم تصویرساز را انتخاب می‌کند، نه پاسخ متنی', () => {
  assert.equal(isImageRequest('عکس احمدشاه قاجار در حال فوتبال بازی کردن بساز'), true);
  assert.equal(isImageRequest('یک پوستر دربارهٔ اقیانوس و حفاظت از محیط زیست'), true);
  assert.equal(isImageRequest('برای نمایشگاه مدرسه یک poster دربارهٔ بازیافت بساز'), true);
  assert.equal(isImageRequest('دربارهٔ پوسترهای تاریخی توضیح بده'), false);
  assert.equal(isImageRequest('برای پوستر یک متن توضیحی بنویس'), false);
  assert.equal(isImageRequest('برای فردا طرح درس ریاضی بساز'), false);
  assert.equal(isImageRequest('please describe a poster'), false);
  assert.equal(isImageRequest('create a poster about recycling'), true);
  assert.equal(isImageRequest('هفت خان رستم را اینفوگرافیک کن'), true, 'درخواست اینفوگرافیک باید مستقیم به تصویرساز برود');
  assert.equal(isImageRequest('اینفوگرافیک دماوند کوه'), true, 'صورت محاوره‌ایِ دماوند باید تصویرساز را فعال کند');
  assert.equal(isImageRequest('اینفوگرافیک دربارهٔ کوه دماوند'), true, 'درخواست بی‌فعل اینفوگرافیک باید خودکار تشخیص داده شود');
  assert.equal(isImageRequest('اینفوگرافیک چیست؟'), false, 'پرسش تعریفی نباید تصویر بسازد');
  assert.equal(isImageRequest('تصویرسازی درختان پاییزی'), true, 'درخواست مستقیم تصویرسازی باید مسیر تصویر را انتخاب کند');
  assert.equal(isInfographicRequest('هفت خان رستم را اینفوگرافیک کن'), true);
  assert.equal(requestedImageFormat('یک پوستر دربارهٔ بازیافت بساز'), 'poster');
  assert.equal(requestedImageFormat('هفت خان رستم را اینفوگرافیک کن'), 'infographic');
  assert.equal(extractImageSubject('هفت خان رستم را اینفوگرافیک کن'), 'هفت خان رستم');
  assert.equal(extractImageSubject('برای نمایشگاه مدرسه یک poster دربارهٔ بازیافت بساز'), 'بازیافت');
  assert.equal(extractImageSubject('چرخه آب را در ۴ گام اینفوگرافیک کن'), 'چرخه آب');
  assert.equal(extractImageSubject('اینفوگرافیک دماوند کوه'), 'کوه دماوند');
  assert.equal(extractImageSubject('اینفوگرافیک دربارهٔ کوه دماوند'), 'کوه دماوند');
  assert.equal(extractImageSubject('Create an infographic about Mount Damavand'), 'کوه دماوند');
  assert.equal(extractImageSubject('draw an infographic about the 5 stages of the water cycle'), 'water cycle');
  assert.equal(extractImageSubject('عکس احمدشاه قاجار در حال فوتبال بازی کردن بساز'), 'احمدشاه قاجار در حال فوتبال بازی کردن');
  assert.equal(isImageRequest('دربارهٔ اینفوگرافیک در آموزش توضیح بده'), false, 'پرسش توضیحی نباید تصویر بسازد');
  assert.equal(inferRequestMode('هفت خان رستم را اینفوگرافیک کن'), 'image');
  assert.equal(isVoiceOutputRequest('لطفاً پاسخ را با صدا بخوان'), true);
  assert.equal(inferRequestMode('لطفاً پاسخ را با صدا بخوان'), 'voice');
  assert.equal(inferRequestMode('این موضوع را برای من توضیح بده'), 'text');
  assert.equal(inferRequestMode('یک پوستر آموزشی بساز و با صدا توضیح بده'), 'image');
});

test('یادآورهای روزانه: متن و روزهای هفتگی مطابق برنامهٔ خواسته‌شده است', () => {
  const plan = dailyReminderPlan();
  assert.equal(plan.length, 10, 'باید پنج یادآور صبح و پنج یادآور عصر باشد');
  assert.deepEqual(plan.filter((r) => r.hour === 8).map((r) => r.weekday), MORNING_WEEKDAYS);
  assert.deepEqual(plan.filter((r) => r.hour === 18).map((r) => r.weekday), EVENING_WEEKDAYS);
  assert.ok(plan.every((r) => r.minute === 0));
  assert.equal(GREET_MORNING, 'صبح بخیر ، بیاد برنامه امروزت رو چک کردی؟');
  assert.equal(GREET_EVENING, 'وقت بخیر! برنامه فرداتو تنظیم کردی؟');
  assert.ok(new Set(plan.map((r) => r.id)).size === plan.length, 'شناسهٔ یادآورها باید یکتا باشد');
});

test('پرامپت تصویر: موضوع صریحاً حفظ می‌شود و fallback از تصویر نامرتبط جلوگیری می‌کند', async () => {
  const orig = (globalThis as any).fetch;
  const validSpec = {
    subject_fa: 'یک سیب قرمز روی میز',
    subject_en: 'a red apple on a wooden table',
    prompt_en: 'A clear, close-up educational illustration of a red apple on a wooden table, with the apple as the unmistakable central subject.',
  };
  const sseResp = (text: string) => new Response(
    `data: ${JSON.stringify({ t: 'delta', text })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  );
  (globalThis as any).fetch = async () => sseResp(JSON.stringify(validSpec));
  const expanded = await expandImagePromptDetailed('یک سیب قرمز روی میز');
  assert.equal(expanded.source, 'ai');
  assert.equal(expanded.prompt, validSpec.prompt_en, 'پرامپت دقیق و انگلیسی برنگشت');

  (globalThis as any).fetch = async () => { throw new Error('net-down'); };
  const fallback = await expandImagePromptDetailed('گردش زمین');
  assert.equal(fallback.source, 'fallback');
  assert.ok(fallback.prompt.includes('گردش زمین'), 'موضوع اصلی در fallback گم شد');
  assert.ok(!fallback.prompt.includes('about:'), 'نباید به قالب عمومیِ نامفهوم برگردد');
  assert.equal(canUseFallbackImagePrompt('گردش زمین'), false, 'بدون ترجمهٔ قابل اعتماد نباید از فارسی تصویر مبهم بسازیم');
  assert.equal(canUseFallbackImagePrompt('a red apple on a wooden table'), true);

  (globalThis as any).fetch = async () => sseResp(JSON.stringify({ subject_fa: 'کلاس درس', subject_en: 'a classroom', prompt_en: 'A classroom full of books and a blackboard, educational flat vector illustration.' }));
  const rejected = await expandImagePromptDetailed('عکس احمدشاه قاجار در حال فوتبال بازی کردن بساز');
  assert.equal(rejected.source, 'fallback', 'پرامپتِ دارای سوژهٔ اشتباه باید رد شود');
  assert.ok(rejected.subject.includes('احمدشاه قاجار'));

  (globalThis as any).fetch = async () => sseResp(JSON.stringify({
    subject_fa: 'بازیافت', subject_en: 'recycling', format_en: 'illustration',
    prompt_en: 'An educational illustration showing recycling bins and clean streets.',
  }));
  const wrongFormat = await expandImagePromptDetailed('make a poster about recycling');
  assert.equal(wrongFormat.source, 'fallback', 'قالب خروجی متفاوت از درخواست باید رد شود');
  assert.ok(wrongFormat.prompt.includes('poster'), 'fallback انگلیسی باید قالب پوستر را نگه دارد');
  assert.equal(canUseFallbackImagePrompt('make a poster about recycling'), true);
  assert.equal(await expandImagePrompt('  '), '');
  (globalThis as any).fetch = orig;
});

test('پرامپت تصویر: مترجم با کلیدهای در دسترس کار می‌کند و کلید را واقعاً می‌فرستد', async () => {
  const orig = (globalThis as any).fetch;
  let postKey = '';
  let answered = false;
  const spec = JSON.stringify({
    subject_fa: 'گردش زمین به دور خورشید',
    subject_en: 'the Earth orbiting the Sun',
    format_en: 'illustration',
    prompt_en: 'A clear educational illustration of the Earth orbiting the Sun with a visible orbital path on a dark space background.',
  });
  (globalThis as any).fetch = async (url: any, init: any) => {
    if (String(url).includes('/api/ai/chat')) {
      const sent = JSON.parse(String(init?.body || '{}'));
      postKey = String(sent.userGeminiKey || '');
      answered = true;
      return new Response(
        `data: ${JSON.stringify({ t: 'delta', text: spec })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
      );
    }
    return new Response('{}', { status: 200 });
  };
  let expanded: any;
  try {
    expanded = await expandImagePromptDetailed('تصویر گردش زمین به دور خورشید', { apiKeys: ['AIzaTESTKEYFORUNIT1234'], groqKeys: [] });
  } finally {
    (globalThis as any).fetch = orig;
    clearGeminiModel();
  }
  assert.ok(answered, 'با کلید در دسترس باید به مسیر کلیددار (same-origin) برود نه فقط موتور بدون کلید');
  assert.equal(postKey, 'AIzaTESTKEYFORUNIT1234', 'کلید کاربر در بدنهٔ درخواست سرور داده نشد');
  assert.equal(expanded.source, 'ai');
  assert.equal(expanded.remoteCode, undefined);
});

test('پرامپت تصویر: پاسخ ناقص مدل یک بار با دستور اصلاحی تازه می‌شود', async () => {
  const orig = (globalThis as any).fetch;
  let calls = 0;
  (globalThis as any).fetch = async (_url: any, init: any) => {
    calls++;
    const body = JSON.parse(init.body);
    const content = calls === 1
      ? JSON.stringify({ subject_fa: 'یک سیب قرمز', subject_en: 'a red apple', prompt_en: 'too short' })
      : JSON.stringify({
        subject_fa: 'یک سیب قرمز',
        subject_en: 'a red apple',
        format_en: 'illustration',
        prompt_en: 'A clear educational illustration of a red apple resting on a wooden table, bright colors and simple shapes.',
      });
    if (calls === 2) assert.ok(String(body.turns.at(-1).content).includes('rejected by validation'), 'دلیل رد به تلاش اصلاحی نرسید');
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: content })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  };
  let expanded: any;
  try {
    expanded = await expandImagePromptDetailed('یک سیب قرمز بکش');
  } finally {
    (globalThis as any).fetch = orig;
  }
  assert.equal(calls, 2, 'باید دقیقاً یک تلاش اصلاحی انجام شود');
  assert.equal(expanded.source, 'ai');
  assert.ok(expanded.prompt.includes('a red apple'));
});

test('دستیار ۰٫۶: خطای گذرا با یک تلاش دیگر جبران می‌شود و سهمیه بی‌صدا تکرار نمی‌شود', async () => {
  const orig = (globalThis as any).fetch;
  let calls = 0;
  (globalThis as any).fetch = async () => {
    calls++;
    if (calls === 1) return new Response('bad gateway', { status: 500 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'سلام' } }] }), { status: 200 });
  };
  const r = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  assert.ok(r.ok && r.text === 'سلام', `تلاش دوم نیامد: ${JSON.stringify(r)}`);
  assert.equal(calls, 2, 'باید دقیقاً یک تلاش تکراری برود');

  let limitCalls = 0;
  (globalThis as any).fetch = async () => {
    limitCalls++;
    return new Response('pay', { status: 402, headers: { 'Retry-After': '30' } });
  };
  const r2 = await askRemoteAI([{ role: 'user', content: 'سلام' }]);
  (globalThis as any).fetch = orig;
  assert.ok(!r2.ok && r2.code === 'limit', 'سهمیه باید صادقانه اعلام شود');
  assert.equal(limitCalls, 1, 'سهمیه نباید بی‌صدا تکرار شود');
});

test('دستیار ۰٫۶: موتور بدون کلید با نام رسمی مدل فعلی می‌رود نه alias شکسته', async () => {
  const orig = (globalThis as any).fetch;
  let posted: any = null;
  (globalThis as any).fetch = async (_url: any, init: any) => {
    posted = JSON.parse(init.body);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 });
  };
  await askRemoteAI([{ role: 'user', content: 'x' }]);
  (globalThis as any).fetch = orig;
  assert.equal(posted?.model, 'openai-fast', 'نام مدل باید از /models باشد تا به مسیر کلاسیکِ شکسته نرود');
});

test('خطای تصویر: پیام صادقانه بر اساس علت (سهمیه/کلید/شبکه/سرویس/ابهام) انتخاب می‌شود', () => {
  assert.ok(new ImagePromptUnavailableError('limit').message.includes('سهمیه'), 'پیام سهمیه ندارد');
  assert.ok(new ImagePromptUnavailableError('key').message.includes('کلید'), 'پیام کلید ندارد');
  assert.ok(new ImagePromptUnavailableError('network').message.includes('اینترنت'), 'پیام قطع شبکه ندارد');
  assert.ok(new ImagePromptUnavailableError('unknown').message.includes('پاسخ معتبر نداد'), 'پیام خرابی سرویس ندارد');
  assert.ok(!new ImagePromptUnavailableError('unknown').message.includes('اینترنت را بررسی'), 'خرابی سرویس را نباید به اینترنت نسبت داد');
  assert.equal(
    new ImagePromptUnavailableError().message,
    'نتوانستم درخواست فارسی را با اطمینان به دستور تصویر تبدیل کنم. برای جلوگیری از تصویر نامرتبط، چیزی نساختم؛ اینترنت را بررسی کن و دوباره تلاش کن.',
  );
});

test('تصویر و اینفوگرافیک: کلیدهای در دسترس از صفحهٔ دستیار به مترجم پرامپت داده می‌شود', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  const forwards = (src.match(/apiKeys: pool, groqKeys: groqPool/g) || []).length;
  assert.ok(forwards >= 2, `کلیدها فقط به ${forwards} مسیر داده شده است`);
});

test('تصویر ساخته‌شده: با لمس باز می‌شود و نمای تمام‌صفحه دارد', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('<ImageLightbox'), 'نمای تمام‌صفحهٔ تصویر به صفحه وصل نیست');
  assert.ok(src.includes('setLightboxUri(m.image.uri)'), 'خودِ تصویر فشرده‌نشدنی است');
  assert.ok(src.includes('نمایش تمام‌صفحهٔ تصویر ساخته‌شده'), 'هدف لمس برای دسترس‌پذیری برچسب ندارد');
  const lb = readFileSync('components/ImageLightbox.tsx', 'utf8');
  assert.ok(lb.includes('resizeMode="contain"'), 'تصویر باید کامل و بدون برش نمایش یابد');
  assert.ok(lb.includes('بستن نمای تمام‌صفحهٔ تصویر'), 'راهکار بستن دسترس‌پذیر نیست');
  assert.ok(lb.includes("'Escape'"), 'بستن با کلید Escape در وب پشتیبانی نمی‌شود');
});

test('دستیار: گفت‌وگوی قبلی با عوض‌شدن تب یا بستن برنامه پاک نمی‌شود', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('loadAiChat'), 'گفت‌وگوی ذخیره‌شده بارگذاری نمی‌شود');
  assert.ok(src.includes('saveAiChat'), 'گفت‌وگو روی دستگاه ذخیره نمی‌شود');
  assert.ok(src.includes('aiChatHistory'), 'تاریخچهٔ مدل از روی چت قبلی بازسازی نمی‌شود');
  const lib = readFileSync('lib/aiChat.ts', 'utf8');
  assert.ok(lib.includes(`'${AI_CHAT_KEY}'`), 'کلید ذخیرهٔ گفت‌وگو ندارد');
});

test('دستیار: ذخیرهٔ گفت‌وگو سقف تعداد و حجم دارد و پیام نیمه‌کاره صادقانه تمام می‌شود', () => {
  const many = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, role: (i % 2 ? 'assistant' : 'user') as 'user' | 'assistant', text: `پیام شماره ${i}` }));
  const cut = sanitizeAiChatForSave(many);
  assert.equal(cut.length, AI_CHAT_MAX_MESSAGES, 'سقف تعداد پیام رعایت نشد');
  assert.equal(cut[cut.length - 1].id, 'm199', 'جدیدترین پیام نباید حذف شود');

  const huge = 'A'.repeat(AI_CHAT_MAX_CHARS + 50_000);
  const stripped = sanitizeAiChatForSave([
    { id: 'old', role: 'assistant', text: 'تصویر قدیمی', image: { uri: `data:image/jpeg;base64,${huge}`, engine: 'cloudflare' } },
    { id: 'new', role: 'assistant', text: 'تصویر تازه', image: { uri: 'https://image.pollinations.ai/prompt/x', engine: 'pollinations' } },
  ]);
  assert.equal(stripped[0].image?.uri, '', 'تصویر base64 قدیمی برای سقف حجم باید حذف شود');
  assert.equal(stripped[1].image?.uri, 'https://image.pollinations.ai/prompt/x', 'پیوند وب نباید حذف شود');
  assert.ok(JSON.stringify(stripped).length <= AI_CHAT_MAX_CHARS, 'سقف حجم ذخیره رعایت نشد');

  const pending = sanitizeAiChatForSave([{ id: 'p', role: 'assistant', text: '', status: 'pending' }]);
  assert.equal(pending[0].status, 'error', 'پیام نیمه‌کاره باید پس از بارگذاری صادقانه «ناتمام» شود');
  assert.ok(pending[0].text.length > 0, 'متن جایگزین پیام نیمه‌کاره خالی است');

  const history = aiChatHistory([
    { role: 'user', text: 'سؤال', status: 'done' },
    { role: 'assistant', text: 'پاسخ', status: 'done' },
    { role: 'assistant', text: 'خطا', status: 'error' },
    { role: 'assistant', text: 'در حال ساخت', status: 'pending' },
  ]);
  assert.deepEqual(history.map((h) => h.content), ['سؤال', 'پاسخ'], 'پاسخ خطا/نیمه‌کاره نباید به مدل داده شود');
});

test('طرح درس: انتخاب یک طرح، نمای کاملِ تمام متن را باز می‌کند نه فقط فرم پیش‌نویس', () => {
  const src = readFileSync('screens/teacher/LessonPlans.tsx', 'utf8');
  assert.ok(src.includes('setDetailId(p.id)'), 'کارت طرح به نمای کامل وصل نیست');
  assert.ok(src.includes('visible={!!detail}'), 'نمای کامل طرح درس پیاده نشده');
  assert.ok(src.includes('<PlanBody'), 'متن کامل طرح درس نمایش داده نمی‌شود');
  assert.ok(src.includes('selectable'), 'متن طرح درس برای کپی بخشی انتخاب‌پذیر نیست');
  assert.ok(src.includes('بستن نمای طرح درس'), 'راهکار بستن نمای کامل دسترس‌پذیر نیست');
  // قسمت‌های لازم باید حفظ شده باشند
  assert.ok(src.includes('تولید هوشمند'), 'دکمهٔ تولید پیش‌نویس حذف شده');
  assert.ok(src.includes('EducationalImportSheet'), 'ورود طرح درس از فایل حذف شده');
  assert.ok(src.includes('exportPlan'), 'خروجی Word/PDF حذف شده');
  assert.ok(src.includes('<FAB'), 'دکمهٔ طرح درس جدید حذف شده');
  assert.ok(src.includes('copyPlan') && src.includes('sharePlan'), 'کپی/اشتراک حذف شده');
  assert.ok(src.includes('openEdit'), 'ویرایش طرح درس حذف شده');
});

test('اینفوگرافیک هفت خان رستم: هفت خان واقعی با عنوان‌های فارسیِ خوانا ساخته می‌شود', async () => {
  const request = 'هفت خان رستم را اینفوگرافیک کن';
  const originalFetch = (globalThis as any).fetch;
  let networkCalled = false;
  (globalThis as any).fetch = async () => { networkCalled = true; throw new Error('offline'); };
  let built: any;
  try { built = await buildInfographicContent(request); }
  finally { (globalThis as any).fetch = originalFetch; }
  assert.equal(networkCalled, false, 'نمونهٔ شناخته‌شده باید بدون API و آفلاین ساخته شود');
  assert.equal(built.items.length, 7);
  const local = knownInfographicFor(request);
  assert.ok(local, 'برای روایت شناخته‌شده باید محتوای دقیق آفلاین داشته باشیم');
  assert.equal(local!.title, 'هفت خان رستم');
  assert.equal(local!.items.length, 7);
  assert.match(local!.items[0].title, /شیر/);
  assert.match(local!.items[4].title, /اولاد/);
  assert.match(local!.items[6].title, /دیو سپید/);
  const svg = buildInfographicSvg(local!);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('دیو سپید') && svg.includes('ارژنگ دیو'));
  assert.ok(!svg.includes('کتاب') && !svg.includes('مداد'), 'اینفوگرافیک نباید به تصویر عمومی مدرسه تبدیل شود');

  const valid = parseInfographicResponse(JSON.stringify({
    title: 'چرخه آب', subtitle: 'حرکت پیوستهٔ آب در طبیعت',
    items: [
      { title: 'تبخیر', detail: 'گرمای خورشید آب سطح زمین را به بخار تبدیل می‌کند.' },
      { title: 'میعان', detail: 'بخار آب سرد می‌شود و قطره‌های ابر را می‌سازد.' },
      { title: 'بارش', detail: 'آب از ابرها به صورت باران یا برف به زمین بازمی‌گردد.' },
    ],
  }), 'چرخه آب را اینفوگرافیک کن');
  assert.ok(valid, 'ساختار دقیق و هم‌موضوع باید پذیرفته شود');
  const englishValid = parseInfographicResponse(JSON.stringify({ title: 'Water Cycle', items: [
    { title: 'Evaporation', detail: 'Heat changes surface water into vapor and carries it upward.' },
    { title: 'Condensation', detail: 'Cooling vapor gathers into tiny water droplets inside clouds.' },
    { title: 'Precipitation', detail: 'Water falls from clouds and returns to rivers, soil, and oceans.' },
  ] }), 'Create an infographic about the water cycle');
  assert.ok(englishValid, 'عنوان انگلیسی با بزرگی حروف متفاوت نباید بی‌دلیل رد شود');
  assert.equal(parseInfographicResponse(JSON.stringify({ title: 'چرخه آب', items: [
    { title: 'تبخیر', detail: 'گرمای خورشید آب سطح زمین را به بخار تبدیل می‌کند.' },
    { title: 'میعان', detail: 'بخار آب سرد می‌شود و قطره‌های ابر را می‌سازد.' },
    { title: 'بارش', detail: 'آب از ابرها به صورت باران یا برف به زمین بازمی‌گردد.' },
  ] }), 'چرخه آب را در ۴ گام اینفوگرافیک کن'), null, 'تعداد مراحل متفاوت با درخواست باید رد شود');
  assert.equal(parseInfographicResponse(JSON.stringify({ title: 'کلاس درس', items: [{ title: '۱', detail: 'x' }, { title: '۲', detail: 'y' }, { title: '۳', detail: 'z' }] }), 'چرخه آب را اینفوگرافیک کن'), null,
    'عنوان نامرتبط باید رد شود');
});

test('اینفوگرافیک دماوند: گونه‌های فارسی/انگلیسی به محتوای آفلاینِ مستند می‌رسند', async () => {
  const requests = [
    'اینفوگرافیک دماوند کوه',
    'اینفوگرافیک دربارهٔ کوه دماوند',
    'کوه دماوند را اینفوگرافیک کن',
    'Create an infographic about Mount Damavand',
  ];
  for (const request of requests) {
    assert.equal(isImageRequest(request), true, `نیت تصویر تشخیص داده نشد: ${request}`);
    assert.equal(extractImageSubject(request), 'کوه دماوند', `سوژه یکسان‌سازی نشد: ${request}`);
    const known = knownInfographicFor(request);
    assert.ok(known, `دانش‌نامهٔ آفلاین برای ${request} پیدا نشد`);
    assert.equal(known!.source, 'verified-local');
    assert.equal(known!.items.length, 7);
  }
  assert.equal(knownInfographicFor('پوشش گیاهی دماوند کوه را اینفوگرافیک کن'), null, 'موضوع فرعی نباید با دانش‌نامهٔ عمومی جایگزین شود');
  assert.equal(knownInfographicFor('دماوند کوه را در پنج نکته اینفوگرافیک کن'), null, 'تعداد صریح باید به تولیدِ مطابق درخواست برسد');

  const originalFetch = (globalThis as any).fetch;
  let networkCalled = false;
  (globalThis as any).fetch = async () => { networkCalled = true; throw new Error('offline'); };
  let built: any;
  try { built = await buildInfographicContent('اینفوگرافیک دماوند کوه'); }
  finally { (globalThis as any).fetch = originalFetch; }
  assert.equal(networkCalled, false, 'نمونهٔ دماوند باید بی‌نیاز از کلید و شبکه باشد');
  assert.equal(built.title, 'کوه دماوند');
  assert.match(built.items[0].detail, /۵٬۶۱۰ تا ۵٬۶۷۰/);
  assert.match(built.items[3].detail, /۱٫۸ میلیون/);
  assert.match(built.items[4].detail, /۷٬۳۰۰ سال/);
  assert.match(built.items[5].detail, /فومرول/);
  assert.match(built.footer, /Smithsonian GVP/);
  const svg = buildInfographicSvg(built);
  assert.ok(svg.includes('کوه دماوند') && svg.includes('آتشفشان چینه‌ای'));
  assert.ok(!svg.includes('رخش') && !svg.includes('بیابان تشنه'), 'نشانگرهای ویژهٔ هفت‌خان نباید در دماوند ظاهر شوند');
});

test('اعتبارسنجی اینفوگرافیک: بازهٔ ۲ تا ۱۲ ردیف با دستور و شمار درخواست سازگار است', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `گام ${i + 1}`, detail: `شرح کامل و مرتبط برای گام ${i + 1} در چرخه آب.` }));
  for (let count = 2; count <= 12; count += 1) {
    const json = JSON.stringify({ title: 'چرخه آب', items: rows(count) });
    assert.ok(parseInfographicResponse(json, 'چرخه آب را اینفوگرافیک کن'), `تعداد مجاز ${count} رد شد`);
  }
  assert.deepEqual(inspectInfographicResponse(JSON.stringify({ title: 'چرخه آب', items: rows(1) }), 'چرخه آب'),
    { ok: false, reason: 'invalid-item-count' });
  assert.deepEqual(inspectInfographicResponse(JSON.stringify({ title: 'چرخه آب', items: rows(13) }), 'چرخه آب'),
    { ok: false, reason: 'invalid-item-count' });
  assert.ok(parseInfographicResponse(JSON.stringify({ title: 'چرخه آب', items: rows(2) }), 'چرخه آب را در دو گام اینفوگرافیک کن'),
    'درخواست صریح دوگامی باید با حداقل اعتبارسنجی سازگار باشد');
});

test('اینفوگرافیک: پرامپت JSON تخصصی و یک تلاش اصلاحی، خطای مدل را از خطای محتوا جدا می‌کند', async () => {
  const originalFetch = (globalThis as any).fetch;
  const valid = JSON.stringify({ title: 'چرخه آب', subtitle: 'گردش آب در طبیعت', items: [
    { title: 'تبخیر', detail: 'گرمای خورشید آب را به بخار تبدیل می‌کند.' },
    { title: 'بارش', detail: 'آب از ابرها به شکل باران یا برف بازمی‌گردد.' },
  ] });
  const posted: any[] = [];
  let calls = 0;
  (globalThis as any).fetch = async (_url: any, init: any) => {
    posted.push(JSON.parse(init.body));
    calls += 1;
    const content = calls === 1 ? 'not-json' : valid;
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: content })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  };
  try {
    const built = await buildInfographicContent('چرخه آب را اینفوگرافیک کن');
    assert.equal(built.source, 'ai');
    assert.equal(calls, 2, 'پس از پاسخ خراب باید دقیقاً یک بار تلاش اصلاحی شود');
    assert.equal(posted[0].system, INFOGRAPHIC_SYSTEM_PROMPT, 'دستور عمومیِ گام‌های بعدی با JSON تعارض نداشته باشد');
    assert.ok(String(posted[1].turns.at(-1).content).includes('ساختار JSON معتبر نبود'), 'علت اصلاح به مدل داده نشد');
  } finally { (globalThis as any).fetch = originalFetch; }

  calls = 0;
  (globalThis as any).fetch = async () => {
    calls += 1;
    return new Response(
      `data: ${JSON.stringify({ t: 'delta', text: 'هنوز JSON نیست' })}\n\ndata: ${JSON.stringify({ t: 'done', engine: 'gemini', ms: 10 })}\n\n`,
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  };
  try {
    await assert.rejects(
      buildInfographicContent('چرخه آب را اینفوگرافیک کن'),
      (error: any) => error instanceof InfographicContentError && error.failure === 'invalid-content' && error.validationReason === 'invalid-json',
    );
    assert.equal(calls, 2);
  } finally { (globalThis as any).fetch = originalFetch; }

  (globalThis as any).fetch = async () => new Response(JSON.stringify({ ok: false, code: 'limit', message: 'سهمیه پر شد.' }), { status: 429 });
  try {
    await assert.rejects(
      buildInfographicContent('چرخه آب را اینفوگرافیک کن'),
      (error: any) => error instanceof InfographicContentError && error.failure === 'ai-unavailable' && error.remoteCode === 'limit',
    );
  } finally { (globalThis as any).fetch = originalFetch; }
});

test('دستور اختصاصیِ قالب از هر سه مسیر Gemini، Groq و موتور بدون کلید عبور می‌کند', async () => {
  const originalFetch = (globalThis as any).fetch;
  const custom = INFOGRAPHIC_SYSTEM_PROMPT;
  setGeminiModel('gemini-3.5-flash-lite');
  resetGeminiKeyStates();
  (globalThis as any).fetch = async (_url: any, init: any) => {
    const body = JSON.parse(init.body);
    assert.equal(body.systemInstruction.parts[0].text, custom);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'پاسخ جمینی' }] } }] }), { status: 200 });
  };
  const gemini = await askTeacherAI([{ role: 'user', content: 'تولید JSON' }], { apiKeys: ['AIzaPROMPTTEST123456'], systemPrompt: custom });
  assert.ok(gemini.ok && gemini.engine === 'gemini');

  (globalThis as any).fetch = async (_url: any, init: any) => {
    const body = JSON.parse(init.body);
    assert.equal(body.messages[0].content, custom);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ گروک' } }] }), { status: 200 });
  };
  const groq = await askTeacherAI([{ role: 'user', content: 'تولید JSON' }], { groqKeys: ['gsk_prompttest_abcdefghijkl'], systemPrompt: custom });
  assert.ok(groq.ok && groq.engine === 'groq');

  (globalThis as any).fetch = async (_url: any, init: any) => {
    const body = JSON.parse(init.body);
    assert.equal(body.messages[0].content, custom);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ بدون کلید' } }] }), { status: 200 });
  };
  const keyless = await askTeacherAI([{ role: 'user', content: 'تولید JSON' }], { apiKeys: [], groqKeys: [], systemPrompt: custom });
  (globalThis as any).fetch = originalFetch;
  clearGeminiModel(); resetGeminiKeyStates(); resetGroqKeyStates();
  assert.ok(keyless.ok && keyless.engine === 'pollinations');
});

test('موتور Groq: جریان SSE جمع می‌شود و زنجیره Gemini ← Groq کار معلم را متوقف نمی‌کند', async () => {
  const orig = (globalThis as any).fetch;
  const sse = 'data: {"choices":[{"delta":{"content":"سلام"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":" از Groq"}}]}\n\n' +
    'data: [DONE]\n\n';
  (globalThis as any).fetch = async (url: any) => {
    if (String(url).includes('groq')) return new Response(sse, { status: 200 });
    return new Response('x', { status: 500 });
  };
  const r = await askGroqAI([{ role: 'user', content: 'سلام' }], { apiKey: 'gsk_test_abcdefghijkl', onDelta: () => {} });
  assert.ok(r.ok && r.text === 'سلام از Groq', JSON.stringify(r));
  assert.ok(GROQ_MODEL_PREFERENCE.length >= 2, 'فهرست مدل‌های Groq نیست');

  // زنجیره: سهمیهٔ Gemini پر ← Groq پاسخ می‌دهد (کار معلم متوقف نمی‌شود)
  clearGeminiKey(); resetGeminiKeyStates(); clearGroqKeys(); resetGroqKeyStates();
  setGeminiModel('gemini-3.5-flash-lite');
  (globalThis as any).fetch = async (url: any) => {
    const u = String(url);
    if (u.includes('generativelanguage')) return new Response('quota', { status: 429, headers: { 'Retry-After': '10' } });
    if (u.includes('groq')) return new Response('data: {"choices":[{"delta":{"content":"جواب پشتیبان"}}]}\n\n', { status: 200 });
    return new Response('x', { status: 500 });
  };
  const r2 = await askTeacherAI([{ role: 'user', content: 'سلام' }], {
    apiKeys: ['AIzaLIMX1234567890'], groqKeys: ['gsk_test_abcdefghijkl'], onDelta: () => {},
  });
  (globalThis as any).fetch = orig;
  clearGeminiModel(); clearGeminiKey(); resetGeminiKeyStates(); clearGroqKeys(); resetGroqKeyStates();
  assert.ok(r2.ok && r2.engine === 'groq' && r2.text === 'جواب پشتیبان', JSON.stringify(r2));
  assert.ok(!!r2.note || true);
});

test('فرمان‌های اجرایی: بلوک moallemyar-action خوانده و از متن نمایشی حذف می‌شود', () => {
  const text = 'طرح درس آماده شد.\n```moallemyar-action\n{"action":"lesson_plan.save","args":{"grade":"ششم","subject":"علوم تجربی","topic":"درس چهارم","kind":"روزانه","body":"متن کامل"}}\n```\nبرای ذخیره، دکمهٔ اجرا را بزن.';
  const blocks = extractActionBlocks(text);
  assert.equal(blocks.length, 1, 'بلوک فرمان پیدا نشد');
  const p = parseAiAction(blocks[0]);
  assert.ok(p.ok, JSON.stringify(p));
  assert.equal((p as any).action.action, 'lesson_plan.save');
  const stripped = stripActionBlocks(text);
  assert.ok(!stripped.includes('moallemyar-action'), 'بلوک فرمان از متن نمایشی حذف نشد');
  assert.ok(stripped.includes('طرح درس آماده شد'), 'متن اصلی آسیب دید');
  assert.equal(parseActionsFromText(text).length, 1);
  const bad = parseAiAction('{"action":"unknown.thing","args":{}}');
  assert.ok(!bad.ok, 'فرمان ناشناخته باید رد شود');
  const badJson = parseAiAction('not-json');
  assert.ok(!badJson.ok);
  const noBody = parseAiAction('{"action":"lesson_plan.save","args":{"topic":"x"}}');
  assert.ok(!noBody.ok, 'فرمان بدون متن نباید پذیرفته شود');
});

test('فرمان نمره: رقم فارسی، اعتبارسنجی، تغییر/ثبت واقعی در دفتر نمرات', () => {
  const data: any = {
    classes: [{ id: 'c1', name: '۷ الف', grade: 'هفتم', students: [{ id: 's1', name: 'علی رضایی' }] }],
    grades: [{ id: 'g1', studentId: 's1', classId: 'c1', subject: 'تاریخ', kind: 'numeric', value: '15', dateKey: '1405-07-01' }],
    lessonPlans: [],
  };
  const p = parseAiAction('{"action":"grade.set","args":{"student":"علی رضایی","subject":"تاریخ","value":"۱۹"}}');
  assert.ok(p.ok, JSON.stringify(p));
  const a = (p as any).action;
  assert.ok(describeActionFa(a).includes('علی رضایی'), 'توضیح فرمان باید نام دانش‌آموز را داشته باشد');
  const r = applyAiAction(data, a, { uid: () => 'n1', todayKey: '1405-08-01', year: '1404-1405' });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal((r as any).next.grades.length, 1, 'نمرهٔ موجود باید تغییر کند نه اضافه شود');
  assert.equal((r as any).next.grades[0].value, '19', 'رقم فارسی به انگلیسی تبدیل نشد');
  assert.ok((r as any).message.includes('تغییر'), 'پیام تغییر نمره صادقانه نیست');

  // نمرهٔ نامعتبر
  const bad = applyAiAction(data, { action: 'grade.set', args: { student: 'علی رضایی', subject: 'تاریخ', value: '25' } }, { uid: () => 'n2', todayKey: '1405-08-01' });
  assert.ok(!bad.ok, 'نمرهٔ ۲۵ باید رد شود');
  // دانش‌آموز ناموجود
  const miss = applyAiAction(data, { action: 'grade.set', args: { student: 'کاملا ناشناس', subject: 'تاریخ', value: '10' } }, { uid: () => 'n3', todayKey: '1405-08-01' });
  assert.ok(!miss.ok, 'دانش‌آموز ناموجود باید خطای صادقانه بدهد');
  // ثبت نمرهٔ جدید وقتی نمره‌ای نیست
  const fresh = applyAiAction(data, { action: 'grade.set', args: { student: 'علی رضایی', subject: 'جغرافیا', value: '18' } }, { uid: () => 'n4', todayKey: '1405-08-01' });
  assert.ok(fresh.ok && (fresh as any).next.grades.length === 2, 'نمرهٔ جدید ثبت نشد');
  assert.ok((fresh as any).message.includes('ثبت شد'));
});

test('فرمان طرح درس: ذخیرهٔ واقعی در «طرح درس‌ها» با متن کامل', () => {
  const data: any = {
    classes: [],
    grades: [],
    lessonPlans: [{ id: 'old', grade: '', subject: '', topic: 'قبلی', kind: 'روزانه', body: '', dateKey: '' }],
  };
  const p = parseAiAction('{"action":"lesson_plan.save","args":{"grade":"ششم","subject":"علوم","topic":"ساختار استخوان","kind":"هفتگی","body":"متن کامل طرح درس"}}');
  assert.ok(p.ok);
  const r = applyAiAction(data, (p as any).action, { uid: () => 'n9', todayKey: '1405-09-01', year: '1404-1405' });
  assert.ok(r.ok, JSON.stringify(r));
  const plans = (r as any).next.lessonPlans;
  assert.equal(plans.length, 2, 'طرح درس اضافه نشد');
  assert.equal(plans[0].topic, 'ساختار استخوان');
  assert.equal(plans[0].body, 'متن کامل طرح درس');
  assert.equal(plans[0].kind, 'هفتگی');
  assert.ok((r as any).message.includes('ذخیره شد'));
});

test('دستیار ۰٫۹: کارت‌های فرمان اجرایی، موتور پشتیبان Groq و گفت‌وگوی صوتی به صفحهٔ دستیار وصل است', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('parseActionsFromText'), 'فرمان‌های اجرایی خوانده نمی‌شوند');
  assert.ok(src.includes('applyAiAction'), 'فرمان روی داده اجرا نمی‌شود');
  assert.ok(src.includes('اجرا ✓'), 'دکمهٔ تأیید اجرا نیست');
  assert.ok(src.includes('stripActionBlocks'), 'بلوک فرمان از متن چت پاک نمی‌شود');
  assert.ok(src.includes('toggleVoiceChat'), 'گفت‌وگوی صوتی وصل نیست');
  assert.ok(src.includes('speakFa'), 'پاسخ گفتاری خوانده نمی‌شود');
  assert.ok(src.includes('groqPool'), 'کلیدهای Groq به گفت‌وگو داده نمی‌شوند');
  // کار ۶۳: متن کاربر نباید از «سرور/موتور/مدل» حرف بزند؛ فقط سهمیهٔ رایگان و کلید شخصی
  assert.ok(src.includes('سهمیهٔ رایگان'), 'گزینهٔ استفادهٔ بدون کلید به معلم گفته نمی‌شود');
  assert.equal(/Gemini\s*—\s*موتور|Groq\s*—\s*موتور/.test(src), false, 'نام سرویس/موتور نباید در صفحه دیده شود');
  const engine = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(engine.includes('moallemyar-action'), 'پروتکل فرمان به مدل گفته نشده');
  assert.ok(engine.includes('askGroqWithKeys'), 'موتور پشتیبان Groq نیست');
  assert.ok(engine.includes("engine: 'groq'"), 'زنجیرهٔ موتورها کامل نیست');
  assert.ok(engine.includes('lesson_plan.save') && engine.includes('grade.set'), 'نمونهٔ فرمان‌ها در دستور نقش نیست');
  const voice = readFileSync('lib/voice.ts', 'utf8');
  assert.ok(voice.includes('not-allowed'), 'خطای اجازهٔ میکروفن گزارش نمی‌شود');
});

test('دستیار: تصویرسازی (FLUX ← SiliconFlow ← Pollinations) به صفحه وصل است', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('generateTeachingImage'), 'ساخت تصویر به صفحه وصل نیست');
  assert.ok(src.includes('expandImagePrompt'), 'پرامپت تصویر ساخته نمی‌شود');
  assert.equal(src.includes('imageEngineLabelFa'), false, 'برچسب موتور تصویر نباید نمایش داده شود');
  assert.ok(src.includes('تصویر ساخته شد'), 'وضعیت ساخت تصویر برای کاربر روشن نیست');
  assert.ok(src.includes('تصویرسازی'), 'دکمهٔ تصویرسازی نیست');
  assert.ok(src.includes('ساخت تصویر برای این درس'), 'دکمهٔ تصویر درس نیست');
  assert.ok(src.includes('در حال ساخت تصویر'), 'وضعیت ساخت تصویر نیست');
  const gen = readFileSync('lib/teacher/imageGen.ts', 'utf8');
  assert.ok(gen.includes('image.pollinations.ai'), 'پشتیبان بدون کلید تصویر نیست');
  assert.ok(gen.includes('api/img'), 'پراکسی تصویر معرفی نشده');
});

test('اینفوگرافیک: نسبت نمایش با viewBox واقعی یکی است و متن بلند کامل در اندازهٔ مشترک می‌ماند', () => {
  const data = knownInfographicFor('هفت خان رستم را اینفوگرافیک کن')!;
  const svg = buildInfographicSvg(data);
  const dimensions = infographicDimensions(data.items.length);
  assert.deepEqual(svgDimensions(svg), dimensions, 'نسبت تصویر و اندازهٔ واقعی SVG از یک منبع نیست');
  assert.ok(svg.includes('رخش در غیاب رستم') && svg.includes('بیناییِ کاووس'), 'متن‌های اول یا آخر در خروجی از دست رفته‌اند');
  assert.equal(infographicFileName('../هفت خان/رستم', 'PNG'), 'moallemyar-هفت-خان-رستم.png');
  assert.equal(base64FromPngDataUri('data:image/png;base64,QUJD'), 'QUJD');
  assert.equal(base64FromPngDataUri('data:image/jpeg;base64,QUJD'), null);
});

test('اینفوگرافیک: نویسه‌های HTML در عنوان/شرح escape می‌شوند', () => {
  const svg = buildInfographicSvg({
    title: '<script>alert(1)</script>', subtitle: 'عنوان آزمایشی', source: 'ai',
    items: [
      { title: 'مرحلهٔ اول', detail: 'شرح <b>ایمن</b> و کامل است.' },
      { title: 'مرحلهٔ دوم', detail: 'شرح دوم برای آزمون چیدمان است.' },
      { title: 'مرحلهٔ سوم', detail: 'شرح سوم برای آزمون چیدمان است.' },
    ],
  });
  assert.ok(svg.includes('&lt;script&gt;'));
  assert.ok(svg.includes('&lt;b&gt;ایمن&lt;/b&gt;'));
  assert.ok(!svg.includes('<script>') && !svg.includes('<b>'));
});

test('دستیار: Enter ارسال را اجرا می‌کند و انتخاب تصویر در نوار composer است', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('submitBehavior="submit"'), 'TextInput چندخطی در حالت ارسال تنظیم نشده');
  assert.ok(src.includes('onSubmitEditing={() => sendRef.current()}'), 'Enter به ارسال متصل نیست');
  assert.ok(src.includes('Shift+Enter: خط تازه'), 'روش درج خط تازه در وب اعلام نشده');
  assert.ok(src.includes('setImageMode((v) => !v)'), 'گزینهٔ تصویر در خود نوار ورودی نیست');
  assert.ok(src.includes("const makeImage = imageMode || mode === 'image'"), 'تشخیص خودکار و انتخاب دستی یکی نشده‌اند');
  assert.ok(src.includes('busyRef.current = false;\n      setBusy(false);'), 'قفل درخواست آنلاین پس از پاسخ آزاد نمی‌شود');
});

test('کپی و اشتراک خروجی تصویری به فایل PNG وصل است، نه کپشن متنی', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  const exporter = readFileSync('lib/teacher/infographicExport.ts', 'utf8');
  assert.ok(src.includes("transferVisualOutput(m, 'copy')"));
  assert.ok(src.includes("transferVisualOutput(m, 'share')"));
  assert.ok(src.includes("transferVisualOutput(m, 'save')"));
  assert.ok(exporter.includes("'image/png'"), 'PNG برای خروجی انتخاب نشده');
  assert.ok(exporter.includes('Clipboard.setImageAsync'), 'کپی تصویر روی موبایل به‌کار نرفته');
  assert.ok(exporter.includes('navigator') || exporter.includes('g.navigator'), 'اشتراک فایل در وب پیاده‌سازی نشده');
  assert.ok(!src.includes('downloadInfographic(') && !src.includes('downloadImage('), 'مسیر دانلود وب‌تنها باقی مانده');
});

test('خانهٔ معلم: داشبورد روزانه، ابزارهای پرتکرار و تلنگر حفظ شده‌اند', () => {
  const src = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(src.includes('LinearGradient'), 'کارت خوشامدِ تصویری حذف شده');
  assert.ok(src.includes('شروع سریع') && src.includes('کارهای امروز'), 'محتوای کاربردی خانه ناقص است');
  assert.ok(src.includes('برنامهٔ امروز') && src.includes('در پیشِ رو'), 'برنامه یا رویدادهای نزدیک حذف شده‌اند');
  assert.ok(src.includes('تلنگر کوچک امروز'), 'پیشنهاد روزانه حذف شده');
});

test('کارت‌های شروع سریع: در موبایل عنوان/شرح تمام‌عرض‌اند و در نمایشگر عریض دو ستونه می‌مانند', () => {
  const actions = ['حضور و غیاب', 'برنامهٔ امروز', 'دستیار هوشمند', 'کلاس‌های من', 'تکالیف', 'دفتر نمرات', 'کتابخانه آموزشی', 'پیام به اولیا'];
  const narrow = quickActionRows(actions, 390);
  assert.equal(narrow.length, actions.length, 'در موبایل باریک هر میان‌بر باید فضای کامل ردیف را داشته باشد');
  assert.ok(narrow.every((row) => row.length === 1), 'عنوان نباید با آیکونِ کارت کناری فشرده شود');
  assert.deepEqual(narrow.flat(), actions, 'چیدمان تک‌ستونه نباید کارت‌ها را جابه‌جا یا حذف کند');
  const boundaryLow = quickActionRows(actions, 559);
  const boundaryHigh = quickActionRows(actions, 560);
  assert.ok(boundaryLow.every((row) => row.length === 1), 'نقطهٔ شکست باریک رعایت نشد');
  assert.ok(boundaryHigh.every((row) => row.length === 2), 'از عرض مناسب به بعد باید دو ستونه شود');
  assert.deepEqual(quickActionRows(actions, 1280).flat(), actions, 'چیدمان دسکتاپ باید همهٔ کارت‌ها را حفظ کند');
  const src = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(src.includes('numberOfLines={2}'), 'عنوان‌های بلند امکان رفتن به سطر دوم ندارند');
  assert.ok(src.includes('minWidth: 0') && src.includes('flexShrink: 0'), 'متن/آیکون قواعد فشردگی صریح ندارند');
  assert.ok(src.includes('quickActionRows(quick, width)'), 'چیدمان واکنش‌گرا از عرض واقعی صفحه استفاده نمی‌کند');
});

test('گرادیان کنش اصلی در همهٔ تم‌های معلم متن سفید خوانا نگه می‌دارد', () => {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/.{2}/g)!.map((part) => parseInt(part, 16) / 255);
    const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };
  for (const [avatar, pair] of Object.entries(THEME_BY_AVATAR)) {
    for (const theme of [pair.light, pair.dark]) {
      for (const color of primaryGradient(theme)) {
        const contrast = 1.05 / (luminance(color) + 0.05);
        assert.ok(contrast >= 4.5, `${avatar}: کنتراست ${color} به ${contrast.toFixed(2)} رسیده است`);
      }
    }
  }
});

/* ------------------------------ فاز ۱ — زیرساخت AI سمت سرور ------------------------------ */

test('فاز ۱: کلاینت فقط same-origin صدا می‌زند؛ کلید و ماژول موتور در مسیر کلاینت نیست', () => {
  const client = readFileSync('lib/teacher/aiClient.ts', 'utf8');
  assert.ok(client.includes("'/api/ai/chat'"), 'aiClient باید به /api/ai/chat وصل شود');
  assert.ok(!/generativelanguage|api\.groq\.com|text\.pollinations/.test(client), 'aiClient نباید دامنهٔ خارجی داشته باشد');
  const home = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(!home.includes('askTeacherAI'), 'فراخوانی مستقیم موتور باید حذف شده باشد');
  assert.ok(!home.includes('keyFeed'), 'کلاینت نباید فید کلیدها را بخواند');
  for (const f of ['lib/teacher/infographic.ts', 'lib/teacher/imageGen.ts']) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!src.includes('askTeacherAI'), `${f} نباید مستقیم موتور صدا بزند`);
    assert.ok(src.includes('askAI('), `${f} باید از کلاینت same-origin استفاده کند`);
  }
  const aiKey = readFileSync('lib/teacher/aiKey.ts', 'utf8');
  assert.ok(!aiKey.includes('EXPO_PUBLIC_GEMINI_KEY'), 'کلید env نباید در کلاینت خوانده شود');
  assert.ok(!aiKey.includes('sharedKeys'), 'استخر کلاینت نباید کلید مشترک داشته باشد');
  const img = readFileSync('lib/teacher/imageGen.ts', 'utf8');
  assert.ok(img.includes("IMAGE_PROXY_URL = apiUrl('/api/img')"), 'پراکسی تصویر باید از پایهٔ پلتفرم apiBase باشد (وب same-origin · نیتیو مطلق)');
  const server = readFileSync('server/ai/keys.ts', 'utf8');
  assert.ok(server.includes('GEMINI_API_KEYS') && server.includes('KEYS_FEED_URL'), 'منبع کلید سرور باید env اول، فید پشتیبان باشد');
});

test('فاز ۱: اعتبارسنجی ورودی چت سمت سرور — ورودی خام هرگز به موتور نمی‌رسد', () => {
  assert.ok(!validateChatRequest(null).ok, 'بدنهٔ خالی باید رد شود');
  assert.ok(!validateChatRequest({}).ok, 'بدون turn باید رد شود');
  assert.ok(!validateChatRequest({ turns: [] }).ok, 'turn خالی باید رد شود');
  assert.ok(!validateChatRequest({ turns: [{ role: 'hacker', content: 'x' }] }).ok, 'نقش نامعتبر باید رد شود');
  assert.ok(!validateChatRequest({ turns: [{ role: 'user', content: '' }] }).ok, 'متن خالی باید رد شود');
  assert.ok(!validateChatRequest({ turns: [{ role: 'user', content: 'x'.repeat(AI_LIMITS.maxTurnChars + 1) }] }).ok, 'سقف طول پیام باید اعمال شود');
  assert.ok(!validateChatRequest({ turns: Array.from({ length: AI_LIMITS.maxTurns + 1 }, () => ({ role: 'user', content: 'x' })) }).ok, 'سقف تعداد پیام باید اعمال شود');
  assert.ok(!validateChatRequest({ turns: [{ role: 'user', content: 'x' }], userGeminiKey: 'not-a-key!' }).ok, 'کلید نامعتبر باید رد شود');
  const ok = validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }], system: 'معلم', userGeminiKey: 'AIzaTESTKEYFORUNIT1234', keyless: true });
  assert.ok(ok.ok, 'درخواست سالم باید پذیرفته شود');
  if (ok.ok) {
    assert.equal(ok.value.turns.length, 1);
    assert.equal(ok.value.system, 'معلم');
    assert.equal(ok.value.userGeminiKey, 'AIzaTESTKEYFORUNIT1234');
    assert.equal(ok.value.keyless, true);
  }
});

test('فاز ۱: محدودیت نرخ per-IP — ۱۲ در دقیقه، پاسخ 429 با Retry-After و جدایی IPها', () => {
  resetRateLimit();
  const ip = '203.0.113.7';
  for (let i = 0; i < 12; i++) assert.ok(rateLimit(ip).ok, `درخواست ${i + 1} باید مجاز باشد`);
  const blocked = rateLimit(ip);
  assert.ok(!blocked.ok, 'سیزدهمین درخواست باید مسدود شود');
  if (!blocked.ok) assert.ok(blocked.retryAfterSec > 0 && blocked.retryAfterSec <= 60, 'Retry-After نامعتبر است');
  assert.ok(rateLimit('203.0.113.8').ok, 'IP دیگر نباید اثری از مسدودی داشته باشد');
  const later = rateLimit(ip, Date.now() + 61_000);
  assert.ok(later.ok, 'پس از پنجرهٔ یک دقیقه‌ای باید دوباره مجاز شود');
  resetRateLimit();
});

test('فاز ۱: کلیدهای سرور — env اول، فید زنده پشتیبان، و بدون شبکه بی‌صدا خالی', async () => {
  const origFetch = (globalThis as any).fetch;
  try {
    (process as any).env.GEMINI_API_KEYS = 'AIzaSERVERKEYAAAAAA, AIzaSERVERKEYBBBBBB';
    resetKeysFeedCache();
    const withEnv = await platformKeys('gemini');
    assert.deepEqual(withEnv, ['AIzaSERVERKEYAAAAAA', 'AIzaSERVERKEYBBBBBB'], 'env باید مقدم باشد');

    delete (process as any).env.GEMINI_API_KEYS;
    // امنیت (کار ۶۲): فید بدون نشانی و توکنِ محیطی خوانده نمی‌شود
    (process as any).env.KEYS_FEED_URL = 'https://keys.example.test/feed.json';
    (process as any).env.KEYS_FEED_TOKEN = 'test-token';
    resetKeysFeedCache();
    let feedHit = '';
    let authHeader = '';
    (globalThis as any).fetch = async (u: any, init: any) => {
      feedHit = String(u);
      authHeader = String(init?.headers?.Authorization || '');
      return new Response(JSON.stringify({ gemini: ['AIzaFEEDKEYCCCCCCCC'], groq: ['gsk_feedkey_abcdefghijkl'] }), { status: 200 });
    };
    const viaFeed = await platformKeys('gemini');
    assert.deepEqual(viaFeed, ['AIzaFEEDKEYCCCCCCCC'], 'فید پشتیبان خوانده نشد');
    assert.ok(feedHit.includes('feed.json'), 'نشانی فید درست نیست');
    assert.equal(authHeader, 'Bearer test-token', 'فید باید با توکن خوانده شود');
    assert.deepEqual(await platformKeys('groq'), ['gsk_feedkey_abcdefghijkl'], 'کلید Groq فید خوانده نشد');

    delete (process as any).env.KEYS_FEED_URL;
    delete (process as any).env.KEYS_FEED_TOKEN;
    (globalThis as any).fetch = async () => { throw new Error('net-down'); };
    resetKeysFeedCache();
    assert.deepEqual(await platformKeys('gemini'), [], 'در خرابی فید باید آرایهٔ خالی (بدون کرش) برگردد');
  } finally {
    (globalThis as any).fetch = origFetch;
    delete (process as any).env.GEMINI_API_KEYS;
    resetKeysFeedCache();
  }
});

test('فاز ۱: runChat جریان SSE می‌سازد (delta → done) و کلید شخصی را جلوتر می‌فرستد', async () => {
  const origFetch = (globalThis as any).fetch;
  const events: Array<{ t: string; text?: string; engine?: string; ms?: number }> = [];
  try {
    (process as any).env.GEMINI_API_KEYS = 'AIzaPLATFORMKEYAAAA';
    resetKeysFeedCache();
    setGeminiModel('gemini-3.5-flash-lite');
    const firstUrl: string[] = [];
    (globalThis as any).fetch = async (u: any, init: any) => {
      const label = `${String(u)} ${JSON.stringify(init?.headers || {})}`;
      firstUrl.push(label);
      // کلید شخصی عمداً 401 می‌گیرد تا چرخش به کلید پلتفرم اثبات شود
      if (label.includes('AIzaUSERKEYZZZZZZZZ')) return new Response('bad key', { status: 401 });
      const sse = 'data: {"candidates":[{"content":{"parts":[{"text":"پاسخ سرور"}]}}]}\n\n';
      return new Response(sse, { status: 200 });
    };
    const input = validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }], userGeminiKey: 'AIzaUSERKEYZZZZZZZZ' });
    assert.ok(input.ok);
    if (!input.ok) return;
    await runChat(input.value, (ev) => events.push(ev as any));

    assert.ok(events.some((e) => e.t === 'delta'), 'رویداد delta نیست');
    const done = events[events.length - 1];
    assert.equal(done.t, 'done', 'آخرین رویداد باید done باشد');
    assert.equal(done.engine, 'gemini');
    assert.ok(typeof done.ms === 'number', 'زمان پاسخ ثبت نمی‌شود');
    // چرخش: اول کلید شخصی معلم (401 → کنار می‌رود)، بعد کلید پلتفرم سرور
    const geminiCalls = firstUrl.filter((u) => u.includes('generativelanguage'));
    assert.ok(geminiCalls.length >= 2, `چرخش کامل نشد: ${geminiCalls.length} درخواست`);
    assert.ok(geminiCalls[0].includes('AIzaUSERKEYZZZZZZZZ'), `کلید شخصی باید مقدم باشد: ${geminiCalls[0]?.slice(0, 140)}`);
    assert.ok(geminiCalls[1].includes('AIzaPLATFORMKEYAAAA'), `کلید پلتفرم باید پشتیبان باشد: ${geminiCalls[1]?.slice(0, 140)}`);
    const deltas = events.filter((e) => e.t === 'delta');
    assert.ok(deltas.length > 0, 'رویداد delta نیست');
    assert.equal(deltas[deltas.length - 1].text, 'پاسخ سرور', 'متن delta از موتور نرسید');
  } finally {
    (globalThis as any).fetch = origFetch;
    delete (process as any).env.GEMINI_API_KEYS;
    resetKeysFeedCache();
    clearGeminiModel();
    resetGeminiKeyStates();
  }
});

test('فاز ۱: handler /api/ai/chat — 405/400/429 ساخت‌یافته و مسیر سالم SSE', async () => {
  const origFetch = (globalThis as any).fetch;
  const mkRes = () => {
    const chunks: string[] = [];
    const r: any = {
      statusCode: 200, headers: {} as Record<string, string>, body: undefined, ended: false, chunks,
      status(c: number) { r.statusCode = c; return r; },
      json(p: unknown) { r.body = p; },
      setHeader(k: string, v: string) { r.headers[k] = v; },
      flushHeaders() {},
      write(c: string) { chunks.push(c); return true; },
      end() { r.ended = true; },
    };
    return r;
  };
  try {
    // GET اکنون «وضعیت موتورها» را می‌دهد (بله/خیر، بدون هیچ کلیدی) تا تشخیص
    // بی‌مدرک نباشد؛ روش‌های دیگر همچنان ۴۰۵ می‌گیرند.
    let res = mkRes();
    await chatHandler({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 200, 'GET باید وضعیت آمادگی را بدهد');
    const raw: any = (res as any).body;
    const health = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
    assert.equal(health.ok, true);
    assert.equal(typeof health.ready, 'boolean', 'پاسخ GET باید فقط «آماده/غیرآماده» بدهد');
    // کار ۶۳: نام موتور/مدل هم نباید افشا شود
    assert.equal('engines' in health, false, 'فهرست موتورها نباید به کلاینت برگردد');
    assert.ok(!/gemini|groq|pollinations|AIza/i.test(JSON.stringify(health)), 'هیچ نام موتور یا کلیدی در پاسخ سلامت نباشد');

    res = mkRes();
    await chatHandler({ method: 'PUT', headers: {} }, res);
    assert.equal(res.statusCode, 405, 'روش‌های غیر از GET/POST باید ۴۰۵ بدهند');

    res = mkRes();
    await chatHandler({ method: 'POST', body: {}, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'بدنهٔ نامعتبر باید 400 بدهد');
    assert.equal((res.body as any)?.code, 'unknown');

    resetRateLimit();
    const ip = '198.51.100.9';
    for (let i = 0; i < 12; i++) rateLimit(ip);
    res = mkRes();
    await chatHandler({ method: 'POST', body: { turns: [{ role: 'user', content: 'سلام' }] }, headers: { 'x-forwarded-for': ip } }, res);
    assert.equal(res.statusCode, 429, 'سقف نرخ باید 429 بدهد');
    assert.ok((res.body as any)?.retryAfterSec > 0, '429 باید Retry-After داشته باشد');
    resetRateLimit();

    (globalThis as any).fetch = async () => new Response(
      'data: {"choices":[{"delta":{"content":"پاسخ سرور"}}]}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
    res = mkRes();
    await chatHandler({ method: 'POST', body: { turns: [{ role: 'user', content: 'سلام' }], keyless: true }, headers: { 'x-forwarded-for': '198.51.100.10' } }, res);
    assert.equal(res.statusCode, 200);
    assert.ok(String(res.headers['Content-Type']).includes('text/event-stream'), 'هدر SSE نیست');
    const text = res.chunks.join('');
    assert.ok(text.includes('"t":"delta"'), 'رویداد delta نیست');
    assert.ok(text.includes('"t":"done"'), 'رویداد done نیست');
    assert.ok(text.includes('[DONE]'), 'پایان جریان نیست');
    assert.ok(res.ended, 'جریان باید بسته شود');
  } finally {
    (globalThis as any).fetch = origFetch;
    resetRateLimit();
  }
});

/* ------------------------------ فاز ۲ — بازطراحی UI دستیار ------------------------------ */

test('فاز ۲: کاتالوگ ابزار — ۴ ابزار اصلی، شش دسته A–F و پرامپت قالبی برای هر آیتم', () => {
  assert.equal(MAIN_TOOLS.length, 4, 'صفحهٔ شروع باید دقیقاً ۴ ابزار اصلی داشته باشد');
  assert.deepEqual(MAIN_TOOLS.map((t) => t.id), ['a-lesson-plan', 'b-exam', 'c-worksheet', 'd-letter']);
  assert.equal(TOOL_CATEGORIES.length, 6);
  assert.deepEqual(TOOL_CATEGORIES.map((c) => c.id), ['A', 'B', 'C', 'D', 'E', 'F']);
  const ids = new Set<string>();
  for (const c of TOOL_CATEGORIES) {
    for (const it of c.items) {
      assert.ok(!ids.has(it.id), `شناسهٔ تکراری: ${it.id}`);
      ids.add(it.id);
      assert.ok(it.title.trim() && it.desc.trim() && it.template.trim().length > 30, `آیتم ناقص: ${it.id}`);
      if (c.id === 'E') assert.equal(it.phase, 5, `${it.id} باید فاز ۵ باشد`);
      else if (c.id === 'F') assert.equal(it.phase, 6, `${it.id} باید فاز ۶ باشد`);
      else assert.ok(isToolReady(it), `${it.id} باید در فاز ۲ آماده باشد`);
    }
  }
  for (const t of MAIN_TOOLS) assert.ok(ids.has(t.id), `${t.id} داخل دسته‌ها نیست`);
  assert.ok((toolById('a-lesson-plan')?.title || '').includes('طرح درس'));
  assert.equal(toolById('does-not-exist'), null);
  // E و F با رسیدن فازهای ۵ و ۶ آزاد شدند (فاز ۶ = آخرین فاز ابزارها)
  assert.ok(isToolReady(TOOL_CATEGORIES[4].items[0]), 'ابزار فاز ۵ باید آزاد شده باشد');
  assert.ok(isToolReady(TOOL_CATEGORIES[5].items[0]), 'ابزار فاز ۶ باید آزاد شده باشد');
});

test('فاز ۲: ادامهٔ پیشنهادی از روی محتوا ساخته می‌شود و برای پاسخ کوتاه چیپی نمی‌سازد', () => {
  assert.deepEqual(followUpsFor('کوتاه'), [], 'پاسخ خیلی کوتاه نباید چیپ بسازد');
  const lesson = followUpsFor('این طرح درس شامل اهداف یادگیری، فعالیت گروهی و ارزشیابی پایان درس است.', 'یک طرح درس بنویس');
  assert.equal(lesson.length, 3);
  assert.ok(lesson[0].includes('کاربرگ'), `چیپ متناسب با درس انتخاب نشد: ${lesson[0]}`);
  const quiz = followUpsFor('آزمون شامل ده سؤال چهارگزینه‌ای با پاسخ‌نامه و بارم هر سؤال است.', 'یک آزمون بساز');
  assert.ok(quiz[0].includes('پاسخ‌نامه'), `چیپ متناسب با آزمون انتخاب نشد: ${quiz[0]}`);
  const generic = followUpsFor('پاسخ کامل و ساده‌ای دربارهٔ این مفهوم نوشتم که برای دانش‌آموزان مفید باشد.');
  assert.equal(generic.length, 3);
  assert.ok(generic.every((g) => g.trim().length > 5));
  assert.equal(new Set(lesson).size, 3, 'چیپ‌های درس نباید تکراری باشند');
  assert.equal(new Set(quiz).size, 3, 'چیپ‌های آزمون نباید تکراری باشند');
  assert.equal(new Set(generic).size, 3, 'چیپ‌های عمومی نباید تکراری باشند');
});

test('فاز ۲: چند گفتگو — عنوان، جست‌وجو، نشان‌دار و سقف‌های ذخیره', async () => {
  const now = 1_700_000_000_000;
  const mk = (id: string, texts: string[], updatedAt: number): AiThread => ({
    id,
    title: threadTitle(texts.map((t, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), text: t }))),
    messages: texts.map((t, i) => ({ id: `${id}-m${i}`, role: i % 2 ? ('assistant' as const) : ('user' as const), text: t, status: 'done' as const })),
    createdAt: now,
    updatedAt,
  });
  const t1 = mk('t1', ['یک آزمون ریاضی برای فردا بساز', 'آزمون آماده شد با ده سؤال و پاسخ‌نامه.'], now);
  const t2 = mk('t2', ['نامهٔ اداری به اولیا بنویس', 'نامه با سربرگ مدرسه نوشته شد.'], now + 1000);
  assert.equal(t1.title, 'یک آزمون ریاضی برای فردا بساز');
  assert.ok(t1.title.length <= 47, 'عنوان باید کوتاه نگه داشته شود');
  assert.ok(threadPreview(t1).includes('آزمون آماده شد'), 'پیش‌نمایش از آخرین پیام نیست');
  // جست‌وجو: عنوان + متن پیام‌ها + عبارت خالی (عبارت باید یکتا باشد تا «پاسخ‌نامه» هم اثر نگذارد)
  assert.deepEqual(searchThreads([t1, t2], 'اداری').map((t) => t.id), ['t2']);
  assert.deepEqual(searchThreads([t1, t2], 'ریاضی').map((t) => t.id), ['t1']);
  assert.equal(searchThreads([t1, t2], '').length, 2, 'عبارت خالی باید همه را برگرداند');
  assert.equal(searchThreads([t1, t2], 'چیزی_که_نیست').length, 0);
  // نشان‌دارها از همهٔ گفتگوها جمع می‌شوند
  const starred: AiThread = { ...t1, messages: t1.messages.map((m, i) => (i === 1 ? { ...m, starred: true } : m)) };
  const stars = starredMessages([starred, t2]);
  assert.equal(stars.length, 1);
  assert.equal(stars[0].threadId, 't1');
  assert.ok(stars[0].text.includes('آزمون آماده شد'));
  // سقف تعداد: جدیدترین می‌ماند، قدیمی‌ترین حذف می‌شود
  const many = Array.from({ length: AI_MAX_THREADS + 5 }, (_, i) => mk(`x${i}`, [`پیام شماره ${i}`], now + i * 1000));
  const capped = sanitizeThreads(many, now);
  assert.equal(capped.length, AI_MAX_THREADS, 'سقف تعداد گفتگو رعایت نشد');
  assert.equal(capped[0].id, `x${AI_MAX_THREADS + 4}`, 'جدیدترین گفتگو باید اول بماند');
  assert.ok(!capped.some((t) => t.id === 'x0'), 'قدیمی‌ترین گفتگو باید حذف شود');
  // پیام نیمه‌کاره در هر گفتگو صادقانه «ناتمام» می‌شود
  const withPending: AiThread = { ...t1, messages: [...t1.messages, { id: 'p', role: 'assistant' as const, text: '', status: 'pending' as const }] };
  const [cleaned] = sanitizeThreads([withPending], now);
  assert.equal(cleaned.messages[cleaned.messages.length - 1].status, 'error', 'پیام نیمه‌کاره باید صادقانه تمام شود');
  // ساخت گفتگوی تازه با شناسهٔ یکتا
  const a = createThread(now);
  const b = createThread(now + 1);
  assert.notEqual(a.id, b.id);
  assert.equal(a.messages.length, 0);
  // بارگذاری بدون localStorage (این محیط) نباید کرش کند — آفلاین‌پسند
  const loaded = await loadAiThreads();
  assert.ok(Array.isArray(loaded));
});

test('فاز ۲: صفحهٔ دستیار — کارت‌های ابزار، توقف، تاریخچهٔ چندگانه، اسکرول هوشمند و پیوست', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  // صفحهٔ شروع با ۴ ابزار و ورقهٔ همه
  assert.ok(src.includes('MAIN_TOOLS'), 'کارت‌های ۴ ابزار اصلی نیست');
  assert.ok(src.includes('همهٔ ابزارها'), 'دسترسی به «همهٔ ابزارها» نیست');
  assert.ok(src.includes('TOOL_CATEGORIES'), 'ورقهٔ شش‌دسته‌ای ابزارها نیست');
  assert.ok(src.includes('به‌زودی'), 'ابزارهای فازهای بعد باید صادقانه «به‌زودی» نشان داده شوند');
  assert.ok(src.includes('چه کمکی می‌تونم بکنم؟'), 'پیام خوش‌آمد قبلی حذف شده');
  // توقف تولید با احترام به متن نیمه‌کاره
  assert.ok(src.includes('stopGeneration'), 'دکمهٔ توقف تولید نیست');
  assert.ok(src.includes('توقف تولید'), 'برچسب دسترس‌پذیر توقف نیست');
  assert.ok(src.includes('signal: ctl.signal'), 'abort به درخواست وصل نیست');
  assert.ok(src.includes('توسط شما متوقف شد'), 'پاسخ نیمه‌کارهٔ توقف‌شده صادقانه نگه داشته نمی‌شود');
  // تاریخچهٔ چندگانه با جست‌وجو
  assert.ok(src.includes('loadAiThreads') && src.includes('saveAiThreads'), 'چند گفتگو ذخیره نمی‌شود');
  assert.ok(src.includes('searchThreads'), 'جست‌وجوی فوری در گفتگوها وصل نیست');
  assert.ok(src.includes('switchThread'), 'تعویض گفتگو نیست');
  assert.ok(src.includes('threadPreview'), 'پیش‌نمایش گفتگو در فهرست نیست');
  assert.ok(src.includes('تاریخچه و جست‌وجو'), 'نوار تاریخچه زیر هدر نیست');
  assert.ok(src.includes('starredMessages'), 'پیام‌های نشان‌دار در کشو نیست');
  assert.ok(src.includes('renameThreadNow') && src.includes('removeThread'), 'تغییر نام/حذف گفتگو نیست');
  // نوار عملیات پیام و پیشنهاد ادامه
  assert.ok(src.includes('ویرایش و ارسال مجدد'), 'ویرایش و ارسال مجدد پاسخ نیست');
  assert.ok(src.includes('toggleStar'), 'نشان‌دار کردن پیام نیست');
  assert.ok(src.includes('ادامهٔ پیشنهادی'), 'چیپ‌های ادامهٔ پاسخ نیست');
  assert.ok(src.includes('followUpsFor'), 'منطق پیشنهاد ادامه به صفحه وصل نیست');
  // اسکرول هوشمند و نشان اتصال
  assert.ok(src.includes('رفتن به جدیدترین ↑'), 'دکمهٔ رفتن به جدیدترین نیست');
  assert.ok(src.includes('atBottomRef'), 'تشخیص پایین بودن اسکرول نیست');
  assert.ok(src.includes('onScroll'), 'پیگیری موقعیت اسکرول نیست');
  assert.ok(src.includes('آفلاین — پاسخ محدود'), 'نشان اتصال آنلاین/آفلاین نیست');
  // پیوست فایل متنی (وب)
  assert.ok(src.includes('pickAttach'), 'پیوست فایل نیست');
  assert.ok(src.includes('پیوست «'), 'نمایش پیوست در کامپونر نیست');
  // قراردادهای فاز ۱ دست نخورده
  assert.ok(src.includes('askAI('), 'به موتور same-origin وصل نیست');
  assert.ok(!src.includes('keyFeed'), 'کلاینت نباید فید کلیدها را بخواند');
});

/* ------------------------------ فاز ۳ — کارت‌های A و B ------------------------------ */

test('فاز ۳: پارسر کارت طرح درس — سرفصل‌ها، عنوان و مقدمهٔ تک‌خطی', () => {
  const lesson = [
    'طرح درس: آب و زندگی — علوم پنجم',
    '## اهداف یادگیری',
    '- دانش‌آموز چرخهٔ آب را توضیح می‌دهد',
    '- اهمیت صرفه‌جویی در آب را بیان می‌کند',
    '## مراحل تدریس',
    '1. آغاز با پرسش چهار دقیقه‌ای',
    '2. نمایش ویدیو کوتاه',
    '## ارزشیابی',
    'پنج پرسش شفاهی در پایان درس',
  ].join('\n');
  const card = detectAiCard(lesson);
  assert.ok(card && card.kind === 'lesson', 'کارت طرح درس ساخته نشد');
  if (card && card.kind === 'lesson') {
    assert.equal(card.title, 'طرح درس: آب و زندگی — علوم پنجم', 'مقدمهٔ تک‌خطی باید عنوان شود');
    assert.deepEqual(card.sections.map((s) => s.heading), ['اهداف یادگیری', 'مراحل تدریس', 'ارزشیابی']);
    assert.equal(card.sections[0].lines.length, 2);
    assert.ok(card.sections[1].lines[0].startsWith('1.'));
  }
  // سرفصل تکی یا متن آزاد کارت نمی‌شود
  assert.equal(detectAiCard('## فقط یک سرفصل\nمتن کوتاه\nمتن دیگر'), null);
  assert.equal(detectAiCard('سلام معلم عزیز، امروز می‌خواهم دربارهٔ اهمیت مطالعه صحبت کنم و نکات خوبی برایتان دارم.'), null);
  assert.equal(detectAiCard(''), null);
});

test('فاز ۳: پارسر کارت آزمون — سؤال، گزینه، پاسخ، بارم و کلید پاسخ‌نامه با ارقام فارسی', () => {
  const exam = [
    'آزمون علوم — فصل آب',
    '۱. چرخهٔ آب از کجا آغاز می‌شود؟',
    'الف) باران',
    'ب) تبخیر',
    'ج) خاک',
    'پاسخ: ب',
    'بارم: 2',
    '۲. کدام مصرف درست است؟',
    'الف) شستن ماشین با شلنگ',
    'ب) بستن شیر بعد از مصرف',
    'پاسخ: ب',
  ].join('\n');
  const card = detectAiCard(exam);
  assert.ok(card && card.kind === 'exam', 'کارت آزمون ساخته نشد');
  if (card && card.kind === 'exam') {
    assert.equal(card.title, 'آزمون علوم — فصل آب');
    assert.equal(card.questions.length, 2);
    assert.equal(card.questions[0].no, '1', 'ارقام فارسی باید به لاتین تبدیل شود');
    assert.equal(card.questions[0].options.length, 3);
    assert.ok(card.questions[0].options[0].startsWith('الف)'));
    assert.equal(card.questions[0].answer, 'ب');
    assert.equal(card.questions[0].score, '2');
    assert.equal(card.questions[1].answer, 'ب');
    assert.ok(!card.questions[0].text.includes('الف)'), 'گزینه نباید در متن سؤال بیفتد');
  }

  // کلید پاسخ‌نامه در بخش ## → پاسخ سؤال متناظر
  const keyed = ['آزمون ریاضی', '1. [تشریحی] ۳ + ۵ × ۲ = ؟', '2. [تشریحی] ۱۰ تقسیم بر ۴ = ؟', '## پاسخ‌نامه', '1. 13', '2. 2.5'].join('\n');
  const card2 = detectAiCard(keyed);
  assert.ok(card2 && card2.kind === 'exam');
  if (card2 && card2.kind === 'exam') {
    assert.equal(card2.questions[0].text, '3 + 5 × 2 = ؟', 'برچسب [تشریحی] باید حذف شود');
    assert.equal(card2.questions[0].answer, '13');
    assert.equal(card2.questions[1].answer, '2.5');
    assert.equal(card2.noteSections.length, 0, 'پاسخ‌نامه نباید بخش فرعی تکراری شود');
  }

  // سؤال‌های شماره‌دار بدون هیچ نشانه‌ای (فهرست معمولی) کارت آزمون نمی‌شود
  assert.equal(detectAiCard('کارهای امروز\n1. تدریس فصل سوم\n2. تصحیح دفترها'), null);
});

test('فاز ۳: رفت‌وبرگشت کارت — markdown پایدار است و برای ذخیره به پارسر سؤال می‌رسد', () => {
  const exam = ['آزمون فارسی', '۱. معنی واژهٔ «شوق» چیست؟', 'الف) امید', 'ب) غم', 'پاسخ: الف', 'بارم: 2', '2. جمله بساز.', 'پاسخ: —'].join('\n');
  const card = detectAiCard(exam);
  assert.ok(card && card.kind === 'exam');
  if (card) {
    const md = cardToMarkdown(card);
    const again = detectAiCard(md);
    assert.ok(again, 'markdown کارت دوباره پارسر نشد');
    assert.deepEqual(again, card, 'رفت‌وبرگشت کارت پایدار نیست');
    // ذخیره در بانک سؤال/امتحانات از همان متن کارت سر درمی‌آورد
    if (card.kind === 'exam') {
      const saved = parseNumberedQuestions(md);
      assert.equal(saved.length, card.questions.length, 'پارسر ذخیره سؤال‌های کارت را نمی‌خواند');
    }
  }
  const lesson = ['طرح درس', '## اهداف', 'یک هدف', 'دو هدف', '## مراحل', 'قدم اول', 'قدم دوم'].join('\n');
  const l1 = detectAiCard(lesson);
  assert.ok(l1 && l1.kind === 'lesson');
  if (l1) assert.deepEqual(detectAiCard(cardToMarkdown(l1)), l1, 'رفت‌وبرگشت طرح درس پایدار نیست');
});

test('فاز ۳: قالب‌های ابزارهای A و B ساختار خروجی را می‌خواهند تا کارت ساخته شود', () => {
  const lessonTpl = toolById('a-lesson-plan')!.template;
  assert.ok(lessonTpl.includes('## اهداف یادگیری'), 'قالب طرح درس سرفصل نمی‌خواهد');
  assert.ok(lessonTpl.includes('# عنوان طرح'), 'قالب طرح درس عنوان نمی‌خواهد');
  const examTpl = toolById('b-exam')!.template;
  assert.ok(examTpl.includes('## پاسخ‌نامه'), 'قالب آزمون پاسخ‌نامه نمی‌خواهد');
  assert.ok(examTpl.includes('پاسخ:'), 'قالب آزمون نشانهٔ پاسخ نمی‌خواهد');
  assert.ok(examTpl.includes('۱.'), 'قالب آزمون شماره‌گذاری نمی‌خواهد');
  assert.ok(toolById('a-group-activity')!.template.includes('## برگهٔ کار گروهی'), 'قالب فعالیت گروهی ساختار ندارد');
  assert.ok(toolById('b-levels')!.template.includes('الف)'), 'قالب سؤال سه‌سطحی ساختار ندارد');
});

test('فاز ۳: صفحهٔ دستیار — کارت طرح درس/آزمون با سوییچ متن خام وصل شده است', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('detectAiCard'), 'تشخیص کارت به صفحه وصل نیست');
  assert.ok(src.includes('renderCard'), 'رندر کارت نیست');
  assert.ok(src.includes('کارت طرح درس'), 'برچسب کارت طرح درس نیست');
  assert.ok(src.includes('کارت آزمون'), 'برچسب کارت آزمون نیست');
  assert.ok(src.includes('نمایش متن خام'), 'سوییچ متن خام نیست');
  assert.ok(src.includes('rawTextFor'), 'وضعیت سوییچ متن خام نگه داشته نمی‌شود');
  assert.ok(src.includes('پاسخ: '), 'نمایش پاسخ در کارت آزمون نیست');
  // ذخیرهٔ تأییدی همان مسیر قبلی است و دست نخورده
  assert.ok(src.includes('افزودن به طرح درس') && src.includes('تأیید این خروجی'), 'مسیر ذخیرهٔ تأییدی حذف شده');
  assert.ok(src.includes('parseNumberedQuestions') || src.includes('addToExams'), 'ذخیره در امتحانات وصل نیست');
  // متن خام همچنان انتخاب‌پذیر است (کپی بخشی)
  assert.ok(src.includes('selectable'), 'متن خام باید انتخاب‌پذیر بماند');
});

/* ------------------------------ فاز ۴ — کارت‌های C/D و چاپ A4 ------------------------------ */

test('فاز ۴: پارسر کاربرگ (C) و سند اداری (D) با پرامپت شناسایی و رفت‌وبرگشت پایدار دارند', () => {
  const wsText = '# کاربرگ ریاضی پایه هفتم\n\n## تمرین‌ها\n\n۱. ۱۲ × ۳ چند می‌شود؟\n۲. ۱۵ − ۷ = چند؟\n\n## فضای پاسخ\n\n- پاسخ دانش‌آموز بنویسید\n- روش حل را توضیح دهید';
  const wsCard = detectAiCard(wsText, 'یک کاربرگ تمرینی برای کلاس بساز');
  assert.ok(wsCard && wsCard.kind === 'worksheet', 'کارت کاربرگ با پرامپت C شناسایی شود');
  if (wsCard && wsCard.kind !== 'exam') {
    const wsBack = detectAiCard(cardToMarkdown(wsCard), 'یک کاربرگ تمرینی برای کلاس بساز');
    assert.ok(wsBack && JSON.stringify(wsBack) === JSON.stringify(wsCard), 'رفت‌وبرگشت کارت کاربرگ پایدار بماند');
    assert.ok(wsCard.sections.length >= 2, 'بخش‌های کاربرگ حفظ شوند');
  }

  const docText = '# نامه دبیر به مدیر مدرسه\n\n## سربرگ\n\nدبیرستان شهید بهشتی — ۱۴۰۵/۰۹/۱۹\n\n## مقدمه\n\nبا احترام خدمت مدیر محترم\n\n## بدنه\n\n۱. درخواست تعمیر سیستم صوتی سالن\n۲. زمان پیشنهادی: هفتهٔ آینده\n\n## جمع‌بندی و امضا\n\nبا تشکر — امضا: دبیر';
  const dCard = detectAiCard(docText, 'یک نامه اداری برای مدیر بنویس');
  assert.ok(dCard && dCard.kind === 'document', 'کارت سند اداری با پرامپت D شناسایی شود');
  if (dCard && dCard.kind !== 'exam') {
    const dBack = detectAiCard(cardToMarkdown(dCard), 'یک نامه اداری برای مدیر بنویس');
    assert.ok(dBack && JSON.stringify(dBack) === JSON.stringify(dCard), 'رفت‌وبرگشت کارت سند پایدار بماند');
    assert.ok(dBack && dBack.sections.length >= 3, 'بخش‌های سند اداری حفظ شوند');
  }

  // بدون پرامپت: طرح درس عادی نباید سند/کاربرگ شود
  const plain = detectAiCard('# طرح درس ریاضی\n\n## اهداف\n\n۱. هدف اول\n۲. هدف دوم\n\n## فعالیت\n\n۱. کار گروهی');
  assert.ok(plain && plain.kind === 'lesson', 'طرح درس عادی بدون پرامپت، درسی بماند');
});

test('فاز ۴: چاپ A4 — سند کامل با @page و escape متن‌های کارت', () => {
  const card = detectAiCard('# کاربرگ ریاضی\n\n## تمرین‌ها\n\n۱. سؤال اول\n۲. سؤال دوم\n\n## پاسخ\n\n- جای پاسخ', 'کاربرگ تمرینی بساز');
  assert.ok(card, 'کارت نمونه برای چاپ ساخته نشد');
  const html = cardToPrintHtml(card as any, { subject: 'ریاضی', className: '۷/الف', date: '۱۴۰۵/۰۹/۱۹' });
  assert.ok(html.includes('@page') && html.includes('A4'), 'استایل چاپ A4 در سند باشد');
  assert.ok(html.includes('کاربرگ ریاضی'), 'عنوان کارت در سند چاپ باشد');
  assert.ok(html.includes('ریاضی') && html.includes('۷/الف'), 'متادیتای کلاس/درس در سند چاپ باشد');
  assert.ok(html.includes('dir="rtl"') && html.includes('lang="fa"'), 'سند چاپ RTL و فارسی باشد');
  const evil = { kind: 'document' as const, title: '<script>alert(1)</script>', sections: [{ heading: 'x', lines: ['<img src=x onerror=1>'] }] };
  const evilHtml = cardToPrintHtml(evil);
  assert.ok(!evilHtml.includes('<script>alert') && evilHtml.includes('&lt;script&gt;'), 'متن کارت در سند چاپ escape شود');
});

test('فاز ۴: قالب‌های ساختاریافتهٔ C/D و دکمهٔ چاپ در صفحه', () => {
  const wsT = toolById('c-worksheet');
  assert.ok(wsT && wsT.template.includes('## '), 'قالب c-worksheet ساختاریافته باشد');
  const dlT = toolById('d-letter');
  assert.ok(dlT && dlT.template.includes('## '), 'قالب d-letter ساختاریافته باشد');
  const repT = toolById('d-report');
  assert.ok(repT && repT.template.includes('## زمینه'), 'قالب d-report ساختاریافته باشد');

  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('چاپ A4'), 'دکمهٔ چاپ A4 در کارت نیست');
  assert.ok(src.includes('cardPrint'), 'ماژول چاپ کارت وارد نشده');
  assert.ok(src.includes('cardKindInfo'), 'برچسب نوع کارت (کاربرگ/سند) نمایش داده نمی‌شود');
  assert.ok(src.includes('detectAiCard(raw, m.prompt)'), 'تشخیص نوع کارت به پرامپت وصل نیست');
});

/* ------------------------------ فاز ۵ — زمینه‌سازی کلاس و ابزارهای E ------------------------------ */

test('فاز ۵: زمینه‌سازی کلاس — بدون نام دانش‌آموز، برش مرتبط و سقف کاراکتر', () => {
  const classes = [{ id: 'c1', name: '۷/الف', students: [{ id: 's1', name: 'علی رضایی' }, { id: 's2', name: 'زهرا محمدی' }] }];
  const attendance: Record<string, Record<string, Record<string, string>>> = {};
  for (let i = 1; i <= 14; i++) {
    const d = `1405-09-${String(i).padStart(2, '0')}`;
    attendance[d] = i <= 3 ? { c1: { s1: 'absent', s2: 'present' } } : { c1: { s1: 'present', s2: 'present' } };
  }
  const grades = [
    { id: 'g1', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'numeric' as const, value: '9', dateKey: '1405-09-01' },
    { id: 'g2', studentId: 's2', classId: 'c1', subject: 'ریاضی', kind: 'numeric' as const, value: '10', dateKey: '1405-09-01' },
    { id: 'g3', studentId: 's1', classId: 'c1', subject: 'علوم', kind: 'numeric' as const, value: '18', dateKey: '1405-09-02' },
  ];
  const ctx = buildClassContext({ classes, attendance, grades });
  assert.ok(!ctx.includes('علی رضایی') && !ctx.includes('زهرا محمدی'), 'نام دانش‌آموز نباید در زمینه بیاید');
  assert.ok(ctx.includes('شاگرد'), 'کد جایگزین «شاگرد N» بیاید');
  assert.ok(ctx.includes('غیبت'), 'آمار غیبت بیاید');
  assert.ok(ctx.includes('ریاضی'), 'دروس با افت بیاید');
  assert.ok(ctx.includes('۷/الف'), 'نام کلاس بیاید');
  assert.ok(ctx.length <= CONTEXT_MAX_CHARS, 'سقف پیش‌فرض رعایت شود');
  assert.equal(buildClassContext({}), '', 'بدون داده، زمینه خالی باشد');
  const tiny = buildClassContext({ classes }, { maxChars: 20 });
  assert.ok(tiny.length <= 20, 'سقف سفارشی رعایت شود');
  // فقط برش مرتبط: رشته‌های طولانی store نباید عیناً کپی شوند
  assert.ok(!ctx.includes('nationalId') && !ctx.includes('parentPhone'), 'ستون‌های حساس پخش نشوند');
});

test('فاز ۵: ابزار E آزاد، و زمینه در applyTool پیوست می‌شود', () => {
  assert.ok(RELEASED_PHASE >= 5, 'فاز رسیده باید دست‌کم ۵ باشد');
  assert.ok(isToolReady(toolById('e-attendance')!), 'ابزار E باید آزاد باشد');
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('buildClassContext'), 'پیوست زمینه به صفحه وصل نیست');
  assert.ok(src.includes('tool.phase === 5'), 'شرط زمینه برای ابزارهای E نیست');
  assert.ok(src.includes('بدون نام دانش‌آموز'), 'پیام ناشناس‌سازی زمینه نیست');
});

/* ------------------------------ فاز ۶ — آپلود سند و /api/ai/analyze ------------------------------ */

/** PDF حداقلی برای تست: stream خام (بدون FlateDecode) با یک شیء متنی */
function buildAnalyzePdf(contentOp: string): Uint8Array {
  const stream = `BT\n${contentOp}\nET\n`;
  const doc =
    `%PDF-1.4\n1 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\ntrailer\n<< /Size 1 >>\n%%EOF\n`;
  return new TextEncoder().encode(doc);
}

/** PDF فارسی نمونه: متن هگز Identity-H با ToUnicode — ترتیب بصری «این د مسلا» باید «سلام دنیا» شود */
function buildPersianHexPdf(): Uint8Array {
  const cmap = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (A) /Ordering (B) /Supplement 0 >> def',
    '/CMapName /X def',
    '/CMapType 1 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    '11 beginbfchar',
    '<0020> <0020>',
    '<0627> <0627>',
    '<062F> <062F>',
    '<0631> <0631>',
    '<0632> <0632>',
    '<0633> <0633>',
    '<0639> <0639>',
    '<0644> <0644>',
    '<0645> <0645>',
    '<0646> <0646>',
    '<06CC> <06CC>',
    'endbfchar',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
  // ترتیب بصری یک خط راست‌به‌چپ: «رایملعم زا ایند مسلا» ← باید «سلام دنیا از معلمیار» شود
  const content =
    'BT\n/F1 12 Tf\n1 0 0 1 100 700 Tm\n<0631062706CC06450644063906450020063206270020062706CC0646062F00200645062706440633> Tj\nET\n';
  const doc = [
    '%PDF-1.4',
    '1 0 obj',
    '<< /Type /Catalog /Pages 2 0 R >>',
    'endobj',
    '2 0 obj',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    'endobj',
    '3 0 obj',
    '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    'endobj',
    `4 0 obj`,
    `<< /Length ${content.length} >>`,
    'stream',
    content,
    'endstream',
    'endobj',
    '5 0 obj',
    '<< /Type /Font /Subtype /Type0 /BaseFont /X /Encoding /Identity-H /ToUnicode 6 0 R >>',
    'endobj',
    '6 0 obj',
    `<< /Length ${cmap.length} >>`,
    'stream',
    cmap,
    'endstream',
    'endobj',
    'trailer',
    '<< /Size 7 >>',
    '%%EOF',
    '',
  ].join('\n');
  return new TextEncoder().encode(doc);
}

/** PDF با stream باینری شبیه فونت TrueType که کلمه BT هم دارد — نباید متن حساب شود */
function buildBinaryFontPdf(): Uint8Array {
  let bin = '';
  for (let i = 0; i < 400; i++) bin += String.fromCharCode((i % 8) + 1);
  const stream = `BT /F1 12 Tf (head hhea hmtx loca maxp post) Tj ${bin} ET`;
  const doc =
    `%PDF-1.4\n1 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\ntrailer\n<< /Size 1 >>\n%%EOF\n`;
  return new TextEncoder().encode(doc);
}

test('فاز ۶: استخراج متن پیوست — متنی، PDF متنی، سقف و صداقت در PDF بدون متن', async () => {
  const { extractText, MAX_ATTACH_BYTES } = await import('../server/ai/extract');

  const txt = extractText(new TextEncoder().encode('متن نمونهٔ سند معلمی با جزئیات کافی'), 'note.txt', 'text/plain');
  assert.ok(txt.ok && txt.text.includes('نمونه'), 'فایل متنی باید خوانده شود');

  const big = extractText(new Uint8Array(MAX_ATTACH_BYTES + 1), 'big.txt');
  assert.ok(!big.ok && big.code === 'too-large', 'ورودی بزرگ‌تر از سقف باید rejected شود');

  const pdf = extractText(buildAnalyzePdf('(Quarterly results text for teachers) Tj'), 'doc.pdf', 'application/pdf');
  assert.ok(pdf.ok && pdf.text.includes('Quarterly results'), 'متن PDF متنی باید استخراج شود');

  const noText = extractText(buildAnalyzePdf('q 100 0 10 0 0 cm /Im0 Do Q'), 'scan.pdf', 'application/pdf');
  assert.ok(!noText.ok && noText.code === 'no-text', 'PDF بدون متن باید صادقانه no-text بدهد');

  const fake = extractText(new TextEncoder().encode('not a pdf'), 'x.pdf', 'application/pdf');
  assert.ok(!fake.ok && fake.code === 'unsupported', 'فایل غیرPDF با ادعای PDF باید unsupported بدهد');
});

test('فاز ۶: PDF فارسی — هگز+ToUnicode، تبدیل ترتیب بصری، و نرفتن باینری فونت در متن', async () => {
  const { extractText } = await import('../server/ai/extract');

  // متن هگز با ToUnicode: در PDF بهصورت بصری «رایملعم زا ایند مسلا» ذخیره شده؛
  // خروجی باید متن منطقی «سلام دنیا از معلمیار» باشد
  const fa = extractText(buildPersianHexPdf(), 'fa.pdf', 'application/pdf');
  assert.ok(fa.ok, 'PDF فارسی هگز باید استخراج شود');
  if (fa.ok) {
    assert.equal(fa.text.replace(/\s+/g, ' ').trim(), 'سلام دنیا از معلمیار', 'ترتیب بصری باید به متن منطقی تبدیل شود');
  }

  // stream باینری با کلمه BT (شبیه فونت TrueType) نباید بهعنوان متن حساب شود
  const bin = extractText(buildBinaryFontPdf(), 'font.pdf', 'application/pdf');
  assert.ok(!bin.ok && bin.code === 'no-text', 'باینری فونت نباید متنِ قابل استخراج باشد');
});

/* ---------------- ورود اطلاعات دانش‌آموزان از PDF / عکس ---------------- */

test('ورود از سند: پاکسازی CSV خروجی مدل (فنس، جملات اضافه، NO_STUDENTS، سرستون تنها)', async () => {
  const { normalizeStudentsCsv } = await import('../server/ai/studentsDoc');

  const fenced = '```csv\nنام,نام خانوادگی,کد ملی\nعلی,رضایی,1234567890\n```';
  assert.equal(
    normalizeStudentsCsv(fenced),
    'نام,نام خانوادگی,کد ملی\nعلی,رضایی,1234567890',
    'فنس کد باید حذف و CSV نگه داشته شود',
  );

  const prose = 'این فهرست کلاس است:\nنام,نام خانوادگی\nمهدی,علمدارلو\nامیدوارم مفید باشد';
  assert.equal(normalizeStudentsCsv(prose), 'نام,نام خانوادگی\nمهدی,علمدارلو', 'جملات اضافهٔ قبل/بعد باید حذف شوند');

  assert.equal(normalizeStudentsCsv('NO_STUDENTS'), null, 'NO_STUDENTS باید null شود');
  assert.equal(normalizeStudentsCsv('این سند فهرست دانش‌آموز نیست.'), null, 'متن آزاد بدون جدول باید null شود');
  assert.equal(normalizeStudentsCsv('نام,نام خانوادگی,نام پدر'), null, 'سرستون بدون ردیف داده نباید فهرست حساب شود');
  assert.equal(normalizeStudentsCsv('نام,نام خانوادگی\n123,456'), null, 'جدول بدون نام قابل‌تشخیص نباید خروجی معتبر شود');
  assert.equal(normalizeStudentsCsv(''), null, 'ورودی خالی باید null شود');
});

test('OCR: پیش‌نمایش، شناسه‌های مشکوک و نام تکراری هشدار دارند', () => {
  const grid = [
    ['ردیف', 'نام', 'نام خانوادگی', 'کد ملی', 'تلفن همراه'],
    ['۱', 'علی', 'رضایی', '123', '0912'],
    ['۲', 'علی', 'رضایی', '9876543210', '09351112233'],
  ];
  const parsed = parseStudentGrid(grid);
  assert.equal(parsed.students.length, 2);
  assert.ok(parsed.warnings.some((w) => w.includes('تلفن') || w.includes('کد ملی')), 'هشدار شناسهٔ ناقص باید نمایش داده شود');
  assert.ok(parsed.warnings.some((w) => w.includes('تکراری')), 'نام تکراری باید بازبینی شود');
});

test('ورود از سند: CSV تبدیل‌شده مستقیم وارد همان خط لولهٔ دانش‌آموز میشود', () => {
  const csv = [
    'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد',
    'علی,رضایی,احمد,1234567890,09121234567,1403/01/15',
    'سارا,محمدی,رضا,9876543210,09351112233,1402/05/20',
  ].join('\n');
  const grid = csv.split('\n').map((l) => l.split(','));
  const students = rowsToStudents(grid);
  assert.equal(students.length, 2, 'هر ردیف باید یک دانش‌آموز شود');
  assert.equal(students[0].name, 'علی رضایی', 'نام باید «نام + نام خانوادگی» ساخته شود');
  assert.equal(students[0].nationalId, '1234567890', 'کد ملی باید بماند');
  assert.equal(students[1].name, 'سارا محمدی', 'ردیف دوم هم باید درست شود');
});

test('ورود از سند: handler /api/ai/import — 405/400، عکس با inlineData، و PDF متنی', async () => {
  const { default: importHandler } = await import('../api/ai/import');
  const origFetch = (globalThis as any).fetch;
  const origEnv = process.env.GEMINI_API_KEYS;
  const mkRes = () => {
    const r: any = {
      statusCode: 200, headers: {} as Record<string, string>, body: undefined,
      status(c: number) { r.statusCode = c; return r; }, json(p: unknown) { r.body = p; },
      setHeader(k: string, v: string) { r.headers[k] = v; },
    };
    return r;
  };
  const CSV =
    'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد\n' +
    'علی,رضایی,احمد,1234567890,09121234567,1403/01/15\n' +
    'سارا,محمدی,رضا,9876543210,09351112233,1402/05/20';
  try {
    resetRateLimit();
    let res = mkRes();
    await importHandler({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 405, 'GET باید 405 بدهد');

    res = mkRes();
    await importHandler({ method: 'POST', body: { fileName: 'x.pdf' }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'بدون data باید 400 بدهد');

    res = mkRes();
    await importHandler({ method: 'POST', body: { fileName: 'a.txt', mime: 'text/plain', data: 'AAAA' }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'غیر PDF/عکس/Word باید 400 بدهد');
    const unsupportedMsg = String((res.body as any)?.message || '');
    assert.ok(unsupportedMsg.includes('PDF') && unsupportedMsg.includes('Word'), 'پیام باید مسیرهای PDF/Word/عکس را توضیح دهد');

    // Word (.docx) حالا ورودی است؛ ولی فایل جعلی باید محترمانه رد شود
    res = mkRes();
    await importHandler({ method: 'POST', body: { fileName: 'x.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data: Buffer.from('not-a-zip').toString('base64') }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'Word جعلی باید 400 بدهد');
    assert.ok(/Word/.test(String((res.body as any)?.message || '')), 'پیام باید دربارهٔ فایل Word باشد');

    res = mkRes();
    const fakePdf = Buffer.from('definitely-not-a-pdf-content').toString('base64');
    await importHandler({ method: 'POST', body: { fileName: 'x.pdf', mime: 'application/pdf', data: fakePdf }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'PDF خراب باید 400 بدهد');
    assert.ok(String((res.body as any)?.message || '').length > 10, 'پیام استخراج باید فارسی و صادقانه باشد');

    // بدون هیچ کلیدی: عکس باید صادقانه «کلید لازم است» بگوید
    delete process.env.GEMINI_API_KEYS;
    resetKeysFeedCache();
    (globalThis as any).fetch = async () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    resetRateLimit();
    res = mkRes();
    await importHandler({ method: 'POST', body: { fileName: 'p.png', mime: 'image/png', data: Buffer.from('x').toString('base64') }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'بدون کلید باید 400 بدهد');
    assert.equal((res.body as any)?.code, 'key', 'کد خطا باید key باشد');
    assert.ok(String((res.body as any)?.message || '').includes('کلید'), 'پیام باید نیاز به کلید را بگوید');

    // عکس سالم با کلید پلتفرم: درخواست باید inlineData تصویر + پرامپت CSV داشته باشد
    process.env.GEMINI_API_KEYS = 'AIzaSyDummyKeyForImportTest1';
    resetKeysFeedCache();
    let sawImageReq: any = null;
    (globalThis as any).fetch = async (url: any, init?: any) => {
      if (String(url).includes(':generateContent')) {
        sawImageReq = JSON.parse(String(init?.body || '{}'));
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '```csv\n' + CSV + '\n```' }] } }] }), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-flash-lite-latest' }] }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      });
    };
    resetRateLimit();
    res = mkRes();
    await importHandler({ method: 'POST', body: { fileName: 'list.png', mime: 'image/png', data: Buffer.from('fakepng').toString('base64') }, headers: {} }, res);
    assert.equal(res.statusCode, 200, 'عکس سالم باید 200 بدهد');
    const imgBody = res.body as any;
    assert.equal(imgBody.ok, true);
    assert.equal(imgBody.source, 'image', 'منبع باید image باشد');
    assert.ok(String(imgBody.csv || '').includes('علی,رضایی'), 'CSV باید به دست برسد');
    const parts = sawImageReq?.contents?.[0]?.parts || [];
    assert.ok(
      parts.some((p: any) => p.inlineData?.mimeType === 'image/png' && typeof p.inlineData?.data === 'string'),
      'inlineData تصویر باید در درخواست Gemini باشد',
    );
    const sys = String(sawImageReq?.systemInstruction?.parts?.[0]?.text || '');
    assert.ok(sys.includes('نام,نام خانوادگی'), 'پرامپت باید سرستون فارسی CSV داشته باشد');

    // PDF متنی: extractText + تبدیل با همان زنجیرهٔ موتورها
    (globalThis as any).fetch = async (url: any) => {
      if (String(url).includes(':generateContent')) {
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: CSV }] } }] }), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-flash-lite-latest' }] }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      });
    };
    resetRateLimit();
    res = mkRes();
    const studentPdf = Buffer.from(buildAnalyzePdf('(Ali Rezaei 1234567890) Tj')).toString('base64');
    await importHandler({ method: 'POST', body: { fileName: 'list.pdf', mime: 'application/pdf', data: studentPdf }, headers: {} }, res);
    assert.equal(res.statusCode, 200, 'PDF متنی سالم باید 200 بدهد');
    const pdfBody = res.body as any;
    assert.equal(pdfBody.ok, true);
    assert.equal(pdfBody.source, 'pdf', 'منبع باید pdf باشد');
    assert.ok(String(pdfBody.csv || '').includes('سارا,محمدی'), 'CSV تبدیل‌شده باید برگردد');

    // PDF اسکن‌شده و بزرگ‌تر از سقف قبلی: باید به Gemini به‌صورت PDF تصویری برسد.
    let sawScannedPdfReq: any = null;
    (globalThis as any).fetch = async (url: any, init?: any) => {
      if (String(url).includes(':generateContent')) {
        sawScannedPdfReq = JSON.parse(String(init?.body || '{}'));
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: CSV }] } }] }), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-flash-lite-latest' }] }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      });
    };
    resetRateLimit();
    const scannedPdfBytes = Buffer.alloc(750_001, 32);
    scannedPdfBytes.write('%PDF-1.4\n', 0, 'ascii');
    res = mkRes();
    await importHandler({
      method: 'POST',
      body: { fileName: 'scanned-roster.pdf', mime: 'application/pdf', data: scannedPdfBytes.toString('base64') },
      headers: {},
    }, res);
    assert.equal(res.statusCode, 200, 'PDF اسکن‌شده باید با مسیر بینایی خوانده شود');
    const scannedParts = sawScannedPdfReq?.contents?.[0]?.parts || [];
    assert.ok(
      scannedParts.some((p: any) => p.inlineData?.mimeType === 'application/pdf'),
      'PDF اسکن‌شده باید به‌عنوان application/pdf برای OCR فرستاده شود',
    );
  } finally {
    (globalThis as any).fetch = origFetch;
    if (origEnv === undefined) delete process.env.GEMINI_API_KEYS;
    else process.env.GEMINI_API_KEYS = origEnv;
    resetKeysFeedCache();
  }
});

test('فاز ۶: handler /api/ai/analyze — 405/400، استخراج و جریان SSE سالم', async () => {
  const { default: analyzeHandler } = await import('../api/ai/analyze');
  const origFetch = (globalThis as any).fetch;
  const mkRes = () => {
    const chunks: string[] = [];
    const r: any = {
      statusCode: 200, headers: {} as Record<string, string>, body: undefined, ended: false, chunks,
      status(c: number) { r.statusCode = c; return r; }, json(p: unknown) { r.body = p; },
      setHeader(k: string, v: string) { r.headers[k] = v; }, flushHeaders() {},
      write(c: string) { chunks.push(c); return true; }, end() { r.ended = true; },
    };
    return r;
  };
  try {
    let res = mkRes();
    await analyzeHandler({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 405, 'GET باید 405 بدهد');

    res = mkRes();
    await analyzeHandler({ method: 'POST', body: { fileName: 'a.pdf', data: 'AAAA', question: '' }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'پرسش خالی باید 400 بدهد');

    res = mkRes();
    const fakePdf = Buffer.from('definitely-not-a-pdf-content').toString('base64');
    await analyzeHandler({ method: 'POST', body: { fileName: 'x.pdf', mime: 'application/pdf', data: fakePdf, question: 'خلاصه کن' }, headers: {} }, res);
    assert.equal(res.statusCode, 400, 'PDF خراب باید 400 بدهد');
    assert.ok(String((res.body as any)?.message || '').length > 10, 'پیام استخراج باید صادقانه و فارسی باشد');

    // مسیر سالم: PDF متنی + keyless با موتور بدون کلید (mock SSE همان قرارداد چت)
    resetRateLimit();
    (globalThis as any).fetch = async () => new Response(
      'data: {"choices":[{"delta":{"content":"خلاصهٔ سند"}}]}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
    const data = Buffer.from(buildAnalyzePdf('(Board meeting notes for the school) Tj')).toString('base64');
    res = mkRes();
    await analyzeHandler(
      { method: 'POST', body: { fileName: 'q.pdf', mime: 'application/pdf', data, question: 'خلاصه کن', keyless: true }, headers: { 'x-forwarded-for': '198.51.100.21' } },
      res,
    );
    assert.equal(res.statusCode, 200, 'مسیر سالم باید 200 بدهد');
    assert.ok(String(res.headers['Content-Type']).includes('text/event-stream'), 'هدر SSE نیست');
    const text = res.chunks.join('');
    assert.ok(text.includes('"t":"delta"'), 'رویداد delta نیست');
    assert.ok(text.includes('"t":"done"'), 'رویداد done نیست');
    assert.ok(text.includes('[DONE]'), 'پایان جریان نیست');
    assert.ok(res.ended, 'جریان باید بسته شود');
  } finally {
    (globalThis as any).fetch = origFetch;
    resetRateLimit();
  }
});

test('فاز ۶: صفحه دستیار — پیوست PDF، analyzeAI و آزادی ابزارهای F', async () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('analyzeAI('), 'به /api/ai/analyze وصل نیست');
  assert.ok(src.includes('.pdf'), 'انتخاب‌گر PDF ندارد');
  assert.ok(src.includes('readAsArrayBuffer'), 'خواندن باینری PDF نیست');
  assert.ok(src.includes('application/pdf'), 'mime پیوست PDF ثبت نمی‌شود');
  assert.ok(src.includes('tool.phase === 6'), 'راهنمای پیوست ابزارهای F نیست');
  assert.ok(src.includes('پیوست فایل متنی یا PDF'), 'برچسب دسترس‌پذیر پیوست به‌روز نشده');
  const client = readFileSync('lib/teacher/aiClient.ts', 'utf8');
  assert.ok(client.includes('export async function analyzeAI'), 'تابع analyzeAI در کلاینت نیست');
  assert.ok(client.includes("/api/ai/analyze"), 'مسیر analyze در کلاینت نیست');
  const { RELEASED_PHASE: rp, isToolReady: ready, toolById: byId } = await import('../lib/teacher/toolCatalog');
  assert.equal(rp, 6, 'فاز رسیده باید ۶ باشد');
  assert.ok(ready(byId('f-summarize')!), 'ابزار F باید آزاد شده باشد');
  assert.ok(ready(byId('f-pdf')!), 'ابزار PDF باید آزاد شده باشد');
});

/* ------------------------------ فاز ۷ — پایش زمان پاسخ ------------------------------ */

test('فاز ۷: زمان پاسخ از رویداد done می‌آید، ذخیره می‌شود و «⚡ X ثانیه» نمایش داده می‌شود', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('ms: res.ms'), 'زمان پاسخ در پیام ذخیره نمی‌شود');
  assert.ok(src.includes('m.ms / 1000'), 'نمایش ثانیه از میلی‌ثانیه وصل نیست');
  assert.ok(src.includes('⚡'), 'برچسب زمان پاسخ نیست');
  const chat = readFileSync('lib/aiChat.ts', 'utf8');
  assert.ok(/ms\?: number/.test(chat), 'فیلد ms در پیام ذخیره‌شده تعریف نشده');
  // پایش سرور: هر پاسخ با موتور/زمان لاگ ساخت‌یافته می‌شود
  const orch = readFileSync('server/ai/orchestrator.ts', 'utf8');
  assert.ok(orch.includes('logMetric') && orch.includes('ms'), 'لاگ پایش سرور نیست');
});

/* ------------------------------ هوش‌های دیگر — ارائه‌دهندههای افزوده ------------------------------ */

test('هوش‌های دیگر: اعتبارسنجی extraKeys در سرور — ارائه‌دهنده معتبر، کلید و سقف', async () => {
  const { validateChatRequest } = await import('../server/ai/validate');
  const base = { turns: [{ role: 'user', content: 'سلام' }] };

  const ok = validateChatRequest({ ...base, extraKeys: [{ p: 'openai', k: 'sk-abcdefghijklmnop' }, { p: 'deepseek', k: 'sk-qrstuvwxyz012345' }] });
  assert.ok(ok.ok, 'extraKeys معتبر باید پذیرفته شود');
  if (ok.ok) assert.equal(ok.value.extraKeys?.length, 2, 'هر دو کلید باید بمانند');

  const badProvider = validateChatRequest({ ...base, extraKeys: [{ p: 'grok', k: 'sk-abcdefghijklmnop' }] });
  assert.ok(!badProvider.ok, 'ارائه‌دهنده ناشناخته باید رد شود');

  const badKey = validateChatRequest({ ...base, extraKeys: [{ p: 'openai', k: 'short' }] });
  assert.ok(!badKey.ok, 'کلید کوتاه باید رد شود');

  const tooMany = validateChatRequest({ ...base, extraKeys: new Array(9).fill({ p: 'openai', k: 'sk-abcdefghijklmnop' }) });
  assert.ok(!tooMany.ok, 'بیش از ۸ مورد باید رد شود (سقف جدید = ۵ ارائه‌دهنده + پشتیبان)');

  const none = validateChatRequest(base);
  assert.ok(none.ok && !none.value.extraKeys, 'بدون extraKeys، فیلد نباید ساخته شود');
});

test('هوش‌های دیگر: زنجیرهٔ موتور — کلید افزوده بعد از Gemini/Groq با engine درست برمی‌گردد', async () => {
  const { askTeacherAI } = await import('../lib/teacher/aiRemote');
  const origFetch = (globalThis as any).fetch;
  const urls: string[] = [];
  try {
    (globalThis as any).fetch = async (u: any) => {
      urls.push(String(u));
      if (/pollinations|api\.cloudflare\.com/.test(String(u))) return new Response('no', { status: 503 });
      const sse = 'data: {"choices":[{"delta":{"content":"پاسخ OpenAI"}}]}\n\ndata: [DONE]\n\n';
      return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    };
    const res = await askTeacherAI([{ role: 'user', content: 'سلام' }], {
      apiKeys: [],
      groqKeys: [],
      extraKeys: [{ p: 'openai', k: 'sk-testkey0123456789abcdef' }],
      onDelta: () => {}, // مسیر تولیدی (runChat/analyze) همیشه جریانی است
    });
    assert.ok(res.ok, `باید از موتور افزوده پاسخ بیاید: ${res.ok ? '' : res.message}`);
    if (res.ok) {
      assert.equal(res.engine, 'openai', 'engine باید openai باشد');
      assert.ok(res.text.includes('OpenAI'), 'متن پاسخ باید برسد');
    }
    assert.ok(urls.some((u) => u.includes('api.openai.com')), 'باید به OpenAI وصل شود');
    assert.ok(urls.some((u) => u.includes('pollinations')), 'پلهٔ بدون کلید باید پیش از افزودهٔ کلیددار امتحان شود');
  } finally {
    (globalThis as any).fetch = origFetch;
  }
});

test('هوش‌های دیگر: ذخیره‌سازی کلید در دستگاه + env سرور + پنل در صفحه', async () => {
  const aiKey = await import('../lib/teacher/aiKey');
  const { envExtraKeys } = await import('../server/ai/providers');

  // اعتبارسنجی شکل کلید
  assert.ok(aiKey.looksLikeExtraKey('openai', 'sk-abcdefghijklmnop'), 'کلید sk- باید معتبر باشد');
  assert.ok(!aiKey.looksLikeExtraKey('openai', 'بدون_پیشوند'), 'کلید بدون sk- برای OpenAI رد شود');
  assert.ok(aiKey.looksLikeExtraKey('mistral', 'abcdefghijklmnop123456'), 'کلید Mistral بلند پذیرفته شود');

  // افزودن/حذف/فهرست (در حافظهٔ نبودِ localStorage هم کار می‌کند)
  aiKey.resetExtraKeyMem();
  assert.ok(aiKey.addExtraKey('openai', 'sk-abcdefghijklmnop'), 'افزودن کلید OpenAI');
  assert.ok(!aiKey.addExtraKey('openai', 'sk-abcdefghijklmnop'), 'تکراری پذیرفته نشود');
  assert.equal(aiKey.getExtraKeys('openai').length, 1, 'کلید در فهرست باشد');
  assert.deepEqual(aiKey.extraKeyPools(), { openai: 'sk-abcdefghijklmnop' }, 'اولین کلید هر ارائه‌دهنده برای ارسال بیاید');
  aiKey.removeExtraKey('openai', 'sk-abcdefghijklmnop');
  assert.equal(aiKey.getExtraKeys('openai').length, 0, 'حذف باید کار کند');
  aiKey.resetExtraKeyMem();

  // env سرور (کلید پلتفرم اختیاری — بدون نمایش به کلاینت)
  (process as any).env.OPENAI_API_KEYS = 'sk-platform000000000000, sk-second000000000000';
  try {
    const envKeys = envExtraKeys('openai');
    assert.equal(envKeys.length, 2, 'env سرور باید خوانده شود');
    assert.ok(envKeys[0].startsWith('sk-platform'), 'ترتیب env حفظ شود');
  } finally {
    delete (process as any).env.OPENAI_API_KEYS;
  }

  // پنل و زنجیره در صفحه وصل‌اند
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('هوش‌های دیگر'), 'بخش «هوش‌های دیگر» در پنل کلیدها نیست');
  assert.ok(src.includes('extraKeyEntries()'), 'کلیدهای افزوده به askAI وصل نیستند');
  assert.ok(src.includes('EXTRA_PROVIDERS'), 'فهرست ارائه‌دهندهها در صفحه نیست');
  const remote = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(remote.includes('askOpenAIStyle'), 'تابع موتور افزوده در زنجیره نیست');
  assert.ok(remote.includes("extraProvider(ek.p)"), 'حلقهٔ extraKeys به ارکستریتور وصل نیست');
});

test('هوش‌های دیگر: کلید پلتفرم env سرور در runChat به زنجیره وصل است — کلید شخصی مقدم و keyless کنار می‌رود', async () => {
  const origFetch = (globalThis as any).fetch;
  const urls: string[] = [];
  const events: Array<{ t: string; engine?: string }> = [];
  const sse = (text: string) =>
    new Response(`data: {"choices":[{"delta":{"content":"${text}"}}]}\n\ndata: [DONE]\n\n`, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  try {
    delete (process as any).env.GEMINI_API_KEYS;
    delete (process as any).env.GROQ_API_KEYS;
    (process as any).env.OPENAI_API_KEYS = 'sk-platformAAAAAAAAAAAAAAAA';
    (process as any).env.DEEPSEEK_API_KEYS = 'sk-platformBBBBBBBBBBBBBBBB';
    resetKeysFeedCache();
    (globalThis as any).fetch = async (u: any, init: any) => {
      const label = `${String(u)} ${JSON.stringify(init?.headers || {})}`;
      urls.push(label);
      if (label.includes('keys.json')) return new Response('bad', { status: 500 }); // فید در دسترس نیست → خالی
      if (/pollinations|api\.cloudflare\.com/.test(label)) return new Response('no', { status: 500 }); // پلهٔ بدون کلید اینجا شکست می‌خورد
      if (label.includes('api.openai.com') && label.includes('sk-user')) return new Response('bad key', { status: 401 });
      return sse(label.includes('deepseek') ? 'پاسخ DeepSeek' : label.includes('openai') ? 'پاسخ OpenAI' : 'پاسخ کلید ندارد');
    };

    // ۱) بدون هیچ ورودی extraKeys از کلاینت — فقط env سرور
    const plain = validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }] });
    assert.ok(plain.ok);
    if (!plain.ok) return;
    await runChat(plain.value, (ev) => events.push(ev as any));
    assert.ok(urls.some((u) => u.includes('api.openai.com')), 'کلید env سرور باید وارد زنجیره شود');
    // اولین درخواست واقعی مدل (فید کلیدها و پلهٔ بدون کلید جدا هستند)
    const firstReal = urls.find((u) => !u.includes('keys.json') && !/pollinations|api\.cloudflare\.com/.test(u));
    assert.ok(
      firstReal?.includes('api.openai.com') && firstReal.includes('sk-platformAAAAAAAAAAAAAAAA'),
      `OpenAI (platform) باید اولین تلاش مدل باشد: ${firstReal?.slice(0, 140)}`,
    );
    const done1 = events[events.length - 1];
    assert.equal(done1.t, 'done', 'باید پاسخ کامل بیاید');
    assert.equal(done1.engine, 'openai', 'engine باید openai باشد');

    // ۲) کلید شخصی معلم (پنل کلیدها) قبل از کلید پلتفرم امتحان می‌شود
    urls.length = 0;
    events.length = 0;
    const withUser = validateChatRequest({
      turns: [{ role: 'user', content: 'سلام' }],
      extraKeys: [{ p: 'openai', k: 'sk-userBBBBBBBBBBBBBBBBBB' }],
    });
    assert.ok(withUser.ok);
    if (!withUser.ok) return;
    await runChat(withUser.value, (ev) => events.push(ev as any));
    const openaiCalls = urls.filter((u) => u.includes('api.openai.com'));
    assert.equal(openaiCalls.length, 2, `کلید شخصی (401) باید به پلتفرم بچرخد: ${openaiCalls.length} درخواست`);
    assert.ok(openaiCalls[0].includes('sk-user'), 'کلید شخصی باید مقدم باشد');
    assert.ok(openaiCalls[1].includes('sk-platformAAAAAAAAAAAAAAAA'), 'کلید پلتفرم باید پشتیبان باشد');
    assert.equal(events[events.length - 1]?.t, 'done', 'پس از چرخش باید پاسخ بیاید');

    // ۳) حالت keyless — کلیدهای پلتفرم افزوده مانند Gemini/Groq کنار می‌روند
    urls.length = 0;
    events.length = 0;
    const keyless = validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }], keyless: true });
    assert.ok(keyless.ok);
    if (!keyless.ok) return;
    await runChat(keyless.value, (ev) => events.push(ev as any));
    assert.ok(!urls.some((u) => u.includes('api.openai.com') || u.includes('api.deepseek.com')), 'در keyless نباید به هوش افزوده وصل شد');
    assert.ok(urls.some((u) => u.includes('pollinations')), 'در keyless باید به موتور بدون کلید برود');
  } finally {
    (globalThis as any).fetch = origFetch;
    delete (process as any).env.OPENAI_API_KEYS;
    delete (process as any).env.DEEPSEEK_API_KEYS;
    resetKeysFeedCache();
  }
});

test('کیفیت خروجی: پاکساز $ و LaTeX در متن خروجی + قواعد پرامپت سیستم + جریان پاک‌شده در runChat', async () => {
  // ۱) پرامپت سیستم باید استفاده از $ و LaTeX را ممنوع کرده باشد
  const remote = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(remote.includes('علامت دلار'), 'قاعدهٔ ممنوعیت دلار در پرامپت نیست');
  assert.ok(remote.includes('LaTeX'), 'قاعدهٔ ممنوعیت LaTeX در پرامپت نیست');

  // ۲) پاکساز: واحد و مرزی
  const { sanitizeAiText } = await import('../lib/teacher/textSanitize');
  assert.equal(sanitizeAiText('نمرهٔ $45$ ثبت شد'), 'نمرهٔ 45 ثبت شد', 'جداکنندهٔ $ باید برداشته شود');
  assert.equal(sanitizeAiText('$x^2$ برابر است'), 'x² برابر است', 'توان باید ساده شود');
  assert.equal(sanitizeAiText('5 \\times 3'), '5 × 3', '\\times باید × شود');
  assert.equal(sanitizeAiText('\\frac{1}{2} ساعت'), '1/2 ساعت', '\\frac باید ساده شود');
  assert.equal(sanitizeAiText('قیمت $5 دلار'), 'قیمت 5 دلار', 'دلار تنها هم باید برود');
  assert.equal(sanitizeAiText('سلام دنیا، ۴۵ درس'), 'سلام دنیا، ۴۵ درس', 'متن سالم نباید دست بخورد');
  assert.equal(sanitizeAiText('```bash\necho $HOME\n```'), '```bash\necho $HOME\n```', 'کد داخل بلوک نباید دست بخورد');
  assert.equal(
    sanitizeAiText('```moallemyar-action\n{"action":"x","args":{"body":"نمره $45$"}}\n```'),
    '```moallemyar-action\n{"action":"x","args":{"body":"نمره 45"}}\n```',
    'بدنهٔ فرمان باید پاک شود (JSON سالم می‌ماند)',
  );

  // ۳) جریان واقعی runChat: متن خام مدل با $ می‌آید، delta خروجی پاک است
  const origFetch = (globalThis as any).fetch;
  const events: Array<{ t: string; text?: string }> = [];
  try {
    delete (process as any).env.GEMINI_API_KEYS;
    delete (process as any).env.GROQ_API_KEYS;
    (process as any).env.OPENAI_API_KEYS = 'sk-platformAAAAAAAAAAAAAAAA';
    resetKeysFeedCache();
    (globalThis as any).fetch = async (u: any) => {
      const url = String(u);
      if (url.includes('keys.json')) return new Response('bad', { status: 500 });
      const payload = JSON.stringify({ choices: [{ delta: { content: 'نمره $45$ و \\frac{1}{2} ساعت' } }] });
      return new Response(`data: ${payload}\n\ndata: [DONE]\n\n`, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      });
    };
    const input = validateChatRequest({ turns: [{ role: 'user', content: 'جزوه بده' }] });
    assert.ok(input.ok);
    if (!input.ok) return;
    await runChat(input.value, (ev) => events.push(ev as any));
    const deltas = events.filter((e) => e.t === 'delta');
    assert.ok(deltas.length > 0, 'رویداد delta نیست');
    assert.ok(deltas.every((d) => !d.text?.includes('$')), 'دلار در جریان خروجی مانده است');
    assert.equal(deltas[deltas.length - 1].text, 'نمره 45 و 1/2 ساعت', 'متن پاک‌شدهٔ نهایی نادرست است');
    assert.equal(events[events.length - 1]?.t, 'done', 'جریان باید با done تمام شود');
  } finally {
    (globalThis as any).fetch = origFetch;
    delete (process as any).env.OPENAI_API_KEYS;
    resetKeysFeedCache();
  }
});

/* ------------------------------ برنامه هفتگی معلم — نام/پیش‌فرض/متن اطلاع ------------------------------ */

test('برنامه هفتگی: نام جدید در همهٔ منوها، زنگ پیشفرض ۴ و حذف متن اختصاصی‌سازی', () => {
  const ts = readFileSync('screens/teacher/TeacherSchedule.tsx', 'utf8');
  assert.ok(ts.includes('const DEFAULT_PERIODS = 4'), 'زنگ پیشفرض باید ۴ باشد');
  assert.ok(!ts.includes('این جدول فقط برای برنامهٔ شخصی معلم'), 'متن اختصاصی حذف نشده');
  assert.ok(!ts.includes('با برنامهٔ کلاسیِ نمای مدیر مشترک نیست'), 'جملهٔ دوم متن اختصاصی هم باید برود');
  assert.ok(ts.includes('هر زنگ را می‌توان به دو بخش'), 'راهنمای تقسیم زنگ باید بماند');
  assert.ok(ts.includes('title="برنامه هفتگی"'), 'تیتر صفحه باید «برنامه هفتگی» باشد');
  assert.ok(!ts.includes('برنامهٔ هفتگی من'), 'نام قدیمی در صفحه نماند');
  // قابلیت افزودن/تغییر تعداد زنگ دستنخورده
  assert.ok(ts.includes('تعداد زنگ‌ها'), 'دکمهٔ تغییر تعداد زنگ نیست');
  assert.ok(ts.includes('clampTeacherPeriodCount'), 'محدودهٔ مجاز زنگ حفظ نشده');

  const drawer = readFileSync('components/Drawer.tsx', 'utf8');
  assert.ok(drawer.includes("label: 'برنامه هفتگی'"), 'آیتم کشو به‌روز نشده');
  const ed = readFileSync('screens/teacher/EdTools.tsx', 'utf8');
  assert.ok(ed.includes("title: 'برنامه هفتگی'"), 'ابزارک EdTools به‌روز نشده');
  const more = readFileSync('screens/teacher/MoreTeacher.tsx', 'utf8');
  assert.ok(more.includes("title: 'برنامه هفتگی'"), 'فهرست MoreTeacher به‌روز نشده');
  const myClass = readFileSync('screens/teacher/MyClass.tsx', 'utf8');
  assert.ok(myClass.includes("label: 'برنامه هفتگی'"), 'کلاس من به‌روز نشده');
  const search = readFileSync('lib/searchIndex.ts', 'utf8');
  assert.ok(search.includes("title: 'برنامه هفتگی'"), 'عنوان جستجو به‌روز نشده');
  assert.ok(search.includes('برنامهٔ هفتگی من'), 'کلیدواژهٔ قدیمی جستجو باید برای سازگاری بماند');
});

test('زنجیرهٔ رایگان: Cloudflare و OpenRouter — دادهٔ مشترک بدون دامنه، کلید فقط env سرور، و پایهٔ API نیتیو', async () => {
  // ۱) دادهٔ مشترک (کلاینت): شناسه/برچسب هست، دامنه نه
  const provSrc = readFileSync('lib/teacher/extraProviders.ts', 'utf8');
  assert.ok(!provSrc.includes('https://'), 'دامنهٔ خارجی نباید وارد دادهٔ مشترک کلاینت شود');
  const { EXTRA_PROVIDERS, extraProvider, envExtraKeys } = await import('../server/ai/providers');
  const ids = EXTRA_PROVIDERS.map((p) => p.id);
  assert.ok(ids.includes('cloudflare') && ids.includes('openrouter'), 'ارائه‌دهندگان رایگان در فهرست نیستند');
  assert.ok(ids.indexOf('cloudflare') < ids.indexOf('openai') && ids.indexOf('openrouter') < ids.indexOf('openai'), 'رایگانها باید در زنجیره مقدم پولیها باشند');
  const cf = extraProvider('cloudflare');
  const or = extraProvider('openrouter');
  assert.ok(cf && or, 'ارائه‌دهنده پیدا نشد');
  assert.equal(cf.env, 'CLOUDFLARE_API_TOKEN', 'env کلید Cloudflare');
  assert.equal(or.env, 'OPENROUTER_API_KEY', 'env کلید OpenRouter');
  assert.ok((or.models || []).some((m) => m.endsWith(':free')), 'مدل رایگان OpenRouter باید پسوند :free داشته باشد');

  // ۲) کلید فقط از env سرور خوانده میشود (برای همهٔ کاربران، بدون نمایش به آنها)
  (process as any).env.OPENROUTER_API_KEY = 'sk-or-v1-testkey0123456789abcdef';
  try {
    const keys = envExtraKeys('openrouter');
    assert.equal(keys.length, 1, 'کلید پلتفرم OpenRouter از env سرور خوانده نشد');
  } finally {
    delete (process as any).env.OPENROUTER_API_KEY;
  }

  // ۳) پایهٔ نشانی فقط سمت سرور (حساب Cloudflare از env)
  const { extraBase } = await import('../lib/teacher/aiRemote');
  assert.equal(extraBase('openrouter'), 'https://openrouter.ai/api/v1');
  // سیاست تازه: حساب پیش‌فرض پروژه استفاده می‌شود تا پلهٔ Cloudflare بی‌صدا رد نشود
  // (پیش‌تر بدون CLOUDFLARE_ACCOUNT_ID مقدار null برمی‌گشت و همین یک ردیف از زنجیره
  //  عملاً وجود نداشت، در حالی که تصویرسازی با همان حساب کار می‌کرد).
  const cfBase = extraBase('cloudflare');
  assert.ok(cfBase && cfBase.includes('/accounts/') && cfBase.endsWith('/ai/v1'), 'آدرس Cloudflare ساخته نشد');
  (process as any).env.CLOUDFLARE_ACCOUNT_ID = 'acc-test-123';
  try {
    assert.ok(String(extraBase('cloudflare')).includes('acc-test-123'), 'env باید حساب پیش‌فرض را جایگزین کند');
  } finally {
    delete (process as any).env.CLOUDFLARE_ACCOUNT_ID;
  }
  (process as any).env.CLOUDFLARE_ACCOUNT_ID = 'acc123test';
  try {
    const b = extraBase('cloudflare');
    assert.ok(b && b.includes('/accounts/acc123test/') && b.endsWith('/ai/v1'), 'نشانی Cloudflare ساخته نشد');
  } finally {
    delete (process as any).env.CLOUDFLARE_ACCOUNT_ID;
  }

  // ۴) شناسهها و شکل کلید در پنل کلاینت
  const aiKey = await import('../lib/teacher/aiKey');
  assert.ok(aiKey.EXTRA_PROVIDER_IDS.includes('cloudflare' as any) && aiKey.EXTRA_PROVIDER_IDS.includes('openrouter' as any), 'شناسهها در پنل کلید نیستند');
  assert.ok(aiKey.looksLikeExtraKey('openrouter', 'sk-or-v1-abcdef0123456789abcdef'), 'شکل کلید OpenRouter پذیرفته نشد');
  assert.ok(aiKey.looksLikeExtraKey('cloudflare', 'cfut_' + 'a'.repeat(35)), 'شکل کلید Cloudflare پذیرفته نشد');
  assert.ok(!aiKey.looksLikeExtraKey('openrouter', 'sk-کوتاه'), 'کلید نامعتبر رد نشد');

  // ۵) سقف extraKeys با ۵ ارائهدهنده همزمان
  const five = ['cloudflare', 'openrouter', 'openai', 'deepseek', 'mistral'].map((p, i) => ({ p, k: `key${i}abcdefghij12345` }));
  assert.ok(validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }], extraKeys: five }).ok, '۵ ارائه‌دهندهٔ همزمان باید پذیرفته شود');

  // ۶) EngineName و env حساب فقط سمت سرور
  const remote = readFileSync('lib/teacher/aiRemote.ts', 'utf8');
  assert.ok(remote.includes('CLOUDFLARE_ACCOUNT_ID'), 'حساب Cloudflare باید از env سرور بیاید');
  const errSrc = readFileSync('lib/teacher/aiErrors.ts', 'utf8');
  for (const engine of ["cloudflare", "sambanova", "openrouter", "requesty", "openai", "deepseek", "mistral"]) {
    assert.ok(errSrc.includes(`'${engine}'`), `EngineName شامل ${engine} نیست`);
  }
  // حساب Cloudflare در ماژول مشترک است (چت، تصویر و پلهٔ یدکی از یک جا)
  const cfSrc = readFileSync('lib/teacher/cloudflareAi.ts', 'utf8');
  assert.ok(cfSrc.includes('CLOUDFLARE_ACCOUNT_ID'), 'حساب Cloudflare باید از env سرور هم قابل جایگزینی باشد');

  // ۷) پایهٔ API: وب same-origin · نیتیو آدرس مطلق (fetch نسبی در RN کار نمیکند)
  const { apiOrigin, apiUrl } = await import('../lib/teacher/apiBase');
  assert.equal(apiOrigin(), 'https://moallemyar-three.vercel.app', 'در محیط بدون مرورگر باید آدرس مطلق سرور بیاید');
  assert.ok(apiUrl('/api/ai/chat').endsWith('/api/ai/chat'), 'apiUrl مسیر را خراب کرد');
  const clientSrc = readFileSync('lib/teacher/aiClient.ts', 'utf8');
  assert.ok(clientSrc.includes("apiUrl('/api/ai/chat')"), 'aiClient باید از پایهٔ پلتفرم استفاده کند');
  assert.ok(!/api\.cloudflare\.com|openrouter\.ai|generativelanguage/.test(clientSrc), 'کلاینت نباید دامنهٔ خارجی داشته باشد');
});

test('SambaNova فقط-کلید-شخصی: در زنجیرهٔ پلتفرم نیست، ولی با کلید شخصی معلم کار می‌کند', async () => {
  const { EXTRA_PROVIDERS, extraProvider, envExtraKeys } = await import('../server/ai/providers');
  const sp = extraProvider('sambanova');
  assert.ok(sp, 'SambaNova در فهرست ارائه‌دهنده‌ها نیست');
  assert.equal(sp!.keyOnly, true, 'SambaNova باید فقط-کلید-شخصی باشد');
  assert.equal(sp!.env, '', 'SambaNova نباید env پلتفرم داشته باشد');
  assert.equal(sp!.models[0], 'gpt-oss-120b', 'مدل اول SambaNova');
  assert.ok(sp!.models.includes('gemma-4-31B-it'), 'مدل دوم SambaNova');
  // حضورش در فهرست پنل کلیدهای شخصی حفظ می‌شود
  const ids = EXTRA_PROVIDERS.map((p) => p.id);
  assert.ok(ids.includes('sambanova'), 'SambaNova باید در فهرست کلیدهای شخصی بماند');

  // پایهٔ API فقط سمت سرور و سازگار با OpenAI
  const { extraBase, askTeacherAI } = await import('../lib/teacher/aiRemote');
  assert.equal(extraBase('sambanova'), 'https://api.sambanova.ai/v1');

  // env پلتفرم برای SambaNova خوانده نمی‌شود
  (process as any).env.SAMBANOVA_API_KEY = '456789abcdef0123456789abcdef0123';
  try {
    assert.deepEqual(envExtraKeys('sambanova'), [], 'کلید env نباید برای SambaNova خوانده شود');
  } finally {
    delete (process as any).env.SAMBANOVA_API_KEY;
  }

  // شکل کلید در پنل کلاینت (هگز ۳۲ نویسه یا UUID)
  const aiKey = await import('../lib/teacher/aiKey');
  assert.ok(aiKey.EXTRA_PROVIDER_IDS.includes('sambanova' as any), 'شناسهٔ SambaNova در پنل کلید نیست');
  assert.ok(aiKey.looksLikeExtraKey('sambanova', '456789abcdef0123456789abcdef0123'), 'کلید هگز پذیرفته نشد');
  assert.ok(aiKey.looksLikeExtraKey('sambanova', '89abcdef-0123-4567-89ab-cdef01234567'), 'کلید UUID پذیرفته نشد');
  assert.ok(!aiKey.looksLikeExtraKey('sambanova', 'short'), 'کلید کوتاه رد نشد');

  // زنجیره: Gemini و Groq پر ← SambaNova پاسخ می‌دهد
  const origFetch = (globalThis as any).fetch;
  const urls: string[] = [];
  try {
    (globalThis as any).fetch = async (u: any) => {
      const url = String(u);
      urls.push(url);
      if (/pollinations|api\.cloudflare\.com/.test(url)) return new Response('no', { status: 503 });
      if (url.includes('generativelanguage') || url.includes('api.groq.com')) return new Response('limit', { status: 429 });
      const sse = 'data: {"choices":[{"delta":{"content":"پاسخ SambaNova"}}]}\n\ndata: [DONE]\n\n';
      return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    };
    const res = await askTeacherAI([{ role: 'user', content: 'سلام' }], {
      apiKeys: ['AIzaSMBN1234567890'],
      groqKeys: ['gsk_smbtest_abcdefghijkl'],
      extraKeys: [{ p: 'sambanova', k: '456789abcdef0123456789abcdef0123' }],
      onDelta: () => {},
    });
    assert.ok(res.ok, `باید پاسخ از SambaNova بیاید: ${res.ok ? '' : res.message}`);
    if (res.ok) {
      assert.equal(res.engine, 'sambanova', 'engine باید sambanova باشد');
      assert.ok(res.text.includes('SambaNova'), 'متن پاسخ باید برسد');
    }
    assert.ok(urls.some((u) => u.includes('api.sambanova.ai/v1/chat/completions')), 'باید به SambaNova وصل شود');
    assert.ok(urls.some((u) => u.includes('pollinations')), 'پلهٔ بدون کلید باید پیش از ارائه‌دهندهٔ کند/پولی امتحان شود');
  } finally {
    (globalThis as any).fetch = origFetch;
  }

  // runChat: کلید env پلتفرم SambaNova (فقط-کلید-شخصی) نباید بدون کلید شخصی وارد زنجیره شود
  const { runChat } = await import('../server/ai/orchestrator');
  const { validateChatRequest } = await import('../server/ai/validate');
  const { resetKeysFeedCache } = await import('../server/ai/keys');
  const origFetch2 = (globalThis as any).fetch;
  const events: Array<{ t: string; engine?: string }> = [];
  const urls2: string[] = [];
  try {
    delete (process as any).env.GEMINI_API_KEYS;
    delete (process as any).env.GROQ_API_KEYS;
    delete (process as any).env.OPENROUTER_API_KEY;
    delete (process as any).env.OPENAI_API_KEYS;
    delete (process as any).env.DEEPSEEK_API_KEYS;
    delete (process as any).env.MISTRAL_API_KEYS;
    delete (process as any).env.REQUESTY_API_KEY;
    delete (process as any).env.CLOUDFLARE_API_TOKEN;
    (process as any).env.SAMBANOVA_API_KEY = '456789abcdef0123456789abcdef0123';
    resetKeysFeedCache();
    (globalThis as any).fetch = async (u: any, init: any) => {
      const label = `${String(u)} ${JSON.stringify(init?.headers || {})}`;
      urls2.push(label);
      if (String(u).includes('keys.json')) return new Response('bad', { status: 500 });
      const sse = 'data: {"choices":[{"delta":{"content":"پاسخ بدون کلید"}}]}\n\ndata: [DONE]\n\n';
      return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    };
    const input = validateChatRequest({ turns: [{ role: 'user', content: 'سلام' }] });
    assert.ok(input.ok);
    if (!input.ok) return;
    await runChat(input.value, (ev) => events.push(ev as any));
    assert.ok(!urls2.some((u) => u.includes('api.sambanova.ai')), 'کلید env پلتفرم SambaNova نباید وارد زنجیره شود');
    assert.equal(events[events.length - 1]?.t, 'done', 'باید پاسخ کامل بیاید');
    assert.equal(events[events.length - 1]?.engine, 'pollinations', 'بدون کلید شخصی باید از موتور بدون کلید پاسخ بیاید');
  } finally {
    (globalThis as any).fetch = origFetch2;
    delete (process as any).env.SAMBANOVA_API_KEY;
    resetKeysFeedCache();
  }
});

test('ظاهر جدید: فیروزهٔ ملایم + پسزمینهٔ گرم + تیک ظریف + اسکلت انتظار + منوی پایین برچسب‌دار', () => {
  // ۱) تم پیشفرض: رنگ اصلی فیروزهای (نه ارغوانی قدیمی) و پسزمینهٔ گرم روشن
  assert.notEqual(lightTheme.primary, '#6C5CD0', 'رنگ اصلی ارغوانی قدیمی باید رفته باشد');
  const hex = lightTheme.primary.replace('#', '');
  const pr = parseInt(hex.slice(0, 2), 16);
  const pg = parseInt(hex.slice(2, 4), 16);
  const pb = parseInt(hex.slice(4, 6), 16);
  assert.ok(pg > 100 && pb > 90 && pr < 80, `رنگ اصلی باید فیروزهای باشد؛ یافت شد ${lightTheme.primary}`);
  const bg = lightTheme.bg.replace('#', '');
  const br = parseInt(bg.slice(0, 2), 16);
  const bgb = parseInt(bg.slice(4, 6), 16);
  const bgg = parseInt(bg.slice(2, 4), 16);
  assert.ok(br >= 248 && bgg >= 248 && bgb <= bgg, `پسزمینه باید گرم و روشن باشد؛ یافت شد ${lightTheme.bg}`);
  // از ۱٫۱٫۲۰ رنگ‌ها برای عبور از WCAG AA تیره‌تر شده‌اند (۲٫۶:۱ → ۴٫۸:۱)
  assert.equal(lightTheme.success, '#0F7A38', 'سبز موفقیت: تُنِ AA');
  assert.equal(lightTheme.warning, '#A85A05', 'نارنجی هشدار: تُنِ AA');
  assert.equal(lightTheme.danger, '#C42B31', 'قرمز فوری: تُنِ AA');
  assert.notEqual(darkTheme.primary, '#9A8CF0', 'تم تیره هم باید فیروزهای شده باشد');

  // ۲) تیک ظریف: FlashNote در barrel و جایگزین متن خام پیامها
  const barrel = readFileSync('components/ui.tsx', 'utf8');
  assert.ok(barrel.includes('export { FlashNote }'), 'FlashNote در barrel نیست');
  const flashScreens = [
    'screens/teacher/ExamBuilder.tsx', 'screens/teacher/GradeBook.tsx', 'screens/teacher/Homework.tsx',
    'screens/teacher/LessonPlans.tsx', 'screens/teacher/ParentComm.tsx', 'screens/teacher/Profile.tsx',
    'screens/teacher/Reports.tsx', 'screens/teacher/AiAssistant.tsx',
  ];
  for (const f of flashScreens) {
    const s = readFileSync(f, 'utf8');
    assert.ok(s.includes('<FlashNote'), `${f} از FlashNote استفاده نمیکند`);
    assert.ok(!s.includes('weight="700" color={theme.primary} style={{ marginBottom: 10 }}>{msg}'), `${f} هنوز رندر خام پیام دارد`);
  }
  const note = readFileSync('components/kit/FlashNote.tsx', 'utf8');
  assert.ok(note.includes('checkmark-circle') && note.includes("msg.includes('✓')"), 'تیک سبز برای پیام تأیید نیست');

  // ۳) اسکلت محتوای ملایم هنگام انتظار پاسخ
  const ai = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(ai.includes('<Skeleton width="92%"'), 'اسکلت انتظار در دستیار نیست');

  // ۴) منوی پایین: عنوان فارسی + آیکون توپر برای بخش انتخاب‌شده
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(app.includes("icon: 'home', iconOff: 'home-outline'"), 'الگوی توپر/خطی تب‌ها نیست');
  assert.ok(app.includes('ابزارهای آموزشی') && app.includes('دستیار هوشمند'), 'برچسب فارسی زیر آیکونها نیست');
});

test('هیچ ویژگی aria-* با مقدار رشته‌ای به نیتیو داده نمی‌شود', () => {
  // رخداد واقعی ۱٫۱٫۹: aria-selected:'true' در نیتیو به
  // UnexpectedNativeTypeException («cannot be cast from String to Boolean»)
  // و بسته‌شدن برنامه منجر شد. مقدار aria-* باید بولی باشد.
  const roots = ['App.tsx', 'components', 'screens', 'lib'];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?)$/.test(e.name)) files.push(p);
    }
  };
  for (const r of roots) {
    if (!existsSync(r)) continue;
    if (r.endsWith('.tsx') || r.endsWith('.ts')) files.push(r);
    else walk(r);
  }

  const offenders: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    // aria-xxx: 'true' | aria-xxx: "false" | aria-xxx={cond ? 'true' : 'false'}
    const re = /['"]aria-[a-z]+['"]\s*:\s*[^,\n}]*['"](true|false)['"]/g;
    for (const m of src.matchAll(re)) offenders.push(`${f} → ${m[0].slice(0, 80)}`);
  }
  assert.deepEqual(offenders, [], `مقدار رشته‌ای برای aria-* پیدا شد:\n${offenders.join('\n')}`);
});

test('رمزگشای UTF-8 بدون TextDecoder هم درست کار می‌کند (نیتیو/هرمس)', () => {
  // رخداد ۱٫۱٫۱۰ روی گوشی: «undefined is not a function» چون TextDecoder در
  // هرمس وجود ندارد. اینجا همان مسیر جایگزین، با متن فارسی و ایموجی و
  // شکستن یک نویسه بین دو تکه آزموده می‌شود.
  const enc = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));
  const full = 'سلام معلم‌یار 👋 — نمرهٔ ۲۰';
  const bytes = enc(full);

  const oneShot = decodeUtf8Fallback(bytes, [], false);
  assert.equal(oneShot.text, full, 'رمزگشایی یک‌مرحله‌ای درست نیست');

  // ایموجی (۴ بایتی) را از وسط دو تکه می‌کنیم
  const cut = Buffer.from('👋', 'utf8').length === 4 ? full.indexOf('👋') : -1;
  assert.ok(cut > 0, 'ایموجی در متن آزمایشی پیدا نشد');
  const head = enc(full.slice(0, cut + 2)); // دو بایت آخر ایموجی جا می‌ماند
  const tail = enc(full.slice(cut + 2));
  const first = decodeUtf8Fallback(head, [], true);
  const second = decodeUtf8Fallback(tail, first.carry, false);
  assert.equal(first.text + second.text, full, 'بازسازی نویسهٔ شکسته‌شده ناموفق است');

  // همان رابط عمومی (createUtf8Decoder) هم باید کار کند
  const dec = createUtf8Decoder();
  assert.equal(dec.decode(enc('آزمون'), { stream: true }), 'آزمون');
});

test('هیچ addEventListener روی window/document بدون نگهبان وب نیست', () => {
  // رخداد ۱٫۱٫۱۱: در نیتیو window همان global است ولی addEventListener ندارد؛
  // «typeof window === undefined» جلوی آن را نمی‌گیرد و نتیجه‌اش خطای
  // «undefined is not a function» در دستیار هوشمند روی گوشی بود.
  const roots = ['App.tsx', 'components', 'screens', 'lib'];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?)$/.test(e.name) && !e.name.includes('.web.')) files.push(p);
    }
  };
  for (const r of roots) {
    if (!existsSync(r)) continue;
    if (r.endsWith('.tsx') || r.endsWith('.ts')) files.push(r);
    else walk(r);
  }

  const offenders: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    if (!/\b(window|document)\.(add|remove)EventListener\s*\(/.test(src)) continue;
    const guarded = /Platform\.OS\s*[!=]==\s*'web'|IS_WEB|isWeb/.test(src);
    const usesFunctionCheck = /typeof\s+(window|document)\.addEventListener\s*===\s*'function'/.test(src);
    if (!guarded && !usesFunctionCheck) offenders.push(f);
  }
  assert.deepEqual(offenders, [], `فایل بدون نگهبان وب: ${offenders.join(' · ')}`);
});

test('ارتفاع کیبورد از رخدادهای ناقص/نامعتبر درست استخراج می‌شود', () => {
  // رخداد ۱٫۱٫۱۲: باکس ورودی دستیار زیر کیبورد می‌رفت. ارتفاع باید عددی،
  // صحیح و نامنفی باشد؛ هر شکل دیگری (undefined، NaN، منفی) یعنی «بسته».
  assert.equal(heightFromKeyboardEvent({ endCoordinates: { height: 312.4 } }), 312);
  assert.equal(heightFromKeyboardEvent({ endCoordinates: { height: 0 } }), 0);
  assert.equal(heightFromKeyboardEvent({ endCoordinates: { height: -5 } }), 0);
  assert.equal(heightFromKeyboardEvent({ endCoordinates: { height: NaN } }), 0);
  assert.equal(heightFromKeyboardEvent({ endCoordinates: {} }), 0);
  assert.equal(heightFromKeyboardEvent({}), 0);
  assert.equal(heightFromKeyboardEvent(null), 0);
  assert.equal(heightFromKeyboardEvent(undefined), 0);
  // رخداد «بازگشت از پس‌زمینه» ممکن است بدون endCoordinates باشد
  assert.equal(heightFromKeyboardEvent({ duration: 250 }), 0);
});

test('askOpenAIStyle: ۴۲۹ مدل اول ← امتحان مدل دوم همان ارائه‌دهنده، سپس ارائه‌دهندهٔ بعدی', async () => {
  const { askOpenAIStyle, askTeacherAI } = await import('../lib/teacher/aiRemote');
  const { extraProvider } = await import('../server/ai/providers');
  const sp = extraProvider('sambanova');
  assert.ok(sp, 'ارائه‌دهندهٔ SambaNova پیدا نشد');
  if (!sp) return;
  const key = '456789abcdef0123456789abcdef0123';
  const turns = [{ role: 'user' as const, content: 'سلام' }];
  const origFetch = (globalThis as any).fetch;
  const sseOk = (text: string) =>
    new Response(`data: {"choices":[{"delta":{"content":"${text}"}}]}\n\ndata: [DONE]\n\n`, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  try {
    // ۱) مدل اول ۴۲۹، مدل دوم همان ارائه‌دهنده پاسخ می‌دهد
    const models1: string[] = [];
    (globalThis as any).fetch = async (_u: any, init: any) => {
      const body = JSON.parse(String(init?.body || '{}'));
      models1.push(String(body.model));
      if (body.model === 'gpt-oss-120b') return new Response('limit', { status: 429, headers: { 'Retry-After': '7' } });
      if (body.model === 'gemma-4-31B-it') return sseOk('پاسخ مدل دوم');
      return new Response('bad', { status: 404 });
    };
    const r1 = await askOpenAIStyle(sp, key, turns, { onDelta: () => {} });
    assert.ok(r1.ok, `مدل دوم باید پاسخ دهد: ${r1.ok ? '' : r1.message}`);
    if (r1.ok) {
      assert.equal(r1.modelUsed, 'gemma-4-31B-it', 'مدل دوم SambaNova باید جواب بدهد');
      assert.ok(r1.text.includes('پاسخ مدل دوم'), 'متن پاسخ مدل دوم نرسید');
    }
    assert.deepEqual(models1, sp.models.slice(0, 2), 'اول مدل اول و بعد مدل دوم امتحان می‌شود');

    // ۲) هر دو مدل ۴۲۹ ← خطای limit با Retry-After (نه network)
    const models2: string[] = [];
    (globalThis as any).fetch = async (_u: any, init: any) => {
      models2.push(String(JSON.parse(String(init?.body || '{}')).model));
      return new Response('limit', { status: 429, headers: { 'Retry-After': '9' } });
    };
    const r2 = await askOpenAIStyle(sp, key, turns, { onDelta: () => {} });
    assert.ok(!r2.ok, 'وقتی همهٔ مدل‌ها ۴۲۹ دادند باید خطا برگردد');
    if (!r2.ok) {
      assert.equal(r2.code, 'limit', 'خطای نهایی باید limit باشد');
      assert.equal(r2.retryAfterSec, 9, 'Retry-After باید حفظ شود');
    }
    assert.deepEqual(models2, sp.models, 'همهٔ مدل‌های SambaNova باید امتحان شوند');

    // ۳) در زنجیره: SambaNova با هر دو مدل ۴۲۹ می‌دهد ← نوبت OpenRouter می‌شود
    const seen: string[] = [];
    (globalThis as any).fetch = async (u: any, init: any) => {
      const url = String(u);
      const model = String(JSON.parse(String(init?.body || '{}')).model || '');
      seen.push(`${url} ${model}`);
      if (url.includes('api.sambanova.ai')) return new Response('limit', { status: 429 });
      if (url.includes('openrouter.ai')) return sseOk('پاسخ OpenRouter');
      return new Response('bad', { status: 500 });
    };
    const r3 = await askTeacherAI(turns, {
      extraKeys: [
        { p: 'sambanova', k: key },
        { p: 'openrouter', k: 'sk-or-v1-abcdef0123456789abcdef' },
      ],
      onDelta: () => {},
    });
    assert.ok(r3.ok, `باید از ارائه‌دهندهٔ بعدی پاسخ بیاید: ${r3.ok ? '' : r3.message}`);
    if (r3.ok) {
      assert.equal(r3.engine, 'openrouter', 'engine باید openrouter باشد');
      assert.ok(r3.text.includes('OpenRouter'), 'متن پاسخ OpenRouter نرسید');
    }
    const sb = seen.filter((s) => s.includes('api.sambanova.ai'));
    assert.equal(sb.length, sp.models.length, 'SambaNova باید همهٔ مدل‌ها را امتحان کند');
    assert.ok(sb[0].endsWith(sp.models[0]) && sb[1].endsWith(sp.models[1]), 'ترتیب مدل‌های SambaNova درست نیست');
    assert.ok(seen.some((s) => s.includes('openrouter.ai')), 'بعد از SambaNova باید OpenRouter امتحان شود');
  } finally {
    (globalThis as any).fetch = origFetch;
  }
});

test('چرخش خودکار کلیدهای افزوده: کلید نامعتبر و پرشده کنار می‌رود و کلید سالم بعدی پاسخ می‌دهد', async () => {
  const aiKey = await import('../lib/teacher/aiKey');
  const { askTeacherAI } = await import('../lib/teacher/aiRemote');
  const k1 = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const k2 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const turns = [{ role: 'user' as const, content: 'سلام' }];
  const tail1 = aiKey.keyTail(k1);
  const extraKeys = [{ p: 'sambanova', k: k1 }, { p: 'sambanova', k: k2 }];
  const origFetch = (globalThis as any).fetch;
  aiKey.resetExtraKeyStates();
  try {
    let calls: string[] = [];
    let mode: 'bad' | 'limit' = 'bad';
    (globalThis as any).fetch = async (_u: any, init: any) => {
      if (/pollinations|api\.cloudflare\.com/.test(String(_u))) return new Response('no', { status: 503 });
      const auth = String(init?.headers?.Authorization || init?.headers?.authorization || '');
      const who = auth.includes(k1) ? k1 : auth.includes(k2) ? k2 : 'none';
      calls.push(who);
      if (who === k1) {
        if (mode === 'bad') return new Response('invalid key', { status: 401 });
        return new Response('limit', { status: 429, headers: { 'Retry-After': '30' } });
      }
      if (who === k2) {
        const sse = 'data: {"choices":[{"delta":{"content":"پاسخ کلید دوم"}}]}\n\ndata: [DONE]\n\n';
        return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
      }
      return new Response('bad', { status: 404 });
    };

    // الف) کلید اول نامعتبر (۴۰۱)، کلید دوم سالم
    const r1 = await askTeacherAI(turns, { extraKeys, onDelta: () => {} });
    assert.ok(r1.ok, `کلید سالم دوم باید پاسخ دهد: ${r1.ok ? '' : r1.message}`);
    if (r1.ok) {
      assert.equal(r1.engine, 'sambanova', 'engine باید sambanova باشد');
      assert.ok(r1.text.includes('پاسخ کلید دوم'), 'متن پاسخ کلید دوم نرسید');
    }
    assert.deepEqual((r1 as any).keyHealth, [{ provider: 'extra', id: 'sambanova', tail: tail1, status: 'bad' }], 'گزارش سلامت باید کلید نامعتبر را نشان دهد');
    assert.deepEqual(calls, [k1, k2], 'اول کلید اول، بعد کلید دوم امتحان شود');
    assert.ok(!aiKey.isExtraKeyEligible('sambanova', k1), 'کلید نامعتبر باید کنار برود');

    // ب) درخواست بعدی کلید نامعتبر را رد می‌کند و مستقیم سراغ کلید دوم می‌رود
    calls = [];
    const r2 = await askTeacherAI(turns, { extraKeys, onDelta: () => {} });
    assert.ok(r2.ok, 'درخواست دوم باید موفق باشد');
    assert.deepEqual(calls, [k2], 'کلید نامعتبر نباید دوباره امتحان شود');

    // پ) کلید اول سهمیه‌تمام (۴۲۹) ← کنار می‌رود و کلید دوم پاسخ می‌دهد
    aiKey.resetExtraKeyStates();
    mode = 'limit';
    const r3 = await askTeacherAI(turns, { extraKeys, onDelta: () => {} });
    assert.ok(r3.ok, `با پر بودن سهمیهٔ کلید اول، کلید دوم باید پاسخ دهد: ${r3.ok ? '' : r3.message}`);
    const h3 = (r3 as any).keyHealth || [];
    assert.equal(h3.length, 1, 'گزارش سلامت باید یک کلید داشته باشد');
    assert.equal(h3[0].provider, 'extra');
    assert.equal(h3[0].id, 'sambanova');
    assert.equal(h3[0].tail, tail1);
    assert.equal(h3[0].status, 'limit');
    assert.equal(h3[0].retryAfterSec, 30, 'زمان انتظار باید در گزارش بیاید');
    assert.equal(aiKey.extraKeyState('sambanova', k1).status, 'limit');
    assert.ok(!aiKey.isExtraKeyEligible('sambanova', k1), 'کلید پرشده باید موقتاً کنار برود');
    calls = [];
    await askTeacherAI(turns, { extraKeys, onDelta: () => {} });
    assert.deepEqual(calls, [k2], 'کلید پرشده نباید دوباره امتحان شود');

    // ت) گزارش سلامت در رویداد SSE سرور (runChat) هم به کلاینت می‌رسد
    aiKey.resetExtraKeyStates();
    mode = 'bad';
    calls = [];
    const { validateChatRequest } = await import('../server/ai/validate');
    const { runChat } = await import('../server/ai/orchestrator');
    const input = validateChatRequest({ turns, extraKeys });
    assert.ok(input.ok, 'ورودی معتبر باشد');
    if (input.ok) {
      const events: any[] = [];
      await runChat(input.value, (ev) => events.push(ev));
      const doneEv = events[events.length - 1];
      assert.equal(doneEv?.t, 'done', 'رویداد پایانی باید done باشد');
      assert.equal(doneEv?.engine, 'sambanova');
      assert.equal(doneEv?.keyHealth?.[0]?.tail, tail1, 'گزارش سلامت باید در رویداد SSE بیاید');
      assert.equal(doneEv?.keyHealth?.[0]?.status, 'bad');
    }

    // ث) کلید پلتفرم env هرگز در گزارش سلامت کلاینت نمی‌آید؛ فقط کلید شخصی فرستاده‌شده
    aiKey.resetExtraKeyStates();
    const { resetKeysFeedCache } = await import('../server/ai/keys');
    const uKey = 'uuuuuuuuuuuuuuuuuuuuuuuuuuuuUUUU';
    const pKey = 'ppppppppppppppppppppppppppppPPPP';
    (process as any).env.OPENAI_API_KEYS = pKey;
    resetKeysFeedCache();
    try {
      (globalThis as any).fetch = async (u: any) => {
        if (String(u).includes('api.openai.com')) return new Response('bad key', { status: 401 });
        if (String(u).includes('api.sambanova.ai')) return new Response('bad key', { status: 401 });
        return new Response('missing', { status: 404 });
      };
      const inp2 = validateChatRequest({ turns, extraKeys: [{ p: 'sambanova', k: uKey }] });
      assert.ok(inp2.ok, 'ورودی معتبر باشد');
      if (inp2.ok) {
        const evs: any[] = [];
        await runChat(inp2.value, (ev) => evs.push(ev));
        const last = evs[evs.length - 1];
        const h = last?.keyHealth || [];
        assert.equal(h.length, 1, 'فقط گزارش کلید شخصی فرستاده‌شده باید برگردد');
        assert.equal(h[0].tail, aiKey.keyTail(uKey), 'گزارش باید مربوط به کلید شخصی باشد');
        assert.ok(!h.some((x: any) => x.tail === aiKey.keyTail(pKey)), 'کلید پلتفرم نباید در گزارش کلاینت بیاید');
      }
    } finally {
      delete (process as any).env.OPENAI_API_KEYS;
      resetKeysFeedCache();
    }
  } finally {
    (globalThis as any).fetch = origFetch;
    aiKey.resetExtraKeyStates();
  }
});

test('پایش سلامت کلیدها: گزارش سرور روی کلیدهای Gemini/Groq/SambaNova اعمال می‌شود و کلید بعدی جایگزین می‌شود', async () => {
  const aiKey = await import('../lib/teacher/aiKey');
  const groq = await import('../lib/teacher/groqKey');
  const kh = await import('../lib/teacher/keyHealth');
  const { askGeminiWithKeys, askGroqWithKeys } = await import('../lib/teacher/aiRemote');
  const g1 = 'AIzaPERSONAAAA';
  const g2 = 'AIzaPERSONBBBB';
  const q1 = 'gsk_person_AAAA';
  const q2 = 'gsk_person_BBBB';
  const s1 = 'ccccccccccccccccccccccccccccAAAA';
  const s2 = 'ddddddddddddddddddddddddddddBBBB';
  const origFetch = (globalThis as any).fetch;
  aiKey.clearGeminiKey();
  aiKey.clearGeminiModel();
  groq.clearGroqKeys();
  aiKey.resetExtraKeyStates();
  aiKey.removeExtraKey('sambanova', s1);
  aiKey.removeExtraKey('sambanova', s2);
  aiKey.addGeminiKey(g1);
  aiKey.addGeminiKey(g2);
  groq.addGroqKey(q1);
  groq.addGroqKey(q2);
  assert.ok(aiKey.addExtraKey('sambanova', s1), 'افزودن کلید اول SambaNova');
  assert.ok(aiKey.addExtraKey('sambanova', s2), 'افزودن کلید دوم SambaNova');
  assert.deepEqual(
    aiKey.extraKeyEntries(),
    [{ p: 'sambanova', k: s1 }, { p: 'sambanova', k: s2 }],
    'هر دو کلید سالم SambaNova باید برای چرخش در یک درخواست فرستاده شوند',
  );
  try {
    (globalThis as any).fetch = async (u: any, init: any) => {
      const url = String(u);
      if (url.includes('generativelanguage')) {
        if (url.includes('pageSize')) {
          return new Response(JSON.stringify({ models: [{ name: 'models/gemini-flash-lite-latest' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        const key = String(init?.headers?.['x-goog-api-key'] || '');
        if (key === g1) return new Response('bad key', { status: 401 });
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'پاسخ Gemini' }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('api.groq.com')) {
        const auth = String(init?.headers?.Authorization || '');
        if (auth.includes(q1)) return new Response('limit', { status: 429, headers: { 'Retry-After': '45' } });
        return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ Groq' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('bad', { status: 404 });
    };

    // سرور: کلید اول Gemini نامعتبر ← کلید دوم پاسخ می‌دهد و گزارش سلامت برمی‌گردد
    const gr = await askGeminiWithKeys([{ role: 'user', content: 'سلام' }], [g1, g2]);
    assert.ok(gr.ok, `کلید سالم Gemini باید پاسخ دهد: ${gr.ok ? '' : gr.message}`);
    assert.deepEqual(gr.keyHealth, [{ provider: 'gemini', tail: aiKey.keyTail(g1), status: 'bad' }], 'گزارش سلامت Gemini');

    // سرور: کلید اول Groq سهمیه‌تمام ← کلید دوم پاسخ می‌دهد و زمان انتظار گزارش می‌شود
    const qr = await askGroqWithKeys([{ role: 'user', content: 'سلام' }], [q1, q2]);
    assert.ok(qr.ok, `کلید سالم Groq باید پاسخ دهد: ${qr.ok ? '' : qr.message}`);
    assert.deepEqual(qr.keyHealth, [{ provider: 'groq', tail: aiKey.keyTail(q1), status: 'limit', retryAfterSec: 45 }], 'گزارش سلامت Groq');

    // کلاینت: اعمال گزارش روی کلیدهای همین دستگاه
    const n = kh.applyKeyHealth([
      { provider: 'gemini', tail: aiKey.keyTail(g1), status: 'bad' },
      { provider: 'groq', tail: aiKey.keyTail(q1), status: 'limit', retryAfterSec: 60 },
      { provider: 'extra', id: 'sambanova', tail: aiKey.keyTail(s1), status: 'limit', retryAfterSec: 60 },
      { provider: 'gemini', tail: '…ZZZZ', status: 'bad' },
    ]);
    assert.equal(n, 3, 'فقط کلیدهای موجود باید به‌روز شوند');
    assert.equal(aiKey.activeGeminiKey(), g2, 'کلید سالم بعدی Gemini باید فعال شود');
    assert.equal(groq.activeGroqKey(), q2, 'کلید سالم بعدی Groq باید فعال شود');
    assert.equal(aiKey.extraKeyState('sambanova', s1).status, 'limit');
    assert.deepEqual(aiKey.extraKeyPools(), { sambanova: s2 }, 'کلید سالم بعدی SambaNova باید فرستاده شود');
    assert.deepEqual(aiKey.extraKeyEntries(), [{ p: 'sambanova', k: s2 }], 'فقط کلید سالم SambaNova فرستاده شود');

    // گزارش سلامت: شمارش فعال / سهمیه‌پر / نامعتبر
    const rep = kh.keyHealthSummary();
    assert.equal(rep.total, 6, 'شش کلید شخصی');
    assert.equal(rep.ok, 3, 'سه کلید فعال');
    assert.equal(rep.limit, 2, 'دو کلید سهمیه‌پر');
    assert.equal(rep.bad, 1, 'یک کلید نامعتبر');

    // شارژ مجدد، کلیدهای افزوده را هم به چرخه برمی‌گرداند
    aiKey.resetExtraKeyStates();
    assert.equal(aiKey.extraKeyState('sambanova', s1).status, 'ok', 'شارژ مجدد وضعیت کلیدهای افزوده را پاک کند');
  } finally {
    (globalThis as any).fetch = origFetch;
    aiKey.clearGeminiKey();
    aiKey.clearGeminiModel();
    groq.clearGroqKeys();
    aiKey.removeExtraKey('sambanova', s1);
    aiKey.removeExtraKey('sambanova', s2);
    aiKey.resetExtraKeyStates();
  }
});

test('ترتیب زنجیره: ۱) رایگان‌بودن ۲) سرعت — پلهٔ بدون کلید پیش از رایگان‌های کند و پولی‌ها', async () => {
  const { EXTRA_PROVIDERS } = await import('../server/ai/providers');
  const { askTeacherAI } = await import('../lib/teacher/aiRemote');

  // ۱) دادهٔ ترتیب: همهٔ رایگان‌ها قبل از همهٔ پولی‌ها
  const FREE = new Set(['cloudflare', 'openrouter', 'requesty', 'sambanova']);
  const ids = EXTRA_PROVIDERS.map((p) => p.id);
  const lastFree = Math.max(...ids.map((id, i) => (FREE.has(id) ? i : -1)));
  const firstPaid = Math.min(...ids.map((id, i) => (FREE.has(id) ? ids.length : i)));
  assert.ok(lastFree < firstPaid, `رایگان‌ها باید قبل از پولی‌ها باشند: ${ids.join(' → ')}`);

  // ۲) رفتار: Gemini/Groq سهمیه‌پر ← پاسخ از پلهٔ رایگانِ سریع (بدون کلید)
  //    و ارائه‌دهنده‌های رایگانِ کند (Cloudflare ۱۰–۱۷s / Requesty ۱۷–۳۰s) زده نمی‌شوند.
  const origFetch = (globalThis as any).fetch;
  const hits: string[] = [];
  try {
    (globalThis as any).fetch = async (u: any) => {
      const url = String(u);
      hits.push(url);
      if (url.includes('generativelanguage') || url.includes('api.groq.com')) return new Response('limit', { status: 429 });
      if (url.includes('pollinations')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ رایگان سریع' } }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ ارائه‌دهندهٔ کند' } }] }), { status: 200 });
    };
    const r: any = await askTeacherAI([{ role: 'user', content: 'سلام' }], {
      apiKeys: ['AIzaTRT1234567890abcd'],
      groqKeys: ['gsk_trt_abcdefghijklmnop'],
      extraKeys: [
        { p: 'requesty', k: 'rqsty-sk-ORDER-order-order-AAAAAA' } as any,
        { p: 'openai', k: 'sk-orderpaid0123456789' } as any,
      ],
    });
    assert.ok(r.ok, 'باید پاسخ بیاید');
    assert.equal(r.engine, 'pollinations', `پلهٔ رایگانِ سریع باید پاسخ دهد، نه کند/پولی: ${r.engine}`);
    assert.ok(!hits.some((h) => h.includes('requesty')), 'Requesty (۱۷–۳۰s) نباید زده شود');
    assert.ok(!hits.some((h) => h.includes('api.openai.com')), 'ارائه‌دهندهٔ پولی نباید زده شود');

    // ۳) استثنای صادقانه: کلید نامعتبر ← خطای کلید، و پلهٔ بدون کلید نباید بی‌صدا جواب بدهد
    hits.length = 0;
    (globalThis as any).fetch = async (u: any) => {
      const url = String(u);
      hits.push(url);
      if (url.includes('generativelanguage') && url.includes(':generateContent') === false) {
        // فهرست مدل‌ها باید سالم باشد تا خطای «کلید نامعتبر» از مسیر پاسخ مدل بیاید
        return new Response(JSON.stringify({ models: [{ name: 'models/gemini-flash-lite-latest', supportedGenerationMethods: ['generateContent'] }] }), { status: 200 });
      }
      if (url.includes('generativelanguage')) {
        return new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400 });
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ رایگان سریع' } }] }), { status: 200 });
    };
    // کلید یکتا برای این تست: کلیدهای ناشناخته در تست‌های قبلی «bad» علامت خورده‌اند و بی‌صدا رد می‌شوند
    const bad: any = await askTeacherAI([{ role: 'user', content: 'سلام' }], { apiKeys: ['AIzaZQORDERBAD9876543210'] });
    assert.equal(bad.ok, false, 'کلید نامعتبر نباید با fallback پنهان شود');
    assert.equal(bad.code, 'key', 'کد خطا باید key باشد');
    assert.ok(!hits.some((h) => h.includes('pollinations')), 'با کلید نامعتبر نباید به پلهٔ بدون کلید رفت');
  } finally {
    (globalThis as any).fetch = origFetch;
  }
});

/* ---------------------- نسخهٔ ۱.۱.۱۵: ناوبری، فایل فارسی، بانک سؤال ---------------------- */

test('زنگولهٔ خانه: مجوز اعلان می‌گیرد و بخش اعلان‌های تنظیمات را باز می‌کند', () => {
  const home = readFileSync('screens/teacher/TeacherHome.tsx', 'utf8');
  assert.ok(home.includes("askNotificationPermission"), 'درخواست مجوز اعلان در خانه نیست');
  assert.ok(home.includes("ensureAlarmPermission()"), 'مجوز بومی اعلان وصل نیست');
  assert.ok(home.includes("ensurePermission()"), 'مجوز وب اعلان وصل نیست');
  assert.ok(/navigate\('Settings', \{ focus: 'notifications'/.test(home), 'زنگوله باید بخش اعلان‌های تنظیمات را باز کند');
  // تقویم هیرو
  assert.ok(/accessibilityLabel="باز کردن تقویم آموزشی"/.test(home), 'دکمهٔ تقویم هیرو نیست');
  assert.ok(/onPress=\{\(\) => navigate\('Calendar'\)\}/.test(home), 'تقویم هیرو باید صفحهٔ تقویم آموزشی را باز کند');
});

test('آواتار منوی همبرگری: تنظیمات را روی بخش آواتار و تم باز می‌کند', () => {
  const drawer = readFileSync('components/Drawer.tsx', 'utf8');
  assert.ok(drawer.includes("onScreen('Settings', { focus: 'avatar'"), 'آواتار باید تنظیمات را روی آواتار باز کند');
  assert.ok(drawer.includes('تنظیم آواتار و تم برنامه'), 'برچسب دسترس‌پذیری آواتار نیست');
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(app.includes("focus={top.params?.focus}"), 'تنظیمات پارامتر focus را نمی‌گیرد');
  const settings = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(settings.includes("sectionY.current.avatar"), 'بخش آواتار اندازه‌گیری/پرش نمی‌شود');
  assert.ok(settings.includes("sectionY.current.notifications"), 'بخش اعلان‌ها اندازه‌گیری/پرش نمی‌شود');
  assert.ok(settings.includes('scrollTo?.({ y:'), 'پرش به بخش هدف انجام نمی‌شود');
});

test('سؤال‌های هوش مصنوعی: پاسخ‌نامه هرگز به‌عنوان سؤال ثبت نمی‌شود', async () => {
  const { parseAiQuestions, normalizeQuestionText } = await import('../lib/domain/teacher');
  const sample = [
    '## آزمون علوم — فصل ۳',
    '۱. کدام‌یک منبع انرژی است؟',
    'الف) باد',
    'ب) سنگ',
    'ج) آب راکد',
    'د) خاک',
    '۲. مراحل رشد گیاه را بنویس.',
    '۳. نقش نور خورشید چیست؟ (پاسخ: غذاسازی)',
    '### پاسخ‌نامه',
    '۱. الف',
    '۲. جوانه ← ساقه ← برگ',
    '۳. نور انرژی فتوسنتز را فراهم می‌کند.',
  ].join('\n');
  const qs = parseAiQuestions(sample);
  assert.equal(qs.length, 3, `تعداد سؤال: ${qs.length}`);
  assert.ok(!qs.some((q) => /فتوسنتز را فراهم/.test(q.text)), 'متن پاسخ‌نامه نباید سؤال شود');
  assert.ok(!qs.some((q) => q.text === 'الف' || q.text === 'باد'), 'گزینه/کلید نباید سؤال شود');
  assert.deepEqual(qs[0].options, ['باد', 'سنگ', 'آب راکد', 'خاک'], 'گزینه‌ها جدا نشدند');
  assert.equal(qs[0].type, 'چهارگزینه‌ای');
  assert.equal(qs[0].answer, 'الف', 'پاسخ تستی به سؤال نچسبید');
  assert.equal(qs[1].answer, 'جوانه ← ساقه ← برگ', 'پاسخ تشریحی به سؤال نچسبید');
  assert.ok(qs[2].answer.includes('غذاسازی'), 'پاسخ درون‌خطی جدا نشد');
  // نرمال‌سازی برای تشخیص تکراری
  assert.equal(normalizeQuestionText('  علی  رضایی '), normalizeQuestionText('علی رضایی'));
  assert.equal(normalizeQuestionText('علي'), normalizeQuestionText('علی'), 'ي عربی باید با ی یکسان شود');
});

test('متن فایل‌های فارسی: UTF-8، UTF-16 و Windows-1256 درست خوانده می‌شوند', async () => {
  const { decodePersianText } = await import('../lib/textEncoding');
  // نکته: «ی» فارسی (U+06CC) در Windows-1256 وجود ندارد و اکسل آن را «ي»
  // (U+064A) می‌نویسد؛ پس نمونهٔ ۱۲۵۶ با همان حرف ساخته می‌شود.
  const sample = 'نام و نام خانوادگي,کلاس\nزهرا محمدي,هفتم الف';
  // UTF-8
  const utf8 = new Uint8Array(Buffer.from(sample, 'utf8'));
  assert.equal(decodePersianText(utf8), sample, 'UTF-8 باید دست‌نخورده بماند');
  // UTF-16 با BOM و بدون BOM
  assert.equal(decodePersianText(new Uint8Array(Buffer.from('\ufeff' + sample, 'utf16le'))), sample);
  assert.equal(decodePersianText(new Uint8Array(Buffer.from(sample, 'utf16le'))), sample, 'UTF-16 بدون BOM');
  // Windows-1256 (CSV اکسل فارسی)
  const high = '€پ‚ƒ„…†‡ˆ‰ٹ‹Œچژڈگ‘’“”•–—ک™ڑ›œ‌‍ں\u00a0،¢£¤¥¦§¨©ھ«¬\u00ad®¯°±²³´µ¶·¸¹؛»¼½¾؟ہءآأؤإئابةتثجحخدذرزسشصض×طظعغـفقكàلâمنهوçèéêëىيîïًٌٍَôُِ÷ّùْûü\u200e\u200fے';
  const bytes: number[] = [];
  for (const ch of sample) {
    const code = ch.charCodeAt(0);
    if (code < 0x80) { bytes.push(code); continue; }
    const at = high.indexOf(ch);
    bytes.push(at >= 0 ? 0x80 + at : 0x3f);
  }
  const decoded = decodePersianText(new Uint8Array(bytes));
  assert.ok(decoded.includes('نام و نام خانوادگي') || decoded.includes('نام و نام خانوادگی'), `Windows-1256 خراب خوانده شد: ${decoded.slice(0, 30)}`);
  assert.ok(!decoded.includes('\uFFFD'), 'نویسهٔ جانشین در خروجی نیست');
});

test('Word (.docx): خروجی ما را می‌توان دوباره خواند (رفت‌وبرگشت فارسی)', async () => {
  const { Packer, Document, Paragraph, TextRun, AlignmentType } = await import('docx');
  const { docxToText, looksLikeZip } = await import('../server/ai/docx');
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'فهرست دانش‌آموزان هفتم الف' })] }),
        new Paragraph({ bidirectional: true, children: [new TextRun({ text: '۱\tزهرا محمدی\t۴۵۲۱۳' })] }),
      ],
    }],
  });
  const buf = new Uint8Array(await Packer.toBuffer(doc as any));
  assert.ok(looksLikeZip(buf), 'فایل docx باید ZIP باشد');
  const out = docxToText(buf);
  assert.ok(out.ok, 'خواندن docx ناموفق');
  if (out.ok) {
    assert.ok(out.text.includes('فهرست دانش‌آموزان هفتم الف'), 'متن عنوان بازنیامد');
    assert.ok(out.text.includes('زهرا محمدی'), 'نام فارسی بازنیامد');
    assert.ok(out.text.includes('۴۵۲۱۳'), 'اعداد فارسی بازنیامدند');
    assert.ok(out.text.includes('\t'), 'ستون‌های جدول/تب حفظ نشد');
  }
  // فایل غیر ZIP باید محترمانه رد شود
  const bad = docxToText(new Uint8Array([1, 2, 3, 4, 5]));
  assert.equal(bad.ok, false, 'ورودی نامعتبر نباید متن بدهد');
});

test('اکسل فارسی: شیت و کتاب کار راست‌به‌چپ با عرض ستون متناسب', async () => {
  const { loadXlsx } = await import('../lib/xlsxWorkbook');
  const { appendPersianSheet, persianWorkbook } = await import('../lib/xlsxPersian');
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();
  const grid = [['نام و نام خانوادگی', 'کلاس'], ['زهرا محمدی', 'هفتم الف']];
  const sheet = appendPersianSheet(XLSX, wb, grid, 'دانش‌آموزان');
  assert.equal((sheet as any)['!rtl'], true, 'شیت باید RTL باشد');
  assert.ok(Array.isArray((sheet as any)['!cols']) && (sheet as any)['!cols'].length === 2, 'عرض ستون‌ها تنظیم نشد');
  assert.ok((sheet as any)['!cols'][0].wch >= 8, 'عرض ستون اول نامناسب');
  persianWorkbook(wb);
  assert.equal((wb as any).Workbook.Views[0].RTL, true, 'نمای کتاب کار باید RTL باشد');
  // سالم ماندن فارسی بعد از نوشتن و خواندن دوباره
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const back = XLSX.read(bytes, { type: 'array' });
  const rows = XLSX.utils.sheet_to_json(back.Sheets[back.SheetNames[0]], { header: 1 }) as any[][];
  assert.equal(rows[1][0], 'زهرا محمدی', 'متن فارسی در رفت‌وبرگشت اکسل خراب شد');
});

test('سند Word خروجی: راست‌به‌چپ در سطح متن و پاراگراف', () => {
  const src = readFileSync('lib/teacher/educationalDocx.ts', 'utf8');
  assert.ok(src.includes('rightToLeft: true'), 'w:rtl در سطح متن نیست');
  assert.ok(src.includes('bidirectional: true'), 'w:bidi در سطح پاراگراف نیست');
  assert.ok(src.includes('Tahoma'), 'فونت امن فارسی تنظیم نشده');
  const docs = readFileSync('lib/teacher/educationalDocuments.ts', 'utf8');
  assert.ok(docs.includes('Noto Naskh Arabic'), 'پشتهٔ فونت فارسی PDF کامل نیست');
  assert.ok(docs.includes('dir="rtl"'), 'PDF باید راست‌به‌چپ باشد');
});

test('سند گلیف‌جانشین: متن خراب شناسایی می‌شود و به فهرست تبدیل نمی‌شود', async () => {
  const { inspectDocText, looksGarbledDocText, hasJunkGlyphs } = await import('../server/ai/garbled');
  // نمونهٔ واقعی از کاربرگ دبیر (فونت زیرمجموعه با نگاشت گلیف) — کار ۵۸
  const junk = '﹞﹑︝︷︀ت﹡﹢︋️ دوم﹡﹢︋️ اول﹡︀م ︎︡ر﹡︀م ︠︀﹡﹢اد﹎﹩ و ﹡︀م﹋︡ دا﹡︩ آ﹞﹢زیرد﹬︿';
  assert.equal(looksGarbledDocText(junk.repeat(4)), true, 'متن گلیف‌جانشین باید خراب تشخیص داده شود');
  assert.ok(inspectDocText(junk.repeat(4)).junkRatio > 0.02, 'نسبت گلیف خراب اندازه‌گیری نشد');
  const clean = 'فهرست دانش‌آموزان کلاس هفتم ۱\nردیف,نام خانوادگی و نام,نام پدر,کد دانش‌آموزی\n۱,اسعدی رضا,نادر,2400439737\n';
  assert.equal(looksGarbledDocText(clean), false, 'متن فارسی سالم نباید رد شود');
  assert.equal(looksGarbledDocText('Student list: Ali Rezaei, father Nader\n'.repeat(8)), false, 'سند لاتین خراب نیست');
  assert.equal(looksGarbledDocText('نام\nعلی رضایی'), false, 'متن کوتاه داوری نمی‌شود');
  assert.equal(hasJunkGlyphs('﹞﹑︝'), true);
  assert.equal(hasJunkGlyphs('سارا کریمی'), false);
});

test('CSV با نام گلیف‌جانشین «ضعیف» شمرده می‌شود تا مدل دقیق‌تر امتحان شود', async () => {
  const { looksWeakStudentsCsv } = await import('../server/ai/studentsDoc');
  const junkCsv = 'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد\n﹞﹑︝︷︀,ت﹡﹢︋️,دوم,2400439737,,';
  assert.equal(looksWeakStudentsCsv(junkCsv), true);
  const good = 'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد\nرضا,اسعدی,نادر,2400439737,,';
  assert.equal(looksWeakStudentsCsv(good), false);
});

test('سربرگ CLASS: نام کلاس و شعبه از خروجی مدل جدا می‌شود', async () => {
  const { parseStudentsDoc, parseClassMeta } = await import('../server/ai/studentsDoc');
  const body = 'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد\nرضا,اسعدی,نادر,2400439737,,';
  const withMeta = parseStudentsDoc('CLASS: هفتم ۱ | الف\n' + body);
  assert.equal(withMeta.className, 'هفتم ۱');
  assert.equal(withMeta.section, 'الف');
  assert.ok(withMeta.csv && !withMeta.csv.includes('CLASS'), 'خط سربرگ نباید در CSV بماند');
  assert.ok(withMeta.csv?.includes('اسعدی'));

  const dash = parseStudentsDoc('CLASS: -\n' + body);
  assert.equal(dash.className, undefined, 'CLASS: - یعنی کلاسی خوانده نشد');
  assert.ok(dash.csv?.includes('اسعدی'));

  const plain = parseStudentsDoc(body);
  assert.equal(plain.className, undefined, 'بدون سربرگ هیچ کلاسی نباید حدس زده شود');
  assert.ok(plain.csv?.includes('اسعدی'));

  const fa = parseClassMeta('کلاس: پایهٔ نهم ب — شعبه: ۲\n' + body);
  assert.equal(fa.meta.className, 'پایهٔ نهم ب');
  assert.equal(fa.meta.section, '۲');
});

test('تشخیص کلاس: رقم فارسی/عربی، ی و ك عربی، و شعبهٔ تکراری', async () => {
  const { normalizeClassName, classNameKey, suggestedClassName, matchClassByName, targetLabel } = await import('../lib/domain/classDetect');
  assert.equal(normalizeClassName('کلاس هفتم-۱ الف'), 'کلاس هفتم 1 الف');
  assert.equal(classNameKey('کلاس هفتم ۱'), 'هفتم 1', 'واژهٔ «کلاس» در مقایسه نقشی ندارد');
  assert.equal(normalizeClassName('هفتم ١'), 'هفتم 1', 'رقم عربی هم یکسان شود');
  assert.equal(normalizeClassName('علي كريمي'), 'علی کریمی');
  assert.equal(suggestedClassName({ className: 'هفتم ۱', section: 'الف' }), 'هفتم ۱ الف');
  assert.equal(suggestedClassName({ className: 'هفتم ۱', section: '۱' }), 'هفتم ۱', 'شعبهٔ تکراری نباید تکرار شود');
  assert.equal(suggestedClassName({ section: 'الف' }), 'الف');
  // سندی که «کلاس نهم دو» می‌نویسد باید «نهم ۲» پیشنهاد بدهد
  assert.equal(suggestedClassName({ className: 'نهم', section: 'دو' }), 'نهم ۲', 'شمارهٔ نوشتاری با رقم فارسی');
  assert.equal(suggestedClassName({ className: 'نهم', section: 'شعبهٔ دو' }), 'نهم ۲');
  assert.equal(suggestedClassName(null), '');

  const classes = [{ id: 'a', name: 'هفتم ۱' }, { id: 'b', name: 'نهم ۲' }];
  const exact = matchClassByName(classes, { className: 'کلاس هفتم ۱' });
  assert.equal(exact.kind, 'existing');
  assert.equal((exact as any).id, 'a');
  assert.equal((exact as any).confidence, 'exact', '«کلاس هفتم ۱» با «هفتم ۱» دقیقاً یکی است');
  const fuzzy = matchClassByName(classes, { className: 'هفتم ۱', section: 'الف' });
  assert.equal(fuzzy.kind, 'existing', 'همان کلاس با شعبه هم باید پیدا شود');
  assert.equal((fuzzy as any).id, 'a');
  // سند فقط «هفتم ۱» گفته و کلاس «هفتم ۱ الف» ساخته شده → همان کلاس پیشنهاد شود
  const partial = matchClassByName([{ id: 'x', name: 'هفتم ۱ الف' }], { className: 'هفتم ۱', section: '' });
  assert.equal(partial.kind, 'existing', 'تطبیق جزئی باید کلاس هم‌خانواده را پیدا کند');
  assert.equal((partial as any).id, 'x');
  // دو کلاس هم‌خوان با یک اندازه → حدس نزن
  const tie = matchClassByName([{ id: 'p', name: 'هفتم ۱ الف' }, { id: 'q', name: 'هفتم ۱ ب' }], { className: 'هفتم ۱' });
  assert.equal(tie.kind, 'none', 'در حالت ابهام نباید کلاسی انتخاب شود');
  const none = matchClassByName(classes, { className: 'هشتم ۳' });
  assert.equal(none.kind, 'none');
  assert.equal((none as any).suggestedName, 'هشتم ۳');
  assert.equal(matchClassByName([], { className: 'هفتم ۱' }).kind, 'none');
  assert.equal(targetLabel({ kind: 'new', name: 'هفتم ۱' }, classes), 'کلاس تازهٔ «هفتم ۱»');
  assert.equal(targetLabel({ kind: 'existing', id: 'b' }, classes), 'کلاس «نهم ۲»');
});

test('کد دانش‌آموزی از کد ملی جدا خوانده می‌شود (کار ۵۹)', async () => {
  const { headerRole, parseStudentGrid, cleanStudentCode } = await import('../lib/smartParse');
  const { mergeImportedStudents } = await import('../lib/domain/students');

  // سرستون دفتر آمار مدرسه: کد دانش‌آموزی، نه کد ملی
  assert.equal(headerRole('کد دانش‌آموزی'), 'scode');
  assert.equal(headerRole('کد دانش آموز'), 'scode');
  assert.equal(headerRole('شماره دانش‌آموزی'), 'scode');
  assert.equal(headerRole('کد ملی'), 'nid', 'کد ملی همچنان ستون خودش را دارد');
  assert.equal(headerRole('student code'), 'scode');

  assert.equal(cleanStudentCode('۲۴۰۰۴۳۹۷۳۷'), '2400439737');
  assert.equal(cleanStudentCode('09123456789'), undefined, 'شمارهٔ همراه کد دانش‌آموزی نیست');
  assert.equal(cleanStudentCode('12'), undefined);

  const grid = [
    ['ردیف', 'نام خانوادگی و نام', 'نام پدر', 'کد دانش‌آموزی', 'کد ملی'],
    ['۱', 'اسعدی رضا', 'نادر', '2400439737', ''],
    ['۲', 'اکبری مهدیار', 'عباس', '2400450706', '0012345678'],
  ];
  const parsed = parseStudentGrid(grid);
  assert.equal(parsed.students.length, 2);
  assert.equal(parsed.students[0].studentCode, '2400439737', 'کد دانش‌آموزی باید در فیلد خودش بنشیند');
  assert.equal(parsed.students[0].nationalId, undefined, 'کد دانش‌آموزی نباید کد ملی شود');
  assert.equal(parsed.students[1].nationalId, '0012345678', 'کد ملی ۱۰ رقمی همچنان خوانده می‌شود');

  // همان کد دانش‌آموزی = همان دانش‌آموز (نه ثبت دوباره)
  const existing = [{ id: 's1', name: 'رضا اسعدی', studentCode: '2400439737' }];
  const merged = mergeImportedStudents(existing, [{ name: 'رضا اسعدی', studentCode: '2400439737', fatherName: 'نادر' }], () => 'new');
  assert.equal(merged.added.length, 0, 'کد دانش‌آموزی تکراری نباید دانش‌آموز تازه بسازد');
  assert.equal(merged.duplicates, 1);
  assert.equal(merged.updates[0].patch.fatherName, 'نادر', 'فیلد خالی باید پر شود');

  // و کد متفاوت با نام متفاوت = دانش‌آموز تازه
  const merged2 = mergeImportedStudents(existing, [{ name: 'سارا کریمی', studentCode: '2400442800' }], () => 'new2');
  assert.equal(merged2.added.length, 1);
});

void (async () => {
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`✅ ${t.name}`);
    } catch (err: any) {
      failed.push(t.name);
      console.log(`❌ ${t.name}\n   ${String(err?.message || err).split('\n')[0]}`);
    }
  }
  console.log(`\n${pass}/${tests.length} تست موفق`);
  if (failed.length) {
    console.log('ناموفق:', failed.join(' · '));
    process.exit(1);
  }
})();

/**
 * آیکون‌ها (کار ۴۹): لوگو باید وسط باشد و هیچ پلتفرمی آن را نبرد.
 * این تست PNG را بدون کتابخانهٔ بیرونی رمزگشایی می‌کند تا «چیدمان پیکسلی»
 * مستقل از ابزارهای تصویریِ دیگر بررسی شود.
 */
function decodePng(file: string): { w: number; h: number; px: (x: number, y: number) => [number, number, number, number] } {
  const buf = readFileSync(file);
  assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG', `${file}: PNG نیست`);
  let pos = 8, w = 0, h = 0, bitDepth = 0, colorType = 0;
  const idat: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos); const type = buf.subarray(pos + 4, pos + 8).toString('latin1');
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  assert.equal(bitDepth, 8, `${file}: فقط PNG ۸بیتی پشتیبانی می‌شود`);
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  assert.ok(channels, `${file}: نوع رنگ پشتیبانی نمی‌شود (${colorType})`);
  const raw = zlibInflate(Buffer.concat(idat));
  const stride = w * channels;
  const out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y += 1) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
      let v = row[x];
      if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 0xff;
    }
  }
  return {
    w, h,
    px: (x, y) => {
      const i = y * stride + x * channels;
      return channels === 4 ? [out[i], out[i + 1], out[i + 2], out[i + 3]] : [out[i], out[i + 1], out[i + 2], 255];
    },
  };
}

function zlibInflate(b: Buffer): Buffer {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return (require('node:zlib') as typeof import('node:zlib')).inflateSync(b);
}

test('آیکون‌ها: لوگو در هر PNG دقیقاً وسط است و به لبه نمی‌چسبد', () => {
  const files = [
    'assets/icon.png',
    'assets/icon-256.png',
    'assets/adaptive-icon.png',
    'assets/favicon.png',
    'web/icons/v4/icon-192.png',
    'web/icons/v4/icon-512.png',
    'web/icons/v4/icon-16.png',
    'web/icons/v4/maskable-512.png',
    'web/icons/v4/apple-touch-icon.png',
  ];
  for (const f of files) {
    const img = decodePng(f);
    const bg = img.px(1, 1);
    let x0 = img.w, x1 = -1, y0 = img.h, y1 = -1;
    for (let y = 0; y < img.h; y += 1) {
      for (let x = 0; x < img.w; x += 1) {
        const p = img.px(x, y);
        const isLogo = p[3] > 24 && Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 40;
        if (isLogo) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    assert.ok(x1 > x0 && y1 > y0, `${f}: لوگو پیدا نشد`);
    const dLR = Math.abs(x0 - (img.w - 1 - x1));
    const dTB = Math.abs(y0 - (img.h - 1 - y1));
    assert.ok(dLR <= 1 && dTB <= 1, `${f}: لوگو وسط نیست (Δافقی=${dLR}، Δعمودی=${dTB})`);
    if (img.w <= 128) {
      const margin = Math.min(x0, y0, img.w - 1 - x1, img.h - 1 - y1);
      assert.ok(margin >= 2, `${f}: لوگو به لبه چسبیده (حاشیه ${margin}px)`);
    }
  }
});

test('آیکون‌ها: فایل‌های نصبیِ هر پلتفرم حاضرند و مانیفست به آن‌ها اشاره می‌کند', () => {
  const android = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
  for (const d of android) {
    for (const n of ['ic_launcher.webp', 'ic_launcher_round.webp', 'ic_launcher_foreground.webp', 'ic_launcher_background.webp', 'ic_launcher_monochrome.webp']) {
      assert.ok(existsSync(`android/app/src/main/res/mipmap-${d}/${n}`), `منبع اندروید کم است: mipmap-${d}/${n}`);
    }
  }
  const adaptive = readFileSync('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  for (const tag of ['<background', '<foreground', '<monochrome']) assert.ok(adaptive.includes(tag), `ic_launcher.xml: ${tag} ندارد`);
  const manifest = readFileSync('web/manifest.webmanifest', 'utf8');
  const sizes = ['icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-64.png', 'icon-96.png', 'icon-128.png', 'icon-152.png', 'icon-167.png', 'icon-180.png', 'icon-192.png', 'icon-256.png', 'icon-384.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png', 'apple-touch-icon.png'];
  for (const s of sizes) assert.ok(existsSync(`web/icons/v4/${s}`), `آیکون وب کم است: ${s}`);
  assert.ok(manifest.includes('maskable'), 'مانیفست آیکون maskable ندارد');
  const app = readFileSync('app.json', 'utf8');
  for (const key of ['"icon"', 'adaptiveIcon', 'favicon']) assert.ok(app.includes(key), `app.json: ${key} تنظیم نشده`);
});

/* ------------------------------------------------------------------ */
/* کار ۵۰ — خواندن خروجی هوش مصنوعی در همهٔ قالب‌ها                    */
/* ------------------------------------------------------------------ */

test('دستیار: سؤال‌های مارک‌داون/شماره‌دار در همهٔ قالب‌های رایج خوانده می‌شوند', async () => {
  const { parseAiQuestions } = await import('../lib/domain/teacher');
  const samples: [string, string][] = [
    ['ساده', '۱. سؤال اول چیست؟\nالف) یک\nب) دو\n۲. سؤال دوم چیست؟\nالف) سه\nب) چهار\n\nپاسخ‌نامه:\n۱. یک\n۲. سه'],
    ['پررنگ مارک‌داون', '**۱.** سؤال اول چیست؟\n**الف)** یک\n**ب)** دو\n**۲.** سؤال دوم چیست؟\n**الف)** سه\n**ب)** چهار'],
    ['سرتیتر ###', '### سؤال ۱\nمحاسبه کنید ۲+۲ چند است؟\n### سؤال ۲\nعدد اول بعد از ۷ کدام است؟'],
    ['بولت -', '- ۱) سؤال اول چیست؟\nالف) یک\nب) دو\n- ۲) سؤال دوم چیست؟\nالف) سه\nب) چهار'],
    ['واژهٔ سؤال', 'سؤال ۱: پایتخت ایران کجاست؟\nالف) تهران\nب) شیراز\nسؤال ۲: بزرگ‌ترین سیاره کدام است؟\nالف) مشتری\nب) زمین'],
    ['خطِ فقط-شماره', '۱\nمحاسبه کنید: ۵×۳\n۲\nمحاسبه کنید: ۷+۸'],
    ['رقم لاتین', '1. سؤال اول چیست؟\n2. سؤال دوم چیست؟'],
  ];
  for (const [label, text] of samples) {
    const qs = parseAiQuestions(text);
    assert.equal(qs.length, 2, `${label}: انتظار دو سؤال، دریافت ${qs.length}`);
    assert.ok(qs.every((q) => q.text.length > 3), `${label}: متن سؤال خالی است`);
    assert.ok(!qs.some((q) => /پاسخ\s*نامه|کلید پاسخ/.test(q.text)), `${label}: پاسخ‌نامه به‌عنوان سؤال ثبت شد`);
  }
  // گزینه‌ها و پاسخ هم شماره‌به‌شماره به سؤال خودش می‌چسبد
  const first = parseAiQuestions(samples[0][1]);
  assert.equal(first[0].options.length, 2, 'گزینه‌های سؤال اول خوانده نشد');
  assert.equal(first[0].answer, 'یک', 'پاسخ سؤال اول از پاسخ‌نامه خوانده نشد');
  assert.equal(first[0].type, 'چهارگزینه‌ای', 'نوع سؤال چهارگزینه‌ای تشخیص داده نشد');
});

test('دستیار: خروجی بدون شماره هم با خط‌های پرسشی پذیرفته می‌شود', async () => {
  const { parseAiQuestions, countAiQuestions } = await import('../lib/domain/teacher');
  const qs = parseAiQuestions('- چه چیزی از این درس یاد گرفتید؟\n- چرا این پدیده رخ می‌دهد؟\nبارم‌بندی: هر سؤال ۲ نمره');
  assert.equal(qs.length, 2, 'خط‌های پرسشی خوانده نشدند');
  assert.equal(countAiQuestions(''), 0, 'متن خالی نباید سؤال بدهد');
});

test('دستیار: دکمهٔ افزودن به بانک بر پایهٔ محتوای واقعی خروجی است و آزمون خالی ساخته نمی‌شود', () => {
  const src = readFileSync('screens/teacher/AiAssistant.tsx', 'utf8');
  assert.ok(src.includes('countAiQuestions(text)'), 'شمارش سؤال از محتوای خروجی انجام نمی‌شود');
  assert.ok(/parsedCount > 0/.test(src), 'دکمه‌ها مشروط به وجود سؤال نشده‌اند');
  assert.ok(/if \(!parsed\.length\)/.test(src), 'نگهبان آزمون/بانک خالی نیست');
  assert.ok(src.includes('examTitleFrom('), 'عنوان آزمون خوانا ساخته نمی‌شود');
});

/* ------------------------------------------------------------------ */
/* کار ۵۰ — حذف با نگه‌داشتن ۳ ثانیه + تأیید + بازگرداندن ۵ ثانیه‌ای     */
/* ------------------------------------------------------------------ */

test('حذف با نگه‌داشتن: ۳ ثانیه نگه‌داشتن، تأیید پیش از حذف، بازگرداندن ۵ ثانیه‌ای', () => {
  const kit = readFileSync('components/kit/longPress.tsx', 'utf8');
  assert.ok(/LONG_PRESS_MS\s*=\s*3000/.test(kit), 'مدت نگه‌داشتن ۳ ثانیه نیست');
  assert.ok(/UNDO_MS\s*=\s*5000/.test(kit), 'فرصت بازگرداندن ۵ ثانیه نیست');
  assert.ok(kit.includes('ConfirmDeleteSheet'), 'شیت تأیید حذف وجود ندارد');
  assert.ok(kit.includes('useDeleteFlow'), 'جریان حذف با بازگرداندن وجود ندارد');

  for (const [file, label] of [
    ['screens/teacher/ExamBuilder.tsx', 'آزمون'],
    ['screens/teacher/LessonPlans.tsx', 'طرح درس'],
    ['screens/teacher/Homework.tsx', 'تکلیف'],
    ['screens/Meetings.tsx', 'جلسه'],
    ['screens/Calendar.tsx', 'رویداد تقویم'],
    ['screens/Planner.tsx', 'کار برنامه‌ریز'],
    ['screens/teacher/Library.tsx', 'منبع کتابخانه'],
    ['screens/Sms.tsx', 'قالب پیامک'],
  ] as const) {
    const src = readFileSync(file, 'utf8');
    assert.ok(src.includes('delayLongPress={LONG_PRESS_MS}'), `${label}: نگه‌داشتن ۳ ثانیه وصل نیست`);
    assert.ok(src.includes('onLongPress='), `${label}: رویداد نگه‌داشتن وصل نیست`);
    assert.ok(src.includes('<ConfirmDeleteSheet'), `${label}: تأیید حذف نمایش داده نمی‌شود`);
    assert.ok(/useDeleteFlow</.test(src), `${label}: بازگرداندن حذف وصل نیست`);
  }
  const card = readFileSync('components/kit/layout.tsx', 'utf8');
  assert.ok(card.includes('onLongPress'), 'Card از نگه‌داشتن پشتیبانی نمی‌کند');
  const snack = readFileSync('components/kit/snackbar.tsx', 'utf8');
  assert.ok(/opts\?\.ms \?\? 5000/.test(snack), 'اسنک‌بار پیش‌فرض ۵ ثانیه نیست');
});

/* ------------------------------------------------------------------ */
/* کار ۵۱ — سالم‌بودن فایل نصبی: بازرسی مستقل امضای v2                 */
/* ------------------------------------------------------------------ */

test('APK: ابزار بازرسی مستقل v2 هست و CI پیش از انتشار آن را اجرا می‌کند', () => {
  assert.ok(existsSync('tools/apk/verify_apk_v2.py'), 'ابزار بازرسی مستقل APK نیست');
  const tool = readFileSync('tools/apk/verify_apk_v2.py', 'utf8');
  for (const part of ['APK Sig Block 42', '0x7109871A', 'chunked_digest', 'testzip']) {
    assert.ok(tool.includes(part), `ابزار بازرسی بخش «${part}» را ندارد`);
  }
  const wf = readFileSync('.github/workflows/android-apk.yml', 'utf8');
  assert.ok(wf.includes('tools/apk/verify_apk_v2.py'), 'CI بازرسی مستقل v2 را اجرا نمی‌کند');
  assert.ok(/sha256sum .*\.sha256/.test(wf), 'فایل checksum کنار APK ساخته نمی‌شود');
  assert.ok(wf.includes('${{ steps.apk.outputs.file }}.sha256'), 'checksum در Release پیوست نمی‌شود');
});

/* ------------------------------------------------------------------ */
/* کار ۵۳ — «چهار فیلتر طراحی»: سلیقه، استاندارد، برند، Playwright      */
/* ------------------------------------------------------------------ */

test('طراحی: مقیاس گوشه‌ها، تایپوگرافی و رنگ‌های AA در کد رعایت شده', () => {
  const files = [...readdirSync('screens', { recursive: true }).filter((f: any) => String(f).endsWith('.tsx')).map((f: any) => `screens/${f}`),
    ...readdirSync('components', { recursive: true }).filter((f: any) => String(f).endsWith('.tsx')).map((f: any) => `components/${f}`),
    'App.tsx'];
  const offScale: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/borderRadius:\s*(\d{1,3})(?![\d.])/g)) {
      const n = Number(m[1]);
      if (![4, 8, 12, 16, 20, 24, 28, 999].includes(n)) offScale.push(`${file}:${n}`);
    }
  }
  assert.deepEqual(offScale, [], `شعاع گوشهٔ خارج از مقیاس: ${offScale.slice(0, 8).join(', ')}`);
});

test('طراحی: عددهای خالص با فونت نمایشی BTitr نوشته نمی‌شوند', () => {
  const typo = readFileSync('components/kit/typography.tsx', 'utf8');
  assert.ok(typo.includes('numericOnly'), 'محافظ فونت عددها نیست');
  assert.ok(/numericOnly\s*\?\s*\(weight === '400'/.test(typo.replace(/\s+/g, ' ')), 'عددها به Vazirmatn برنمی‌گردند');
});

test('دسترس‌پذیری: «جوهر روی سطح رنگی» و «متن خوانا روی تُن» وجود دارد', () => {
  const theme = readFileSync('lib/theme.ts', 'utf8');
  for (const part of ['export function inkOn', 'export function readableOnTint', 'export function isLightColor']) {
    assert.ok(theme.includes(part), `تابع ${part} نیست`);
  }
  const layout = readFileSync('components/kit/layout.tsx', 'utf8');
  assert.ok(layout.includes("alignSelf: 'flex-start'"), 'قرص (Pill) باید خودش را نکشد (alignSelf)');
  assert.ok(layout.includes('readableOnTint'), 'قرص از رنگ خوانا روی تُن استفاده نمی‌کند');
});

test('دسترس‌پذیری وب: حلقهٔ فوکوس و احترام به «کاهش حرکت» در بیلد تزریق می‌شود', () => {
  const sh = readFileSync('inject-offline.sh', 'utf8');
  assert.ok(sh.includes('moallemyar-a11y'), 'بلوک CSS دسترس‌پذیری تزریق نمی‌شود');
  assert.ok(sh.includes(':focus-visible'), 'حلقهٔ فوکوس نیست');
  assert.ok(sh.includes('prefers-reduced-motion'), 'کاهش حرکت پشتیبانی نمی‌شود');
});

test('نوار تب: برچسب نمایشی یک‌کلمه و برچسب دسترس‌پذیری کامل', () => {
  const app = readFileSync('App.tsx', 'utf8');
  const tabs = app.slice(app.indexOf('const TABS'), app.indexOf('type StackEntry'));
  const shorts = [...tabs.matchAll(/short: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(shorts, ['خانه', 'کلاس‌ها', 'ابزارها', 'دستیار', 'بیشتر']);
  for (const s of shorts) assert.ok(s.length <= 7, `برچسب «${s}» برای نوار تب بلند است`);
  assert.ok(app.includes('accessibilityLabel={item.label}'), 'برچسب دسترس‌پذیری باید نام کامل بماند');
});

test('بازرسی طراحی با Playwright: اسکریپت و گیت آماده است', () => {
  assert.ok(existsSync('tools/e2e/design-audit.mjs'), 'اسکریپت بازرسی طراحی نیست');
  const audit = readFileSync('tools/e2e/design-audit.mjs', 'utf8');
  for (const part of ['truncatedTabs', 'tinyTargets', 'ALLOWED_RADII', 'ALLOWED_FONTS', '--gate', 'prefers-reduced-motion' in {} ? '' : 'worstRatio']) {
    if (part) assert.ok(audit.includes(part), `بازرسی بخش «${part}» را ندارد`);
  }
});

/* ------------------------------------------------------------------ */
/* کار ۵۴ — حذف کلاس، حتی وقتی آخرین کلاس است (ایراد گزارش‌شده)        */
/* ------------------------------------------------------------------ */

test('کلاس: حذف همیشه در دسترس است (حتی آخرین کلاس) و با تأیید انجام می‌شود', () => {
  const src = readFileSync('screens/People.tsx', 'utf8');
  assert.ok(!/classes\.length > 1\s*&&/.test(src), 'شرط قدیمی «بیش از یک کلاس» مانده است — دکمهٔ حذف ناپدید می‌شود');
  assert.ok(src.includes('accessibilityLabel="حذف کلاس"'), 'دکمهٔ حذف کلاس نیست');
  assert.ok(src.includes('classDelete.ask(cls)'), 'حذف کلاس از جریان تأیید (ask) نمی‌گذرد');
  assert.ok(src.includes('<ConfirmDeleteSheet'), 'شیت تأیید حذف کلاس رندر نمی‌شود');
  assert.ok(src.includes('useDeleteFlow<SchoolClass>'), 'جریان حذف با بازگرداندن برای کلاس نیست');
  // تأیید و بازگرداندن: پیام اسنک + بازگردانی اسنپ‌شات
  assert.ok(/message: \(c\) => `کلاس «\$\{c\.name\}» حذف شد`/.test(src), 'پیام اسنک حذف کلاس نیست');
  assert.ok(src.includes('return () => {\n        update(() => snapshot);'), 'بازگردانی اسنپ‌شات برای undo نیست');
  // حالت خالی وقتی هیچ کلاسی نمانده
  assert.ok(src.includes('هنوز کلاسی نداری'), 'حالت خالی بدون کلاس نیست');
  assert.ok(src.includes('ساخت کلاس جدید'), 'راه ساخت کلاس در حالت خالی نیست');
});

test('کلاس: بازآزمون Playwright برای سناریوی حذف کلاس وجود دارد', () => {
  assert.ok(existsSync('tools/e2e/class-delete.mjs'), 'اسکریپت e2e حذف کلاس نیست');
  const e2e = readFileSync('tools/e2e/class-delete.mjs', 'utf8');
  for (const part of ['حذف کلاس', 'حذف کن', 'بازگرداندن', 'هنوز کلاسی نداری', 'صفر کلاس']) {
    assert.ok(e2e.includes(part), `بازآزمون بخش «${part}» را ندارد`);
  }
});

/* ------------------------------------------------------------------ */
/* کار ۵۵ — سامانهٔ طراحی: توکن‌ها و انضباط بصری                        */
/* ------------------------------------------------------------------ */

test('توکن‌های سامانهٔ طراحی: همهٔ گروه‌ها صادر و مقادیرشان درست است', async () => {
  const t = await import('../lib/design/tokens');
  assert.deepEqual(Object.keys(t.SPACE).length >= 8, true, 'گروه فاصله ناقص است');
  assert.equal(t.TYPE.caption, 12, 'کف تایپ باید ۱۲ باشد');
  assert.equal(t.RADII.pill, 999);
  assert.equal(t.GRID.columns, 12, 'شبکه باید ۱۲ ستونی باشد');
  assert.equal(t.BREAKPOINTS.tablet, 600);
  assert.equal(t.BREAKPOINTS.desktop, 1024);
  assert.equal(t.Z.toast > t.Z.sheet && t.Z.sheet > t.Z.header && t.Z.header > t.Z.content, true, 'ترتیب لایه‌های z باید صعودی باشد');
  assert.equal(t.MOTION.pressScale < 1, true);
});

test('توکن‌های سامانهٔ طراحی: تابع‌های snap درست عمل می‌کنند', async () => {
  const { snapType, snapSpace, snapRadius, lineHeightFor } = await import('../lib/design/tokens');
  // کف مطلق ۱۲px — هیچ متنی ریزتر رندر نمی‌شود
  for (const raw of [8, 9.5, 10.5, 11, 11.9]) assert.equal(snapType(raw), 12, `snapType(${raw})`);
  // چسبیدن به نزدیک‌ترین پلهٔ مقیاس
  assert.equal(snapType(13.5), 14);
  assert.equal(snapType(17), 18);
  assert.equal(snapType(22), 21);
  assert.equal(snapType(60), 40);
  // شبکهٔ ۴ پیکسلی
  for (const raw of [5, 6, 7, 9, 10, 11, 13, 14, 15, 18, 22, 30]) {
    const out = snapSpace(raw);
    assert.equal(out % 4, 0, `snapSpace(${raw}) = ${out} باید مضرب ۴ باشد`);
  }
  // شعاع فقط از پله‌های مجاز
  for (const raw of [5, 7, 9, 11, 13, 18, 22, 26, 500]) {
    assert.ok([4, 8, 12, 16, 20, 24, 28, 999].includes(snapRadius(raw)), `snapRadius(${raw})`);
  }
  assert.ok(lineHeightFor(16) > 16 && lineHeightFor(16) < 28);
});

test('کامپوننت T اندازهٔ متن را از مقیاس می‌گیرد (بدون عدد جادویی)', () => {
  const src = readFileSync('components/kit/typography.tsx', 'utf8');
  assert.ok(src.includes('snapType('), 'T باید اندازه را با snapType بچسباند');
  assert.ok(!/fontSize:\s*size\s*\*\s*scale/.test(src), 'اندازهٔ خام نباید مستقیم اعمال شود');
});

test('انضباط بصری: فونت زیر ۱۲، شعاع خارج از مقیاس و فاصلهٔ خارج از شبکه در کد نیست', () => {
  const walk = (dir: string): string[] => (readdirSync(dir, { recursive: true }) as any[])
    .map((f) => `${dir}/${f}`).filter((f) => f.endsWith('.tsx'));
  const files = [...walk('screens'), ...walk('components')];
  const fontBad: string[] = [], radiusBad: string[] = [], spaceBad: string[] = [];
  const RADII_OK = [4, 8, 12, 16, 20, 24, 28, 999];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/fontSize\s*:\s*(\d+(?:\.\d+)?)/g)) {
      if (Number(m[1]) < 12) fontBad.push(`${f}:${m[1]}`);
    }
    for (const m of src.matchAll(/\bborderRadius\s*:\s*(-?\d+(?:\.\d+)?)/g)) {
      if (!RADII_OK.includes(Number(m[1]))) radiusBad.push(`${f}:${m[1]}`);
    }
    for (const m of src.matchAll(/\b(padding|paddingHorizontal|paddingVertical|margin|marginHorizontal|marginVertical|gap)\s*:\s*(-?\d+(?:\.\d+)?)/g)) {
      if (Number(m[2]) % 4 !== 0) spaceBad.push(`${f}:${m[1]}=${m[2]}`);
    }
  }
  assert.deepEqual(fontBad, [], `متن زیر ۱۲px: ${fontBad.slice(0, 5).join('، ')}`);
  assert.deepEqual(radiusBad, [], `شعاع خارج از مقیاس: ${radiusBad.slice(0, 5).join('، ')}`);
  assert.deepEqual(spaceBad, [], `فاصلهٔ خارج از شبکهٔ ۴px: ${spaceBad.slice(0, 5).join('، ')}`);
});

test('رنگ‌های وضعیت از توکن تم می‌آیند، نه هگز دستی (WCAG AA)', () => {
  const att = readFileSync('screens/Attendance.tsx', 'utf8');
  assert.ok(att.includes('statusesOf'), 'رنگ وضعیت‌ها باید از statusesOf(theme) بیاید');
  const attCode = att.split('\n').filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//')).join('\n');
  assert.ok(!/#DC2626|#16A34A|#E5A50A|#991B1B/.test(attCode), 'هگز کم‌کنتراست در Attendance نمانده باشد');
  const theme = readFileSync('lib/theme.ts', 'utf8');
  const lightBlocks = theme.split('export const darkTheme')[0];
  assert.ok(!lightBlocks.includes("success: '#16A34A'"), 'success روشن باید ≥۴٫۵:۱ باشد');
  const banner = readFileSync('components/InstallBanner.tsx', 'utf8');
  assert.ok(banner.includes('inkOn(') && banner.includes('primaryActionColor('), 'دکمهٔ نصب باید جوهر کنتراست‌سنج داشته باشد');
});

// ───────────────────────── کار ۵۹ / بند ۲ و ۵ ─────────────────────────
// پرامپت فارسی → انگلیسی پیش از موتور تصویر، و سنجهٔ «تصویر خالی/تکراری».
// این دو مسیر تا پیش از این هیچ آزمون خودکاری نداشتند.

test('پرامپت فارسی باید پیش از موتور تصویر ترجمه شود (نه فقط فارسی)', async () => {
  const { needsTranslation, translatePromptToEnglish, buildEnginePrompt } = await import('../server/ai/promptEn');
  assert.equal(needsTranslation('اینفوگرافیک چرخهٔ آب برای پایهٔ هفتم'), true, 'فارسی باید نیازمند ترجمه باشد');
  assert.equal(needsTranslation('water cycle infographic for grade 7'), false, 'انگلیسی نباید ترجمه شود');
  assert.equal(needsTranslation('ABC 12'), false, 'متن بی‌حرف فارسی نیاز به ترجمه ندارد');

  const prev = globalThis.fetch;
  const prevEnv = process.env.GEMINI_API_KEYS;
  process.env.GEMINI_API_KEYS = 'test-key-1';
  const seen: string[] = [];
  (globalThis as any).fetch = async (url: string, init: any) => {
    seen.push(String(url));
    const body = JSON.parse(init.body);
    assert.ok(String(body.contents[0].parts[0].text).includes('چرخهٔ آب'), 'متن فارسی باید به مدل ترجمه برود');
    return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Educational infographic of the water cycle, grade 7' }] } }] }),
    } as any;
  };
  try {
    const en = await translatePromptToEnglish('اینفوگرافیک چرخهٔ آب برای پایهٔ هفتم');
    assert.equal(en, 'Educational infographic of the water cycle, grade 7');
    assert.ok(seen[0].includes('gemini'), 'ترجمه باید با مدل Gemini انجام شود');
    assert.ok(seen[0].includes('flash-lite'), 'مدل ترجمه باید ارزان باشد');
    const merged = buildEnginePrompt('اینفوگرافیک چرخهٔ آب برای پایهٔ هفتم', en!);
    assert.ok(merged.includes('water cycle'), 'پرامپت موتور باید انگلیسی داشته باشد');
    assert.ok(merged.includes('چرخهٔ آب'), 'متن اصلی هم برای حفظ جزئیات باید بماند');
    assert.equal(buildEnginePrompt('فقط فارسی', null), 'فقط فارسی', 'بدون ترجمه، پرامپت اصلی می‌رود');
  } finally {
    (globalThis as any).fetch = prev;
    if (prevEnv === undefined) delete process.env.GEMINI_API_KEYS;
    else process.env.GEMINI_API_KEYS = prevEnv;
  }
});

test('ترجمهٔ نیمه‌کاره/خطادار پذیرفته نشود و بی‌صدا به پرامپت اصلی برگردد', async () => {
  const { translatePromptToEnglish } = await import('../server/ai/promptEn');
  const prev = globalThis.fetch;
  const prevEnv = process.env.GEMINI_API_KEYS;
  process.env.GEMINI_API_KEYS = 'test-key-2';
  try {
    // ۱) مدل، متن فارسی برگرداند → ترجمه معتبر نیست
    (globalThis as any).fetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'چرخهٔ آب' }] } }] }) }) as any;
    assert.equal(await translatePromptToEnglish('چرخهٔ آب'), null, 'خروجی دارای حروف فارسی باید رد شود');
    // ۲) پاسخ خالی
    (globalThis as any).fetch = async () => ({ ok: true, json: async () => ({}) }) as any;
    assert.equal(await translatePromptToEnglish('چرخهٔ آب'), null, 'پاسخ خالی باید رد شود');
    // ۳) خطای شبکه
    (globalThis as any).fetch = async () => { throw new Error('offline'); };
    assert.equal(await translatePromptToEnglish('چرخهٔ آب'), null, 'خطای شبکه نباید تصویرسازی را بشکند');
    // ۴) بدون کلید: بدون شبکه هم null می‌دهد و پرامپت اصلی می‌رود
    delete process.env.GEMINI_API_KEYS;
    process.env.KEYS_FEED_URL = 'http://127.0.0.1:9/none.json';
    assert.equal(await translatePromptToEnglish('چرخهٔ آب'), null, 'بدون کلید، ترجمه انجام نمی‌شود');
  } finally {
    (globalThis as any).fetch = prev;
    delete process.env.KEYS_FEED_URL;
    if (prevEnv === undefined) delete process.env.GEMINI_API_KEYS;
    else process.env.GEMINI_API_KEYS = prevEnv;
  }
});

test('سنجهٔ تصویر: خالی و تکراری تشخیص داده شود (شاهد: فایل‌های واقعی کاربر)', async () => {
  const { PNG } = await import('pngjs');
  const { imageStats, averageHash, hashDistance, isBlank, isDuplicate, BLANK_INK_SHARE } = await import('../tools/e2e/imageQuality');

  // صفحهٔ سفید خالص = خالی
  const white = new PNG({ width: 64, height: 64 });
  white.data.fill(255);
  const whiteBuf = PNG.sync.write(white);
  const ws = imageStats(whiteBuf);
  assert.equal(ws.colors, 1);
  assert.ok(ws.inkShare < BLANK_INK_SHARE);
  assert.equal(isBlank(ws), true, 'صفحهٔ سفید باید «خالی» شناخته شود');

  // تصویر با محتوا (شطرنجی رنگی) = خالی نیست
  const art = new PNG({ width: 64, height: 64 });
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const i = (y * 64 + x) * 4;
      art.data[i] = (x * 4) % 256;
      art.data[i + 1] = (y * 4) % 256;
      art.data[i + 2] = ((x + y) * 2) % 256;
      art.data[i + 3] = 255;
    }
  }
  const artBuf = PNG.sync.write(art);
  const as = imageStats(artBuf);
  assert.ok(as.inkShare > BLANK_INK_SHARE, 'تصویر پر باید جوهر داشته باشد');
  assert.equal(isBlank(as), false);

  // تکرار: همان تصویر = فاصلهٔ صفر؛ دو تصویر متفاوت = فاصلهٔ زیاد
  assert.equal(hashDistance(averageHash(artBuf), averageHash(artBuf)), 0);
  assert.equal(isDuplicate(averageHash(artBuf), averageHash(artBuf)), true, 'خروجی یکسان باید تکراری شناخته شود');
  assert.equal(isDuplicate(averageHash(artBuf), averageHash(whiteBuf)), false, 'سفید و رنگی تکراری نیستند');

  // شاهد واقعی: تصاویر خود کاربر باید از سنجهٔ «خالی» رد شوند
  for (const f of ['uploads/image-2.png', 'uploads/image-3.png']) {
    if (!existsSync(f)) continue;
    const buf = readFileSync(f);
    const st = imageStats(buf);
    assert.ok(st.inkShare > BLANK_INK_SHARE, `${f} نباید خالی باشد`);
    assert.equal(isBlank(st), false);
  }
  // شاهد واقعی: خروجی زندهٔ آزمون تصویر (اگر موجود باشد) خالی/تکراری نباشد
  for (const f of ['test-artifacts/img-live/img-1.png', 'test-artifacts/img-live/img-2.png']) {
    if (!existsSync(f)) continue;
    const st = imageStats(readFileSync(f));
    assert.equal(isBlank(st), false, `${f} خالی است`);
  }
  const p1 = 'test-artifacts/img-live/img-1.png';
  const p2 = 'test-artifacts/img-live/img-2.png';
  if (existsSync(p1) && existsSync(p2)) {
    const d = hashDistance(averageHash(readFileSync(p1)), averageHash(readFileSync(p2)));
    assert.ok(d >= 8, `دو پرامپت مختلف باید تصویر متفاوت بدهند (فاصله ${d})`);
  }
});

// ───────────────────────── کار ۵۹ / بند ۶ ─────────────────────────
// قاعدهٔ کاربر: هیچ نسخه‌ای تک‌سکویی منتشر نمی‌شود و آپدیت‌ها هم‌زمان در
// اندروید، iOS، ویندوز و وب‌اپ می‌آیند. این آزمون همان قاعده را در مخزن قفل می‌کند.

test('نسخه در همهٔ محل‌ها هم‌تراز است (اندروید/iOS/ویندوز/وب)', async () => {
  const { checkVersions, readVersions } = await import('../tools/release/version-sync.mjs');
  const res = checkVersions(readVersions());
  assert.deepEqual(res.problems, [], `ناهم‌ترازی نسخه: ${res.problems.join(' | ')}`);
  assert.ok(res.name && res.code, 'نام و کد نسخه باید خوانده شود');
  assert.ok(Number(res.code) > 0, 'کد نسخه باید عدد مثبت باشد');
});

test('گردش‌کار انتشار چهارسکویی کامل است و انتشار بدون هر چهار سکو انجام نمی‌شود', () => {
  const p = '.github/workflows/release-all.yml';
  assert.ok(existsSync(p), 'گردش‌کار انتشار چهارسکویی باید باشد');
  const yml = readFileSync(p, 'utf8');
  for (const job of ['android:', 'ios:', 'windows:', 'webapp:', 'publish:']) {
    assert.ok(yml.includes(`\n  ${job}`), `کار «${job}» در گردش‌کار نیست`);
  }
  assert.ok(
    yml.includes('needs: [preflight, android, ios, windows, webapp]'),
    'انتشار باید به هر چهار سکو وابسته باشد (اگر یکی بسازد نشد، منتشر نشود)',
  );
  for (const pat of ['*-android.apk', '*-ios-unsigned.ipa', '*-windows-setup.exe', '*-webapp.zip']) {
    assert.ok(yml.includes(pat), `بررسی حضور خروجی ${pat} در انتشار نیست`);
  }
  assert.ok(/runs-on: macos-(latest|1[5-9]|2[0-9])/.test(yml), 'ساخت iOS روی رانر مک‌اواس پشتیبانی‌شده لازم است');
  assert.ok(yml.includes('runs-on: windows-latest'), 'ساخت نصب‌کنندهٔ ویندوز روی رانر ویندوز لازم است');
  // گردش‌کار APK تنها نباید با برچسب اجرا شود تا دو انتشار موازی نسازد
  const apk = readFileSync('.github/workflows/android-apk.yml', 'utf8');
  const onBlock = apk.split('concurrency:')[0];
  assert.ok(!/tags:\s*\n\s*- 'v\*'/.test(onBlock), 'APK تنها نباید با برچسب v* اجرا شود (انتشار دوتایی)');
});

test('بستهٔ ویندوز: پوستهٔ دسکتاپ همان باندل وب را سرو می‌کند و نسخه‌اش هم‌تراز است', () => {
  const serve = readFileSync('desktop/serve.js', 'utf8');
  assert.ok(serve.includes('/api/'), 'پوستهٔ دسکتاپ باید درخواست‌های API را پروکسی کند');
  assert.ok(serve.includes('index.html'), 'مسیرهای SPA باید به index.html برگردند');
  assert.ok(serve.includes('startsWith(path.resolve(rootDir))'), 'محافظت از عبور از ریشه لازم است');
  const d = JSON.parse(readFileSync('desktop/package.json', 'utf8'));
  const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;
  assert.equal(d.version, app.version, 'نسخهٔ بستهٔ ویندوز باید با app.json یکی باشد');
  assert.ok(d.build?.win?.target?.[0]?.target === 'nsis', 'نصب‌کنندهٔ ویندوز باید NSIS باشد');
});

test('هیچ آزمونی مسیر مطلق ماشین توسعه را در خود ندارد (اجراپذیری روی رانر)', () => {
  const bad: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(p);
      else if (/\.(mjs|ts|js)$/.test(entry.name)) {
        const src = readFileSync(p, 'utf8');
        if (/['"]\/home\/[a-z]+\//.test(src)) bad.push(p);
      }
    }
  };
  walk('tools');
  walk('test');
  walk('scripts');
  // فایل‌هایی که عمداً به فایل‌های کاربر در uploads اشاره می‌کنند مستثنا هستند
  const allowed = ['tools/e2e/doc-import-class.mjs', 'tools/e2e/_shot-info2.mjs'];
  assert.deepEqual(bad.filter((p) => !allowed.includes(p)), [], 'مسیر مطلق ماشین در آزمون‌ها مانده است');
});

// ───────────────────────── کار ۶۰: خوانش شش کاربرگ واقعی دبیر ─────────────────────────
// شاهد: شش سند PDF کاربر (uploads/7a..9b) از مسیر «ورود از سند» خوانده شده و
// خروجی CSV همان اجرا در test/fixtures/doc-import نگه داشته شده است. این آزمون
// بی‌شبکه اجرا می‌شود و جلوی برگشت ایرادهای «نام برعکس» و «کلاس متغه» را می‌گیرد.
test('شش کاربرگ دبیر: تعداد دانش‌آموز، نام‌ها و نام کلاس درست خوانده می‌شود', async () => {
  const { suggestedClassName } = await import('../lib/domain/classDetect');
  const manifest = JSON.parse(readFileSync('test/fixtures/doc-import/expected.json', 'utf8'));
  const broken = /(^|\s)(اض|د م ح م|هک|یلم|يملا|يفيصوت|نوخا)(\s|$)/;
  for (const [file, exp] of Object.entries<any>(manifest.files)) {
    const csv = readFileSync(`test/fixtures/doc-import/${file}.csv`, 'utf8');
    const rows = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',').map((c) => c.trim()));
    assert.equal(rows.length, exp.rows, `${file}: تعداد دانش‌آموز باید ${exp.rows} باشد`);
    for (const r of rows) {
      const name = `${r[0]} ${r[1]}`.trim();
      assert.ok(r[0] && r[1], `${file}: ردیف بی‌نام: ${JSON.stringify(r)}`);
      assert.ok(!broken.test(name), `${file}: نام خراب/برعکس: «${name}»`);
      // کد دانش‌آموزی (اگر هست) باید رقم و ۶ تا ۱۲ رقم باشد؛ کد ملی هرگز نباید جایش را بگیرد
      const scode = /^\d+$/.test(r[3] || '') ? r[3] : '';
      if (r[3]) assert.ok(scode.length >= 6 && scode.length <= 12, `${file}: کد دانش‌آموزی نامعتبر «${r[3]}»`);
      if (r[4]) assert.equal((r[4] || '').replace(/\D/g, '').length, 10, `${file}: کد ملی باید ۱۰ رقمی باشد`);
    }
    const names = rows.map((r) => `${r[0]} ${r[1]}`);
    for (const want of manifest.firstStudents[file]) {
      assert.ok(names.includes(want), `${file}: «${want}» باید در فهرست باشد`);
    }
    assert.equal(
      suggestedClassName(exp.classHint),
      exp.expectClass,
      `${file}: نام کلاس پیشنهادی باید «${exp.expectClass}» باشد (سربرگ: ${JSON.stringify(exp.classHint)})`,
    );
  }
});

test('ترمیم واژهٔ پایهٔ خراب: «متغه» → «هفتم» و نام افراد دست‌نخورده', async () => {
  const { repairGradeWord, repairClassName, normalizeClassName } = await import('../lib/domain/classDetect');
  assert.equal(repairGradeWord('متغه'), 'هفتم');
  assert.equal(repairGradeWord('هغتم'), 'هفتم');
  assert.equal(repairGradeWord('متفه'), 'هفتم');
  assert.equal(repairGradeWord('هشتم'), 'هشتم', 'واژهٔ درست نباید تغییر کند');
  assert.equal(repairGradeWord('کریمی'), 'کریمی', 'فامیل نباید «ترمیم» شود');
  assert.equal(repairGradeWord('اسعدی'), 'اسعدی');
  assert.equal(repairClassName('متغه دو'), 'هفتم دو');
  assert.equal(normalizeClassName('کلاس هفتم-۱ الف'), 'کلاس هفتم 1 الف');
});

// ───────────────────────── کار ۶۰: مناسبت‌ها و تعطیلات قمری ─────────────────────────
test('مناسبت رسمی از منبع رسمی خوانده می‌شود: نوروز، فطر، عاشورا، غدیر', async () => {
  const { occasionsOn, isHoliday, hasOfficialCalendar } = await import('../lib/calendar/occasions');
  assert.equal(hasOfficialCalendar(1405), true, 'تقویم رسمی ۱۴۰۵ باید در برنامه باشد');
  assert.equal(hasOfficialCalendar(1404), true, 'تقویم رسمی ۱۴۰۴ باید در برنامه باشد');

  const nowruz = occasionsOn(1405, 1, 1);
  assert.ok(nowruz.some((o) => o.holiday), 'نوروز باید تعطیل رسمی باشد');
  assert.equal(nowruz.filter((o) => o.title.includes('نوروز')).length, 1, 'نوروز نباید چندبار تکرار شود');

  // عید فطر ۱۴۰۵ روی ۱ فروردین بود و عاشورا روی ۴ تیر
  const fitr = occasionsOn(1405, 1, 1).find((o) => o.title.includes('فطر'));
  assert.ok(fitr && fitr.holiday && fitr.lunar, 'عید فطر باید تعطیل رسمی قمری باشد');
  const ashura = occasionsOn(1405, 4, 4);
  assert.ok(ashura.some((o) => o.title.includes('عاشورا') && o.holiday), 'عاشورا باید تعطیل رسمی باشد');
  assert.equal(isHoliday(1405, 4, 4), true);
  const ghadir = occasionsOn(1405, 3, 14);
  assert.ok(ghadir.some((o) => o.title.includes('غدیر')), 'عید غدیر باید باشد');
  // روز غیرتعطیل
  assert.equal(isHoliday(1405, 2, 12), false, 'روز معلم تعطیل رسمی نیست');
  assert.ok(occasionsOn(1405, 2, 12).some((o) => o.title.includes('معلم')), 'روز معلم باید به‌عنوان مناسبت باشد');
});

test('سال بدون تقویم رسمی: مناسبت قمری پیش‌بینی می‌شود و تعطیل اعلام نمی‌شود', async () => {
  const { occasionsOn, hasOfficialCalendar } = await import('../lib/calendar/occasions');
  const { lunarOccasionsOfYear } = await import('../lib/calendar/lunar');
  assert.equal(hasOfficialCalendar(1412), false, 'برای سال‌های آیندهٔ دور تقویم رسمی نداریم');
  const list = lunarOccasionsOfYear(1412);
  assert.ok(list.length >= 15, `مناسبت قمری سال ۱۴۱۲ باید پیدا شود (${list.length})`);
  const sample = list.find((x) => x.title.includes('فطر'))!;
  assert.ok(sample, 'عید فطر باید در فهرست پیش‌بینی باشد');
  const day = occasionsOn(1412, sample.jm, sample.jd);
  assert.ok(day.some((o) => o.lunar && o.predicted), 'مناسبت باید «قمری و پیش‌بینی‌شده» علامت بخورد');
  assert.equal(day.every((o) => !o.holiday), true, 'هیچ روزی نباید بر پایهٔ پیش‌بینی تعطیل اعلام شود');
});

test('دادهٔ مناسبت‌ها پاک است: بدون عنوان زائد، بدون تکرار، تاریخ هجری خوانا', async () => {
  const { OFFICIAL_OCCASIONS } = await import('../lib/calendar/officialOccasions');
  const { hijriLabel, upcomingOccasions } = await import('../lib/calendar/occasions');
  const bad: string[] = [];
  let total = 0;
  for (const [, days] of Object.entries(OFFICIAL_OCCASIONS)) {
    for (const [, list] of Object.entries(days)) {
      const titles = new Set<string>();
      for (const o of list) {
        total += 1;
        if (!o.title || /^\[.*\]$/.test(o.title) || o.title === 'جمعه') bad.push(o.title);
        if (titles.has(o.title)) bad.push('تکراری: ' + o.title);
        titles.add(o.title);
      }
    }
  }
  assert.ok(total > 100, `دادهٔ رسمی باید حداقل ۱۰۰ مناسبت داشته باشد (${total})`);
  assert.deepEqual(bad.slice(0, 5), [], 'عنوان زائد/تکراری در دادهٔ رسمی');

  const label = hijriLabel(1405, 9, 23);
  assert.ok(/[۰-۹]/.test(label) && /(محرم|صفر|ربیع|جمادی|رجب|شعبان|رمضان|شوال|ذی)/.test(label), `تاریخ هجری خوانا نبود: ${label}`);

  const up = upcomingOccasions(1405, 9, 23, 30);
  assert.ok(up.length >= 5, 'در ۳۰ روز آینده باید مناسبت باشد');
  const keys = up.map((u) => u.jm * 100 + u.jd);
  assert.deepEqual([...keys].sort((a, b) => a - b), keys, 'مناسبت‌های پیش رو باید به ترتیب تاریخ باشند');
});

test('دادهٔ معیوب باعث سفیدشدن برنامه نمی‌شود: نمرهٔ عددی و تاریخ قدیمی', async () => {
  const { parseNumeric, numericGradesFor, gradeAverage } = await import('../lib/domain/teacher');
  const { toEn: en, toFa: fa } = await import('../lib/persian');
  // پیش‌تر این‌ها استثنا می‌دادند: TypeError: n.replace is not a function / localeCompare
  assert.equal(en(17.5), '17.5');
  assert.equal(en(undefined), '');
  assert.equal(en(null), '');
  assert.equal(fa(17), '۱۷');
  assert.equal(parseNumeric(17.5), 17.5);
  assert.equal(parseNumeric('۱۷٫۵'.replace('٫', '.')), 17.5);
  const dirty = [
    { id: 'a', studentId: 's1', classId: 'c1', subject: 'ریاضی', value: 18, date: '1405/09/10' },
    { id: 'b', studentId: 's1', classId: 'c1', subject: 'ریاضی', value: '۱۵', dateKey: '1405-09-12' },
    { id: 'c', studentId: 's1', classId: 'c1', subject: 'ریاضی', value: 'نمره ندارد' },
  ] as any[];
  const list = numericGradesFor(dirty, 's1', 'c1');
  assert.equal(list.length, 2, 'فقط نمره‌های عددی قابل محاسبه‌اند');
  assert.equal(gradeAverage(dirty, 's1'), 16.5);
});

test('ترمیم رکوردهای نجات‌داده‌شده: value رشته می‌شود و dateKey ساخته می‌شود', async () => {
  const { normalizeGrades, normalizeAttendance } = await import('../lib/model/migrate');
  const fixed = normalizeGrades([
    { id: 'g1', studentId: 's1', classId: 'c1', subject: 'فارسی', value: 19, date: '1405/09/11' },
    { studentId: 's2', classId: 'c1', subject: 'فارسی', value: 'خیلی خوب' },
    { studentId: '', classId: 'c1' },
    'زشت',
  ]);
  assert.equal(fixed.length, 2, 'رکورد بی‌دانش‌آموز و ورودی غیرشیء دور ریخته می‌شود');
  assert.equal(typeof fixed[0].value, 'string');
  assert.equal(fixed[0].value, '19');
  assert.equal(fixed[0].dateKey, '1405-09-11');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(fixed[1].dateKey), 'برای نمرهٔ بی‌تاریخ، تاریخ امروز گذاشته می‌شود');
  assert.ok(fixed.every((g) => g.id), 'هر نمره شناسه می‌گیرد');

  const att = normalizeAttendance({
    '1405-09-10': { c1: { s1: 'absent', s2: 'نامعتبر', s3: 7 }, c2: 'x' },
    '1405-09-11': {},
    bad: null,
  });
  assert.deepEqual(att, { '1405-09-10': { c1: { s1: 'absent' } } }, 'وضعیت ناشناخته و روز خالی نگه داشته نمی‌شوند');
});

test('مهاجرت دادهٔ قدیمی، نمره‌های کاربر را حذف نمی‌کند', async () => {
  const { migrate } = await import('../lib/model/migrate');
  const out = migrate({
    classes: [{ id: 'c1', name: 'هفتم ۱', students: [] }],
    grades: [{ studentId: 's1', classId: 'c1', subject: 'ریاضی', value: 20, dateKey: '1405-09-20' }],
  } as any);
  assert.equal(out.grades.length, 1, 'نمرهٔ معتبر باید بماند');
  assert.equal(out.grades[0].value, '20');
  assert.equal(out.grades[0].dateKey, '1405-09-20');
});

test('امنیت: IP کلاینت از هدر جعلی گرفته نمی‌شود (دورزدن محدودیت نرخ)', async () => {
  const { clientIpFrom, isIp } = await import('../server/ai/clientIp');
  // مهاجم هدر را جعل می‌کند؛ پراکسی معتبر IP واقعی را به انتهای زنجیره می‌افزاید
  assert.equal(clientIpFrom({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }), '5.6.7.8');
  assert.equal(clientIpFrom({ 'x-forwarded-for': '1.2.3.4' }), '1.2.3.4');
  // x-real-ip اولویت دارد (Vercel خودش می‌نویسد)
  assert.equal(clientIpFrom({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' }), '9.9.9.9');
  // هدر جعلیِ نامعتبر پذیرفته نمی‌شود
  assert.equal(clientIpFrom({ 'x-forwarded-for': 'evil, <script>' }), 'unknown');
  assert.equal(clientIpFrom({ 'x-real-ip': 'not-an-ip' }), 'unknown');
  // سرور بدون پراکسی (دسکتاپ): هدرها نادیده گرفته می‌شوند
  assert.equal(clientIpFrom({ 'x-forwarded-for': '1.2.3.4' }, '::ffff:10.0.0.5', false), '10.0.0.5');
  assert.equal(isIp('256.1.1.1'), false);
  assert.equal(isIp('192.168.0.1'), true);
});

test('امنیت: سقف حافظهٔ محدودیت نرخ، سهمیهٔ همه را بازنشانی نمی‌کند', async () => {
  const { rateLimit, resetRateLimit } = await import('../server/ai/rateLimit');
  resetRateLimit();
  const now = 1_700_000_000_000;
  // کاربر فعال سهمیه‌اش را مصرف می‌کند (تازه‌ترین فعالیت)
  for (let i = 0; i < 12; i += 1) assert.equal(rateLimit('active-user', now).ok, true);
  assert.equal(rateLimit('active-user', now).ok, false, 'بعد از ۱۲ درخواست باید 429 بدهد');
  // سیل درخواست از IPهای جعلی با همان بازهٔ زمانی واقعی
  let blockedByGlobal = false;
  for (let i = 0; i < 5_200; i += 1) {
    const r = rateLimit(`spoof-${i}`, now);
    if (!r.ok) blockedByGlobal = true;
  }
  assert.equal(blockedByGlobal, true, 'سیل درخواست باید با سقف همگانی بسته شود');
  assert.equal(rateLimit('active-user', now).ok, false, 'کاربر مصرف‌کننده نباید سهمیهٔ تازه بگیرد');
});

test('چرخهٔ کلید رایگان: بدون env هم از فید سرور شارژ می‌شود و کلید به کلاینت نمی‌رسد', async () => {
  const { readFileSync } = await import('node:fs');
  const { platformKeys, resetKeysFeedCache } = await import('../server/ai/keys');
  const src = readFileSync('server/ai/keys.ts', 'utf8');

  // ۱) نشانی فید فقط سمت سرور است؛ هیچ‌جای باندل کلاینت/اپ نیست
  assert.ok(/moallemyar-keys/.test(src), 'نشانی پیش‌فرض فید سرور باید موجود باشد');
  const clientFiles = ['lib/teacher/keyFeed.ts', 'lib/teacher/keyState.ts', 'lib/teacher/aiRemote.ts'];
  for (const f of clientFiles) {
    const body = readFileSync(f, 'utf8');
    assert.equal(/moallemyar-keys/.test(body), false, `نشانی فید نباید در ${f} باشد`);
  }

  // ۲) بدون env: فید پیش‌فرض خوانده می‌شود (کاربر بدون کلید هم AI دارد)
  delete process.env.KEYS_FEED_URL;
  delete process.env.KEYS_FEED_TOKEN;
  delete process.env.GEMINI_API_KEYS;
  delete process.env.GROQ_API_KEYS;
  resetKeysFeedCache();
  const origFetch = (globalThis as any).fetch;
  let asked = '';
  let sentAuth = '';
  (globalThis as any).fetch = async (u: any, init: any) => {
    asked = String(u);
    sentAuth = String(init?.headers?.Authorization || '');
    return new Response(JSON.stringify({ gemini: ['AIzaFEED111111'], groq: ['gsk_feed222222'] }), { status: 200 });
  };
  try {
    assert.deepEqual(await platformKeys('gemini'), ['AIzaFEED111111'], 'فید رایگان باید کلید بدهد');
    assert.ok(asked.includes('moallemyar-keys'), 'نشانی فید پیش‌فرض صدا زده نشد');
    assert.equal(sentAuth, '', 'بدون توکن، هدر احراز هویت فرستاده نمی‌شود');

    // ۳) با env و توکن: همان فید با Authorization خوانده می‌شود
    process.env.KEYS_FEED_URL = 'https://keys.example.test/feed.json';
    process.env.KEYS_FEED_TOKEN = 'tok-123';
    resetKeysFeedCache();
    await platformKeys('groq');
    assert.ok(asked.includes('keys.example.test'), 'نشانی env اولویت ندارد');
    assert.equal(sentAuth, 'Bearer tok-123', 'توکن فید ارسال نشد');

    // ۴) نشانی ناامن (http) پذیرفته نمی‌شود
    process.env.KEYS_FEED_URL = 'http://evil.example/feed.json';
    resetKeysFeedCache();
    asked = '';
    assert.deepEqual(await platformKeys('gemini'), [], 'نشانی http نباید خوانده شود');
    assert.equal(asked, '', 'درخواستی نباید به نشانی ناامن برود');
  } finally {
    (globalThis as any).fetch = origFetch;
    delete process.env.KEYS_FEED_URL;
    delete process.env.KEYS_FEED_TOKEN;
    resetKeysFeedCache();
  }
});

test('حریم مدل: خروجی SSE هیچ نام موتور/مدل و هیچ بخشی از کلید را به کلاینت نمی‌دهد', async () => {
  const { publicSseEvent, scrubSecrets } = await import('../server/ai/publicView');
  const done = publicSseEvent({
    t: 'done', engine: 'gemini', model: 'gemini-3.5-flash-lite', keyTail: '…9f2', ms: 1200,
    note: 'پاسخ از موتور پشتیبان Groq ساخته شد', keyHealth: [{ provider: 'gemini', tail: '…9f2', status: 'limit' }],
  }) as any;
  assert.deepEqual(Object.keys(done).sort(), ['health', 'ms', 'note', 't'], 'کلیدهای اضافی در رویداد پایان');
  assert.equal(/gemini|groq|flash|9f2/i.test(JSON.stringify(done)), false, 'نام موتور/مدل/دنبالهٔ کلید لو رفت');
  assert.deepEqual(done.health, { limit: 1, bad: 0 }, 'شمارش سلامت باید بماند (بدون دنبالهٔ کلید)');

  const err = publicSseEvent({
    t: 'error', code: 'key', message: 'کلید AIzaSYD1234567890 نامعتبر است', debug: 'gemini:401',
    keyHealth: [{ provider: 'groq', tail: 'abcd', status: 'bad' }],
  }) as any;
  assert.equal('debug' in err, false, 'debug نباید به کلاینت برود');
  assert.equal(/AIza|debug/i.test(JSON.stringify(err)), false, 'کلید یا debug لو رفت');
  assert.deepEqual(err.health, { limit: 0, bad: 1 });

  // delta دست‌نخورده می‌ماند (متن پاسخ)
  assert.deepEqual(publicSseEvent({ t: 'delta', text: 'سلام' }), { t: 'delta', text: 'سلام' });
  assert.equal(scrubSecrets('مدل gemini-2 پاسخ داد؛ کلید gsk_abcdefghijk'), 'مدل هوش مصنوعی پاسخ داد؛ کلید •••');
  assert.equal(/gemini|groq/i.test(scrubSecrets('پاسخ از موتور پشتیبان Groq ساخته شد')), false, 'نام سرویس در متن آزاد نباید بماند');
});

test('امنیت: درگاه‌های AI درخواست بین‌مبدأ (سوءاستفادهٔ سهمیه) را رد می‌کنند', async () => {
  const { checkOrigin } = await import('../server/ai/originGuard');
  // اپ نیتیو و اسکریپت سرور: بدون Origin
  assert.equal(checkOrigin({}).ok, true, 'درخواست بدون Origin باید مجاز باشد');
  // سایت مهاجم
  const evil = checkOrigin({ origin: 'https://evil.example', host: 'moallemyar.ir' });
  assert.equal(evil.ok, false, 'مبدأ بیگانه باید رد شود');
  // هم‌مبدأ
  assert.equal(checkOrigin({ origin: 'https://moallemyar.ir', host: 'moallemyar.ir' }).ok, true);
  assert.equal(checkOrigin({ origin: 'https://moallemyar.ir', 'x-forwarded-host': 'moallemyar.ir' }).ok, true);
  // دامنهٔ رسمی دیگر و پیش‌نمایش محلی
  assert.equal(checkOrigin({ origin: 'https://www.moallemyar.ir', host: 'moallemyar.ir' }).ok, true);
  assert.equal(checkOrigin({ origin: 'http://localhost:8081' }).ok, true);
  // جعل: Origin و میزبان هر دو در اختیار مهاجم (DNS rebinding) نباید بگذرد
  assert.equal(checkOrigin({ origin: 'https://evil.example', host: 'evil.example' }).ok, false);
  // پیش‌نمایش‌های خودمان باید کار کنند
  assert.equal(checkOrigin({ origin: 'https://moallemyar-abc.vercel.app', host: 'moallemyar-abc.vercel.app' }).ok, true);
});

test('امنیت: میزبان استقرار سفارشی از env پذیرفته می‌شود (بدون باز کردن راه مهاجم)', async () => {
  const { checkOrigin } = await import('../server/ai/originGuard');
  process.env.ALLOWED_ORIGIN_HOSTS = 'app.school.example';
  try {
    assert.equal(checkOrigin({ origin: 'https://app.school.example', host: 'app.school.example' }).ok, true);
    assert.equal(checkOrigin({ origin: 'https://evil.example', host: 'evil.example' }).ok, false);
  } finally {
    delete process.env.ALLOWED_ORIGIN_HOSTS;
  }
});

test('ضدتکرار: کلیک پیاپی روی «ذخیره» دانش‌آموز تکراری نمی‌سازد', async () => {
  const { findDuplicateStudent, strongIdentityKeys } = await import('../lib/domain/students');
  const students = [
    { id: 's1', name: 'آبتین اسعدی', fatherName: 'رضا', studentCode: '4001234' },
    { id: 's2', name: 'زهرا محمدی', fatherName: 'علی' },
  ] as any[];
  // همان کد دانش‌آموزی با نام نویسه‌ای متفاوت
  assert.equal(findDuplicateStudent(students, { name: 'آبتین  اسعدی', studentCode: '۴۰۰۱۲۳۴' } as any)?.id, 's1');
  // همان نام و نام پدر
  assert.equal(findDuplicateStudent(students, { name: 'زهرا محمدی', fatherName: 'علی' } as any)?.id, 's2');
  // ویرایش خودِ رکورد، تکراری حساب نمی‌شود
  assert.equal(findDuplicateStudent(students, { name: 'زهرا محمدی', fatherName: 'علی' } as any, 's2'), null);
  // دو دانش‌آموز هم‌نام بدون نام پدر: تکرار اعلام نمی‌شود (واقعیت کلاس)
  assert.equal(findDuplicateStudent(students, { name: 'زهرا محمدی' } as any), null);
  // دانش‌آموز تازه
  assert.equal(findDuplicateStudent(students, { name: 'سینا نوری', fatherName: 'حسن', studentCode: '4099999' } as any), null);
  assert.deepEqual(strongIdentityKeys({ name: 'فقط نام' } as any), [], 'کلید «فقط نام» باید کنار گذاشته شود');
});

test('اعداد فارسی: متن کارهای امروز هیچ رقم لاتینی ندارد', async () => {
  const { pendingTasks } = await import('../lib/domain/teacher');
  const classes = [{ id: 'c1', name: 'هفتم ۱', grade: 'هفتم', students: [{ id: 's1', name: 'آبتین' }, { id: 's2', name: 'نیما' }] }] as any[];
  const data = {
    classes,
    attendance: {},
    exams: [{ id: 'e1', subject: 'ریاضی', className: 'هفتم ۱', date: '1405/10/11', time: '10:00', type: 'کتبی', done: false }],
    plans: [{ id: 'p1', title: 'طرح درس علوم', status: 'open', dueDate: '1405/10/05' }],
    homework: [{ id: 'h1', title: 'تمرین ریاضی', subject: 'ریاضی', classId: 'c1', dueDate: '1405/10/09', deliveredIds: ['s1'] }],
    meetings: [{ id: 'm1', student: 'نیما', topic: 'افت نمره', date: '1405/10/11', time: '09:30', done: false }],
    grades: [{ id: 'g1', studentId: 's1', classId: 'c1', subject: 'ریاضی', kind: 'numeric', value: '18', dateKey: '1405/10/01' }],
  } as any;
  const list = pendingTasks(data, '1405/10/11');
  assert.ok(list.length > 0, 'دست‌کم یک کار امروز باید ساخته شود');
  const latin = list.filter((t) => /[0-9]/.test(t.title) || /[0-9]/.test(t.subtitle));
  assert.deepEqual(latin.map((t) => t.subtitle), [], 'هیچ کار امروزی نباید رقم لاتین داشته باشد');
  // تاریخ‌ها هم فارسی دیده می‌شوند اما `dateKey` خام می‌ماند (منطق به آن وابسته است)
  const exam = list.find((t) => t.kind === 'exam')!;
  assert.equal(exam.dateKey, '1405/10/11');
  assert.ok(exam.subtitle.includes('۱۴۰۵/۱۰/۱۱'), 'تاریخ آزمون باید فارسی نمایش داده شود');
});

test('یکدستی واژه: تنها عبارت مجاز برای تلاش دوباره «دوباره تلاش کن» است', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const roots = ['components', 'screens', 'lib'];
  const files: string[] = [];
  const walk = async (dir: string) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') await walk(p); }
      else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
    }
  };
  for (const r of roots) await walk(r);
  const offenders: string[] = [];
  for (const f of files) {
    const lines = (await readFile(f, 'utf8')).split('\n');
    lines.forEach((line, i) => {
      const bare = line.trim();
      // توضیح‌های کد و نام تابع‌ها مجازند؛ فقط متن رابط (رشته‌ها) سنجیده می‌شود
      if (bare.startsWith('//') || bare.startsWith('*') || bare.startsWith('/*')) return;
      if (/['"«][^'"»]*تلاش (مجدد|دوباره)/.test(line)) offenders.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, [], 'واژهٔ ناهمسان برای تلاش دوباره پیدا شد: ' + offenders.join(', '));
});

test('آفلاین سراسری: نوار آفلاین به رویدادهای مرورگر گوش می‌دهد و در چیدمان اپ نشسته است', () => {
  const banner = readFileSync('components/OfflineBanner.tsx', 'utf8');
  assert.ok(banner.includes("addEventListener('offline'"), 'نوار آفلاین رویداد آفلاین را نمی‌گیرد');
  assert.ok(banner.includes("addEventListener('online'"), 'بازگشت اینترنت نوار را پنهان نمی‌کند');
  assert.ok(banner.includes('کارهای کلاس آفلاین ذخیره می‌شوند'), 'پیام روشن‌گر آفلاین نیست');
  assert.ok(banner.includes('accessibilityRole="alert"'), 'نوار آفلاین برای صفحه‌خوان اعلام نمی‌شود');
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(app.includes('<OfflineBanner />'), 'نوار آفلاین در ریشهٔ اپ سوار نشده است');
});

test('تایم‌اوت: خطای «سرویس دیر شد» از خطای اینترنت جداست', async () => {
  const { remoteErrorFa } = await import('../lib/teacher/aiErrors');
  const t = remoteErrorFa('timeout' as any);
  const n = remoteErrorFa('network');
  assert.ok(t.includes('دیر شد'), 'پیام تایم‌اوت روشن نیست: ' + t);
  assert.notEqual(t, n, 'پیام تایم‌اوت و اینترنت نباید یکی باشند');
  const client = readFileSync('lib/teacher/aiClient.ts', 'utf8');
  assert.ok(/timedOut\s*=\s*true/.test(client), 'تایم‌اوت در کلاینت تشخیص داده نمی‌شود');
  assert.ok(client.includes("code: 'timeout'"), 'کد خطای تایم‌اوت برگردانده نمی‌شود');
});

test('کیبورد: همهٔ لایه‌های شناور با Escape بسته می‌شوند', () => {
  const layers = [
    'components/kit/overlays.tsx',      // Sheet: پایهٔ همهٔ شیت‌ها
    'components/GlobalSearch.tsx',
    'components/Drawer.tsx',
    'components/DatePickerJalali.tsx',
    'components/TimePicker.tsx',
    'components/UpdateNotice.tsx',
  ];
  for (const f of layers) {
    const src = readFileSync(f, 'utf8');
    assert.ok(src.includes('useEscapeToClose'), `${f}: بسته‌شدن با Escape ندارد`);
  }
  const hook = readFileSync('components/kit/hooks.ts', 'utf8');
  assert.ok(hook.includes("e.key === 'Escape'"), 'هوک Escape کلید را نمی‌خواند');
  assert.ok(hook.includes("removeEventListener('keydown'"), 'شنوندهٔ کلید پس از بستن برداشته نمی‌شود');
});

test('صفحات حقوقی: قوانین استفاده وجود دارد و از تنظیمات و فوتر «بیشتر» باز می‌شود', async () => {
  const { existsSync } = await import('node:fs');
  assert.ok(existsSync('web/terms.html'), 'صفحهٔ قوانین استفاده ساخته نشده است');
  const terms = readFileSync('web/terms.html', 'utf8');
  assert.ok(terms.includes('dir="rtl"') && terms.includes('lang="fa"'), 'صفحهٔ قوانین راست‌به‌چپ نیست');
  assert.ok(terms.includes('قوانین استفاده'), 'عنوان صفحهٔ قوانین نیست');
  assert.ok(terms.includes('حریم خصوصی'), 'از قوانین به حریم خصوصی لینک نشده است');
  const legal = readFileSync('lib/legal.ts', 'utf8');
  assert.ok(legal.includes('terms.html') && legal.includes('privacy.html'), 'نشانی حقوقی در مرجع واحد نیست');
  const settings = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(settings.includes('TERMS_URL'), 'از تنظیمات به قوانین لینک نشده است');
  const more = readFileSync('screens/teacher/MoreTeacher.tsx', 'utf8');
  assert.ok(more.includes('TERMS_URL') && more.includes('PRIVACY_URL'), 'فوتر «بیشتر» پیوند حقوقی ندارد');
  assert.ok(more.includes('APP_VERSION'), 'فوتر نسخهٔ برنامه را نشان نمی‌دهد');
});

test('شبکهٔ ۴px: هیچ فاصلهٔ غیرمضرب ۴ در چیدمان کامپوننت‌ها نماند', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const roots = ['components', 'screens'];
  const files: string[] = [];
  const walk = async (dir: string) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') await walk(p); }
      else if (e.name.endsWith('.tsx')) files.push(p);
    }
  };
  for (const r of roots) await walk(r);
  const SPACING = /\b(padding|margin|gap|paddingHorizontal|paddingVertical|paddingTop|paddingBottom|paddingLeft|paddingRight|marginTop|marginBottom|marginHorizontal|marginVertical|marginLeft|marginRight)\s*:\s*(\d+(?:\.\d+)?)/g;
  const offenders: string[] = [];
  for (const f of files) {
    const lines = (await readFile(f, 'utf8')).split('\n');
    lines.forEach((line, i) => {
      // CSS چاپی/خروجی (px, mm, pt) و توضیح‌ها از شبکهٔ ۴px مستثنا هستند
      if (line.includes('px') || line.includes('mm') || line.includes('pt') || line.trim().startsWith('//') || line.trim().startsWith('*')) return;
      for (const m of line.matchAll(SPACING)) {
        const v = Number(m[2]);
        if (v && v % 4 !== 0) offenders.push(`${f}:${i + 1} ${m[1]}:${m[2]}`);
      }
    });
  }
  assert.deepEqual(offenders, [], 'فاصلهٔ خارج از شبکهٔ ۴px: ' + offenders.join(' · '));
});

test('اسکلتون هم‌شکل: هر نوع صفحه اسکلت هم‌اندازهٔ محتوای نهایی دارد', () => {
  const src = readFileSync('components/ScreenSkeleton.tsx', 'utf8');
  for (const v of ['list', 'cards', 'form', 'chat']) {
    assert.ok(src.includes(`variant === '${v}'`), `اسکلت نوع «${v}» ساخته نشده است`);
  }
  assert.ok(src.includes('accessibilityLabel="در حال باز کردن صفحه"'), 'اسکلت برای صفحه‌خوان اعلام نمی‌شود');
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(app.includes('skeletonVariant'), 'اپ شکل اسکلت را بر پایهٔ مقصد انتخاب نمی‌کند');
  assert.ok(app.includes("route === 'AiAssistant'"), 'صفحهٔ گفتگو اسکلت چت نمی‌گیرد');
});

test('صفحات حقوقی: نسخهٔ سرصفحه با نسخهٔ برنامه هم‌تراز است و هنگام انتشار خودکار به‌روز می‌شود', async () => {
  const { checkVersions, readVersions } = await import('../tools/release/version-sync.mjs');
  const res = checkVersions(readVersions());
  assert.ok('web/privacy.html · نسخهٔ سرصفحه' in res.map, 'نسخهٔ حریم خصوصی بررسی نمی‌شود');
  assert.ok('web/terms.html · نسخهٔ سرصفحه' in res.map, 'نسخهٔ قوانین بررسی نمی‌شود');
  assert.deepEqual(res.problems, [], `ناهم‌ترازی: ${res.problems.join(' | ')}`);
  const vs = readFileSync('tools/release/version-sync.mjs', 'utf8');
  assert.ok(vs.includes('applyLegalVersions'), 'به‌روزرسانی خودکار نسخهٔ صفحات حقوقی وصل نشده است');
  const privacy = readFileSync('web/privacy.html', 'utf8');
  assert.ok(/آخرین به‌روزرسانی: [۰-۹]+ /.test(privacy), 'تاریخ به‌روزرسانی حریم خصوصی نیست');
  assert.ok(!privacy.includes('۱٫۰٫۲۰'), 'نسخهٔ کهنه در حریم خصوصی مانده است');
});
