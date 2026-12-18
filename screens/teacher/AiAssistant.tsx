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
 * • پس از «تأیید این خروجی»، دکمه‌های «افزودن به طرح درس / بانک سؤال / امتحانات» ظاهر می‌شود
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, TextInput, ActivityIndicator, Image, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { primaryActionColor } from '../../lib/theme';
import { SvgXml } from 'react-native-svg';
import { Header } from '../../components/Header';
import { T, Row, useTheme, useLayout, Pill } from '../../components/ui';
import { ImageLightbox } from '../../components/ImageLightbox';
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
import {
  generateTeachingImage, expandImagePromptDetailed, imageEngineLabelFa, isInfographicRequest,
  canUseFallbackImagePrompt, ImagePromptUnavailableError, type ImageEngineName,
} from '../../lib/teacher/imageGen';
import { buildInfographicContent, buildInfographicSvg, infographicDimensions, InfographicContentError, type InfographicContent } from '../../lib/teacher/infographic';
import { transferVisual, type VisualTransferMode } from '../../lib/teacher/infographicExport';
import { inferRequestMode } from '../../lib/teacher/requestIntent';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { useTourTarget } from '../../components/tour/registry';
import { loadAiChat, saveAiChat, aiChatHistory } from '../../lib/aiChat';

type ChatMsg = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  prompt?: string;
  status?: 'pending' | 'done' | 'error' | 'offline';
  errorCode?: 'limit' | 'network' | 'unknown' | 'key' | 'imagePrompt' | 'infographicUnverified';
  retryAfterSec?: number;
  approved?: boolean;
  rejected?: boolean;
  feedback?: string;
  correction?: string;
  engine?: EngineName;
  note?: string;
  keyTail?: string;
  kind?: 'image';
  infographic?: InfographicContent;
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
  const [imageMode, setImageMode] = useState(false);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);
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
  const visualRefs = useRef<Record<string, any>>({});
  const highResInfographicRefs = useRef<Record<string, any>>({});
  const exportBusyRef = useRef(false);
  const scrollAiModesIntoView = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);

  const tGreeting = useTourTarget('ai-modes', scrollAiModesIntoView);
  const tInput = useTourTarget('ai-form');
  const tActions = useTourTarget('ai-actions');

  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(''), 3500); };
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
    return () => clearTimeout(t);
  }, [messages.length]);

  /* ماندگاری گفت‌وگو: عوض‌شدن تب یا بستن برنامه دیگر چت‌های قبلی را پاک نمی‌کند */
  const chatHydratedRef = useRef(false);
  const messagesRef = useRef<ChatMsg[]>([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => {
    let alive = true;
    void loadAiChat<ChatMsg>().then((loaded) => {
      if (!alive) return;
      // اگر کاربر در همین لحظه پیامی فرستاده باشد، چیزی را بازنویسی نمی‌کنیم
      if (loaded.length && messagesRef.current.length === 0) {
        setMessages(loaded);
        historyRef.current = aiChatHistory(loaded);
      }
      chatHydratedRef.current = true;
    });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!chatHydratedRef.current) return;
    const t = setTimeout(() => { void saveAiChat(messages); }, 500);
    return () => clearTimeout(t);
  }, [messages]);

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
    try {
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
      }
    } catch {
      // هر خطای غیرمنتظره باید کارت بازیابی بسازد و قفل «در حال نوشتن» را آزاد کند.
      setMessages((m) => m.map((x) => (x.id === aid ? {
        ...x, text: 'پاسخ کامل نشد؛ اتصال را بررسی کن و دوباره تلاش کن.', status: 'error' as const, errorCode: 'network' as const,
      } : x)));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const send = () => {
    const t = input.trim();
    if (!t) { flash('درخواستت را بنویس… مثلاً: «یک آزمون کوتاه ریاضی برای فردا بساز»'); return; }
    if (busyRef.current || imgBusyRef.current) { flash('هوش مصنوعی در حال نوشتن یا ساخت تصویر است…'); return; }
    const mode = inferRequestMode(t);
    const makeImage = imageMode || mode === 'image';
    setInput('');
    setImageMode(false);
    // حالت انتخاب‌شده در نوار ورودی یا تشخیص خودکار: تصویر→تصویرساز، صوت→پاسخ گفتاری، متن→چت.
    if (makeImage) {
      runImage(t);
      return;
    }
    setMessages((m) => [...m, { id: uid(), role: 'user', text: t }]);
    historyRef.current = [...historyRef.current, { role: 'user', content: t }];
    runAssistant(t, false, mode === 'voice');
  };
  sendRef.current = send;

  const retry = (m: ChatMsg) => {
    if (busyRef.current || imgBusyRef.current) return;
    if (m.kind === 'image') {
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      runImage(m.prompt || '', { feedback: m.correction });
      return;
    }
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

  /** ساخت تصویر از روی درخواست دقیق معلم؛ اینفوگرافیک‌ها با نوشتهٔ برداری و خوانا تولید می‌شوند. */
  const runImage = async (request: string, opts?: { feedback?: string }) => {
    const req = (request || '').trim();
    const feedback = (opts?.feedback || '').trim();
    if (!req) { flash('اول بنویس چه تصویری می‌خواهی — مثلاً: «تصویر گردش زمین به دور خورشید»'); return; }
    if (busyRef.current || imgBusyRef.current) { flash('صبر کن تا کار قبلی تمام شود…'); return; }
    imgBusyRef.current = true;
    setImgBusy(true);
    const mid = uid();
    setMessages((m) => [
      ...m,
      { id: uid(), role: 'user', text: req },
      ...(feedback ? [{ id: uid(), role: 'user' as const, text: `اصلاحیه برای همین تصویر: ${feedback}` }] : []),
      { id: mid, role: 'assistant', text: '', prompt: req, correction: feedback || undefined, status: 'pending', kind: 'image' },
    ]);
    try {
      if (isInfographicRequest(req)) {
        const infographic = await buildInfographicContent(req, { correction: feedback || undefined, apiKeys: pool, groqKeys: groqPool });
        setMessages((m) => m.map((x) => (x.id === mid ? {
          ...x,
          status: 'done' as const,
          text: `اینفوگرافیک «${infographic.title}» آماده شد.`,
          infographic,
          note: undefined,
        } : x)));
        return;
      }

      const expanded = await expandImagePromptDetailed(req, { correction: feedback || undefined, apiKeys: pool, groqKeys: groqPool });
      if (expanded.source === 'fallback' && !canUseFallbackImagePrompt(req)) throw new ImagePromptUnavailableError(expanded.remoteCode);
      const img = await generateTeachingImage(expanded.prompt);
      setMessages((m) => m.map((x) => (x.id === mid ? {
        ...x,
        status: 'done' as const,
        text: `تصویر ساخته‌شده بر اساس درخواست: «${req.slice(0, 90)}»`,
        image: { uri: img.uri, engine: img.engine },
        note: expanded.source === 'fallback' ? 'درخواست انگلیسی شما مستقیماً استفاده شد.' : undefined,
      } : x)));
    } catch (error) {
      const promptFailed = error instanceof ImagePromptUnavailableError;
      const infographicError = error instanceof InfographicContentError ? error : null;
      const remoteCode = infographicError?.remoteCode;
      const message = promptFailed
        ? error.message
        : infographicError?.failure === 'ai-unavailable'
          ? remoteCode === 'key'
            ? 'پاسخ اینفوگرافیک از موتور هوش مصنوعی دریافت نشد؛ کلید تنظیم‌شده معتبر نیست. کلید را اصلاح کن یا دوباره تلاش کن.'
            : remoteCode === 'limit'
              ? 'سهمیهٔ موتورهای هوش مصنوعی موقتاً در دسترس نیست؛ کمی بعد دوباره تلاش کن.'
              : remoteCode === 'network'
                ? 'اتصال به موتورهای هوش مصنوعی برقرار نشد؛ اینترنت را بررسی کن و دوباره تلاش کن.'
                : 'پاسخی از موتورهای هوش مصنوعی دریافت نشد؛ دوباره تلاش کن.'
          : infographicError?.failure === 'invalid-content'
            ? 'پاسخ هوش مصنوعی دریافت شد، اما عنوان، تعداد یا ساختار آن با درخواست نخواند؛ یک تلاش اصلاحی هم انجام شد. موضوع را دقیق‌تر بنویس یا دوباره تلاش کن.'
            : 'ساخت تصویر ناموفق بود. دوباره تلاش کن.';
      const errorCode = promptFailed ? 'imagePrompt'
        : infographicError?.failure === 'invalid-content' ? 'infographicUnverified'
        : remoteCode || 'unknown';
      setMessages((m) => m.map((x) => (x.id === mid ? {
        ...x,
        status: 'error' as const,
        text: message,
        errorCode,
      } : x)));
    } finally {
      imgBusyRef.current = false;
      setImgBusy(false);
    }
  };

  /** کپی، اشتراک یا ذخیرهٔ خودِ تصویر/اینفوگرافیک (PNG) در وب و موبایل */
  const transferVisualOutput = async (m: ChatMsg, mode: VisualTransferMode) => {
    if (exportBusyRef.current) { flash('در حال آماده‌کردن فایل تصویر هستم…'); return; }
    exportBusyRef.current = true;
    setTransferBusy(true);
    const title = m.infographic?.title || m.prompt || 'اینفوگرافیک معلم‌یار';
    try {
      const result = await transferVisual({
        ref: Platform.OS !== 'web' && m.infographic ? highResInfographicRefs.current[m.id] : visualRefs.current[m.id],
        svg: m.infographic ? buildInfographicSvg(m.infographic) : undefined,
        title,
      }, mode);
      const message = result === 'copied' ? 'خودِ تصویر روی کلیپ‌بورد کپی شد ✓'
        : result === 'shared' ? 'فایل PNG در منوی اشتراک‌گذاری آماده است ✓'
        : result === 'saved' ? 'اینفوگرافیک PNG ذخیره شد ✓'
        : result === 'downloaded' ? 'فایل PNG دانلود شد؛ حالا می‌توانی آن را بفرستی ✓'
        : result === 'cancelled' ? 'ذخیرهٔ فایل لغو شد.'
        : result === 'unsupported' && mode === 'copy' ? 'این دستگاه/مرورگر کپی تصویر را پشتیبانی نمی‌کند؛ «ذخیرهٔ PNG» را بزن.'
        : result === 'unsupported' ? 'اشتراک فایل تصویر پشتیبانی نشد؛ فایل PNG را ذخیره کن.'
        : 'آماده‌سازی تصویر ناموفق شد؛ دوباره تلاش کن.';
      flash(message);
    } finally {
      exportBusyRef.current = false;
      setTransferBusy(false);
    }
  };

  const newChat = () => {
    historyRef.current = [];
    setMessages([]);
    setInput('');
    setImageMode(false);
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
                    style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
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

  /* ---------------- بازبینی خروجی‌ها ---------------- */

  const approveOutput = (id: string) => {
    setMessages((prev) => prev.map((x) => x.id === id ? { ...x, approved: true, rejected: false } : x));
  };
  const rejectOutput = (id: string) => {
    // خروجی ردشده واقعاً از نما و حافظهٔ موقت کنار می‌رود؛ درخواست باقی می‌ماند تا با بازخورد دوباره ساخته شود.
    setMessages((prev) => prev.map((x) => x.id === id ? {
      ...x, approved: false, rejected: true, feedback: '', text: '', image: undefined, infographic: undefined, note: undefined,
    } : x));
  };
  const reviseRejectedOutput = (m: ChatMsg) => {
    const feedback = (m.feedback || '').trim();
    if (!feedback) { flash('برای بازسازی، کوتاه بنویس چه چیزی باید اصلاح شود.'); return; }
    if (busy || imgBusyRef.current) { flash('صبر کن تا کار قبلی تمام شود…'); return; }
    if (m.kind === 'image') {
      runImage(m.prompt || '', { feedback });
      return;
    }
    const revision = `بازخورد معلم برای اصلاح پاسخ قبلی به درخواست «${m.prompt || ''}»: ${feedback}`;
    historyRef.current = [...historyRef.current, { role: 'user', content: revision }];
    setMessages((prev) => [...prev, { id: uid(), role: 'user', text: `اصلاح خروجی: ${feedback}` }]);
    runAssistant(m.prompt || '', false, inferRequestMode(m.prompt || '') === 'voice');
  };

  /* ---------------- رندر پیام‌ها ---------------- */

  const renderFooter = (m: ChatMsg) => {
    const isApproved = !!m.approved;
    const text = m.text;
    const prompt = m.prompt || '';
    const imageOutput = m.kind === 'image' || !!m.image || !!m.infographic;
    const quizLike = /آزمون|امتحان|سؤال|سوال|تستی|چهارگزینه/.test(prompt);
    const lessonLike = /طرح درس|برنامهٔ تدریس|سناریو|درس‌نامه|تدریس|کاربرگ|محتوا/.test(prompt);
    const planLike = /برنامه|کارهای|اقدام|تحلیل|برنامه‌ریزی/.test(prompt);
    if (m.rejected) return (
      <View ref={tActions as any} collapsable={false} style={{ gap: 9, marginTop: 6, backgroundColor: theme.danger + '0D', borderColor: theme.danger + '45', borderWidth: 1, borderRadius: 15, padding: 12 }}>
        <Row gap={6}>
          <Ionicons name="close-circle" size={17} color={theme.danger} />
          <T size={12} weight="800" color={theme.danger}>این خروجی رد و کنار گذاشته شد</T>
        </Row>
        <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>
          {m.kind === 'image' ? 'بگو کدام بخش تصویر یا محتوایش اشتباه است تا بازسازی دقیق‌تری انجام بدهم.' : 'بازخوردت را بنویس تا پاسخ را با همان اصلاحیه دوباره بسازم.'}
        </T>
        <TextInput
          value={m.feedback || ''}
          onChangeText={(feedback) => setMessages((prev) => prev.map((x) => x.id === m.id ? { ...x, feedback } : x))}
          placeholder={m.kind === 'image' ? 'مثلاً: هر هفت خان را جداگانه با نام درست نشان بده…' : 'چه چیزی را اصلاح کنم؟'}
          placeholderTextColor={theme.muted}
          multiline
          maxLength={500}
          textAlign="right"
          style={{ minHeight: 58, maxHeight: 120, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, color: theme.text, backgroundColor: theme.card, fontSize: 12.5, textAlignVertical: 'top', writingDirection: 'rtl' }}
        />
        <Pressable onPress={() => reviseRejectedOutput(m)} accessibilityRole="button" accessibilityLabel="بازسازی خروجی با بازخورد"
          style={{ alignSelf: 'flex-start', backgroundColor: theme.danger, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row-reverse', gap: 6, alignItems: 'center' }}>
          <Ionicons name="refresh" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">بازسازی با اصلاح من</T>
        </Pressable>
      </View>
    );
    return (
      <View ref={tActions as any} collapsable={false} style={{ gap: 8, marginTop: 6 }}>
        <Row gap={12} style={{ flexWrap: 'wrap' }}>
          <Pressable onPress={() => imageOutput ? transferVisualOutput(m, 'copy') : copyResult(text)} hitSlop={6} accessibilityLabel={imageOutput ? 'کپی تصویر خروجی' : 'کپی متن خروجی'} disabled={imageOutput && transferBusy}>
            <Row gap={4}><Ionicons name={imageOutput ? 'image-outline' : 'copy-outline'} size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>{imageOutput ? 'کپی تصویر' : 'کپی'}</T></Row>
          </Pressable>
          <Pressable onPress={() => imageOutput ? transferVisualOutput(m, 'share') : shareResult(text)} hitSlop={6} accessibilityLabel={imageOutput ? 'اشتراک‌گذاری تصویر خروجی' : 'اشتراک‌گذاری متن خروجی'} disabled={imageOutput && transferBusy}>
            <Row gap={4}><Ionicons name="share-social-outline" size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>{imageOutput ? 'اشتراک تصویر' : 'اشتراک'}</T></Row>
          </Pressable>
          {!isApproved && (
            <>
              <Pressable onPress={() => approveOutput(m.id)} hitSlop={6} accessibilityLabel="تأیید این خروجی">
                <Row gap={4}><Ionicons name="checkmark-circle-outline" size={15} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>تأیید این خروجی ✓</T></Row>
              </Pressable>
              <Pressable onPress={() => rejectOutput(m.id)} hitSlop={6} accessibilityLabel="رد و کنارگذاشتن این خروجی">
                <Row gap={4}><Ionicons name="close-circle-outline" size={15} color={theme.danger} /><T size={11.5} weight="700" color={theme.danger}>رد و کنارگذاشتن</T></Row>
              </Pressable>
            </>
          )}
          {isApproved && <Row gap={4}><Ionicons name="checkmark-circle" size={15} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>تأیید شد</T></Row>}
        </Row>
        {isApproved && m.kind === 'image' && <Pill label="تصویر تأیید شد؛ می‌توانی دریافتش کنی" color={theme.success} bg={theme.success + '18'} />}
        {isApproved && m.kind !== 'image' && (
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
            {planLike && (
              <Pressable onPress={() => addToPlanner(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                <Ionicons name="list-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به کارهای من</T>
              </Pressable>
            )}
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
                  <Pressable onPress={() => setShowEngine(true)} accessibilityLabel="ویرایش کلید" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="key-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">ویرایش یا حذف کلید</T>
                  </Pressable>
                  <Pressable onPress={() => { setMessages((prev) => prev.filter((x) => x.id !== m.id)); runAssistant(m.prompt || '', true, inferRequestMode(m.prompt || '') === 'voice'); }} accessibilityLabel="ادامه بدون کلید" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>ادامه با موتور بدون کلید</T>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable onPress={() => retry(m)} accessibilityLabel="تلاش مجدد" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                    <Ionicons name="refresh" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">تلاش مجدد</T>
                  </Pressable>
                  {m.kind !== 'image' && (
                    <Pressable onPress={() => offlineAnswer(m)} accessibilityLabel="پاسخ آفلاین" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                      <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>پاسخ آفلاین (محدود)</T>
                    </Pressable>
                  )}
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
            {!!m.infographic && (
              <View style={{ gap: 8, marginTop: 3 }}>
                {(() => {
                  const dimensions = infographicDimensions(m.infographic!.items.length);
                  const svg = buildInfographicSvg(m.infographic!);
                  return (
                    <React.Fragment>
                      <View ref={(node) => { visualRefs.current[m.id] = node; }} collapsable={false}
                        accessibilityLabel={`اینفوگرافیک ${m.infographic!.title}`}
                        style={{ width: '100%', aspectRatio: dimensions.width / dimensions.height, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: theme.border, backgroundColor: '#F8F5F0' }}>
                        <SvgXml xml={svg} width="100%" height="100%" />
                      </View>
                      {Platform.OS !== 'web' && (
                        <View ref={(node) => { highResInfographicRefs.current[m.id] = node; }} collapsable={false} pointerEvents="none"
                          style={{ position: 'absolute', left: -4000, top: 0, width: dimensions.width, height: dimensions.height }}>
                          <SvgXml xml={svg} width={dimensions.width} height={dimensions.height} />
                        </View>
                      )}
                    </React.Fragment>
                  );
                })()}
                <Row gap={7} style={{ flexWrap: 'wrap' }}>
                  <Pill label="اینفوگرافیک برداری • نوشته‌های خوانا" color={theme.accent} bg={theme.accent + '1A'} />
                  <Pressable onPress={() => transferVisualOutput(m, 'save')} accessibilityLabel="ذخیره یا دانلود اینفوگرافیک PNG" disabled={transferBusy}
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, flexDirection: 'row-reverse', gap: 5, alignItems: 'center', opacity: transferBusy ? 0.6 : 1 }}>
                    {transferBusy ? <ActivityIndicator size="small" color={theme.subtext} /> : <Ionicons name="download-outline" size={13} color={theme.subtext} />}
                    <T size={11} weight="700" color={theme.subtext}>ذخیره / دانلود PNG</T>
                  </Pressable>
                </Row>
              </View>
            )}
                {!!m.image && (
                  <View style={{ gap: 7, marginTop: 3 }}>
                    {m.image.uri ? (
                      <Pressable
                        onPress={() => m.image?.uri && setLightboxUri(m.image.uri)}
                        accessibilityRole="button"
                        accessibilityLabel="نمایش تمام‌صفحهٔ تصویر ساخته‌شده"
                        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1, borderRadius: 13, cursor: 'pointer' as any })}
                      >
                        <View ref={(node) => { visualRefs.current[m.id] = node; }} collapsable={false}
                          style={{ width: '100%', height: 230, borderRadius: 13, overflow: 'hidden', backgroundColor: theme.cardAlt }}>
                          <Image source={{ uri: m.image.uri }} resizeMode="cover" accessibilityLabel="تصویر ساخته‌شده"
                            style={{ width: '100%', height: '100%' }} />
                        </View>
                        <View pointerEvents="none" style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
                          <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
                          <T size={10.5} weight="700" color="#FFFFFF">تمام‌صفحه</T>
                        </View>
                      </Pressable>
                    ) : (
                      /* تصویر base64 برای ایمنی حجم ذخیره نشد؛ متن و پیوست‌های دیگر پابرجا می‌مانند */
                      <View accessibilityLabel="تصویر قبلی ذخیره نشده است"
                        style={{ width: '100%', height: 96, borderRadius: 13, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16 }}>
                        <Ionicons name="image-outline" size={26} color={theme.muted} />
                        <T size={11.5} color={theme.muted} center style={{ lineHeight: 19 }}>تصویر این پیام برای کاهش حجم ذخیره نشد؛ اگر لازمش داری دوباره بساز.</T>
                      </View>
                    )}
                    <Row gap={6}>
                      <Pill label={imageEngineLabelFa(m.image.engine)} color={theme.accent} bg={theme.accent + '1A'} />
                      {!!m.image.uri && (
                        <Pressable onPress={() => transferVisualOutput(m, 'save')} accessibilityLabel="ذخیره یا دانلود تصویر PNG" disabled={transferBusy}
                          style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, flexDirection: 'row-reverse', gap: 5, alignItems: 'center', opacity: transferBusy ? 0.6 : 1 }}>
                          {transferBusy ? <ActivityIndicator size="small" color={theme.subtext} /> : <Ionicons name="download-outline" size={13} color={theme.subtext} />}
                          <T size={11} weight="700" color={theme.subtext}>ذخیره / دانلود PNG</T>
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
            <Pressable onPress={saveKey} accessibilityLabel="افزودن کلید" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row-reverse', gap: 5, alignItems: 'center' }}>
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
          </Row>
          </View>
          {messages.map((m) => (
            m.role === 'user' ? (
              <View key={m.id} style={{ alignSelf: 'flex-start', backgroundColor: primaryActionColor(theme), borderRadius: 17, borderBottomRightRadius: 5, padding: 11, maxWidth: '86%', marginBottom: 14 }}>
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
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, paddingHorizontal: 4 }}>
            <Pressable onPress={() => setImageMode((v) => !v)} accessibilityRole="button" accessibilityState={{ selected: imageMode }}
              accessibilityLabel={imageMode ? 'خاموش‌کردن حالت تصویرسازی' : 'انتخاب حالت تصویرسازی'}
              style={{ flexDirection: 'row-reverse', gap: 5, alignItems: 'center', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: imageMode ? theme.accent + '20' : theme.cardAlt, borderWidth: 1, borderColor: imageMode ? theme.accent + '66' : theme.border }}>
              <Ionicons name={imageMode ? 'image' : 'image-outline'} size={14} color={imageMode ? theme.accent : theme.subtext} />
              <T size={10.5} weight="800" color={imageMode ? theme.accent : theme.subtext}>{imageMode ? 'حالت تصویر روشن' : 'ساخت تصویر'}</T>
            </Pressable>
            {Platform.OS === 'web' && <T size={10} color={theme.muted}>Enter: ارسال • Shift+Enter: خط تازه</T>}
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 7 }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={imageMode ? 'موضوع تصویر را بنویس…' : 'از معلم‌یار بپرس…'}
              placeholderTextColor={theme.muted}
              multiline
              blurOnSubmit
              submitBehavior="submit"
              returnKeyType="send"
              onSubmitEditing={() => sendRef.current()}
              style={{ flex: 1, paddingHorizontal: 10, paddingVertical: 8, color: theme.text, fontSize: 13.5, textAlign: 'right', maxHeight: 96, backgroundColor: 'transparent' }}
            />
            <Pressable onPress={toggleVoice} accessibilityLabel="گفتن با صدا" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: listening ? theme.danger : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={listening ? 'stop-circle-outline' : 'mic-outline'} size={20} color={listening ? '#fff' : theme.primary} />
            </Pressable>
            <Pressable onPress={send} accessibilityLabel={imageMode ? 'ساخت تصویر از درخواست' : 'ارسال درخواست'} hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: primaryActionColor(theme), alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={imageMode ? 'image' : 'send'} size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* نمای تمام‌صفحهٔ تصویر ساخته‌شده — با یک لمس باز و بسته می‌شود */}
      <ImageLightbox uri={lightboxUri} onClose={() => setLightboxUri(null)} />
    </View>
  );
}
