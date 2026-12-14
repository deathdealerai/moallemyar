/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * دستیار هوشمند — گفت‌وگومحور (مثل چت‌باکس هوش مصنوعی‌ها)
 * معلم درخواستش را می‌نویسد/می‌گوید، دستیار خروجی دقیق می‌سازد؛
 * اگر ابهامی باشد می‌پرسد و با پاسخ معلم خروجی نهایی را دقیق می‌کند.
 * پس از تأیید معلم، خروجی با «افزودن به…» در جای درست ذخیره می‌شود.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, Pressable, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Row, useTheme, useLayout, Pill } from '../../components/ui';
import { useStore, uid } from '../../lib/store';
import { parseNumberedQuestions } from '../../lib/domain/teacher';
import { todayKeyJ, toFa } from '../../lib/persian';
import { generateTeacherAI, describeMeta, type AiResult, type AiClarify } from '../../lib/teacher/aiLocal';
import { startVoice, isVoiceSupported, voiceErrorFa, type VoiceHandle } from '../../lib/voice';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { useTourTarget } from '../../components/tour/registry';

type ChatMsg = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  prompt?: string;
  result?: AiResult;
};

const GREETING = `سلام! 👋 من دستیار هوشمند معلم‌یارم.

چه کمکی می‌تونم بکنم؟ درخواستت را همین‌جا بنویس یا بگو؛ مثلاً:
• «کاربرگ تمرین فضا و حجم برای هنر هفتم بساز»
• «آزمون ۱۰ سؤالی ریاضی طراحی کن»
• «به ولی دانش‌آموز پیام بده که در تکالیف کوتاهی می‌کند»
• «برای درس کسرها طرح درس با فعالیت گروهی بنویس»

اگر چیزی از درخواستت مبهم باشد، اول می‌پرسم و بعد خروجی دقیق می‌سازم. هر خروجی یک پیش‌نویس قابل ویرایش است و بعد از تأیید تو، با دکمه‌های «افزودن به…» ذخیره می‌شود.`;

/** ۲) دستیار هوش مصنوعی اختصاصی معلم — گفت‌وگومحور، حاضر در همهٔ قسمت‌ها */
export function AiAssistant() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();

  const [messages, setMessages] = useState<ChatMsg[]>([{ id: 'greeting', role: 'assistant', text: GREETING }]);
  const [input, setInput] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [approved, setApproved] = useState<Record<string, boolean>>({});
  const [flashMsg, setFlashMsg] = useState('');
  const [listening, setListening] = useState(false);
  const handleRef = useRef<VoiceHandle | null>(null);
  const voiceOk = isVoiceSupported();
  const lastPromptRef = useRef('');
  const scrollRef = useRef<ScrollView>(null);

  const tGreeting = useTourTarget('ai-modes');
  const tInput = useTourTarget('ai-form');
  const tActions = useTourTarget('ai-actions');

  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(''), 3500); };
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
    return () => clearTimeout(t);
  }, [messages.length]);

  /* ---------------- گفت‌وگو ---------------- */

  const ask = (text?: string, ans?: Record<string, string>) => {
    const t = (text ?? input).trim();
    if (!t) { flash('درخواستت را بنویس یا بگو؛ مثلاً: «کاربرگ تمرین فضا و حجم برای هنر هفتم»'); return; }
    lastPromptRef.current = t;
    const usedAnswers = ans || answers;
    const result = generateTeacherAI(t, 'auto', {
      teacherName: data.profile?.teacherName || undefined,
      answers: usedAnswers,
    });
    setMessages((m) => [...m,
      { id: uid(), role: 'user', text: t },
      { id: uid(), role: 'assistant', text: result.body, prompt: t, result },
    ]);
    setInput('');
  };

  /** با پاسخ‌های شفاف‌سازی، خروجی نهایی و دقیق ساخته می‌شود */
  const refine = (m: ChatMsg) => {
    const prompt = m.prompt || lastPromptRef.current;
    if (!prompt) return;
    const summary = Object.entries(answers).filter(([, v]) => (v || '').trim()).map(([k, v]) => `${k}: ${v}`).join('، ');
    const result = generateTeacherAI(prompt, 'auto', {
      teacherName: data.profile?.teacherName || undefined,
      answers,
    });
    setMessages((prev) => [...prev,
      ...(summary ? [{ id: uid(), role: 'user' as const, text: `پاسخ‌های من: ${summary}` }] : []),
      { id: uid(), role: 'assistant', text: result.body, prompt, result },
    ]);
  };

  const toggleVoice = () => {
    if (listening) { handleRef.current?.stop(); setListening(false); return; }
    if (!voiceOk) { flash('تشخیص صوت روی این دستگاه/مرورگر فعال نیست؛ متن را بنویس.'); return; }
    const h = startVoice(
      (text) => setInput(text),
      () => setListening(false),
      (code) => { setListening(false); flash(voiceErrorFa(code)); },
    );
    if (h) { handleRef.current = h; setListening(true); flash('گوش می‌دهم… درخواستت را بگو 🎙️'); }
  };

  /* ---------------- تأیید و ذخیرهٔ خروجی ---------------- */

  const copyResult = async (result: AiResult) => {
    const ok = await copyText(result.body);
    flash(ok ? 'متن کپی شد ✓' : 'کپی ممکن نشد.');
  };
  const shareResult = async (result: AiResult) => {
    const r = await shareText(result.title, result.body);
    flash(r === 'copied' ? 'متن کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'shared' ? 'آمادهٔ اشتراک‌گذاری شد.' : 'اشتراک‌گذاری ممکن نشد.');
  };

  const addToLessonPlan = (result: AiResult, prompt: string) => {
    update((d) => ({
      ...d,
      lessonPlans: [{
        id: uid(), grade: result.meta.grade || '', subject: result.meta.subject || '',
        topic: result.meta.topic || prompt.slice(0, 60), kind: 'روزانه' as const,
        body: result.body, dateKey: todayKeyJ(), year: d.academicYear,
      }, ...(d.lessonPlans || [])],
    }));
    flash('به «طرح درس‌ها» اضافه شد ✓');
  };

  const addToBank = (result: AiResult) => {
    const lines = parseNumberedQuestions(result.body);
    if (!lines.length) { flash('در این خروجی سؤال شماره‌داری پیدا نشد.'); return; }
    update((d) => ({
      ...d,
      questions: [...(d.questions || []), ...lines.map((text) => ({
        id: uid(), grade: result.meta.grade || '', subject: result.meta.subject || '',
        chapter: result.meta.topic || '', type: 'تشریحی' as const, text, answer: '',
        difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }))],
    }));
    flash(`${toFa(lines.length)} سؤال به «بانک سؤال» اضافه شد ✓`);
  };

  const addToExams = (result: AiResult, prompt: string) => {
    const lines = parseNumberedQuestions(result.body);
    update((d) => {
      const qs = lines.map((text) => ({
        id: uid(), grade: result.meta.grade || '', subject: result.meta.subject || '',
        chapter: result.meta.topic || '', type: 'تشریحی' as const, text, answer: '',
        difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }));
      return {
        ...d,
        questions: [...(d.questions || []), ...qs],
        teacherExams: [{
          id: uid(), title: result.title, grade: result.meta.grade || '', subject: result.meta.subject || '',
          chapter: result.meta.topic || prompt.slice(0, 40), dateKey: todayKeyJ(), durationMin: 45,
          questionIds: qs.map((q) => q.id), year: d.academicYear,
        }, ...(d.teacherExams || [])],
      };
    });
    flash('به «آزمون‌ساز (امتحانات)» اضافه شد ✓');
  };

  const addToDocs = (result: AiResult, prompt: string) => {
    update((d) => ({
      ...d,
      documents: [{
        id: uid(), title: result.title, category: 'دستیار هوشمند', updated: todayKeyJ(),
        summary: prompt.slice(0, 90), url: '',
        sections: [{ id: uid(), title: result.title, body: result.body }],
      }, ...(d.documents || [])],
    }));
    flash('در «بایگانی اسناد» ذخیره شد ✓');
  };

  const addToPlanner = (result: AiResult, prompt: string) => {
    update((d) => ({
      ...d,
      plans: [{
        id: uid(), title: result.title, note: prompt.slice(0, 90),
        priority: 'medium' as const, status: 'todo' as const, dueDate: todayKeyJ(), rating: 0,
      }, ...(d.plans || [])],
    }));
    flash('به «کارهای من» اضافه شد ✓');
  };

  /* ---------------- رندر پیام‌ها ---------------- */

  const renderClarify = (result: AiResult, m: ChatMsg) => (
    <View style={{ borderWidth: 1, borderColor: theme.warning + '66', borderRadius: 12, padding: 10, marginTop: 10, gap: 10 }}>
      <Row gap={6}>
        <Ionicons name="help-circle-outline" size={16} color={theme.warning} />
        <T size={11.5} weight="800" color={theme.warning}>برای خروجی دقیق‌تر، چند پاسخ کوتاه بده</T>
      </Row>
      {result.clarify.map((q: AiClarify) => (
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
          <TextInput
            value={answers[q.id] || ''}
            onChangeText={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
            placeholder="یا پاسخ خودت را بنویس…"
            placeholderTextColor={theme.muted}
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, color: theme.text, fontSize: 12, textAlign: 'right' }}
          />
        </View>
      ))}
      <Pressable onPress={() => refine(m)} accessibilityRole="button" accessibilityLabel="ساخت خروجی دقیق"
        style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 10, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}>
        <Ionicons name="sparkles-outline" size={16} color="#fff" />
        <T size={12.5} weight="800" color="#fff">ساخت خروجی دقیق با این پاسخ‌ها</T>
      </Pressable>
    </View>
  );

  const renderActions = (result: AiResult, m: ChatMsg) => {
    const isApproved = !!approved[m.id];
    const prompt = m.prompt || '';
    return (
      <View style={{ marginTop: 10, gap: 8 }}>
        <Row gap={8}>
          <Pressable onPress={() => copyResult(result)} hitSlop={6} accessibilityLabel="کپی خروجی"><Row gap={4}><Ionicons name="copy-outline" size={16} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>کپی</T></Row></Pressable>
          <Pressable onPress={() => shareResult(result)} hitSlop={6} accessibilityLabel="اشتراک‌گذاری"><Row gap={4}><Ionicons name="share-social-outline" size={16} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>اشتراک</T></Row></Pressable>
          {!isApproved && (
            <Pressable onPress={() => setApproved((a) => ({ ...a, [m.id]: true }))} hitSlop={6} accessibilityLabel="تأیید خروجی">
              <Row gap={4}><Ionicons name="checkmark-circle-outline" size={16} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>تأیید این خروجی ✓</T></Row>
            </Pressable>
          )}
        </Row>
        {isApproved && (
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 }}>
            {(result.mode === 'lesson' || result.mode === 'content') && (
              <Pressable onPress={() => addToLessonPlan(result, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="school-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به طرح درس</T>
              </Pressable>
            )}
            {result.mode === 'quiz' && (
              <>
                <Pressable onPress={() => addToBank(result)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                  <Ionicons name="help-circle-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به بانک سؤال</T>
                </Pressable>
                <Pressable onPress={() => addToExams(result, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                  <Ionicons name="document-text-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به امتحانات (آزمون‌ساز)</T>
                </Pressable>
              </>
            )}
            {(result.mode === 'writing' || result.mode === 'parent') && (
              <Pressable onPress={() => addToDocs(result, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="archive-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>ذخیره در بایگانی اسناد</T>
              </Pressable>
            )}
            {result.mode === 'analysis' && (
              <Pressable onPress={() => addToPlanner(result, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="list-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به کارهای من</T>
              </Pressable>
            )}
            <Pressable onPress={() => addToDocs(result, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
              <Ionicons name="archive-outline" size={14} color={theme.accent} /><T size={11.5} weight="700" color={theme.accent}>ذخیره در بایگانی</T>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const renderAssistant = (m: ChatMsg) => {
    const result = m.result;
    return (
      <View key={m.id} style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, marginBottom: 12 }}>
        {!!result && (
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            <Pill label="نیازمند بازبینی معلم" color={theme.warning} bg={theme.warning + '1A'} />
            {describeMeta(result.meta).map((c, i) => (
              <Pill key={c} label={c} color={i % 2 ? theme.accent : theme.primary} bg={(i % 2 ? theme.accent : theme.primary) + '18'} />
            ))}
          </View>
        )}
        <T size={13} color={theme.text} style={{ lineHeight: 24, textAlign: 'right' }} selectable>{m.text}</T>
        {!!result && !!result.data.length && (
          <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 10, marginTop: 10, gap: 5 }}>
            <T size={11.5} weight="800" color={theme.subtext}>داده‌های دقیق</T>
            {result.data.map((d) => (
              <Row key={d.label} style={{ justifyContent: 'space-between' }}>
                <T size={11.5} color={theme.muted}>{d.label}</T>
                <T size={11.5} weight="700" color={theme.text}>{d.value}</T>
              </Row>
            ))}
          </View>
        )}
        {!!result && !!result.nextSteps.length && (
          <View style={{ marginTop: 10, gap: 5 }}>
            <T size={11.5} weight="800" color={theme.subtext}>گام‌های بعدی پیشنهادی</T>
            {result.nextSteps.map((st, i) => (
              <Row key={st} gap={7} style={{ alignItems: 'flex-start' }}>
                <Ionicons name="checkmark-circle-outline" size={15} color={theme.success} />
                <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 19 }}>{i + 1}. {st}</T>
              </Row>
            ))}
          </View>
        )}
        {!!result && !!result.clarify.length && renderClarify(result, m)}
        {!!result && !result.clarify.length && renderActions(result, m)}
      </View>
    );
  };

  /* ---------------- صفحه ---------------- */

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="دستیار هوشمند" subtitle={`گفت‌وگو با دستیار تخصصی معلم${data.profile?.teacherName ? ` • ${data.profile.teacherName}` : ''}`} />
      <ScrollView
        ref={scrollRef}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 280, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
      >
        {messages.map((m) => (
          m.role === 'user' ? (
            <View key={m.id} style={{ alignSelf: 'flex-start', backgroundColor: theme.primary, borderRadius: 16, borderBottomLeftRadius: 5, padding: 11, maxWidth: '86%', marginBottom: 12 }}>
              <T size={13} color="#fff" style={{ lineHeight: 22, textAlign: 'right' }}>{m.text}</T>
            </View>
          ) : m.id === 'greeting' ? (
            <View key={m.id} ref={tGreeting as any} collapsable={false} style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, marginBottom: 12 }}>
              <Row gap={8} style={{ marginBottom: 6 }}>
                <Ionicons name="sparkles-outline" size={20} color={theme.primary} />
                <T size={13} weight="800" color={theme.text}>دستیار هوشمند معلم‌یار</T>
              </Row>
              <T size={12.5} color={theme.subtext} style={{ lineHeight: 23, textAlign: 'right' }}>{m.text}</T>
            </View>
          ) : renderAssistant(m)
        ))}
      </ScrollView>

      {/* باکس چت — شناور در وسط صفحه، کاملاً جلوی چشم و بیرون از نوار آیکون‌ها */}
      <View pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: insets.bottom + 96, justifyContent: 'center', paddingHorizontal: gutter }}>
        <View ref={tInput as any} collapsable={false}
          style={{ width: '100%', maxWidth: 620, alignSelf: 'center', backgroundColor: theme.card, borderRadius: 22, borderWidth: 1, borderColor: theme.border, padding: 10,
            shadowColor: theme.shadow, shadowOpacity: theme.dark ? 0.5 : 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 16 }}>
          <View ref={tActions as any} collapsable={false} style={{ marginBottom: 7 }}>
            <T size={10.5} color={theme.muted} style={{ textAlign: 'center' }}>
              💡 خروجی تأییدشده را با «افزودن به…» در طرح درس، بانک سؤال، امتحانات یا بایگانی ذخیره کن
            </T>
          </View>
          {!!flashMsg && <T size={11.5} weight="700" color={theme.primary} style={{ textAlign: 'center', marginBottom: 5 }}>{flashMsg}</T>}
          <Row gap={8} style={{ alignItems: 'flex-end' }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="درخواستت را بنویس… مثلاً: کاربرگ تمرین فضا و حجم برای هنر هفتم"
              placeholderTextColor={theme.muted}
              multiline
              style={{ flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, color: theme.text, fontSize: 13, textAlign: 'right', maxHeight: 96, backgroundColor: theme.bg }}
            />
            <Pressable onPress={toggleVoice} accessibilityLabel="گفتن با صدا" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: listening ? theme.danger : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={listening ? 'stop-circle-outline' : 'mic-outline'} size={20} color={listening ? '#fff' : theme.primary} />
            </Pressable>
            <Pressable onPress={() => ask()} accessibilityLabel="ارسال درخواست" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </Row>
        </View>
      </View>
    </View>
  );
}
