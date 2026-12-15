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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, TextInput, ActivityIndicator, Image, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { Header } from '../../components/Header';
import { T, Row, useTheme, useLayout, Pill } from '../../components/ui';
import { useStore, uid } from '../../lib/store';
import { parseNumberedQuestions } from '../../lib/domain/teacher';
import { todayKeyJ, toFa } from '../../lib/persian';
import { askTeacherAI, type ChatTurn, type EngineName } from '../../lib/teacher/aiRemote';
import {
  geminiKeyPool, getGeminiKeys, addGeminiKey, removeGeminiKey, looksLikeGeminiKey,
  keyTail, resetGeminiKeyStates, geminiKeyState,
} from '../../lib/teacher/aiKey';
import {
  addGroqKey, getGroqKeys, removeGroqKey, looksLikeGroqKey, groqKeyPool,
  resetGroqKeyStates, groqKeyState,
} from '../../lib/teacher/groqKey';
import { sharedKeys, refreshSharedKeys } from '../../lib/teacher/keyFeed';
import { parseActionsFromText, describeActionFa, applyAiAction, stripActionBlocks, type AiAction } from '../../lib/teacher/aiActions';
import { speakFa, stopSpeak, isTtsSupported } from '../../lib/tts';
import { generateTeacherAI, parseRequest, type AiMeta } from '../../lib/teacher/aiLocal';
import { startVoice, isVoiceSupported, voiceErrorFa, type VoiceHandle } from '../../lib/voice';
import { generateTeachingImage, expandImagePrompt, imageEngineLabelFa, type ImageEngineName } from '../../lib/teacher/imageGen';
import { inferRequestMode } from '../../lib/teacher/requestIntent';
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
  kind?: 'image';
  image?: { uri: string; engine: ImageEngineName };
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
  const [imgBusy, setImgBusy] = useState(false);
  const imgBusyRef = useRef(false);
  const [flashMsg, setFlashMsg] = useState('');
  const [showEngine, setShowEngine] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [keyVer, setKeyVer] = useState(0);
  const pool = useMemo(() => geminiKeyPool(), [keyVer]);
  const groqPool = useMemo(() => groqKeyPool(), [keyVer]);
  const personalKeys = useMemo(() => getGeminiKeys(), [keyVer]);
  const personalGroq = useMemo(() => getGroqKeys(), [keyVer]);
  const sharedGemini = useMemo(() => sharedKeys('gemini'), [keyVer]);
  const sharedGroq = useMemo(() => sharedKeys('groq'), [keyVer]);
  const hasKey = pool.length > 0 || groqPool.length > 0;
  const [listening, setListening] = useState(false);
  const [voiceChat, setVoiceChat] = useState(false);
  const voiceChatRef = useRef(false);
  const listeningRef = useRef(false);
  const gotVoiceRef = useRef(false);
  const busyRef = useRef(false);
  const handleRef = useRef<VoiceHandle | null>(null);
  const voiceOk = isVoiceSupported();
  const historyRef = useRef<ChatTurn[]>([]);
  const sendRef = useRef<() => void>(() => {});
  const [actionState, setActionState] = useState<Record<string, { status: 'done' | 'error' | 'canceled'; msg?: string }>>({});
  const scrollRef = useRef<ScrollView>(null);
  const scrollAiModesIntoView = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);

  const tGreeting = useTourTarget('ai-modes', scrollAiModesIntoView);
  const tInput = useTourTarget('ai-form');
  const tActions = useTourTarget('ai-actions');

  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(''), 3500); };
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
    return () => clearTimeout(t);
  }, [messages.length]);

  // کلیدهای مشترک همهٔ کاربران (تعبیه‌شده در نسخه یا فهرست زنده) — بی‌صدا و بدون وقفه
  useEffect(() => {
    refreshSharedKeys().then(() => setKeyVer((v) => v + 1)).catch(() => {});
  }, []);

  /* ---------------- گفت‌وگو با هوش مصنوعی واقعی ---------------- */

  /** خواندن پاسخ در گفت‌وگوی صوتی یا وقتی معلم صریحاً پاسخ گفتاری خواسته است */
  const speakReply = (text: string, force = false) => {
    if (!voiceChatRef.current && !force) return;
    if (!isTtsSupported()) { flash('پاسخ گفتاری روی این دستگاه/مرورگر پشتیبانی نمی‌شود؛ متن را بخوان.'); return; }
    speakFa(text, () => {
      if (voiceChatRef.current && !busyRef.current) startListening(true);
    });
  };

  const runAssistant = async (prompt: string, keyless = false, speakAloud = false) => {
    const aid = uid();
    busyRef.current = true;
    setBusy(true);
    setMessages((m) => [...m, { id: aid, role: 'assistant', text: '', prompt, status: 'pending' }]);
    const res = await askTeacherAI(historyRef.current, {
      apiKeys: keyless ? [] : pool,
      groqKeys: keyless ? [] : groqPool,
      onDelta: (full) => setMessages((m) => m.map((x) => (x.id === aid ? { ...x, text: full } : x))),
    });
    if (res.ok) {
      historyRef.current = [...historyRef.current, { role: 'assistant', content: res.text }];
      setMessages((m) => m.map((x) => (x.id === aid ? {
        ...x, text: res.text, status: 'done' as const, engine: res.engine, note: res.note, keyTail: res.keyTail,
      } : x)));
      busyRef.current = false;
      setBusy(false);
      speakReply(res.text, speakAloud);
    } else {
      setMessages((m) => m.map((x) => (x.id === aid ? {
        ...x, text: res.message, status: 'error' as const, errorCode: res.code, retryAfterSec: res.retryAfterSec, engine: res.engine,
      } : x)));
      busyRef.current = false;
      setBusy(false);
    }
  };

  const send = () => {
    const t = input.trim();
    if (!t) { flash('درخواستت را بنویس… مثلاً: «یک آزمون کوتاه ریاضی برای فردا بساز»'); return; }
    if (busy || imgBusyRef.current) { flash('هوش مصنوعی در حال نوشتن یا ساخت تصویر است…'); return; }
    const mode = inferRequestMode(t);
    setInput('');
    // مسیر درخواست خودکار است: تصویر→تصویرساز، صوت→پاسخ متنی + خواندن با TTS، متن→چت عادی.
    if (mode === 'image') {
      runImage(t);
      return;
    }
    setMessages((m) => [...m, { id: uid(), role: 'user', text: t }]);
    historyRef.current = [...historyRef.current, { role: 'user', content: t }];
    runAssistant(t, false, mode === 'voice');
  };
  sendRef.current = send;

  const retry = (m: ChatMsg) => {
    if (m.kind === 'image') {
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      runImage(m.prompt || '');
      return;
    }
    if (busy) return;
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    runAssistant(m.prompt || '', false, inferRequestMode(m.prompt || '') === 'voice');
  };

  /** پاسخ آفلاین محدود — فقط با درخواست صریح معلم، صادقانه برچسب‌دار */
  const offlineAnswer = (m: ChatMsg) => {
    const prompt = m.prompt || '';
    const r = generateTeacherAI(prompt, 'auto', { teacherName: data.profile?.teacherName || undefined });
    setMessages((prev) => [...prev, { id: uid(), role: 'assistant', text: r.body, prompt, status: 'offline' as const }]);
  };

  /* ---------------- تصویرسازی آموزشی — Cloudflare FLUX ← SiliconFlow ← Pollinations ---------------- */

  /** ساخت تصویر از روی درخواست معلم؛ پرامپت انگلیسی را خودِ هوش مصنوعی می‌نویسد */
  const runImage = async (request: string) => {
    const req = (request || '').trim();
    if (!req) { flash('اول بنویس چه تصویری می‌خواهی — مثلاً: «تصویر گردش زمین به دور خورشید»'); return; }
    if (busyRef.current || imgBusyRef.current) { flash('صبر کن تا کار قبلی تمام شود…'); return; }
    imgBusyRef.current = true;
    setImgBusy(true);
    const mid = uid();
    setMessages((m) => [...m, { id: uid(), role: 'user', text: req }, { id: mid, role: 'assistant', text: '', prompt: req, status: 'pending', kind: 'image' }]);
    try {
      const en = await expandImagePrompt(req);
      const img = await generateTeachingImage(en);
      setMessages((m) => m.map((x) => (x.id === mid ? {
        ...x,
        status: 'done' as const,
        text: `تصویر آموزشی برای: «${req.slice(0, 90)}»`,
        image: { uri: img.uri, engine: img.engine },
        note: `پرامپت تصویر: ${en.slice(0, 150)}`,
      } : x)));
    } catch {
      setMessages((m) => m.map((x) => (x.id === mid ? {
        ...x,
        status: 'error' as const,
        text: 'ساخت تصویر ناموفق بود. دوباره تلاش کن.',
        errorCode: 'unknown' as const,
      } : x)));
    } finally {
      imgBusyRef.current = false;
      setImgBusy(false);
    }
  };

  /** دانلود تصویر — در وب مستقیم؛ در اندروید فعلاً ذخیرهٔ مستقیم نداریم */
  const downloadImage = (uri: string) => {
    if (Platform.OS === 'web') {
      try {
        const doc = (globalThis as any).document;
        const a = doc.createElement('a');
        a.href = uri;
        a.download = 'moallemyar-image.png';
        doc.body.appendChild(a);
        a.click();
        a.remove();
        return;
      } catch { /* fallthrough */ }
    }
    flash('ذخیرهٔ مستقیم تصویر فعلاً در نسخهٔ وب فعال است؛ در اندروید اسکرین‌شات بگیر.');
  };

  const newChat = () => {
    historyRef.current = [];
    setMessages([]);
  };

  /* ---------------- موتور هوش مصنوعی (کلید Gemini) ---------------- */

  const saveKey = () => {
    const k = keyInput.trim();
    if (looksLikeGroqKey(k)) {
      addGroqKey(k);
      setKeyInput('');
      setKeyVer((v) => v + 1);
      flash('کلید Groq به بانک اضافه شد ✓ در چرخش خودکار قرار گرفت.');
      return;
    }
    if (looksLikeGeminiKey(k)) {
      addGeminiKey(k);
      setKeyInput('');
      setKeyVer((v) => v + 1);
      flash('کلید Gemini به بانک اضافه شد ✓ در چرخش خودکار قرار گرفت.');
      return;
    }
    flash('شکل کلید درست نیست؛ کلید Google با AIza/AQ و کلید Groq با gsk_ شروع می‌شود.');
  };

  const removeKey = (key: string, bank: 'gemini' | 'groq') => {
    if (bank === 'groq') removeGroqKey(key);
    else removeGeminiKey(key);
    setKeyVer((v) => v + 1);
    flash('کلید حذف شد.');
  };

  const rechargeAll = () => {
    resetGeminiKeyStates();
    resetGroqKeyStates();
    refreshSharedKeys({ force: true }).finally(() => setKeyVer((v) => v + 1));
    flash('همهٔ کلیدها شارژ شدند و دوباره در چرخش قرار گرفتند ✓');
  };

  const keyStatusFa = (st: { status: string; retryAt?: number }): { label: string; color: string } => {
    if (st.status === 'bad') return { label: 'نامعتبر', color: theme.danger };
    if (st.status === 'limit' && st.retryAt && Date.now() < st.retryAt) {
      const min = Math.max(1, Math.ceil((st.retryAt - Date.now()) / 60000));
      return { label: `سهمیه تا ${toFa(min)} دقیقهٔ دیگر`, color: theme.warning };
    }
    return { label: 'فعال', color: theme.success };
  };

  /** شروع گوش‌دادن — در حالت «گفت‌وگوی صوتی» پس از پایان گفتارِ معلم، خودکار ارسال می‌شود */
  const startListening = (auto = false) => {
    if (busyRef.current || listeningRef.current) return;
    if (!voiceOk) { flash('تشخیص صوت روی این دستگاه/مرورگر فعال نیست؛ متن را بنویس.'); return; }
    gotVoiceRef.current = false;
    stopSpeak();
    const h = startVoice(
      (text) => { gotVoiceRef.current = true; setInput(text); },
      () => {
        setListening(false);
        listeningRef.current = false;
        if (voiceChatRef.current && gotVoiceRef.current) {
          setTimeout(() => sendRef.current(), 250); // ارسال خودکار در گفت‌وگوی صوتی
        }
      },
      (code) => {
        setListening(false);
        listeningRef.current = false;
        flash(voiceErrorFa(code));
        if (voiceChatRef.current) { setVoiceChat(false); voiceChatRef.current = false; }
      },
    );
    if (h) {
      handleRef.current = h;
      listeningRef.current = true;
      setListening(true);
      if (!auto) flash('گوش می‌دهم… درخواستت را بگو 🎙️');
    } else {
      flash('تشخیص صوت شروع نشد؛ متن را بنویس.');
    }
  };

  const toggleVoice = () => {
    if (listening) { handleRef.current?.stop(); setListening(false); listeningRef.current = false; return; }
    startListening(false);
  };

  const toggleVoiceChat = () => {
    const on = !voiceChat;
    setVoiceChat(on);
    voiceChatRef.current = on;
    stopSpeak();
    if (on) {
      if (!voiceOk) {
        flash('تشخیص صوت روی این دستگاه/مرورگر فعال نیست؛ متن را بنویس.');
        setVoiceChat(false);
        voiceChatRef.current = false;
        return;
      }
      flash('گفت‌وگوی صوتی روشن شد؛ درخواستت را بگو و پاسخ را بشنو 🎙️');
      startListening(true);
    } else {
      flash('گفت‌وگوی صوتی خاموش شد.');
    }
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

  /* ---------------- فرمان‌های اجرایی هوش مصنوعی (با تأیید معلم) ---------------- */

  const runAction = (m: ChatMsg, a: AiAction, idx: number) => {
    const key = `${m.id}:${idx}`;
    const r = applyAiAction(data, a, { uid, todayKey: todayKeyJ(), year: data.academicYear });
    if (r.ok) {
      update(() => r.next);
      setActionState((s) => ({ ...s, [key]: { status: 'done', msg: r.message } }));
      flash(r.message);
    } else {
      setActionState((s) => ({ ...s, [key]: { status: 'error', msg: r.message } }));
      flash(r.message);
    }
  };

  const renderActions = (m: ChatMsg) => {
    const acts = parseActionsFromText(m.text);
    if (!acts.length) return null;
    return (
      <View style={{ gap: 8, marginTop: 6 }}>
        {acts.map((a, i) => {
          const key = `${m.id}:${i}`;
          const st = actionState[key];
          return (
            <View key={key} style={{ backgroundColor: theme.primarySoft, borderRadius: 14, padding: 11, gap: 8, borderWidth: 1, borderColor: theme.primary + '33' }}>
              <Row gap={6} style={{ alignItems: 'flex-start' }}>
                <Ionicons name="flash-outline" size={15} color={theme.primary} style={{ marginTop: 2 }} />
                <T size={12} weight="800" color={theme.primary} style={{ flex: 1, textAlign: 'right', lineHeight: 21 }}>{describeActionFa(a)}</T>
              </Row>
              {st?.status === 'done' ? (
                <Row gap={5}><Ionicons name="checkmark-circle" size={15} color={theme.success} /><T size={11.5} weight="700" color={theme.success} style={{ flex: 1, textAlign: 'right' }}>{st.msg}</T></Row>
              ) : st?.status === 'error' ? (
                <Row gap={5}><Ionicons name="alert-circle" size={15} color={theme.danger} /><T size={11.5} weight="700" color={theme.danger} style={{ flex: 1, textAlign: 'right' }}>{st.msg}</T></Row>
              ) : st?.status === 'canceled' ? (
                <T size={11.5} weight="700" color={theme.muted} style={{ textAlign: 'right' }}>انصراف داده شد؛ تغییری در برنامه داده نشد.</T>
              ) : (
                <Row gap={8}>
                  <Pressable onPress={() => runAction(m, a, i)} accessibilityLabel="اجرای فرمان"
                    style={{ backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="play" size={13} color="#fff" /><T size={11.5} weight="800" color="#fff">اجرا ✓</T>
                  </Pressable>
                  <Pressable onPress={() => setActionState((s) => ({ ...s, [key]: { status: 'canceled' } }))} accessibilityLabel="انصراف از فرمان"
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="close" size={13} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>انصراف</T>
                  </Pressable>
                </Row>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  /** ردیف‌های کلیدهای یک بانک — کلیدهای مشترک برنامه (همهٔ کاربران) + کلیدهای شخصی این دستگاه */
  const bankRows = (bank: 'gemini' | 'groq') => {
    const shared = bank === 'gemini' ? sharedGemini : sharedGroq;
    const personal = (bank === 'gemini' ? personalKeys : personalGroq).filter((k) => !shared.includes(k));
    const stateOf = (k: string) => (bank === 'groq' ? groqKeyState(k) : geminiKeyState(k));
    return (
      <>
        {shared.map((k) => {
          const st = keyStatusFa(stateOf(k));
          return (
            <Row key={`s-${bank}-${k}`} gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.primarySoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
              <Row gap={6}>
                <Ionicons name="key-outline" size={14} color={theme.primary} />
                <T size={11.5} weight="700" color={theme.primary} style={{ textAlign: 'left' }}>{keyTail(k)}</T>
                <Pill label="کلید برنامه — همهٔ کاربران" color={theme.primary} bg={theme.primary + '18'} />
                <Pill label={st.label} color={st.color} bg={st.color + '18'} />
              </Row>
            </Row>
          );
        })}
        {personal.map((k) => {
          const st = keyStatusFa(stateOf(k));
          return (
            <Row key={`p-${bank}-${k}`} gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.cardAlt, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
              <Row gap={6}>
                <Ionicons name="key-outline" size={14} color={theme.subtext} />
                <T size={11.5} weight="700" color={theme.text} style={{ textAlign: 'left' }}>{keyTail(k)}</T>
                <Pill label={st.label} color={st.color} bg={st.color + '18'} />
              </Row>
              <Pressable onPress={() => removeKey(k, bank)} hitSlop={8} accessibilityLabel={`حذف کلید ${keyTail(k)}`}>
                <Ionicons name="trash-outline" size={15} color={theme.danger} />
              </Pressable>
            </Row>
          );
        })}
        {!shared.length && !personal.length && (
          <T size={11} color={theme.muted} style={{ textAlign: 'right' }}>
            {bank === 'gemini' ? 'هنوز کلید Gemini در چرخش نیست.' : 'هنوز کلید Groq در چرخش نیست (اختیاری — موتور پشتیبان).'}
          </T>
        )}
      </>
    );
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
      <View ref={tActions as any} collapsable={false} style={{ gap: 8, marginTop: 6 }}>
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
            <Pressable onPress={() => runImage(text)} accessibilityLabel="ساخت تصویر برای این درس" style={{ backgroundColor: theme.accent + '18', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
              <Ionicons name="image-outline" size={14} color={theme.accent} /><T size={11.5} weight="700" color={theme.accent}>ساخت تصویر برای این درس</T>
            </Pressable>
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
                  <Pressable onPress={() => { setMessages((prev) => prev.filter((x) => x.id !== m.id)); runAssistant(m.prompt || '', true, inferRequestMode(m.prompt || '') === 'voice'); }} accessibilityLabel="ادامه بدون کلید" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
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
            <T size={12.5} color={theme.muted}>{m.kind === 'image' ? 'در حال ساخت تصویر…' : 'در حال نوشتن…'}</T>
          </Row>
        ) : (
          <>
            <T size={13.5} color={theme.text} style={{ lineHeight: 26, textAlign: 'right' }} selectable>{stripActionBlocks(m.text)}</T>
            {!!m.image && (
              <View style={{ gap: 7, marginTop: 3 }}>
                <Image source={{ uri: m.image.uri }} resizeMode="cover" accessibilityLabel="تصویر ساخته‌شده"
                  style={{ width: '100%', height: 230, borderRadius: 13, backgroundColor: theme.cardAlt }} />
                <Row gap={6}>
                  <Pill label={imageEngineLabelFa(m.image.engine)} color={theme.accent} bg={theme.accent + '1A'} />
                  {Platform.OS === 'web' && (
                    <Pressable onPress={() => downloadImage(m.image!.uri)} accessibilityLabel="دانلود تصویر"
                      style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                      <Ionicons name="download-outline" size={13} color={theme.subtext} />
                      <T size={11} weight="700" color={theme.subtext}>دانلود تصویر</T>
                    </Pressable>
                  )}
                </Row>
              </View>
            )}
            {m.status === 'pending' && <T size={11} color={theme.muted}>▍</T>}
            {m.status === 'done' && m.engine === 'gemini' && <Row gap={5}><Pill label="Google Gemini" color={theme.success} bg={theme.success + '1A'} />{!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}</Row>}
            {m.status === 'done' && m.engine === 'groq' && <Row gap={5}><Pill label="Groq — موتور پشتیبان" color={theme.success} bg={theme.success + '1A'} />{!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}</Row>}
            {m.status === 'done' && m.engine === 'pollinations' && <Pill label="موتور بدون کلید" color={theme.accent} bg={theme.accent + '1A'} />}
            {!!m.note && <T size={10.5} color={theme.muted} style={{ lineHeight: 18 }}>{m.note}</T>}
            {m.status === 'offline' && <Pill label="پاسخ آفلاین — بدون هوش مصنوعی" color={theme.warning} bg={theme.warning + '1A'} />}
            {m.status === 'done' && renderActions(m)}
            {(m.status === 'done' || m.status === 'offline') && renderFooter(m)}
          </>
        )}
      </View>
    </View>
  );

  /* ---------------- صفحه ---------------- */

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="دستیار هوشمند" subtitle={`گفت‌وگوی آنلاین با هوش مصنوعی واقعی${data.profile?.teacherName ? ` • ${data.profile.teacherName}` : ''}`} help="ai" hideSearch helpLabel="راهنمای کار با دستیار هوشمند" />

      {/* پنل بانک کلیدهای هوش مصنوعی — چرخش خودکار بین Gemini ← Groq؛ کلیدهای شخصی فقط روی همین دستگاه */}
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
              ? `✅ ${toFa(pool.length + groqPool.length)} کلید در چرخش خودکار است (Gemini ← Groq ← موتور بدون کلید). اگر سهمیهٔ موتوری پر شود، خودکار موتور بعدی فعال می‌شود و کار تو متوقف نمی‌شود.`
              : 'الان از «موتور بدون کلید» با سهمیهٔ محدود استفاده می‌شود. کلیدهای رایگان Google Gemini یا Groq را اضافه کن تا سهمیهٔ بسیار بالاتری داشته باشی.'}
          </T>

          {/* Google Gemini */}
          <Row gap={6}><Ionicons name="logo-google" size={14} color={theme.primary} /><T size={11.5} weight="800" color={theme.text}>Google Gemini — موتور اصلی</T></Row>
          {bankRows('gemini')}

          {/* Groq */}
          <Row gap={6}><Ionicons name="flash-outline" size={14} color={theme.primary} /><T size={11.5} weight="800" color={theme.text}>Groq — موتور پشتیبان</T></Row>
          {bankRows('groq')}

          {/* افزودن کلید */}
          <TextInput
            value={keyInput}
            onChangeText={setKeyInput}
            placeholder="کلید جدید را بچسبان (AIza… / AQ.… / gsk_…) و «افزودن» بزن"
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
            دریافت کلید رایگان: aistudio.google.com/apikey (Google) و console.groq.com (Groq) — با حساب کاربری، بدون کارت بانکی. کلیدهای شخصی فقط روی همین دستگاه می‌مانند؛ «کلیدهای برنامه» کلیدهایی هستند که برای همهٔ کاربرانِ نسخهٔ برنامه فعالند.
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
            <T size={11} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? `موتورهای کلیددار فعال${groqPool.length ? ' — Gemini + Groq' : ' — Gemini'}` : 'موتور بدون کلید — افزودن کلید برای سهمیهٔ بالا'}</T>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 210, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
        >
          <View ref={tGreeting as any} collapsable={false}>
          <Row gap={8} style={{ marginBottom: 14 }}>
            <Pressable onPress={newChat} accessibilityLabel="گفت‌وگوی جدید"
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Ionicons name="add" size={15} color={theme.subtext} />
              <T size={11.5} weight="700" color={theme.subtext}>گفت‌وگوی جدید</T>
            </Pressable>
            <Pressable onPress={toggleVoiceChat} accessibilityLabel="گفت‌وگوی صوتی"
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: voiceChat ? theme.primarySoft : theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Ionicons name={voiceChat ? 'volume-high-outline' : 'volume-mute-outline'} size={15} color={voiceChat ? theme.primary : theme.subtext} />
              <T size={11.5} weight="700" color={voiceChat ? theme.primary : theme.subtext}>گفت‌وگوی صوتی</T>
            </Pressable>
            <Pressable onPress={() => setShowEngine((v) => !v)} accessibilityLabel="موتور هوش مصنوعی"
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Ionicons name="hardware-chip-outline" size={15} color={hasKey ? theme.success : theme.subtext} />
              <T size={11.5} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? (groqPool.length ? 'Gemini + Groq' : 'Gemini') : 'موتور بدون کلید'}</T>
            </Pressable>
            <Pressable onPress={() => { const t = input.trim(); if (t) setInput(''); runImage(t); }} accessibilityLabel="تصویرسازی" disabled={imgBusy}
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: imgBusy ? theme.primarySoft : theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 }}>
              {imgBusy ? <ActivityIndicator size="small" color={theme.primary} /> : <Ionicons name="image-outline" size={15} color={theme.accent} />}
              <T size={11.5} weight="700" color={theme.accent}>تصویرسازی</T>
            </Pressable>
          </Row>
          </View>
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
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }}>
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
