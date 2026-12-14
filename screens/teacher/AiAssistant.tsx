/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Card, Row, Button, Field, Dropdown, useTheme, useLayout, SectionHeader, Pill } from '../../components/ui';
import { useStore, uid } from '../../lib/store';
import { parseNumberedQuestions } from '../../lib/domain/teacher';
import { ALL_GRADES, subjectsForGrade } from '../../lib/teacher/taxonomy';
import { todayKeyJ } from '../../lib/persian';
import { AI_MODES, generateTeacherAI, describeMeta, type AiMode, type AiResult } from '../../lib/teacher/aiLocal';
import { startVoice, isVoiceSupported, voiceErrorFa, type VoiceHandle } from '../../lib/voice';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';

const EXAMPLES = [
  'برای فردا درس سوم علوم پایهٔ پنجم یک آزمون ۱۰ سؤالی طراحی کن.',
  'می‌خواهم به ولی دانش‌آموز اطلاع بدهم که فرزندش در انجام تکالیف کوتاهی می‌کند.',
  'برای درس کسرهای پایهٔ چهارم یک طرح درس با فعالیت گروهی بنویس.',
  'برای دانش‌آموز کم‌انگیزه راهکار گفت‌وگو و بازگشت به یادگیری پیشنهاد بده.',
];

/** ۲) دستیار هوش مصنوعی اختصاصی معلم — حاضر در همهٔ قسمت‌ها، نه فقط یک صفحهٔ گفت‌وگو */
import { useTourTarget } from '../../components/tour/registry';
export function AiAssistant() {
  const theme = useTheme();
  const tModes = useTourTarget('ai-modes');
  const tForm = useTourTarget('ai-form');
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();
  const [mode, setMode] = useState<AiMode>('auto');
  const [grade, setGrade] = useState('پنجم');
  const [subject, setSubject] = useState('علوم تجربی');
  const [studentName, setStudentName] = useState('');
  const [className, setClassName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<AiResult | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const lastPromptRef = useRef('');
  const [msg, setMsg] = useState('');
  const [listening, setListening] = useState(false);
  const handleRef = useRef<VoiceHandle | null>(null);
  const voiceOk = isVoiceSupported();

  const subjects = useMemo(() => subjectsForGrade(grade), [grade]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  const run = (text?: string, ans?: Record<string, string>) => {
    const t = (text ?? prompt).trim();
    if (!t) { flash('اول درخواستت را بنویس یا بگو؛ مثلاً: «آزمون ۱۰ سؤالی علوم پایهٔ پنجم طراحی کن»'); return; }
    setPrompt(t);
    lastPromptRef.current = t;
    setResult(generateTeacherAI(t, mode, { grade, subject, studentName: studentName.trim() || undefined, className: className.trim() || undefined, teacherName: data.profile?.teacherName || undefined, answers: ans || answers }));
  };

  const toggleVoice = () => {
    if (listening) { handleRef.current?.stop(); setListening(false); return; }
    if (!voiceOk) { flash('تشخیص صوت روی این دستگاه/مرورگر فعال نیست؛ متن را بنویس.'); return; }
    const h = startVoice(
      (text) => setPrompt(text),
      () => setListening(false),
      (code) => { setListening(false); flash(voiceErrorFa(code)); },
    );
    if (h) { handleRef.current = h; setListening(true); flash('گوش می‌دهم… درخواستت را بگو 🎙️'); }
  };

  const copyResult = async () => {
    if (!result) return;
    const ok = await copyText(result.body);
    flash(ok ? 'پیش‌نویس کپی شد؛ آمادهٔ ویرایش و ارسال است.' : 'کپی ممکن نشد.');
  };
  const shareResult = async () => {
    if (!result) return;
    const r = await shareText(result.title, result.body);
    flash(r === 'copied' ? 'متن کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'shared' ? 'آمادهٔ اشتراک‌گذاری شد.' : 'اشتراک‌گذاری ممکن نشد.');
  };
  const saveToLessonPlan = () => {
    if (!result) return;
    update((d) => ({
      ...d,
      lessonPlans: [{ id: uid(), grade, subject, topic: prompt.slice(0, 60), kind: 'روزانه' as const, body: result.body, dateKey: todayKeyJ(), year: d.academicYear }, ...(d.lessonPlans || [])],
    }));
    flash('در «ابزارهای آموزشی ← طرح درس» ذخیره شد ✓');
  };
  const saveToExamBank = () => {
    if (!result) return;
    const lines = parseNumberedQuestions(result.body);
    if (!lines.length) { flash('در این خروجی سؤال شماره‌داری پیدا نشد؛ حالت «ارزشیابی و آزمون» را انتخاب کن.'); return; }
    update((d) => ({
      ...d,
      questions: [...(d.questions || []), ...lines.map((text) => ({
        id: uid(), grade, subject, chapter: '', type: 'تشریحی' as const, text, answer: '', difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }))],
    }));
    flash(`${lines.length} سؤال به بانک سؤال اضافه شد ✓ — در «آزمون‌ساز» پاسخ کلیدی را تکمیل کن.`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="دستیار هوشمند" subtitle="طرح درس • آزمون • محتوا • نگارش • تحلیل کلاس" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View ref={tModes as any} collapsable={false}>
        <Card style={{ paddingVertical: 14 }}>
          <Row gap={12}>
            <Ionicons name="sparkles-outline" size={28} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <T weight="800">معلم بدون تایپ 🎙️</T>
              <T size={12.5} color={theme.subtext} style={{ marginTop: 3, lineHeight: 20 }}>
                بگو یا بنویس چه می‌خواهی؛ دستیار پیش‌نویس آماده می‌کند. خروجی همیشه نیازمند بازبینی و تأیید توست.
              </T>
            </View>
          </Row>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <Pressable onPress={() => setMode('auto')} accessibilityRole="button" accessibilityLabel="حالت خودکار"
              style={{ backgroundColor: mode === 'auto' ? theme.primary : theme.primarySoft, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}>
              <T size={12} weight="800" color={mode === 'auto' ? '#fff' : theme.primary}>✨ خودکار</T>
            </Pressable>
            {AI_MODES.map((m) => (
              <Pressable key={m.key} onPress={() => setMode(m.key)} accessibilityRole="button" accessibilityLabel={m.label}
                style={{ backgroundColor: mode === m.key ? theme.primary : theme.primarySoft, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 }}>
                <T size={12} weight="700" color={mode === m.key ? '#fff' : theme.primary}>{m.label}</T>
              </Pressable>
            ))}
          </View>
          {mode !== 'auto' && (
            <T size={11.5} color={theme.muted} style={{ marginTop: 8 }}>{AI_MODES.find((m) => m.key === mode)?.hint}</T>
          )}
        </Card></View>

        <SectionHeader icon="create-outline" title="درخواستت را بگو" subtitle="هرچقدر دقیق‌تر بگی، پیش‌نویس بهتری می‌گیری" />
        <View ref={tForm as any} collapsable={false}>
        <Card>
          <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>پایه</T>
          <Dropdown title="پایه" options={ALL_GRADES.map((g) => ({ label: g, value: g }))} value={grade} onChange={(v) => { setGrade(v); const s = subjectsForGrade(v); if (!s.includes(subject)) setSubject(s[0] || ''); }} />
          <T size={12} weight="800" color={theme.subtext} style={{ marginBottom: 6 }}>درس</T>
          <Dropdown title="درس" options={subjects.map((g) => ({ label: g, value: g }))} value={subject} onChange={setSubject} />
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}><Field label="نام دانش‌آموز (اختیاری)" value={studentName} onChangeText={setStudentName} placeholder="برای پیام به ولی/گزارش" /></View>
            <View style={{ flex: 1 }}><Field label="کلاس (اختیاری)" value={className} onChangeText={setClassName} placeholder={data.classes[0]?.name || 'مثلاً ۷ الف'} /></View>
          </Row>
          <Field label="درخواست شما" value={prompt} onChangeText={setPrompt} multiline
            placeholder="مثلاً: برای فردا درس سوم علوم پایهٔ پنجم یک آزمون ۱۰ سؤالی طراحی کن…" />
          <Row gap={10} style={{ marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Button label={listening ? 'در حال شنیدن… توقف' : '🎙️ با صدا بگو'} icon={listening ? 'stop-circle-outline' : 'mic-outline'} variant={listening ? 'danger' : 'soft'} onPress={toggleVoice} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="ساخت پیش‌نویس ✨" icon="sparkles-outline" onPress={() => run()} />
            </View>
          </Row>
          {!!msg && <T size={12} color={theme.primary} weight="700" style={{ marginTop: 10, lineHeight: 19 }}>{msg}</T>}
        </Card></View>

        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {EXAMPLES.map((ex) => (
            <Pressable key={ex} onPress={() => run(ex)} accessibilityRole="button" accessibilityLabel={ex}
              style={{ borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <T size={11.5} color={theme.subtext}>{ex}</T>
            </Pressable>
          ))}
        </View>

        {result && (
          <>
            <SectionHeader icon="document-text-outline" title={result.title} subtitle="پیش‌نویس آفلاین — پیش از استفاده بازبینی و تأیید کنید" />
            <Card>
              <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                <Pill label="نیازمند بازبینی معلم" color={theme.warning} bg={theme.warning + '1A'} />
                <Row gap={8}>
                  <Pressable onPress={copyResult} hitSlop={6} accessibilityLabel="کپی پیش‌نویس"><Row gap={4}><Ionicons name="copy-outline" size={17} color={theme.primary} /><T size={12} weight="700" color={theme.primary}>کپی</T></Row></Pressable>
                  <Pressable onPress={shareResult} hitSlop={6} accessibilityLabel="اشتراک‌گذاری"><Row gap={4}><Ionicons name="share-social-outline" size={17} color={theme.primary} /><T size={12} weight="700" color={theme.primary}>اشتراک</T></Row></Pressable>
                </Row>
              </Row>
              <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {describeMeta(result.meta).map((c, i) => (
                  <Pill key={c} label={c} color={i % 2 ? theme.accent : theme.primary} bg={(i % 2 ? theme.accent : theme.primary) + '18'} />
                ))}
              </View>
              {!!result.clarify.length && (
                <View style={{ borderWidth: 1, borderColor: theme.warning + '66', borderRadius: 12, padding: 10, marginBottom: 10, gap: 10 }}>
                  <Row gap={6}>
                    <Ionicons name="help-circle-outline" size={16} color={theme.warning} />
                    <T size={11.5} weight="800" color={theme.warning}>برای خروجی دقیق‌تر، چند پاسخ کوتاه بده</T>
                  </Row>
                  {result.clarify.map((q) => (
                    <View key={q.id} style={{ gap: 6 }}>
                      <T size={11.5} weight="700" color={theme.text}>{q.question}</T>
                      {!!q.options.length && (
                        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                          {q.options.map((o) => (
                            <Pressable key={o} onPress={() => setAnswers((a) => ({ ...a, [q.id]: o }))} accessibilityRole="button" accessibilityLabel={o}
                              style={{ backgroundColor: answers[q.id] === o ? theme.primary : theme.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
                              <T size={11} weight="700" color={answers[q.id] === o ? '#fff' : theme.primary}>{o}</T>
                            </Pressable>
                          ))}
                        </View>
                      )}
                      <Field label="پاسخ دلخواه" value={answers[q.id] || ''} onChangeText={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} placeholder="یا پاسخ خودت را بنویس…" />
                    </View>
                  ))}
                  <Button label="ساخت خروجی دقیق با این پاسخ‌ها ✨" icon="sparkles-outline" onPress={() => run(lastPromptRef.current, answers)} />
                </View>
              )}
              {!!result.data.length && (
                <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 10, marginBottom: 10, gap: 5 }}>
                  <T size={11.5} weight="800" color={theme.subtext}>داده‌های دقیق</T>
                  {result.data.map((d) => (
                    <Row key={d.label} style={{ justifyContent: 'space-between' }}>
                      <T size={11.5} color={theme.muted}>{d.label}</T>
                      <T size={11.5} weight="700" color={theme.text}>{d.value}</T>
                    </Row>
                  ))}
                </View>
              )}
              <T size={13.5} color={theme.text} style={{ lineHeight: 24, textAlign: 'right' }} selectable>{result.body}</T>
              {!!result.nextSteps.length && (
                <View style={{ marginTop: 12, gap: 6 }}>
                  <T size={11.5} weight="800" color={theme.subtext}>گام‌های بعدی پیشنهادی</T>
                  {result.nextSteps.map((st, i) => (
                    <Row key={st} gap={8} style={{ alignItems: 'flex-start' }}>
                      <Ionicons name="checkmark-circle-outline" size={16} color={theme.success} />
                      <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 19 }}>{i + 1}. {st}</T>
                    </Row>
                  ))}
                </View>
              )}
              <View style={{ marginTop: 12, gap: 10 }}>
                <Button label="انتقال به طرح درس" icon="school-outline" variant="soft" onPress={saveToLessonPlan} />
                <Button label="انتقال سؤال‌ها به بانک سؤال" icon="help-circle-outline" variant="soft" onPress={saveToExamBank} />
              </View>
            </Card>
          </>
        )}

        <SectionHeader icon="apps-outline" title="۱۰ ابزار دستیار هوشمند" subtitle="طبق ماژول ۶ PRD — هر ابزار از همین‌جا با یک درخواست فعال می‌شود" />
        {[
          ['chatbubbles-outline', 'دستیار گفت‌وگوی آموزشی', 'پاسخ به پرسش‌های درسی و آموزشی به زبان ساده'],
          ['school-outline', 'دستیار طرح درس', 'طرح درس روزانه/هفتگی/سالانه و سناریوی تدریس'],
          ['help-circle-outline', 'دستیار آزمون', 'آزمون، پاسخ‌نامه، بارم‌بندی و تحلیل پس از اجرا'],
          ['create-outline', 'دستیار تولید محتوا', 'جزوه، کاربرگ، پوستر، اینفوگرافیک و محتوای صوتی/تصویری'],
          ['document-text-outline', 'دستیار نگارش اداری', 'مکاتبه، تقدیرنامه، اخطار و متن‌های رسمی'],
          ['analytics-outline', 'دستیار گزارش‌نویسی و تحلیل عملکرد', 'گزارش دانش‌آموز/کلاس و شناسایی مباحث دشوار'],
          ['people-outline', 'دستیار مدیریت کلاس', 'راهکارهای تربیتی و مدیریت کلاس (پیشنهاد، نه تشخیص)'],
          ['mic-outline', 'تبدیل گفتار به نوشتار', 'با دکمهٔ «با صدا بگو» در همین صفحه'],
          ['scan-outline', 'اسکن و تحلیل اسناد', 'استخراج متن و خلاصهٔ بخشنامه/فرم — در فاز OCR بک‌اند فعال می‌شود'],
          ['chatbubbles-outline', 'دستیار پیام به والدین', 'پیام محترمانه و حرفه‌ای، آمادهٔ ارسال با ابزار بیرونی'],
        ].map(([icon, title, sub]) => (
          <Card key={title} style={{ marginBottom: 9, paddingVertical: 11 }}
            onPress={() => { if (title.includes('اسکن')) flash('اسکن اسناد (OCR) در فاز بک‌اند فعال می‌شود؛ فعلاً سند را در «بایگانی اسناد» نگه دار.'); else if (title.includes('والدین')) setMode('parent'); else if (title.includes('آزمون')) setMode('quiz'); else if (title.includes('طرح درس')) setMode('lesson'); else if (title.includes('محتوا')) setMode('content'); else if (title.includes('نگارش') || title.includes('گزارش')) setMode('writing'); else if (title.includes('مدیریت کلاس')) setMode('analysis'); }}>
            <Row gap={12}>
              <Ionicons name={icon as any} size={21} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700" size={13}>{title}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 2 }}>{sub}</T>
              </View>
            </Row>
          </Card>
        ))}

        <Card style={{ marginTop: 16, paddingVertical: 13 }}>
          <Row gap={12}>
            <Ionicons name="shield-checkmark-outline" size={24} color={theme.success} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              در موضوعات تربیتی، دستیار فقط «پیشنهاد» می‌دهد؛ نه تشخیص قطعی و نه حکم دربارهٔ دانش‌آموز. اطلاعات هویتی و تحصیلی دانش‌آموزان برای آموزش مدل عمومی استفاده نمی‌شود.
            </T>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
