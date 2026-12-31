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
import { useKeyboardHeight } from '../../lib/keyboard';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '../../lib/icons';
import { primaryActionColor, inkOn } from '../../lib/theme';
import { SvgXml } from 'react-native-svg';
import { Header } from '../../components/Header';
import { T, Row, useTheme, useLayout, Pill, FlashNote } from '../../components/ui';
import { ImageLightbox } from '../../components/ImageLightbox';
import { useStore, uid } from '../../lib/store';
import { parseAiQuestions, countAiQuestions, normalizeQuestionText } from '../../lib/domain/teacher';
import { todayKeyJ, toFa } from '../../lib/persian';
import { askAI, analyzeAI } from '../../lib/teacher/aiClient';
import type { ChatTurn, EngineName } from '../../lib/teacher/aiRemote';
import {
  geminiKeyPool, getGeminiKeys, addGeminiKey, removeGeminiKey, looksLikeGeminiKey,
  keyTail, resetGeminiKeyStates, geminiKeyState, reloadAiKeysFromStore, activeGeminiKey,
  getExtraKeys, addExtraKey, removeExtraKey, looksLikeExtraKey, extraKeyEntries, EXTRA_PROVIDER_IDS,
  extraKeyState, resetExtraKeyStates,
} from '../../lib/teacher/aiKey';
import { hydrateKeyStore } from '../../lib/teacher/keyStore';
import { EXTRA_PROVIDERS } from '../../lib/teacher/extraProviders';
import {
  addGroqKey, getGroqKeys, removeGroqKey, looksLikeGroqKey, groqKeyPool,
  resetGroqKeyStates, groqKeyState, reloadGroqKeysFromStore, activeGroqKey,
} from '../../lib/teacher/groqKey';
import { applyKeyHealth, keyHealthSummary } from '../../lib/teacher/keyHealth';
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
import { exportInfographicPdf, exportInfographicSvg } from '../../lib/teacher/infographicFiles';
import { inferRequestMode } from '../../lib/teacher/requestIntent';
import { copyText } from '../../lib/clipboard';
import { shareText } from '../../lib/share';
import { useTourTarget } from '../../components/tour/registry';
import { Skeleton } from '../../components/motion';
import { loadAiChat, saveAiChat, aiChatHistory, type PersistedAiChatMessage } from '../../lib/aiChat';
import { MAIN_TOOLS, TOOL_CATEGORIES, isToolReady, type ToolItem } from '../../lib/teacher/toolCatalog';
import { followUpsFor } from '../../lib/teacher/followUps';
import { RichText } from '../../components/RichText';
import { buildClassContext } from '../../lib/teacher/context';
import { detectAiCard, type AiCard, type SectionKind } from '../../lib/teacher/cards';
import { printCard } from '../../lib/teacher/cardPrint';
import {
  loadAiThreads, saveAiThreads, searchThreads, starredMessages, threadTitle, threadPreview, createThread,
  type AiThread,
} from '../../lib/aiThreads';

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
  starred?: boolean;
  engine?: EngineName;
  note?: string;
  keyTail?: string;
  /** زمان پاسخ سرور از رویداد done (میلی‌ثانیه) — نمایش «⚡ X ثانیه» */
  ms?: number;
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
  // با کیبورد باز، باکس ورودی به کیبورد می‌چسبد (نه به پایین صفحه)
  const keyboardHeight = useKeyboardHeight();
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
  /** هوش‌های دیگر: ارائه‌دهندهٔ انتخاب‌شده در پنل کلیدها و کلید در حال افزودن */
  const [extraSel, setExtraSel] = useState('');
  const [extraInput, setExtraInput] = useState('');
  const pool = useMemo(() => geminiKeyPool(), [keyVer]);
  const groqPool = useMemo(() => groqKeyPool(), [keyVer]);
  const personalKeys = useMemo(() => getGeminiKeys(), [keyVer]);
  const personalGroq = useMemo(() => getGroqKeys(), [keyVer]);
  const health = useMemo(() => keyHealthSummary(), [keyVer]);
  const hasKey = pool.length > 0 || groqPool.length > 0;

  // کلیدهای ذخیره‌شده روی گوشی را یک‌بار بخوان تا بعد از بستن برنامه هم بمانند
  useEffect(() => {
    let alive = true;
    void hydrateKeyStore().then(() => {
      if (!alive) return;
      reloadAiKeysFromStore();
      reloadGroqKeysFromStore();
      setKeyVer((v) => v + 1);
    });
    return () => { alive = false; };
  }, []);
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
  /* ---------------- فاز ۲ — چند گفتگو، تاریخچه، ابزارها، توقف، اتصال ---------------- */
  const [threads, setThreads] = useState<AiThread[]>([]);
  const [activeId, setActiveId] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [renameId, setRenameId] = useState('');
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [showJump, setShowJump] = useState(false);
  /** پیوست: متنی (text) یا سند PDF/متنی خام برای /api/ai/analyze (data = base64) */
  const [attach, setAttach] = useState<{ name: string; text?: string; mime?: string; data?: string } | null>(null);
  const [streamSec, setStreamSec] = useState(0);
  const [rawTextFor, setRawTextFor] = useState<Record<string, boolean>>({});
  const atBottomRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const stopReqRef = useRef(false);
  const toPersisted = (m: ChatMsg[]): PersistedAiChatMessage[] => m as unknown as PersistedAiChatMessage[];
  const toChat = (m: PersistedAiChatMessage[]): ChatMsg[] => m as unknown as ChatMsg[];
  const locked = () => busyRef.current || imgBusyRef.current;
  const scrollAiModesIntoView = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), []);

  const tGreeting = useTourTarget('ai-modes', scrollAiModesIntoView);
  const tInput = useTourTarget('ai-form');
  const tActions = useTourTarget('ai-actions');

  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(''), 3500); };
  useEffect(() => {
    if (atBottomRef.current) {
      const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
      return () => clearTimeout(t);
    }
  }, [messages.length]);

  /* نشان اتصال: آنلاین/آفلاین مرورگر، لحظه‌ای */
  useEffect(() => {
    // فقط وب: در نیتیو، window همان global است ولی addEventListener ندارد؛
    // همین یک خط باعث «undefined is not a function» و از کار افتادن دستیار
    // روی گوشی می‌شد (رخداد ۱٫۱٫۱۱) در حالی که وب سالم بود.
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    setOnline(navigator.onLine !== false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  /* با باز شدن کیبورد، ناحیه کوچک می‌شود؛ به انتهای گفتگو می‌رویم تا
     آخرین پیام و باکس ورودی هم‌زمان دیده شوند */
  useEffect(() => {
    if (keyboardHeight <= 0) return;
    atBottomRef.current = true;
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [keyboardHeight]);

  /* زمان سپری‌شدهٔ تولید برای هدر پیام در حال نوشتن */
  useEffect(() => {
    if (!busy) { setStreamSec(0); return; }
    const started = Date.now();
    setStreamSec(0);
    const iv = setInterval(() => setStreamSec(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);

  /* ماندگاری گفت‌وگو: عوض‌شدن تب یا بستن برنامه دیگر چت‌های قبلی را پاک نمی‌کند — فاز ۲: چند گفتگویی */
  const chatHydratedRef = useRef(false);
  const messagesRef = useRef<ChatMsg[]>([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      let ts = await loadAiThreads();
      const seed = messagesRef.current;
      if (!ts.length && seed.length) {
        // کاربر پیش از پایان بارگذاری نوشته؛ همان را نخستین گفتگو می‌کنیم
        const th: AiThread = { ...createThread(), title: threadTitle(seed), messages: toPersisted(seed) };
        setThreads([th]);
        setActiveId(th.id);
      } else {
        if (!ts.length) {
          // سازگاری با کلید قدیمی تک‌گفتگو (وقتی مهاجرت داخل loadAiThreads انجام نشده باشد)
          const legacy = await loadAiChat<ChatMsg>();
          if (legacy.length) ts = [{ ...createThread(), title: threadTitle(legacy), messages: toPersisted(legacy) }];
        }
        if (!alive) return;
        const active = ts[0] || createThread();
        const list = ts.length ? ts : [active];
        setThreads(list);
        setActiveId(active.id);
        if (seed.length === 0) {
          setMessages(toChat(active.messages));
          historyRef.current = aiChatHistory(active.messages);
        }
      }
      chatHydratedRef.current = true;
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!chatHydratedRef.current || !activeId) return;
    const t = setTimeout(() => {
      void saveAiChat(messages);
      setThreads((ts) => ts.map((th) => (th.id === activeId
        ? { ...th, messages: toPersisted(messages), updatedAt: Date.now(), title: th.title && th.title !== 'گفتگوی تازه' ? th.title : threadTitle(messages) }
        : th)));
    }, 500);
    return () => clearTimeout(t);
  }, [messages, activeId]);
  useEffect(() => {
    if (!chatHydratedRef.current) return;
    const t = setTimeout(() => { void saveAiThreads(threads); }, 400);
    return () => clearTimeout(t);
  }, [threads]);

  /* کلیدهای پلتفرم سمت سروراند؛ کلاینت فقط کلیدهای شخصی این دستگاه را نگه می‌دارد */

  /* ---------------- گفت‌وگو با هوش مصنوعی واقعی ---------------- */

  /** خواندن پاسخ در گفت‌وگوی صوتی یا وقتی معلم صریحاً پاسخ گفتاری خواسته است */
  const speakReply = (text: string, force = false) => {
    if (!voiceChatRef.current && !force) return;
    if (!isTtsSupported()) { flash('پاسخ گفتاری روی این دستگاه/مرورگر پشتیبانی نمی‌شود؛ متن را بخوان.'); return; }
    speakFa(text, () => {
      if (voiceChatRef.current && !busyRef.current) startListening(true);
    });
  };

  /** توقف تولید با دکمهٔ ⏹ — متن نیمه‌کاره صادقانه نگه داشته می‌شود */
  const stopGeneration = () => {
    if (!busyRef.current) return;
    stopReqRef.current = true;
    abortRef.current?.abort();
  };

  const runAssistant = async (
    prompt: string,
    keyless = false,
    speakAloud = false,
    file?: { name: string; mime: string; data: string },
  ) => {
    const aid = uid();
    busyRef.current = true;
    setBusy(true);
    stopReqRef.current = false;
    const ctl = new AbortController();
    abortRef.current = ctl;
    let latest = '';
    setMessages((m) => [...m, { id: aid, role: 'assistant', text: '', prompt, status: 'pending' }]);
    try {
      const onDelta = (full: string) => {
        latest = full;
        setMessages((m) => m.map((x) => (x.id === aid ? { ...x, text: full } : x)));
      };
      const res = file
        ? await analyzeAI({
            fileName: file.name,
            mime: file.mime,
            data: file.data,
            question: prompt,
            userGeminiKey: activeGeminiKey(),
            userGroqKey: activeGroqKey(),
            keyless,
            signal: ctl.signal,
            onDelta,
          })
        : await askAI(historyRef.current, {
            keyless,
            userGeminiKey: activeGeminiKey(),
            userGroqKey: activeGroqKey(),
            extraKeyEntries: extraKeyEntries(),
            signal: ctl.signal,
            onDelta,
          });
      // گزارش سلامت سرور: کلیدهای خراب/پرشدهٔ همین دستگاه کنار گذاشته می‌شوند
      if (applyKeyHealth(res.keyHealth) > 0) setKeyVer((v) => v + 1);
      if (res.ok) {
        historyRef.current = [...historyRef.current, { role: 'assistant', content: res.text }];
        setMessages((m) => m.map((x) => (x.id === aid ? {
          ...x, text: res.text, status: 'done' as const, engine: res.engine, note: res.note, keyTail: res.keyTail, ms: res.ms,
        } : x)));
        busyRef.current = false;
        setBusy(false);
        speakReply(res.text, speakAloud);
      } else if (stopReqRef.current) {
        // توقف خواستهٔ معلم: آنچه رسیده به‌عنوان پاسخ نگه داشته می‌شود
        if (latest.trim()) {
          historyRef.current = [...historyRef.current, { role: 'assistant', content: latest }];
          setMessages((m) => m.map((x) => (x.id === aid ? { ...x, text: latest, status: 'done' as const, note: 'توسط شما متوقف شد' } : x)));
        } else {
          setMessages((m) => m.filter((x) => x.id !== aid));
        }
      } else {
        setMessages((m) => m.map((x) => (x.id === aid ? {
          ...x, text: res.message, status: 'error' as const, errorCode: res.code, retryAfterSec: res.retryAfterSec, engine: res.engine,
        } : x)));
      }
    } catch {
      // هر خطای غیرمنتظره باید کارت بازیابی بسازد و قفل «در حال نوشتن» را آزاد کند.
      if (stopReqRef.current) {
        if (latest.trim()) {
          historyRef.current = [...historyRef.current, { role: 'assistant', content: latest }];
          setMessages((m) => m.map((x) => (x.id === aid ? { ...x, text: latest, status: 'done' as const, note: 'توسط شما متوقف شد' } : x)));
        } else {
          setMessages((m) => m.filter((x) => x.id !== aid));
        }
      } else {
        setMessages((m) => m.map((x) => (x.id === aid ? {
          ...x, text: 'پاسخ کامل نشد؛ اتصال را بررسی کن و دوباره تلاش کن.', status: 'error' as const, errorCode: 'network' as const,
        } : x)));
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  const send = () => {
    if (busyRef.current || imgBusyRef.current) { flash('هوش مصنوعی در حال نوشتن یا ساخت تصویر است…'); return; }
    let t = input.trim();
    const hasTextAttach = !!attach && !!attach.text && !!attach.text.trim();
    const file = attach && attach.data
      ? { name: attach.name, mime: attach.mime || 'application/pdf', data: attach.data }
      : undefined;
    const hasAttach = hasTextAttach || !!file;
    if (!t && !hasAttach) { flash('درخواستت را بنویس… مثلاً: «یک آزمون کوتاه ریاضی برای فردا بساز»'); return; }
    const mode = inferRequestMode(t || input);
    const makeImage = imageMode || mode === 'image';
    if (makeImage && hasAttach) { flash('برای ساخت تصویر به پیوست نیاز نیست؛ اول پیوست را بردار.'); return; }
    if (hasTextAttach && attach?.text) t = `پیوست «${attach.name}»:\n${attach.text.trim()}\n${t ? `---\n${t}` : ''}`;
    else if (file) t = t || 'این سند را خلاصه کن و نکات کلیدی‌اش را استخراج کن';
    setInput('');
    setImageMode(false);
    setAttach(null);
    // حالت انتخاب‌شده در نوار ورودی یا تشخیص خودکار: تصویر→تصویرساز، صوت→پاسخ گفتاری، متن→چت.
    if (makeImage) {
      runImage(t);
      return;
    }
    // سند پیوسته (فاز ۶): تحلیل از طریق /api/ai/analyze — استخراج متن سمت سرور
    if (file) {
      setMessages((m) => [...m, { id: uid(), role: 'user', text: `پیوست «${file.name}»: ${t}` }]);
      historyRef.current = [...historyRef.current, { role: 'user', content: t }];
      runAssistant(t, false, false, file);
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

  /* ---------------- چند گفتگو و تاریخچه (فاز ۲) ---------------- */

  const newChat = () => {
    if (locked()) { flash('اول اجازه بده پاسخ تمام شود یا با ⏹ متوقفش کن.'); return; }
    const now = Date.now();
    const th = createThread(now);
    setThreads((ts) => [th, ...ts.map((t) => (t.id === activeId ? { ...t, messages: toPersisted(messages), updatedAt: now } : t))]);
    historyRef.current = [];
    setMessages([]);
    setInput('');
    setImageMode(false);
    setAttach(null);
    setActionState({});
    setLightboxUri(null);
    setActiveId(th.id);
    setHistoryOpen(false);
    atBottomRef.current = true;
    setShowJump(false);
  };

  const switchThread = (id: string) => {
    if (id === activeId) { setHistoryOpen(false); return; }
    if (locked()) { flash('اول اجازه بده پاسخ تمام شود یا با ⏹ متوقفش کن.'); return; }
    const now = Date.now();
    const flushed = threads.map((t) => (t.id === activeId ? { ...t, messages: toPersisted(messages), updatedAt: now } : t));
    const target = flushed.find((t) => t.id === id);
    if (!target) return;
    setThreads(flushed);
    setMessages(toChat(target.messages));
    historyRef.current = aiChatHistory(target.messages);
    setActiveId(id);
    setActionState({});
    setLightboxUri(null);
    setHistoryOpen(false);
    setHistoryQuery('');
    setRenameId('');
    setConfirmDeleteId('');
    atBottomRef.current = true;
    setShowJump(false);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 60);
  };

  const removeThread = (id: string) => {
    if (locked()) { flash('اول اجازه بده پاسخ تمام شود.'); return; }
    const rest = threads.filter((t) => t.id !== id);
    const list = rest.length ? rest : [createThread()];
    setThreads(list);
    setConfirmDeleteId('');
    if (id === activeId) {
      const target = list[0];
      setMessages(toChat(target.messages));
      historyRef.current = aiChatHistory(target.messages);
      setActiveId(target.id);
      setActionState({});
      atBottomRef.current = true;
      setShowJump(false);
    }
  };

  const renameThreadNow = (id: string) => {
    const title = renameDraft.trim().slice(0, 60);
    if (!title) { setRenameId(''); return; }
    setThreads((ts) => ts.map((t) => (t.id === id ? { ...t, title } : t)));
    setRenameId('');
    setRenameDraft('');
  };

  /** کارت/آیتم ابزار: پرامپت قالبی در کامپونر می‌نشیند تا معلم ویرایشش کند و بفرستد.
   * ابزارهای E (تحلیل کلاس): زمینهٔ مرتبط store به‌صورت ناشناس پیوست می‌شود (فاز ۵). */
  const applyTool = (tool: ToolItem) => {
    if (locked()) { flash('اول اجازه بده پاسخ تمام شود.'); return; }
    if (input.trim()) {
      // متنی در کامپونر هست: ورقه بسته می‌شود تا پیام هشدار دیده شود؛ چیزی پاک نمی‌شود
      setToolsOpen(false);
      setHistoryOpen(false);
      flash('اول متن فعلی را بفرست یا پاک کن تا پرامپت قالبی جایگزین شود.');
      return;
    }
    setToolsOpen(false);
    setHistoryOpen(false);
    if (tool.phase === 6) {
      // ابزارهای F: پرامپت قالبی + راهنمای پیوست (فاز ۶ — بدون دکمهٔ بی‌کارکرد)
      setInput(tool.template);
      flash('فایل PDF، Word (.docx) یا متنی را با دکمهٔ 📎 پیوست کن، بعد بفرست.');
      return;
    }
    if (tool.phase === 5) {
      const ctx = buildClassContext({
        classes: data.classes,
        attendance: data.attendance,
        grades: data.grades,
      });
      if (ctx) {
        setInput(`${tool.template}\n\n— زمینهٔ کلاس (بدون نام دانش‌آموز) —\n${ctx}`);
        flash('داده‌های کلاس بدون نام دانش‌آموز پیوست شد ✓');
      } else {
        setInput(tool.template);
        flash('داده‌ای برای زمینه پیدا نشد؛ خودت بنویس یا اول داده ثبت کن.');
      }
      return;
    }
    setInput(tool.template);
  };

  const toggleStar = (id: string) => {
    setMessages((prev) => prev.map((x) => (x.id === id ? { ...x, starred: !x.starred } : x)));
  };

  /** پیوست فایل (وب): متنی تا ۶۰۰۰ نویسه در همان درخواست می‌رود؛ PDF تا ۷۰۰KB به /api/ai/analyze (فاز ۶) */
  const pickAttach = async () => {
    if (Platform.OS !== 'web') {
      try {
        const picked = await DocumentPicker.getDocumentAsync({
          type: ['text/plain', 'text/csv', 'application/json', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (picked.canceled || !picked.assets?.length) return;
        const asset = picked.assets[0];
        const name = asset.name || 'فایل پیوست';
        const mime = asset.mimeType || '';
        const isPdf = /\.pdf$/i.test(name) || /pdf/i.test(mime);
        const isDocx = /\.docx$/i.test(name) || /wordprocessingml/i.test(mime);
        if (isPdf || isDocx) {
          const label = isPdf ? 'PDF' : 'Word';
          if (typeof asset.size === 'number' && asset.size > 700_000) { flash(`${label} بزرگ‌تر از ۷۰۰ کیلوبایت است؛ نسخهٔ کوتاه‌تری بفرست.`); return; }
          const data = await FileSystem.readAsStringAsync(asset.uri, { encoding: (FileSystem as any).EncodingType?.Base64 ?? 'base64' });
          if (!data) { flash(`خواندن ${label} ممکن نشد.`); return; }
          setAttach({ name, mime: isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data });
          flash(`سند «${name}» پیوست شد؛ پرسشت را بنویس و بفرست.`);
          return;
        }
        if (typeof asset.size === 'number' && asset.size > 300_000) { flash('فایل بزرگ‌تر از ۳۰۰ کیلوبایت است؛ کوچک‌ترش کن.'); return; }
        const text = await FileSystem.readAsStringAsync(asset.uri, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
        const clean = String(text || '').slice(0, 6000);
        if (!clean.trim()) { flash('فایل متنی خالی است.'); return; }
        setAttach({ name, text: clean });
        flash(`پیوست «${name}» آمادهٔ ارسال است.`);
      } catch {
        flash('انتخاب یا خواندن فایل ممکن نشد.');
      }
      return;
    }
    if (typeof document === 'undefined') { flash('پیوست فایل در این محیط مرورگری در دسترس نیست.'); return; }
    const box = document.createElement('input');
    box.type = 'file';
    box.accept = '.txt,.md,.csv,.json,.pdf,.docx,text/plain,text/markdown,text/csv,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    box.style.display = 'none';
    document.body.appendChild(box);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      try { box.remove(); } catch { /* noop */ }
    };
    box.onchange = () => {
      const f = box.files && box.files[0];
      if (!f) return finish();
      const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
      const isDocx = /\.docx$/i.test(f.name) || /wordprocessingml/i.test(f.type || '');
      if (isPdf || isDocx) {
        const label = isPdf ? 'PDF' : 'Word';
        if (f.size > 700_000) { finish(); flash(`${label} بزرگ‌تر از ۷۰۰ کیلوبایت است؛ نسخهٔ کوتاه‌تری بفرست.`); return; }
        const reader = new FileReader();
        reader.onerror = () => { finish(); flash('خواندن فایل ممکن نشد.'); };
        reader.onload = () => {
          finish();
          const buf = new Uint8Array(reader.result as ArrayBuffer);
          let bin = '';
          for (let i = 0; i < buf.length; i += 0x8000) {
            bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + 0x8000)) as unknown as number[]);
          }
          const data = typeof btoa === 'function' ? btoa(bin) : '';
          if (!data) { flash('تبدیل فایل ممکن نشد.'); return; }
          setAttach({ name: f.name, mime: isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data });
          flash(`سند «${f.name}» پیوست شد؛ پرسشت را بنویس و بفرست.`);
        };
        reader.readAsArrayBuffer(f);
        return;
      }
      if (f.size > 300_000) { finish(); flash('فایل بزرگ‌تر از ۳۰۰ کیلوبایت است؛ کوچک‌ترش کن.'); return; }
      const reader = new FileReader();
      reader.onerror = () => { finish(); flash('خواندن فایل ممکن نشد.'); };
      reader.onload = () => {
        finish();
        const text = String(reader.result || '').slice(0, 6000);
        if (!text.trim()) { flash('فایل متنی خالی است.'); return; }
        setAttach({ name: f.name, text });
        flash(`پیوست «${f.name}» آمادهٔ ارسال است.`);
      };
      reader.readAsText(f, 'utf-8');
    };
    box.click();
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
    resetExtraKeyStates();
    setKeyVer((v) => v + 1);
    flash('کلیدهای شخصی دوباره در چرخش قرار گرفتند ✓');
  };

  /** افزودن کلید «هوش‌های دیگر» (SambaNova/Cloudflare/OpenRouter/…) — فقط روی همین دستگاه */
  const saveExtra = () => {
    const k = extraInput.trim();
    if (!extraSel) { flash('اول یک ارائه‌دهنده را انتخاب کن.'); return; }
    if (!looksLikeExtraKey(extraSel, k)) {
      flash('شکل کلید درست نیست؛ کلید را از پنل همان ارائه‌دهنده کپی کن.');
      return;
    }
    if (!addExtraKey(extraSel, k)) { flash('این کلید قبلاً اضافه شده یا نامعتبر است.'); return; }
    setExtraInput('');
    setKeyVer((v) => v + 1);
    flash(`کلید ${EXTRA_PROVIDERS.find((p) => p.id === extraSel)?.label || extraSel} اضافه شد ✓`);
  };

  const removeExtraOne = (provider: string, key: string) => {
    removeExtraKey(provider, key);
    setKeyVer((v) => v + 1);
    flash('کلید حذف شد.');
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

  /**
   * افزودن سؤال‌های خروجی دستیار به بانک سؤال.
   * پاسخ‌نامه/کلید پاسخ هرگز به‌عنوان سؤال ثبت نمی‌شود؛ پاسخِ هر سؤال به فیلد
   * answer همان سؤال می‌رود (رفع اشکال: «پاسخ‌ها هم به‌عنوان سؤال ثبت می‌شدند»).
   */
  const addToBank = (text: string, prompt: string) => {
    const parsed = parseAiQuestions(text);
    if (!parsed.length) {
      flash('در این خروجی سؤالی پیدا نشد؛ از دستیار بخواه «آزمون با سؤال‌های شماره‌دار و پاسخ‌نامه» بسازد.');
      return;
    }
    const meta = metaFromPrompt(prompt);
    let added = 0;
    let skipped = 0;
    update((d) => {
      const existing = new Set((d.questions || []).map((q) => normalizeQuestionText(q.text)));
      const fresh = parsed.filter((q) => {
        const key = normalizeQuestionText(q.text);
        if (!key || existing.has(key)) { skipped++; return false; }
        existing.add(key);
        added++;
        return true;
      });
      return {
        ...d,
        questions: [...(d.questions || []), ...fresh.map((q) => ({
          id: uid(), grade: meta?.grade || '', subject: meta?.subject || '',
          chapter: meta?.topic || '', type: q.type,
          text: q.text, options: q.options.length ? q.options : undefined, answer: q.answer,
          difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
        }))],
      };
    });
    const withAnswer = parsed.filter((q) => q.answer).length;
    flash(
      added
        ? `${toFa(added)} سؤال به «بانک سؤال» اضافه شد ✓${withAnswer ? ` (${toFa(withAnswer)} سؤال پاسخ هم دارد)` : ''}${skipped ? ` — ${toFa(skipped)} تکراری رد شد` : ''}`
        : 'همهٔ این سؤال‌ها از قبل در بانک سؤال بودند؛ چیزی اضافه نشد.',
    );
  };

  /**
   * عنوان خوانا برای آزمونِ ساخته‌شده از خروجی دستیار.
   * قبلاً عنوان همان ۵۰ کاراکتر اول پرامپت بود و در لیست بریده و ناخوانا می‌شد.
   */
  const examTitleFrom = (prompt: string, meta: { grade?: string; subject?: string; topic?: string } | null) => {
    const base = [meta?.subject, meta?.grade ? `پایهٔ ${meta.grade}` : '', meta?.topic].filter(Boolean).join(' • ');
    if (base) return `آزمون ${base}`;
    const clean = prompt.replace(/^(?:یک|یه)?\s*(?:آزمون|امتحان)\s*/i, '').replace(/\s+/g, ' ').trim();
    return `آزمون ${(clean || 'دستیار هوشمند').slice(0, 40)}`;
  };

  const addToExams = (text: string, prompt: string) => {
    const parsed = parseAiQuestions(text);
    if (!parsed.length) {
      flash('در این خروجی سؤالی پیدا نشد؛ آزمون خالی ساخته نشد. از دستیار بخواه سؤال‌ها را شماره‌دار بنویسد.');
      return;
    }
    const meta = metaFromPrompt(prompt);
    update((d) => {
      const qs = parsed.map((q) => ({
        id: uid(), grade: meta?.grade || '', subject: meta?.subject || '',
        chapter: meta?.topic || '', type: q.type,
        text: q.text, options: q.options.length ? q.options : undefined, answer: q.answer,
        difficulty: 'متوسط' as const, score: 1, year: d.academicYear,
      }));
      return {
        ...d,
        questions: [...(d.questions || []), ...qs],
        teacherExams: [{
          id: uid(), title: examTitleFrom(prompt, meta), grade: meta?.grade || '', subject: meta?.subject || '',
          chapter: meta?.topic || '', dateKey: todayKeyJ(), durationMin: meta?.minutes || 45,
          questionIds: qs.map((q) => q.id), year: d.academicYear,
        }, ...(d.teacherExams || [])],
      };
    });
    flash(`آزمون در «آزمون‌ساز» ساخته شد ✓ — ${toFa(parsed.length)} سؤال به بانک سؤال هم اضافه شد`);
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
      <View style={{ gap: 8, marginTop: 8 }}>
        {acts.map((a, i) => {
          const key = `${m.id}:${i}`;
          const st = actionState[key];
          return (
            <View key={key} style={{ backgroundColor: theme.primarySoft, borderRadius: 16, padding: 12, gap: 8, borderWidth: 1, borderColor: theme.primary + '33' }}>
              <Row gap={6} style={{ alignItems: 'flex-start' }}>
                <Ionicons name="flash-outline" size={15} color={theme.primary} style={{ marginTop: 4 }} />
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
                    style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="play" size={13} color="#fff" /><T size={11.5} weight="800" color="#fff">اجرا ✓</T>
                  </Pressable>
                  <Pressable onPress={() => setActionState((s) => ({ ...s, [key]: { status: 'canceled' } }))} accessibilityLabel="انصراف از فرمان"
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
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

  /** ردیف‌های کلیدهای شخصی این دستگاه — کلیدهای برنامه از سرور تأمین می‌شود */
  const bankRows = (bank: 'gemini' | 'groq') => {
    const personal = bank === 'gemini' ? personalKeys : personalGroq;
    const stateOf = (k: string) => (bank === 'groq' ? groqKeyState(k) : geminiKeyState(k));
    return (
      <>
        {personal.map((k) => {
          const st = keyStatusFa(stateOf(k));
          return (
            <Row key={`p-${bank}-${k}`} gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.cardAlt, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8 }}>
              <Row gap={6}>
                <Ionicons name="key-outline" size={14} color={theme.subtext} />
                <T size={11.5} weight="700" color={theme.text} style={{ textAlign: 'left' }}>{keyTail(k)}</T>
                <Pill label={st.label} color={st.color} bg={st.color + '18'} />
              </Row>
              <Pressable onPress={() => removeKey(k, bank)} hitSlop={8} accessibilityLabel={`حذف کلید ${keyTail(k)}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={15} color={theme.danger} />
              </Pressable>
            </Row>
          );
        })}
        {!personal.length && (
          <T size={11} color={theme.muted} style={{ textAlign: 'right' }}>
            {bank === 'gemini' ? 'کلید شخصی Gemini ثبت نشده — کلیدهای برنامه به‌صورت خودکار از سرور استفاده می‌شوند.' : 'کلید شخصی Groq ثبت نشده (اختیاری — موتور پشتیبان از سرور).'}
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

  /** برچسب و آیکون کارت برای هر نوع (طرح درس، آزمون، کاربرگ، سند اداری) */
  const cardKindInfo = (kind: SectionKind | 'exam'): { label: string; icon: string } => {
    if (kind === 'exam') return { label: 'کارت آزمون', icon: 'clipboard-outline' };
    if (kind === 'worksheet') return { label: 'کارت کاربرگ', icon: 'grid-outline' };
    if (kind === 'document') return { label: 'کارت سند اداری', icon: 'document-text-outline' };
    return { label: 'کارت طرح درس', icon: 'school-outline' };
  };

  /** کارت ساختاریافتهٔ طرح درس/آزمون/کاربرگ/سند (فازهای ۳ و ۴) — وقتی پارسر ساختار کافی دید */
  const renderCard = (card: AiCard) => {
    const kindInfo = cardKindInfo(card.kind);
    return (
    <View accessibilityLabel={kindInfo.label}
      style={{ borderWidth: 1, borderColor: theme.primary + '40', backgroundColor: theme.card, borderRadius: 16, overflow: 'hidden' }}>
      <Row gap={7} style={{ backgroundColor: theme.primarySoft, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Ionicons name={kindInfo.icon as any} size={15} color={theme.primary} />
          <T size={12} weight="800" color={theme.primary}>{kindInfo.label}</T>
        </Row>
        <Row gap={8} style={{ maxWidth: '60%', alignItems: 'center' }}>
          <T size={10.5} color={theme.subtext} numberOfLines={1} style={{ textAlign: 'left' }}>{card.title}</T>
          {Platform.OS === 'web' && (
            <Pressable onPress={() => printCard(card)} accessibilityLabel="چاپ کارت در برگهٔ A4" hitSlop={6}>
              <T size={10.5} weight="700" color={theme.primary}>چاپ A4</T>
            </Pressable>
          )}
        </Row>
      </Row>
      <View style={{ padding: 12, gap: 12 }}>
        {card.kind !== 'exam' ? (
          card.sections.map((s) => (
            <View key={s.heading} style={{ gap: 4 }}>
              <Row gap={6}>
                <Ionicons name="ellipse" size={7} color={theme.primary} style={{ marginTop: 8 }} />
                <T size={12} weight="800" color={theme.text}>{s.heading}</T>
              </Row>
              {s.lines.map((l, i) => (
                <T key={i} size={12.5} color={theme.text} style={{ lineHeight: 24, textAlign: 'right' }}>{l}</T>
              ))}
            </View>
          ))
        ) : (
          <>
            {card.questions.map((q, i) => (
              <View key={`${q.no}-${i}`} style={{ gap: 4, paddingBottom: 8, borderBottomWidth: i < card.questions.length - 1 ? 1 : 0, borderBottomColor: theme.border }}>
                <Row gap={7} style={{ alignItems: 'flex-start' }}>
                  <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                    <T size={11} weight="800" color={theme.primary}>{toFa(q.no)}</T>
                  </View>
                  <T size={12.5} color={theme.text} style={{ flex: 1, lineHeight: 23, textAlign: 'right' }}>{q.text}</T>
                </Row>
                {q.options.map((o, oi) => (
                  <T key={oi} size={12} color={theme.subtext} style={{ lineHeight: 22, textAlign: 'right', paddingRight: 32 }}>{o}</T>
                ))}
                {(q.answer || q.score) && (
                  <Row gap={6} style={{ paddingRight: 32, flexWrap: 'wrap' }}>
                    {!!q.answer && <Pill label={`پاسخ: ${q.answer}`} color={theme.success} bg={theme.success + '1A'} />}
                    {!!q.score && <Pill label={`بارم: ${toFa(q.score)}`} color={theme.accent} bg={theme.accent + '1A'} />}
                  </Row>
                )}
              </View>
            ))}
            {card.noteSections.map((s) => (
              <View key={s.heading} style={{ gap: 4 }}>
                <Row gap={6}>
                  <Ionicons name="ellipse" size={7} color={theme.primary} style={{ marginTop: 8 }} />
                  <T size={12} weight="800" color={theme.text}>{s.heading}</T>
                </Row>
                {s.lines.map((l, i) => (
                  <T key={i} size={12.5} color={theme.text} style={{ lineHeight: 24, textAlign: 'right' }}>{l}</T>
                ))}
              </View>
            ))}
          </>
        )}
      </View>
    </View>
    );
  };

  const renderFooter = (m: ChatMsg) => {
    const isApproved = !!m.approved;
    const text = m.text;
    const prompt = m.prompt || '';
    const imageOutput = m.kind === 'image' || !!m.image || !!m.infographic;
    const quizLike = /آزمون|امتحان|سؤال|سوال|تستی|چهارگزینه/.test(prompt);
    /**
     * تصمیم نمایش دکمه‌ها بر پایهٔ «محتوای واقعی خروجی» است نه حدس از متن پرامپت.
     * اشکال واقعی: دکمهٔ «افزودن به بانک سؤال» روی خروجی‌ای نشان داده می‌شد که
     * سؤال شماره‌دار نداشت و کاربر پیام خطا می‌گرفت.
     */
    const parsedCount = (quizLike || /سؤال|سوال/.test(text)) ? countAiQuestions(text) : 0;
    const lessonLike = /طرح درس|برنامهٔ تدریس|سناریو|درس‌نامه|تدریس|کاربرگ|محتوا/.test(prompt);
    const planLike = /برنامه|کارهای|اقدام|تحلیل|برنامه‌ریزی/.test(prompt);
    if (m.rejected) return (
      <View ref={tActions as any} collapsable={false} style={{ gap: 8, marginTop: 8, backgroundColor: theme.danger + '0D', borderColor: theme.danger + '45', borderWidth: 1, borderRadius: 16, padding: 12 }}>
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
          style={{ minHeight: 58, maxHeight: 120, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, backgroundColor: theme.card, fontSize: 12, textAlignVertical: 'top', writingDirection: 'rtl' }}
        />
        <Pressable onPress={() => reviseRejectedOutput(m)} accessibilityRole="button" accessibilityLabel="بازسازی خروجی با بازخورد"
          style={{ alignSelf: 'flex-start', backgroundColor: theme.danger, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row-reverse', gap: 8, alignItems: 'center' }}>
          <Ionicons name="refresh" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">بازسازی با اصلاح من</T>
        </Pressable>
      </View>
    );
    return (
      <View ref={tActions as any} collapsable={false} style={{ gap: 8, marginTop: 8 }}>
        <Row gap={12} style={{ flexWrap: 'wrap' }}>
          <Pressable onPress={() => imageOutput ? transferVisualOutput(m, 'copy') : copyResult(text)} hitSlop={6} accessibilityLabel={imageOutput ? 'کپی تصویر خروجی' : 'کپی متن خروجی'} disabled={imageOutput && transferBusy}>
            <Row gap={4}><Ionicons name={imageOutput ? 'image-outline' : 'copy-outline'} size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>{imageOutput ? 'کپی تصویر' : 'کپی'}</T></Row>
          </Pressable>
          <Pressable onPress={() => imageOutput ? transferVisualOutput(m, 'share') : shareResult(text)} hitSlop={6} accessibilityLabel={imageOutput ? 'اشتراک‌گذاری تصویر خروجی' : 'اشتراک‌گذاری متن خروجی'} disabled={imageOutput && transferBusy}>
            <Row gap={4}><Ionicons name="share-social-outline" size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>{imageOutput ? 'اشتراک تصویر' : 'اشتراک'}</T></Row>
          </Pressable>
          {!imageOutput && (
            <Pressable onPress={() => { setInput(prompt); flash('پرامپت در کامپونر است؛ ویرایشش کن و بفرست.'); }} hitSlop={6} accessibilityLabel="ویرایش و ارسال مجدد">
              <Row gap={4}><Ionicons name="pencil-outline" size={15} color={theme.muted} /><T size={11.5} weight="700" color={theme.muted}>ویرایش و ارسال مجدد</T></Row>
            </Pressable>
          )}
          {!imageOutput && (
            <Pressable onPress={() => toggleStar(m.id)} hitSlop={6} accessibilityLabel={m.starred ? 'برداشتن نشان از پیام' : 'نشان‌دار کردن پیام'}>
              <Row gap={4}><Ionicons name={m.starred ? 'star' : 'star-outline'} size={15} color={m.starred ? theme.warning : theme.muted} /><T size={11.5} weight="700" color={m.starred ? theme.warning : theme.muted}>{m.starred ? 'نشان‌دار شد' : 'نشان‌دار'}</T></Row>
            </Pressable>
          )}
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
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            <Pressable onPress={() => runImage(text)} accessibilityLabel="ساخت تصویر برای این درس" style={{ backgroundColor: theme.accent + '18', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
              <Ionicons name="image-outline" size={14} color={theme.accent} /><T size={11.5} weight="700" color={theme.accent}>ساخت تصویر برای این درس</T>
            </Pressable>
            {lessonLike && (
              <Pressable onPress={() => addToLessonPlan(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                <Ionicons name="school-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به طرح درس</T>
              </Pressable>
            )}
            {quizLike && parsedCount > 0 && (
              <>
                <Pressable onPress={() => addToBank(text, prompt)} accessibilityLabel={`افزودن ${toFa(parsedCount)} سؤال به بانک سؤال`} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                  <Ionicons name="help-circle-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به بانک سؤال ({toFa(parsedCount)})</T>
                </Pressable>
                <Pressable onPress={() => addToExams(text, prompt)} accessibilityLabel="افزودن این آزمون به آزمون‌ساز" style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                  <Ionicons name="document-text-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به امتحانات (آزمون‌ساز)</T>
                </Pressable>
              </>
            )}
            {quizLike && parsedCount === 0 && (
              <View style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                <T size={11} weight="600" color={theme.muted}>سؤال شماره‌داری در این خروجی نبود؛ دکمهٔ افزودن نمایش داده نمی‌شود</T>
              </View>
            )}
            {planLike && (
              <Pressable onPress={() => addToPlanner(text, prompt)} style={{ backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                <Ionicons name="list-outline" size={14} color={theme.primary} /><T size={11.5} weight="700" color={theme.primary}>افزودن به کارهای من</T>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderAssistant = (m: ChatMsg) => (
    <View key={m.id} style={{ marginBottom: 16, flexDirection: 'row-reverse', gap: 8 }}>
      <Ionicons name="sparkles" size={18} color={theme.primary} style={{ marginTop: 4 }} />
      <View style={{ flex: 1, gap: 8 }}>
        {m.status === 'error' ? (
          <View style={{ backgroundColor: theme.danger + '12', borderRadius: 16, padding: 12, gap: 8 }}>
            <T size={12.5} color={theme.danger} style={{ lineHeight: 22, textAlign: 'right' }}>{m.text}</T>
            <Row gap={9}>
              {m.errorCode === 'key' ? (
                <>
                  <Pressable onPress={() => setShowEngine(true)} accessibilityLabel="ویرایش کلید" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="key-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">ویرایش یا حذف کلید</T>
                  </Pressable>
                  <Pressable onPress={() => { setMessages((prev) => prev.filter((x) => x.id !== m.id)); runAssistant(m.prompt || '', true, inferRequestMode(m.prompt || '') === 'voice'); }} accessibilityLabel="ادامه بدون کلید" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>ادامه با موتور بدون کلید</T>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable onPress={() => retry(m)} accessibilityLabel="تلاش مجدد" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="refresh" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">تلاش مجدد</T>
                  </Pressable>
                  {m.kind !== 'image' && (
                    <Pressable onPress={() => offlineAnswer(m)} accessibilityLabel="پاسخ آفلاین" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                      <Ionicons name="cloud-offline-outline" size={14} color={theme.subtext} /><T size={11.5} weight="700" color={theme.subtext}>پاسخ آفلاین (محدود)</T>
                    </Pressable>
                  )}
                </>
              )}
            </Row>
          </View>
        ) : m.status === 'pending' && !m.text ? (
          <View style={{ gap: 8 }}>
            <Row gap={8}>
              <ActivityIndicator size="small" color={theme.primary} />
              <T size={12.5} color={theme.muted}>{m.kind === 'image' ? 'در حال ساخت تصویر…' : 'در حال نوشتن…'}</T>
              {m.kind !== 'image' && streamSec > 0 && <T size={11} color={theme.muted}>{toFa(streamSec)} ثانیه</T>}
              {m.kind !== 'image' && (
                <Pressable onPress={stopGeneration} accessibilityLabel="توقف تولید" hitSlop={6}
                  style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.danger + '18', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
                  <Ionicons name="stop" size={12} color={theme.danger} />
                  <T size={10.5} weight="800" color={theme.danger}>توقف</T>
                </Pressable>
              )}
            </Row>
            {/* اسکلت محتوای ملایم به‌جای ناحیهٔ خالی تا پاسخ برسد */}
            {m.kind !== 'image' && (
              <View style={{ gap: 8, paddingRight: 4 }}>
                <Skeleton width="92%" height={9} radius={5} />
                <Skeleton width="68%" height={9} radius={5} />
              </View>
            )}
          </View>
        ) : (
          <>
            {(() => {
              const raw = stripActionBlocks(m.text);
              const cardable = m.status === 'done' || m.status === 'offline';
              const card = cardable && !m.infographic && !m.image && !m.kind ? detectAiCard(raw, m.prompt) : null;
              if (!card) return <RichText text={raw} />;
              const showRaw = !!rawTextFor[m.id];
              return (
                <View style={{ gap: 8 }}>
                  {showRaw ? (
                    <T size={13.5} color={theme.text} style={{ lineHeight: 26, textAlign: 'right' }} selectable>{raw}</T>
                  ) : renderCard(card)}
                  <Pressable
                    onPress={() => setRawTextFor((s) => ({ ...s, [m.id]: !s[m.id] }))}
                    accessibilityLabel={showRaw ? 'نمایش کارت ساختاریافته' : 'نمایش متن خام پاسخ'}
                    hitSlop={6}
                    style={{ alignSelf: 'flex-end', flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name={showRaw ? 'reader-outline' : 'code-slash-outline'} size={12} color={theme.muted} />
                    <T size={10.5} weight="700" color={theme.muted}>{showRaw ? 'نمایش کارت ↕' : 'نمایش متن خام'}</T>
                  </Pressable>
                </View>
              );
            })()}
            {!!m.infographic && (
              <View style={{ gap: 8, marginTop: 4 }}>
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
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center', opacity: transferBusy ? 0.6 : 1 }}>
                    {transferBusy ? <ActivityIndicator size="small" color={theme.subtext} /> : <Ionicons name="download-outline" size={13} color={theme.subtext} />}
                    <T size={11} weight="700" color={theme.subtext}>PNG</T>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      if (!m.infographic) return;
                      const svg = buildInfographicSvg(m.infographic);
                      const res = await exportInfographicSvg(svg, m.infographic.title);
                      flash(res === 'failed' ? 'ذخیرهٔ SVG ممکن نشد؛ دوباره تلاش کن.' : 'فایل SVG اینفوگرافیک آماده شد.');
                    }}
                    accessibilityLabel="ذخیره یا دانلود اینفوگرافیک SVG"
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="shapes-outline" size={13} color={theme.subtext} />
                    <T size={11} weight="700" color={theme.subtext}>SVG</T>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      if (!m.infographic) return;
                      const svg = buildInfographicSvg(m.infographic);
                      const res = await exportInfographicPdf(svg, m.infographic.title);
                      if (res === 'failed') flash('ساخت PDF اینفوگرافیک ممکن نشد؛ دوباره تلاش کن.');
                      else if (res === 'printed') flash('پنجرهٔ چاپ باز شد؛ «ذخیره به‌صورت PDF» را انتخاب کن.');
                      else flash('فایل PDF اینفوگرافیک آمادهٔ ذخیره شد.');
                    }}
                    accessibilityLabel="ذخیره یا دانلود اینفوگرافیک PDF"
                    style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                    <Ionicons name="document-text-outline" size={13} color={theme.subtext} />
                    <T size={11} weight="700" color={theme.subtext}>PDF</T>
                  </Pressable>
                </Row>
              </View>
            )}
                {!!m.image && (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    {m.image.uri ? (
                      <Pressable
                        onPress={() => m.image?.uri && setLightboxUri(m.image.uri)}
                        accessibilityRole="button"
                        accessibilityLabel="نمایش تمام‌صفحهٔ تصویر ساخته‌شده"
                        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1, borderRadius: 16, cursor: 'pointer' as any })}
                      >
                        <View ref={(node) => { visualRefs.current[m.id] = node; }} collapsable={false}
                          style={{ width: '100%', height: 230, borderRadius: 16, overflow: 'hidden', backgroundColor: theme.cardAlt }}>
                          <Image source={{ uri: m.image.uri }} resizeMode="cover" accessibilityLabel="تصویر ساخته‌شده"
                            style={{ width: '100%', height: '100%' }} />
                        </View>
                        <View pointerEvents="none" style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                          <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
                          <T size={10.5} weight="700" color="#FFFFFF">تمام‌صفحه</T>
                        </View>
                      </Pressable>
                    ) : (
                      /* تصویر base64 برای ایمنی حجم ذخیره نشد؛ متن و پیوست‌های دیگر پابرجا می‌مانند */
                      <View accessibilityLabel="تصویر قبلی ذخیره نشده است"
                        style={{ width: '100%', height: 96, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 }}>
                        <Ionicons name="image-outline" size={26} color={theme.muted} />
                        <T size={11.5} color={theme.muted} center style={{ lineHeight: 19 }}>تصویر این پیام برای کاهش حجم ذخیره نشد؛ اگر لازمش داری دوباره بساز.</T>
                      </View>
                    )}
                    <Row gap={6}>
                      <Pill label={imageEngineLabelFa(m.image.engine)} color={theme.accent} bg={theme.accent + '1A'} />
                      {!!m.image.uri && (
                        <Pressable onPress={() => transferVisualOutput(m, 'save')} accessibilityLabel="ذخیره یا دانلود تصویر PNG" disabled={transferBusy}
                          style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center', opacity: transferBusy ? 0.6 : 1 }}>
                          {transferBusy ? <ActivityIndicator size="small" color={theme.subtext} /> : <Ionicons name="download-outline" size={13} color={theme.subtext} />}
                          <T size={11} weight="700" color={theme.subtext}>ذخیره / دانلود PNG</T>
                        </Pressable>
                      )}
                    </Row>
                  </View>
                )}
            {m.status === 'pending' && (
              <Row gap={8}>
                <T size={11} color={theme.muted}>▍</T>
                {streamSec > 0 && <T size={11} color={theme.muted}>{toFa(streamSec)} ثانیه</T>}
                <Pressable onPress={stopGeneration} accessibilityLabel="توقف تولید" hitSlop={6}
                  style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.danger + '18', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
                  <Ionicons name="stop" size={12} color={theme.danger} />
                  <T size={10.5} weight="800" color={theme.danger}>توقف</T>
                </Pressable>
              </Row>
            )}
            {m.status === 'done' && m.engine === 'gemini' && <Row gap={5}><Pill label="Google Gemini" color={theme.success} bg={theme.success + '1A'} />{!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}</Row>}
            {m.status === 'done' && m.engine === 'groq' && <Row gap={5}><Pill label="Groq — موتور پشتیبان" color={theme.success} bg={theme.success + '1A'} />{!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}</Row>}
            {m.status === 'done' && m.engine === 'pollinations' && <Pill label="موتور بدون کلید" color={theme.accent} bg={theme.accent + '1A'} />}
            {m.status === 'done' && !!m.engine && !['gemini', 'groq', 'pollinations'].includes(m.engine) && (
              <Row gap={5}>
                <Pill
                  label={EXTRA_PROVIDERS.find((p) => p.id === m.engine)?.label || m.engine}
                  color={theme.success}
                  bg={theme.success + '1A'}
                />
                {!!m.keyTail && <Pill label={`کلید ${m.keyTail}`} color={theme.muted} bg={theme.cardAlt} />}
              </Row>
            )}
            {m.status === 'done' && typeof m.ms === 'number' && m.ms > 0 && (
              <Pill label={`⚡ ${toFa((m.ms / 1000).toFixed(1))} ثانیه`} color={theme.muted} bg={theme.cardAlt} />
            )}
            {!!m.note && <T size={10.5} color={theme.muted} style={{ lineHeight: 18 }}>{m.note}</T>}
            {m.status === 'offline' && <Pill label="پاسخ آفلاین — بدون هوش مصنوعی" color={theme.warning} bg={theme.warning + '1A'} />}
            {m.status === 'done' && renderActions(m)}
            {(m.status === 'done' || m.status === 'offline') && renderFooter(m)}
            {(() => {
              const isLast = messages.length > 0 && messages[messages.length - 1].id === m.id;
              const imageOut = m.kind === 'image' || !!m.image || !!m.infographic;
              const chips = isLast && !busy && m.status === 'done' && !imageOut ? followUpsFor(m.text, m.prompt) : [];
              if (!chips.length) return null;
              return (
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  <T size={10.5} weight="700" color={theme.muted} style={{ width: '100%', textAlign: 'right' }}>ادامهٔ پیشنهادی:</T>
                  {chips.map((s) => (
                    <Pressable key={s} onPress={() => setInput(s)} accessibilityLabel={`پیشنهاد ادامه: ${s}`}
                      style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', borderWidth: 1, borderColor: theme.primary + '55', backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                      <Ionicons name="arrow-redo-outline" size={13} color={theme.primary} />
                      <T size={11} weight="700" color={theme.primary}>{s}</T>
                    </Pressable>
                  ))}
                </View>
              );
            })()}
          </>
        )}
      </View>
    </View>
  );

  /* ---------------- صفحه ---------------- */

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="دستیار هوشمند" subtitle={`گفت‌وگوی آنلاین با هوش مصنوعی واقعی${data.profile?.teacherName ? ` • ${data.profile.teacherName}` : ''}`} help="ai" hideSearch helpLabel="راهنمای کار با دستیار هوشمند" />

      {/* نوار تاریخچه و نشان اتصال — زیر هدر، روی هر دو حالت خالی و گفتگو */}
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: gutter, paddingTop: 8, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        <Row gap={7}>
          <Pressable onPress={() => setHistoryOpen(true)} accessibilityLabel="تاریخچه و جست‌وجوی گفتگوها" hitSlop={6}
            style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, minHeight: 40, paddingVertical: 8 }}>
            <Ionicons name="time-outline" size={15} color={theme.subtext} />
            <T size={11.5} weight="700" color={theme.subtext}>تاریخچه و جست‌وجو</T>
          </Pressable>
          <Pressable onPress={newChat} accessibilityLabel="گفتگوی جدید" hitSlop={6}
            style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, minHeight: 40, paddingVertical: 8 }}>
            <Ionicons name="add" size={15} color={theme.subtext} />
            <T size={11.5} weight="700" color={theme.subtext}>جدید</T>
          </Pressable>
        </Row>
        <Pill
          label={busy ? `در حال تولید… ${toFa(streamSec)} ثانیه` : online ? 'آنلاین' : 'آفلاین — پاسخ محدود'}
          color={busy ? theme.primary : online ? theme.success : theme.warning}
          bg={(busy ? theme.primary : online ? theme.success : theme.warning) + '1A'}
        />
      </View>

      {/* پنل بانک کلیدهای هوش مصنوعی — چرخش خودکار بین Gemini ← Groq؛ کلیدهای شخصی فقط روی همین دستگاه */}
      {showEngine && (
        <View style={{ marginHorizontal: gutter, marginTop: 8, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, gap: 8, maxWidth: 640, alignSelf: 'center', width: '100%' }}>
          <Row gap={7} style={{ justifyContent: 'space-between' }}>
            <Row gap={7}>
              <Ionicons name="hardware-chip-outline" size={16} color={theme.primary} />
              <T size={12.5} weight="800" color={theme.text}>بانک کلیدهای هوش مصنوعی</T>
            </Row>
            <Pressable onPress={() => setShowEngine(false)} hitSlop={8} accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={17} color={theme.muted} />
            </Pressable>
          </Row>
          <T size={11.5} color={theme.subtext} style={{ lineHeight: 21, textAlign: 'right' }}>
            {hasKey
              ? `✅ ${toFa(pool.length + groqPool.length)} کلید در چرخش خودکار است (Gemini ← Groq ← موتور بدون کلید). اگر سهمیهٔ موتوری پر شود، خودکار موتور بعدی فعال می‌شود و کار تو متوقف نمی‌شود.`
              : 'الان از «موتور بدون کلید» با سهمیهٔ محدود استفاده می‌شود. کلیدهای رایگان Google Gemini یا Groq را اضافه کن تا سهمیهٔ بسیار بالاتری داشته باشی.'}
          </T>
          {health.total > 0 && (
            <T size={11} color={theme.subtext} style={{ lineHeight: 20, textAlign: 'right' }}>
              {`گزارش سلامت کلیدهای شخصی: ${toFa(health.ok)} فعال · ${toFa(health.limit)} سهمیه‌پر · ${toFa(health.bad)} نامعتبر`}
            </T>
          )}

          {/* Google Gemini */}
          <Row gap={6}><Ionicons name="logo-google" size={14} color={theme.primary} /><T size={11.5} weight="800" color={theme.text}>Google Gemini — موتور اصلی</T></Row>
          {bankRows('gemini')}

          {/* Groq */}
          <Row gap={6}><Ionicons name="flash-outline" size={14} color={theme.primary} /><T size={11.5} weight="800" color={theme.text}>Groq — موتور پشتیبان</T></Row>
          {bankRows('groq')}

          {/* هوش‌های دیگر — ارائه‌دهندههای سازگار با OpenAI (فاز: امکان افزودن) */}
          <Row gap={6}><Ionicons name="add-circle-outline" size={14} color={theme.primary} /><T size={11.5} weight="800" color={theme.text}>هوش‌های دیگر — SambaNova / Cloudflare / OpenRouter / … (اختیاری)</T></Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {EXTRA_PROVIDERS.map((p) => {
              const active = extraSel === p.id;
              const count = getExtraKeys(p.id).length;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setExtraSel(active ? '' : p.id)}
                  accessibilityLabel={`انتخاب ارائه‌دهنده ${p.label}`}
                  style={{
                    borderRadius: 999, borderWidth: 1,
                    borderColor: active ? theme.primary : theme.border,
                    backgroundColor: active ? theme.primarySoft : theme.cardAlt,
                    paddingHorizontal: 8, paddingVertical: 8,
                  }}
                >
                  <T size={11} weight="700" color={active ? theme.primary : theme.subtext}>
                    {p.label}{count ? ` · ${toFa(count)}` : ''}
                  </T>
                </Pressable>
              );
            })}
          </Row>
          {!extraSel && (
            <T size={11} color={theme.muted} style={{ textAlign: 'right' }}>
              یک ارائه‌دهنده را انتخاب کن تا کلیدش را اضافه کنی؛ در زنجیره رایگان‌ها اول‌اند و سریع‌ترها جلوتر: Gemini ← Groq ← موتور بدون کلید ← این‌ها ← هوش‌های پولی.
            </T>
          )}
          {extraSel && (
            <>
              {EXTRA_PROVIDERS.find((p) => p.id === extraSel)?.keyHint ? (
                <T size={11} color={theme.warning} style={{ textAlign: 'right', lineHeight: 19 }}>
                  {EXTRA_PROVIDERS.find((p) => p.id === extraSel)!.keyHint}
                </T>
              ) : null}
              {getExtraKeys(extraSel).map((k) => {
                const st = keyStatusFa(extraKeyState(extraSel, k));
                return (
                <Row key={`x-${extraSel}-${k}`} gap={8} style={{ justifyContent: 'space-between', backgroundColor: theme.cardAlt, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8 }}>
                  <Row gap={6}>
                    <Ionicons name="key-outline" size={14} color={theme.subtext} />
                    <T size={11.5} weight="700" color={theme.text} style={{ textAlign: 'left' }}>{keyTail(k)}</T>
                    <Pill label={st.label} color={st.color} bg={st.color + '18'} />
                  </Row>
                  <Pressable onPress={() => removeExtraOne(extraSel, k)} hitSlop={8} accessibilityLabel={`حذف کلید ${keyTail(k)}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={15} color={theme.danger} />
                  </Pressable>
                </Row>
                );
              })}
              {!getExtraKeys(extraSel).length && (
                <T size={11} color={theme.muted} style={{ textAlign: 'right' }}>
                  کلیدی ثبت نشده — کلید این ارائه‌دهنده را از پنل خودش بگیر و پایین بچسبان.
                </T>
              )}
              <TextInput
                value={extraInput}
                onChangeText={setExtraInput}
                placeholder={`کلید ${EXTRA_PROVIDERS.find((p) => p.id === extraSel)?.label || ''} را بچسبان و «افزودن» بزن`}
                placeholderTextColor={theme.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, fontSize: 12, textAlign: 'left' }}
              />
              <Row gap={8}>
                <Pressable onPress={saveExtra} accessibilityLabel="افزودن کلید هوش افزوده" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                  <Ionicons name="add-circle-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">افزودن کلید</T>
                </Pressable>
              </Row>
            </>
          )}

          {/* افزودن کلید */}
          <TextInput
            value={keyInput}
            onChangeText={setKeyInput}
            placeholder="کلید جدید را بچسبان (AIza… / AQ.… / gsk_…) و «افزودن» بزن"
            placeholderTextColor={theme.muted}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, fontSize: 12, textAlign: 'left' }}
          />
          <Row gap={8}>
            <Pressable onPress={saveKey} accessibilityLabel="افزودن کلید" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
              <Ionicons name="add-circle-outline" size={14} color="#fff" /><T size={11.5} weight="800" color="#fff">افزودن کلید</T>
            </Pressable>
            <Pressable onPress={rechargeAll} accessibilityLabel="شارژ مجدد همه" style={{ backgroundColor: theme.success + '18', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
              <Ionicons name="refresh" size={14} color={theme.success} /><T size={11.5} weight="700" color={theme.success}>شارژ مجدد همه</T>
            </Pressable>
          </Row>
          <T size={10.5} color={theme.muted} style={{ lineHeight: 19, textAlign: 'right' }}>
            دریافت کلید رایگان: aistudio.google.com/apikey (Google) و console.groq.com (Groq) — با حساب کاربری، بدون کارت بانکی. کلیدهای شخصی فقط روی همین دستگاه می‌مانند؛ «کلیدهای برنامه» از سرور برنامه تأمین می‌شوند و روی دستگاه ذخیره نمی‌شوند.
          </T>
        </View>
      )}

      {messages.length === 0 ? (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: insets.bottom + 210, alignSelf: 'center', width: '100%', maxWidth: contentWidth, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <View ref={tGreeting as any} collapsable={false} style={{ alignItems: 'center', gap: 8 }}>
            <Ionicons name="sparkles" size={44} color={theme.primary} />
            <T size={13.5} weight="700" color={theme.muted}>{data.profile?.teacherName ? `سلام ${data.profile.teacherName} 👋` : 'سلام 👋'}</T>
            <T size={21} weight="800" color={theme.text}>چه کمکی می‌تونم بکنم؟</T>
            <T size={12.5} color={theme.muted} style={{ textAlign: 'center', maxWidth: 330, lineHeight: 23 }}>
              اینجا هوش مصنوعی واقعی و آنلاین معلم‌یار است؛ درخواستت را بنویس، با میکروفون بگو یا از یکی از ابزارها شروع کن.
            </T>
          </View>

          {/* ۴ ابزار اصلی — ۲×۲ در موبایل، ۴ تا در دسکتاپ؛ ضربه = پرامپت قالبی قابل‌ویرایش */}
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {MAIN_TOOLS.map((tool) => (
              <Pressable key={tool.id} onPress={() => applyTool(tool)} accessibilityLabel={`شروع ابزار ${tool.title}`}
                style={({ pressed }) => ({
                  width: contentWidth >= 560 ? '23.5%' : '47.5%', minHeight: 118, gap: 8, padding: 12,
                  backgroundColor: theme.card, borderWidth: 1, borderColor: pressed ? theme.primary + '70' : theme.border,
                  borderRadius: 20, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as any,
                })}>
                <View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={tool.icon as any} size={21} color={theme.primary} />
                </View>
                <T size={12.5} weight="800" color={theme.text} center>{tool.title}</T>
                <T size={10.5} color={theme.muted} center style={{ lineHeight: 17 }}>{tool.desc}</T>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={() => setToolsOpen(true)} accessibilityLabel="همهٔ ابزارهای دستیار"
            style={{ flexDirection: 'row-reverse', gap: 8, alignItems: 'center', alignSelf: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Ionicons name="grid-outline" size={15} color={theme.subtext} />
            <T size={12} weight="800" color={theme.subtext}>همهٔ ابزارها ›</T>
          </Pressable>

          {/* آخرین گفتگوها (۳ مورد اخیر) */}
          {(() => {
            const recent = [...threads].sort((a, b) => b.updatedAt - a.updatedAt).filter((t) => t.messages.length > 0).slice(0, 3);
            if (!recent.length) return null;
            return (
              <View style={{ gap: 8 }}>
                <T size={12} weight="800" color={theme.subtext} style={{ textAlign: 'right' }}>▸ آخرین گفتگوها</T>
                {recent.map((t) => (
                  <Pressable key={t.id} onPress={() => switchThread(t.id)} accessibilityLabel={`ادامهٔ گفتگو: ${t.title}`}
                    style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12 }}>
                    <Ionicons name="chatbubble-outline" size={16} color={theme.primary} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <T size={12} weight="800" color={theme.text} numberOfLines={1}>{t.title}</T>
                      <T size={10.5} color={theme.muted} numberOfLines={1}>{threadPreview(t)}</T>
                    </View>
                    <Ionicons name="chevron-back" size={15} color={theme.muted} />
                  </Pressable>
                ))}
              </View>
            );
          })()}

          <Pressable onPress={() => setShowEngine((v) => !v)} accessibilityLabel="موتور هوش مصنوعی"
            style={{ flexDirection: 'row-reverse', gap: 8, alignItems: 'center', alignSelf: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
            <Ionicons name="hardware-chip-outline" size={15} color={hasKey ? theme.success : theme.subtext} />
            <T size={11} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? `موتورهای کلیددار فعال${groqPool.length ? ' — Gemini + Groq' : ' — Gemini'}` : 'موتور بدون کلید — افزودن کلید برای سهمیهٔ بالا'}</T>
          </Pressable>
        </ScrollView>
      ) : (
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => {
            // اسکرول هوشمند: فقط وقتی کاربر در پایین است خودکار پایین می‌رود
            if (atBottomRef.current) scrollRef.current?.scrollToEnd({ animated: true });
          }}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            const near = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 90;
            atBottomRef.current = near;
            setShowJump(!near);
          }}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: keyboardHeight > 0 ? insets.bottom + 122 : insets.bottom + 210, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
        >
          <View ref={tGreeting as any} collapsable={false}>
          <Row gap={8} style={{ marginBottom: 16 }}>
            <Pressable onPress={toggleVoiceChat} accessibilityLabel="گفت‌وگوی صوتی"
              style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: voiceChat ? theme.primarySoft : theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name={voiceChat ? 'volume-high-outline' : 'volume-mute-outline'} size={15} color={voiceChat ? theme.primary : theme.subtext} />
              <T size={11.5} weight="700" color={voiceChat ? theme.primary : theme.subtext}>گفت‌وگوی صوتی</T>
            </Pressable>
            <Pressable onPress={() => setShowEngine((v) => !v)} accessibilityLabel="موتور هوش مصنوعی"
              style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name="hardware-chip-outline" size={15} color={hasKey ? theme.success : theme.subtext} />
              <T size={11.5} weight="700" color={hasKey ? theme.success : theme.subtext}>{hasKey ? (groqPool.length ? 'Gemini + Groq' : 'Gemini') : 'موتور بدون کلید'}</T>
            </Pressable>
          </Row>
          </View>
          {messages.map((m) => (
            m.role === 'user' ? (
              <View key={m.id} style={{ alignSelf: 'flex-start', maxWidth: '86%', marginBottom: 16, gap: 4 }}>
                <View style={{ backgroundColor: primaryActionColor(theme), borderRadius: 20, borderBottomRightRadius: 4, padding: 12 }}>
                  <T size={13} color="#fff" style={{ lineHeight: 23, textAlign: 'right' }}>{m.text}</T>
                </View>
                <Pressable onPress={() => { setInput(m.text); flash('درخواست در کامپونر است؛ ویرایشش کن و بفرست.'); }}
                  hitSlop={6} accessibilityLabel="ویرایش درخواست و ارسال مجدد"
                  style={{ alignSelf: 'flex-end', flexDirection: 'row-reverse', gap: 4, alignItems: 'center' }}>
                  <Ionicons name="pencil-outline" size={12} color={theme.muted} />
                  <T size={10.5} weight="700" color={theme.muted}>ویرایش درخواست</T>
                </Pressable>
              </View>
            ) : renderAssistant(m)
          ))}
        </ScrollView>
      )}

      {/* دکمهٔ «رفتن به جدیدترین» وقتی کاربر بالای گفتگو مانده */}
      {showJump && messages.length > 0 && (
        <Pressable
          onPress={() => { atBottomRef.current = true; setShowJump(false); scrollRef.current?.scrollToEnd({ animated: true }); }}
          accessibilityLabel="رفتن به جدیدترین ↑"
          style={{ position: 'absolute', bottom: keyboardHeight > 0 ? insets.bottom + 86 : insets.bottom + 172, alignSelf: 'center', flexDirection: 'row-reverse', gap: 4, alignItems: 'center', backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, zIndex: 18, elevation: 8, shadowColor: theme.shadow, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}
        >
          <Ionicons name="arrow-up" size={14} color="#fff" />
          <T size={11.5} weight="800" color="#fff">رفتن به جدیدترین ↑</T>
        </Pressable>
      )}

      {/* باکس ورودی چت — پایین صفحه، بالای نوار آیکون‌ها، وسط‌چین */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: keyboardHeight > 0 ? insets.bottom + 6 : insets.bottom + 104, paddingHorizontal: gutter }}>
        <View ref={tInput as any} collapsable={false}
          style={{ width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: theme.card, borderRadius: 28, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 8, paddingVertical: 8,
            shadowColor: theme.shadow, shadowOpacity: theme.dark ? 0.5 : 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 14 }}>
          {!!flashMsg && <FlashNote msg={flashMsg} size={11} center style={{ marginBottom: 4 }} />}
          {!!attach && (
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 4, marginHorizontal: 4, backgroundColor: theme.accent + '15', borderWidth: 1, borderColor: theme.accent + '44', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8 }}>
              <Ionicons name="attach-outline" size={14} color={theme.accent} />
              <T size={11} weight="700" color={theme.accent} numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>{attach.name}</T>
              <Pressable onPress={() => setAttach(null)} hitSlop={8} accessibilityLabel="حذف پیوست" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close-circle" size={16} color={theme.muted} />
              </Pressable>
            </View>
          )}
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, paddingHorizontal: 4 }}>
            <Pressable onPress={() => setImageMode((v) => !v)} accessibilityRole="button" accessibilityState={{ selected: imageMode }}
              accessibilityLabel={imageMode ? 'خاموش‌کردن حالت تصویرسازی' : 'انتخاب حالت تصویرسازی'}
              style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', paddingVertical: 8, backgroundColor: imageMode ? theme.accent + '20' : theme.cardAlt, borderWidth: 1, borderColor: imageMode ? theme.accent + '66' : theme.border }}>
              <Ionicons name={imageMode ? 'image' : 'image-outline'} size={14} color={imageMode ? theme.accent : theme.subtext} />
              <T size={10.5} weight="800" color={imageMode ? theme.accent : theme.subtext}>{imageMode ? 'حالت تصویر روشن' : 'ساخت تصویر'}</T>
            </Pressable>
            {Platform.OS === 'web' && <T size={10.5} color={theme.muted}>Enter: ارسال • Shift+Enter: خط تازه</T>}
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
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
              // فونت ورودی از همان خانوادهٔ متن برنامه: پیش‌تر textarea با فونت پیش‌فرض مرورگر
              // (-apple-system/…/Times) رندر می‌شد و فارسیِ کادر با کل رابط ناهمگون بود.
              style={{ flex: 1, fontFamily: 'Vazirmatn', paddingHorizontal: 8, paddingVertical: 8, color: theme.text, fontSize: 14, lineHeight: 22, textAlign: 'right', maxHeight: 96, backgroundColor: 'transparent' }}
            />
            <Pressable onPress={toggleVoice} accessibilityLabel="گفتن با صدا" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 24, backgroundColor: listening ? theme.danger : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={listening ? 'stop-circle-outline' : 'mic-outline'} size={20} color={listening ? inkOn(theme.danger, theme) : theme.primary} />
            </Pressable>
            <Pressable onPress={() => void pickAttach()} accessibilityLabel="پیوست فایل متنی یا PDF" hitSlop={6}
              style={{ width: 42, height: 42, borderRadius: 24, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="attach-outline" size={19} color={theme.subtext} />
            </Pressable>
            {busy ? (
              <Pressable onPress={stopGeneration} accessibilityLabel="توقف تولید" hitSlop={6}
                style={{ width: 42, height: 42, borderRadius: 24, backgroundColor: theme.danger, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="stop" size={18} color="#fff" />
              </Pressable>
            ) : (
              <Pressable onPress={send} accessibilityLabel={imageMode ? 'ساخت تصویر از درخواست' : 'ارسال درخواست'} hitSlop={6}
                style={{ width: 42, height: 42, borderRadius: 24, backgroundColor: primaryActionColor(theme), alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={imageMode ? 'image' : 'send'} size={18} color="#fff" />
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* ورقهٔ «همهٔ ابزارها» — شش دستهٔ A تا F؛ E و F تا فازهای ۵ و ۶ با نشان «به‌زودی» */}
      {toolsOpen && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <Pressable onPress={() => setToolsOpen(false)} accessibilityLabel="بستن همهٔ ابزارها" style={{ flex: 1 }} />
          <View style={{ backgroundColor: theme.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '86%', paddingBottom: insets.bottom + 14, paddingHorizontal: gutter, borderWidth: 1, borderColor: theme.border }}>
            <View style={{ alignItems: 'center', paddingVertical: 8 }}>
              <View style={{ width: 44, height: 4, borderRadius: 4, backgroundColor: theme.border }} />
            </View>
            <Row gap={7} style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <Row gap={7}>
                <Ionicons name="grid-outline" size={17} color={theme.primary} />
                <T size={14} weight="800" color={theme.text}>همهٔ ابزارها</T>
              </Row>
              <Pressable onPress={() => setToolsOpen(false)} hitSlop={8} accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={19} color={theme.muted} />
              </Pressable>
            </Row>
            <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 16, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              {TOOL_CATEGORIES.map((cat) => (
                <View key={cat.id} style={{ gap: 8 }}>
                  <Row gap={6}>
                    <Ionicons name={cat.icon as any} size={15} color={theme.primary} />
                    <T size={12.5} weight="800" color={theme.text}>{cat.title}</T>
                    <T size={10.5} weight="700" color={theme.muted}>دستهٔ {cat.id}</T>
                  </Row>
                  <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                    {cat.items.map((item) => {
                      const ready = isToolReady(item);
                      if (!ready) {
                        return (
                          <View key={item.id} style={{ width: '100%', flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, opacity: 0.75 }}>
                            <Ionicons name={item.icon as any} size={17} color={theme.muted} />
                            <View style={{ flex: 1, gap: 4 }}>
                              <T size={12} weight="800" color={theme.subtext}>{item.title}</T>
                              <T size={10.5} color={theme.muted} numberOfLines={1}>{item.desc}</T>
                            </View>
                            <Pill label="به‌زودی" color={theme.warning} bg={theme.warning + '1A'} />
                          </View>
                        );
                      }
                      return (
                        <Pressable key={item.id} onPress={() => applyTool(item)} accessibilityLabel={`شروع ابزار ${item.title}`}
                          style={{ width: '100%', flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12 }}>
                          <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name={item.icon as any} size={17} color={theme.primary} />
                          </View>
                          <View style={{ flex: 1, gap: 4 }}>
                            <T size={12} weight="800" color={theme.text}>{item.title}</T>
                            <T size={10.5} color={theme.muted} numberOfLines={1}>{item.desc}</T>
                          </View>
                          <Ionicons name="chevron-back" size={15} color={theme.muted} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      {/* کشوی تاریخچه — جست‌وجوی فوری، چند گفتگو، تغییر نام/حذف و پیام‌های نشان‌دار */}
      {historyOpen && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60 }}>
          <Pressable onPress={() => setHistoryOpen(false)} accessibilityLabel="بستن تاریخچه"
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} />
          <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '92%', maxWidth: 384, backgroundColor: theme.card, borderLeftWidth: 1, borderLeftColor: theme.border, paddingTop: insets.top + 12, paddingHorizontal: 12, paddingBottom: insets.bottom + 14, gap: 8 }}>
            <Row gap={7} style={{ justifyContent: 'space-between' }}>
              <Row gap={7}>
                <Ionicons name="time-outline" size={17} color={theme.primary} />
                <T size={14} weight="800" color={theme.text}>تاریخچه گفتگوها</T>
              </Row>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8} accessibilityLabel="بستن" style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={19} color={theme.muted} />
              </Pressable>
            </Row>
            <TextInput
              value={historyQuery}
              onChangeText={setHistoryQuery}
              placeholder="جست‌وجو در عنوان و متن گفتگوها…"
              placeholderTextColor={theme.muted}
              autoFocus
              textAlign="right"
              style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, backgroundColor: theme.cardAlt, fontSize: 12, textAlignVertical: 'center', writingDirection: 'rtl' }}
            />
            <Pressable onPress={newChat} accessibilityLabel="گفتگوی جدید"
              style={{ flexDirection: 'row-reverse', gap: 4, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name="add" size={15} color="#fff" />
              <T size={11.5} weight="800" color="#fff">گفتگوی جدید</T>
            </Pressable>
            <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              {!historyQuery.trim() && (() => {
                const stars = starredMessages(threads).slice(0, 6);
                if (!stars.length) return null;
                return (
                  <View style={{ gap: 8 }}>
                    <Row gap={5}>
                      <Ionicons name="star" size={13} color={theme.warning} />
                      <T size={11.5} weight="800" color={theme.subtext}>نشان‌دارها</T>
                    </Row>
                    {stars.map((s) => (
                      <Pressable key={`${s.threadId}:${s.messageId}`} onPress={() => switchThread(s.threadId)}
                        accessibilityLabel={`رفتن به پیام نشان‌دار در ${s.threadTitle}`}
                        style={{ flexDirection: 'row-reverse', gap: 8, backgroundColor: theme.warning + '0F', borderWidth: 1, borderColor: theme.warning + '33', borderRadius: 12, padding: 8 }}>
                        <Ionicons name="star" size={14} color={theme.warning} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <T size={11} color={theme.text} numberOfLines={2} style={{ textAlign: 'right', lineHeight: 19 }}>{s.text}</T>
                          <T size={10.5} color={theme.muted} numberOfLines={1}>{s.threadTitle}</T>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                );
              })()}
              {(() => {
                const found = searchThreads([...threads].sort((a, b) => b.updatedAt - a.updatedAt), historyQuery);
                if (!found.length) {
                  return <T size={12} color={theme.muted} center style={{ paddingTop: 24, lineHeight: 22 }}>{historyQuery.trim() ? 'چیزی با این عبارت پیدا نشد.' : 'هنوز گفتگویی ذخیره نشده است.'}</T>;
                }
                return found.map((t) => {
                  const isActive = t.id === activeId;
                  if (renameId === t.id) {
                    return (
                      <View key={t.id} style={{ gap: 8, backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.primary + '55', borderRadius: 16, padding: 8 }}>
                        <TextInput value={renameDraft} onChangeText={setRenameDraft} placeholder="عنوان گفتگو" placeholderTextColor={theme.muted} autoFocus textAlign="right"
                          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8, color: theme.text, backgroundColor: theme.card, fontSize: 12 }} />
                        <Row gap={7}>
                          <Pressable onPress={() => renameThreadNow(t.id)} accessibilityLabel="ذخیرهٔ عنوان" style={{ backgroundColor: primaryActionColor(theme), borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                            <T size={11} weight="800" color="#fff">ذخیره</T>
                          </Pressable>
                          <Pressable onPress={() => { setRenameId(''); setRenameDraft(''); }} accessibilityLabel="انصراف از تغییر نام" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                            <T size={11} weight="700" color={theme.subtext}>انصراف</T>
                          </Pressable>
                        </Row>
                      </View>
                    );
                  }
                  if (confirmDeleteId === t.id) {
                    return (
                      <View key={t.id} style={{ gap: 8, backgroundColor: theme.danger + '0F', borderWidth: 1, borderColor: theme.danger + '44', borderRadius: 16, padding: 8 }}>
                        <T size={11.5} weight="700" color={theme.danger}>«{t.title}» حذف شود؟ این کار برگشت‌پذیر نیست.</T>
                        <Row gap={7}>
                          <Pressable onPress={() => removeThread(t.id)} accessibilityLabel="تأیید حذف گفتگو" style={{ backgroundColor: theme.danger, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                            <T size={11} weight="800" color="#fff">حذف شود</T>
                          </Pressable>
                          <Pressable onPress={() => setConfirmDeleteId('')} accessibilityLabel="انصراف از حذف" style={{ backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
                            <T size={11} weight="700" color={theme.subtext}>انصراف</T>
                          </Pressable>
                        </Row>
                      </View>
                    );
                  }
                  return (
                    <View key={t.id} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: isActive ? theme.primarySoft : theme.cardAlt, borderWidth: 1, borderColor: isActive ? theme.primary + '55' : theme.border, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 8 }}>
                      <Pressable onPress={() => switchThread(t.id)} accessibilityLabel={`باز کردن گفتگو: ${t.title}`} style={{ flex: 1, gap: 4 }}>
                        <Row gap={5} style={{ justifyContent: 'space-between' }}>
                          <T size={12} weight="800" color={theme.text} numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>{t.title}</T>
                          {isActive && <Pill label="فعال" color={theme.primary} bg={theme.primary + '1A'} />}
                        </Row>
                        <T size={10.5} color={theme.muted} numberOfLines={1}>{threadPreview(t)}</T>
                        <T size={10.5} color={theme.muted}>{new Date(t.updatedAt).toLocaleDateString('fa-IR')} • {toFa(t.messages.length)} پیام</T>
                      </Pressable>
                      <Pressable onPress={() => { setRenameId(t.id); setRenameDraft(t.title); setConfirmDeleteId(''); }} hitSlop={7} accessibilityLabel={`تغییر نام گفتگو ${t.title}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="pencil-outline" size={16} color={theme.muted} />
                      </Pressable>
                      <Pressable onPress={() => setConfirmDeleteId(t.id)} hitSlop={7} accessibilityLabel={`حذف گفتگو ${t.title}`} style={{ minWidth: 44, minHeight: 44, marginVertical: -8, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={16} color={theme.danger} />
                      </Pressable>
                    </View>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </View>
      )}

      {/* نمای تمام‌صفحهٔ تصویر ساخته‌شده — با یک لمس باز و بسته می‌شود */}
      <ImageLightbox uri={lightboxUri} onClose={() => setLightboxUri(null)} />
    </View>
  );
}
