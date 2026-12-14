/**
 * معلم‌یار — دستیار هوشمند (گفت‌وگوی آنلاین با هوش مصنوعی واقعی)
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * دستیار هوشمند — چت مینیمال مثل دستیارهای هوش مصنوعی حرفه‌ای (نمونه: Claude)
 * • خروجی با هوش مصنوعی واقعی و آنلاین (بدون کلید — سرویس Pollinations) و به‌شکل جریانی (streaming)
 * • حالت خالی تمیز وسط‌چین؛ باکس ورودی پایین صفحه، بالای نوار آیکون‌ها
 * • خطاها صادقانه اعلام می‌شوند (+ «تلاش مجدد» و «پاسخ آفلاین محدود»)
 * • پس از «تأیید این خروجی»، دکمه‌های «افزودن به طرح درس / بانک سؤال / امتحانات / بایگانی» ظاهر می‌شود
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Row, useTheme, useLayout, Pill } from '../../components/ui';
import { useStore, uid } from '../../lib/store';
import { parseNumberedQuestions } from '../../lib/domain/teacher';
import { todayKeyJ, toFa } from '../../lib/persian';
import { askTeacherAI, type ChatTurn, type EngineName } from '../../lib/teacher/aiRemote';
import {
  geminiKeyPool, getGeminiKeys, addGeminiKey, removeGeminiKey, looksLikeGeminiKey, envGeminiKey,
  keyTail, resetGeminiKeyStates, geminiKeyState,
} from '../../lib/teacher/aiKey';
import { generateTeacherAI, parseRequest, type AiMeta } from '../../lib/teacher/aiLocal';
import { startVoice, isVoiceSupported, voiceErrorFa, type VoiceHandle } from '../../lib/voice';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { useTourTarget } from '../../components/tour/registry';

type ChatMsg = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  prompt?: string;
  status?: 'pending' | 'done' | 'error' | 'offline';
  errorCode?: 'limit' | 'network' | 'unknown' | 'key';
  retryAfterSec?: number;
  approved?: boolean;
  engine?: EngineName;
  note?: string;
  keyTail?: string;
};

const metaFromPrompt = (prompt: string): AiMeta | null => {
  try { return parseRequest(prompt); } catch { return null; }
};

/** دستیار هوشمند — گفت‌وگوی آنلاین با هوش مصنوعی واقعی */
export function AiAssistant() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth, gutter } = useLayout();
  const { data, update } = useStore();

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [flashMsg, setFlashMsg] = useState('');
  const [showEngine, setShowEngine] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [keyVer, setKeyVer] = useState(0);
  const pool = useMemo(() => geminiKeyPool(), [keyVer]);
  const personalKeys = useMemo(() => getGeminiKeys(), [keyVer]);
  const hasKey = pool.length > 0;
  const [listening, setListening] = useState(false);
  const handleRef = useRef<VoiceHandle | null>(null);
  const voiceOk = isVoiceSupported();
  const historyRef = useRef<ChatTurn[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  const tGreeting = useTourTarget('ai-modes');
  const tInput = useTourTarget('ai-form');
  const tActions = useTourTarget('ai-actions');

  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(''), 3500); };
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
    return () => clearTimeout(t);
  }, [messages.length]);

  /* ---------------- گفت‌وگو با هوش مصنوعی واقعی ---------------- */

  const runAssistant = async (prompt: string, keyless = false) => {
    const aid = uid();
    setBusy(true);
    setMessages((m) => [...m, { id: aid, role: 'assistant', text: '', prompt, status: 'pending' }]);
    const res = await askTeacherAI(historyRef.current, {
      apiKeys: keyless ? [] : pool,
      onDelta: (full) => setMessages((m) => m.map((x) => (x.id === aid ? { ...x, text: full } : x))),
    });
    if (res.ok) {
      historyRef.current = [...historyRef.current, { role: 'assistant', content: res.text }];
      setMessages((m) => m.map((x) => (x.id === aid ? {
        ...x, text: res.text, status: 'done' as const, engine: res.engine, note: res.note, keyTail: res.keyTail,
      } : x)));
    } else {
      setMessages((m) => m.map((x) => (x.id === aid ? {
        ...x, text: res.message, status: 'error' as const, errorCode: res.code, retryAfterSec: res.retryAfterSec, engine: res.engine,
      } : x)));
    }
    setBusy(false);
  };

  const send = () => {
    const t = input.trim();
    if (!t) { flash('درخواستت را بنویس… مثلاً: «یک آزمون کوتاه ریاضی برای فردا بساز»'); return; }
    if (busy) { flash('هوش مصنوعی در حال نوشتن است…'); return; }
    setInput('');
    setMessages((m) => [...m, { id: uid(), role: 'user', text: t }]);
    historyRef.current = [...historyRef.current, { role: 'user', content: t }];
    runAssistant(t);
  };

  const retry = (m: ChatMsg) => {
    if (busy) return;
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    runAssistant(m.prompt || '');
  };

  /** پاسخ آفلاین محدود — فقط با درخواست صریح معلم، صادقانه برچسب‌دار */
  const offlineAnswer = (m: ChatMsg) => {
    const prompt = m.prompt || '';
    const r = generateTeacherAI(prompt, 'auto', { teacherName: data.profile?.teacherName || undefined });
    setMessages((prev) => [...prev, { id: uid(), role: 'assistant', text: r.body, prompt, status: 'offline' as const }]);
  };

  const newChat = () => {
    historyRef.current = [];
    setMessages([]);
  };

  /* ---------------- موتور هوش مصنوعی (کلید Gemini) ---------------- */

  const saveKey = () => {
    const k = keyInput.trim();
    if (!looksLikeGeminiKey(k)) { flash('شکل کلید درست نیست؛ کلید Google با AIza یا AQ شروع می‌شود.'); return; }
    addGeminiKey(k);
    setKeyInput('');
    setKeyVer((v) => v + 1);
    flash('کلید به بانک اضافه شد ✓ در چرخش خودکار قرار گرفت.');
  };

  const removeKey = (key: string) => {
    removeGeminiKey(key);
    setKeyVer((v) => v + 1);
    flash('کلید حذف شد.');
  };

  const rechargeAll = () => {
    resetGeminiKeyStates();
    setKeyVer((v) => v + 1);
    flash('همهٔ کلیدها شارژ شدند و دوباره در چرخش قرار گرفتند ✓');
  };

  const keyStatusFa = (key: string): { label: string; color: string } => {
    const st = geminiKeyState(key);
    if (st.status === 'bad') return { label: 'نامعتبر', color: theme.danger };
    if (st.status === 'limit' && st.retryAt && Date.now() < st.retryAt) {
      const min = Math.max(1, Math.ceil((st.retryAt - Date.now()) / 60000));
      return { label: `سهمیه تا ${toFa(min)} دقیقهٔ دیگر`, color: theme.warning };
    }
    return { label: 'فعال', color: theme.success };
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

  const copyResult = async (text: string) => {
    const ok = await copyText(text);
    flash(ok ? 'متن کپی شد ✓' : 'کپی ممکن نشد.');
  };
  const shareResult = async (text: string) => {
    const r = await shareText('خروجی دستیار هوشمند معلم‌یار', text);
    flash(r === 'copied' ? 'متن کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'shared' ? 'آمادهٔ اشتراک‌گذاری شد.' : 'اشتراک‌گذاری ممکن نشد.');
  };

  const addToLessonPlan = (text: string, prompt: string) => {
    const meta = metaFromPrompt(prompt);
    update((d) => ({
      ...d,
      lessonPlans: [{
        id: uid(), grade: meta?.grade || '', subject: meta?.subject || '',
        topic: meta?.topic || prompt.slice(0, 60), kind: 'روزانه' as const,
        body: text, dateKey: todayKeyJ(), year: d.academicYear,
      }, ...(d.lessonPlans || [])],
    }));
    flash('به «طرح درس‌ها» اضافه شد ✓');
  };

  const addToBank = (text: string, prompt: string) => {
    const lines = parseNumberedQuestions(text);
    if (!lines.length) { flash('در این خروجی سؤال شماره‌داری پیدا نشد.'); return; }
    const meta = metaFromPrompt(prompt);
    update((d) => ({
      ...d,
      questions: [...(d.questions || []), ...lines.map((q) => ({
        id: uid(), grade: meta?.grade || '', subject: meta?.subject || '',
        chapter: meta?.topic || '', type: (/الف\)|گزینه/.test(q) ? 'چهارگزینه‌ای' : 'تشریحی') as 'چهارگزینه‌ای' | 'تشریحی',
        text: q, answer: '', difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }))],
    }));
    flash(`${toFa(lines.length)} سؤال به «بانک سؤال» اضافه شد ✓`);
  };

  const addToExams = (text: string, prompt: string) => {
    const lines = parseNumberedQuestions(text);
    const meta = metaFromPrompt(prompt);
    update((d) => {
      const qs = lines.map((q) => ({
        id: uid(), grade: meta?.grade || '', subject: meta?.subject || '',
        chapter: meta?.topic || '', type: (/الف\)|گزینه/.test(q) ? 'چهارگزینه‌ای' : 'تشریحی') as 'چهارگزینه‌ای' | 'تشریحی',
        text: q, answer: '', difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }));
      return {
        ...d,
        questions: [...(d.questions || []), ...qs],
        teacherExams: [{
          id: uid(), title: prompt.slice(0, 50) || 'آزمون دستیار هوشمند', grade: meta?.grade || '', subject: meta?.subject || '',
          chapter: meta?.topic || '', dateKey: todayKeyJ(), durationMin: meta?.minutes || 45,
          questionIds: qs.map((q) => q.id), year: d.academicYear,
        }, ...(d.teacherExams || [])],
      };
    });
    flash('به «آزمون‌ساز (امتحانات)» اضافه شد ✓');
  };

  const addToDocs = (text: string, prompt: string) => {
    const meta = metaFromPrompt(prompt);
    update((d) => ({
      ...d,
      documents: [{
        id: uid(), title: (meta?.topic || prompt.slice(0, 50) || 'خروجی دستیار هوشمند'), category: 'دستیار هوشمند', updated: todayKeyJ(),
        summary: prompt.slice(0, 90), url: '',
        sections: [{ id: uid(), title: 'متن کامل', body: text }],
      }, ...(d.documents || [])],
    }));
    flash('در «بایگانی اسناد» ذخیره شد ✓');
  };

  const addToPlanner = (text: string, prompt: string) => {
    update((d) => ({
      ...d,
      plans: [{
        id: uid(), title: prompt.slice(0, 60) || 'اقدام از خروجی دستیار', note: text.slice(0, 200),
        priority: 'medium' as const, status: 'todo' as const, dueDate: todayKeyJ(), rating: 0,
      }, ...(d.plans || [])],
    }));
    flash('به «کارهای من» اضافه شد ✓');
  };

  /* ---------------- رندر پیام‌ها ---------------- */

  const renderFooter = (m: ChatMsg) => {
    const isApproved = !!m.approved;
    const text = m.text;
    const prompt = m.prompt || '';
    const quizLike = /آزمون|امتحان|سؤال|سوال|تستی|چهارگزینه/.test(prompt);
    const lessonLike = /طرح درس|برنامهٔ تدریس|سناریو|درس‌نامه|تدریس|کاربرگ|محتوا/.test(prompt);
    const docLike = /نامه|پیام|اطلاعیه|والدین|ولی|گزارش|بایگانی/.test(prompt);
    const planLike = /برنامه|کارهای|اقدام|تحلیل|برنامه‌ریزی/.test(prompt);
    return (
      <View style={{ gap: 8, marginTop: 6 }}>
        <Row gap={14}>
          <Pressable onPress={() => copyResult(text)} hitSlop={6} accessibilityLabel="کپی خروجی"><Row gap={4}><Ionicons name="copy-outline" size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>کپی</T></Row></Pressable>
          <Pressable onPress={() => shareResult(text)} hitSlop={6} accessibilityLabel="اشتراک‌گذاری"><Row gap={4}><Ionicons name="share-social-outline" size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>اشتراک</T></Row></Pressable>
          {!isApproved && (
            <Pressable onPress={() => setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, approved: true } : x)))} hitSlop={6} accessibilityLabel="تأیید خروجی">
              <Row gap={4}><Ionicons name="checkmark-circle-outline" size={15} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>تأیید این خروجی ✓</T></Row>
            </Pressable>
          )}
        </Row>
        {isApproved && (
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 }}>
            {lessonLike && (
              <Pressable onPress={() => addToLessonPlan(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="school-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به طرح درس</T>
              </Pressable>
            )}
            {quizLike && (
              <>
                <Pressable onPress={() => addToBank(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                  <Ionicons name="help-circle-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به بانک سؤال</T>
                </Pressable>
                <Pressable onPress={() => addToExams(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                  <Ionicons name="document-text-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به امتحانات (آزمون‌ساز)</T>
                </Pressable>
              </>
            )}
            {docLike && (
              <Pressable onPress={() => addToDocs(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="archive-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>ذخیره در بایگانی اسناد</T>
              </Pressable>
            )}
            {planLike && (
              <Pressable onPress={() => addToPlanner(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="list-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به کارهای من</T>
              </Pressable>
            )}
            <Pressable onPress={() => addToDocs(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
              <Ionicons name="archive-outline" size={14} color={theme.accent} /><T size={11.5} weight="700" color={theme.accent}>ذخیره در بایگانی</T>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const renderAssistant = (m: ChatMsg) => (
    <View key={m.id} style={{ marginBottom: 18, flexDirection: 'row-reverse', gap: 9 }}>
      <Ionicons name="sparkles" size={18} color={theme.primary} style={{ marginTop: 4 }} />
      <View style={{ flex: 1, gap: 7 }}>
        {m.status === 'error' ? (
          <View style={{ backgroundColor: theme.danger + '12', borderRadius: 14, padding: 11, gap: 9 }}>
            <T size={12.5} color={theme.danger} style={{ lineHeight: 22, textAlign: 'right' }}>{m.text}</T>
            <Row gap={9}>
              {m.errorCode === 'key' ? (
                <>
                  <Pressable onPress={() => setShowEngine(true)} accessibilityLabel="ویرایش کلید" style={{ backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="key-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">ویرایش یا حذف کلید</T>
                  </Pressable>
                  <Pressable onPress={() => { setMessages((prev) => prev.filter((x) => x.id !== m.id)); runAssistant(m.prompt || '', true); }} accessibilityLabel="ادامه بدون کلید" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>ادامه با موتور بدون کلید</T>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable onPress={() => retry(m)} accessibilityLabel="تلاش مجدد" style={{ backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="refresh" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">تلاش مجدد</T>
                  </Pressable>
                  <Pressable onPress={() => offlineAnswer(m)} accessibilityLabel="پاسخ آفلاین" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>پاسخ آفلاین (محدود)</T>
                  </Pressable>
                </>
              )}
            </Row>
          </View>
        ) : m.status === 'pending' && !m.text ? (
          <Row gap={8}>
            <ActivityIndicator size="small" color={theme.primary} />
            <T size={12.5} color={theme.muted}>در حال نوشتن…</T>
          </Row>
        ) : (
          <>
            <T size={13.5} color={theme.text} style={{ lineHeight: 26, textAlign: 'right' }} selectable>{m.text}</T>
            {m.status === 'pending' && <T size={11} color={theme.muted}>▍</T>}
            {m.status === 'done' && m.engine === 'gemini' && <Row gap={5}><Pill label="Google Gemini" color={theme.success} bg={theme.success + '1A'} />{!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}</Row>}
            {m.status === 'done' && m.engine === 'pollinations' && <Pill label="موتور بدون کلید" color={theme.accent} bg={theme.accent + '1A'} />}
            {!!m.note && <T size={10.5} color={theme.muted} style={{ lineHeight: 18 }}>{m.note}</T>}
            {m.status === 'offline' && <Pill label="پاسخ آفلاین — بدون هوش مصنوعی" color={theme.warning} bg={theme.warning + '1A'} />}
            {(m.status === 'done' || m.status === 'offline') && renderFooter(m)}
          </>
        )}
      </View>
    </View>
  );

  /* ---------------- صفحه ---------------- */

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="دستیار هوشمند" subtitle={`گفت‌وگوی آنلاین با هوش مصنوعی واقعی${data.profile?.teacherName ? ` • ${data.profile.teacherName}` : ''}`} />

      {/* پنل بانک کلیدهای هوش مصنوعی — چرخش خودکار؛ کلیدها فقط روی همین دستگاه */}
      {showEngine && (
        <View style={{ marginHorizontal: gutter, marginTop: 10, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, gap: 9, maxWidth: 640, alignSelf: 'center', width: '100%' }}>
          <Row gap={7} style={{ justifyContent: 'space-between' }}>
            <Row gap={7}>
              <Ionicons name="hardware-chip-outline" size={16} color={theme.primary} />
              <T size={12.5} weight="800" color={theme.text}>بانک کلیدهای هوش مصنوعی</T>
            </Row>
            <Pressable onPress={() => setShowEngine(false)} hitSlop={8} accessibilityLabel="بستن">
              <Ionicons name="close" size={17} color={theme.muted} />
            </Pressable>
          </Row>
          <T size={11.5} color={theme.subtext} style={{ lineHeight: 21, textAlign: 'right' }}>
            {hasKey
              ? `✅ ${toFa(pool.length)} کلید در چرخش خودکار است؛ اگر سهمیهٔ یکی تمام شود، خودکار کلید بعدی فعال می‌شود و با «شارژ» سهمیه‌ها دوباره برمی‌گردند.`
              : 'الان از «موتور بدون کلید» با سهمیهٔ محدود استفاده می‌شود. کلیدهای رایگان Google Gemini را اضافه کن تا سهمیهٔ بسیار بالاتری داشته باشی.'}
          </T>

          {/* کلیدها */}
          {!!envGeminiKey() && (
            <Row gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.primarySoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
              <Row gap={6}>
                <Ionicons name="key-outline" size={14} color={theme.primary} />
                <T size={11.5} weight="700" color={theme.primary} style={{ textAlign: 'left' }}>{keyTail(envGeminiKey())}</T>
                <Pill label="کلید پیش‌فرض برنامه" color={theme.primary} bg={theme.primary + '18'} />
              </Row>
            </Row>
          )}
          {personalKeys.map((k) => {
            const st = keyStatusFa(k);
            return (
              <Row key={k} gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.cardAlt, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
                <Row gap={6}>
                  <Ionicons name="key-outline" size={14} color={theme.subtext} />
                  <T size={11.5} weight="700" color={theme.text} style={{ textAlign: 'left' }}>{keyTail(k)}</T>
                  <Pill label={st.label} color={st.color} bg={st.color + '18'} />
                </Row>
                <Pressable onPress={() => removeKey(k)} hitSlop={8} accessibilityLabel={`حذف کلید ${keyTail(k)}`}>
                  <Ionicons name="trash-outline" size={15} color={theme.danger} />
                </Pressable>
              </Row>
            );
          })}

          {/* افزودن کلید */}
          <TextInput
            value={keyInput}
            onChangeText={setKeyInput}
            placeholder="کلید جدید را بچسبان (AIza… یا AQ.…) و «افزودن» بزن"
            placeholderTextColor={theme.muted}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, color: theme.text, fontSize: 12.5, textAlign: 'left' }}
          />
          <Row gap={8}>
            <Pressable onPress={saveKey} accessibilityLabel="افزودن کلید" style={{ backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
              <Ionicons name="add-circle-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">افزودن کلید</T>
            </Pressable>
            <Pressable onPress={rechargeAll} accessibilityLabel="شارژ مجدد همه" style={{ backgroundColor: theme.success + '18', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
              <Ionicons name="refresh" size={14} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>شارژ مجدد همه</T>
            </Pressable>
          </Row>
          <T size={10.5} color={theme.muted} style={{ lineHeight: 19, textAlign: 'right' }}>
            دریافت کلید رایگان: aistudio.google.com/apikey — با حساب گوگل، بدون کارت بانکی. می‌توانی چند کلید بسازی و همه را اینجا اضافه کنی. کلیدها فقط روی همین دستگاه ذخیره می‌شوند.
          </T>
        </View>
      )}

      {messages.length === 0 ? (
        <View ref={tGreeting as any} collapsable={false} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 13, paddingBottom: insets.bottom + 130, paddingHorizontal: gutter }}>
          <Ionicons name="sparkles" size={46} color={theme.primary} />
          <T size={21} weight="800" color={theme.text}>چه کمکی می‌تونم بکنم؟</T>
          <T size={12.5} color={theme.muted} style={{ textAlign: 'center', maxWidth: 310, lineHeight: 23 }}>
            اینجا هوش مصنوعی واقعی و آنلاین معلم‌یار است؛ درخواستت را بنویس یا با میکروفون بگو تا خروجی واقعی بسازم.
          </T>
          <Pressable onPress={() => setShowEngine((v) => !v)} accessibilityLabel="موتور هوش مصنوعی"
            style={{ flexDirection: 'row-reverse', gap: 6, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, marginTop: 6 }}>
            <Ionicons name="hardware-chip-outline" size={15} color={hasKey ? theme.success : theme.subtext} />
            <T size={11} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? 'Google Gemini — فعال (سهمیهٔ بالا)' : 'موتور بدون کلید — افزایش سهمیه با Gemini'}</T>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 210, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
        >
          <Row gap={8} style={{ marginBottom: 14 }}>
            <Pressable onPress={newChat} accessibilityLabel="گفت‌وگوی جدید"
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Ionicons name="add" size={15} color={theme.subtext} />
              <T size={11.5} weight="700" color={theme.subtext}>گفت‌وگوی جدید</T>
            </Pressable>
            <Pressable onPress={() => setShowEngine((v) => !v)} accessibilityLabel="موتور هوش مصنوعی"
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Ionicons name="hardware-chip-outline" size={15} color={hasKey ? theme.success : theme.subtext} />
              <T size={11.5} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? 'Gemini' : 'موتور بدون کلید'}</T>
            </Pressable>
          </Row>
          {messages.map((m) => (
            m.role === 'user' ? (
              <View key={m.id} style={{ alignSelf: 'flex-start', backgroundColor: theme.primary, borderRadius: 17, borderBottomRightRadius: 5, padding: 11, maxWidth: '86%', marginBottom: 14 }}>
                <T size={13} color="#fff" style={{ lineHeight: 23, textAlign: 'right' }}>{m.text}</T>
              </View>
            ) : renderAssistant(m)
          ))}
        </ScrollView>
      )}

      {/* باکس ورودی چت — پایین صفحه، بالای نوار آیکون‌ها، وسط‌چین */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 96, paddingHorizontal: gutter }}>
        <View ref={tInput as any} collapsable={false}
          style={{ width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: theme.card, borderRadius: 28, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 8, paddingVertical: 7,
            shadowColor: theme.shadow, shadowOpacity: theme.dark ? 0.5 : 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 14 }}>
          {!!flashMsg && <T size={11} weight="700" color={theme.primary} style={{ textAlign: 'center', marginBottom: 5 }}>{flashMsg}</T>}
          <View ref={tActions as any} collapsable={false} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="از معلم‌یار بپرس…"
              placeholderTextColor={theme.muted}
              multiline
              style={{ flex: 1, paddingHorizontal: 10, paddingVertical: 8, color: theme.text, fontSize: 13.5, textAlign: 'right', maxHeight: 96, backgroundColor: 'transparent' }}
            />
            <Pressable onPress={toggleVoice} accessibilityLabel="گفتن با صدا" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: listening ? theme.danger : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={listening ? 'stop-circle-outline' : 'mic-outline'} size={20} color={listening ? '#fff' : theme.primary} />
            </Pressable>
            <Pressable onPress={send} accessibilityLabel="ارسال درخواست" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
