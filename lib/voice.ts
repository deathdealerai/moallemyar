import { Platform } from 'react-native';

// Normalize Persian text for matching: unify characters, strip diacritics/ZWNJ.
export function normalizeFa(s: string): string {
  return (s || '')
    .replace(/[\u064A\u0649]/g, '\u06cc') // arabic yeh -> persian yeh
    .replace(/\u0643/g, '\u06a9') // arabic kaf -> persian kaf
    .replace(/[\u200c\u200f\u200e]/g, ' ') // zwnj/marks -> space
    .replace(/[\u064b-\u0652\u0670]/g, '') // harakat
    .replace(/[\u06f0-\u06f9]/g, (d) => String('\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// score how well a spoken transcript matches a student's full name
export function matchScore(transcript: string, name: string): number {
  const t = normalizeFa(transcript);
  const n = normalizeFa(name);
  if (!t || !n) return 0;
  if (t === n) return 100;
  if (t.includes(n) || n.includes(t)) return 85;
  const tw = t.split(' ').filter(Boolean);
  const nw = n.split(' ').filter(Boolean);
  let hits = 0;
  nw.forEach((w) => { if (tw.some((x) => x === w || (w.length > 2 && (x.includes(w) || w.includes(x))))) hits++; });
  return nw.length ? Math.round((hits / nw.length) * 80) : 0;
}

export type MatchPart = 'full' | 'first' | 'last' | 'partial' | 'none';
export type NameMatch = { score: number; part: MatchPart };

const hit = (a: string, b: string) => a === b || (a.length > 2 && (a.includes(b) || b.includes(a)));

/**
 * تطبیق نام گفته‌شده با نام کامل دانش‌آموز.
 * هدف: اگر کاربر فقط نام کوچک یا فقط فامیل را بگوید هم کاندید پیدا شود
 * تا خودش انتخاب کند برای چه کسی و با چه وضعیتی ثبت شود.
 */
export function nameMatch(transcript: string, fullName: string): NameMatch {
  const t = normalizeFa(transcript);
  const n = normalizeFa(fullName);
  if (!t || !n) return { score: 0, part: 'none' };
  if (t === n) return { score: 100, part: 'full' };

  const nw = n.split(' ').filter(Boolean);
  const tw = t.split(' ').filter(Boolean);
  const firstName = nw[0];
  const lastName = nw.length > 1 ? nw[nw.length - 1] : '';

  const firstHit = !!firstName && tw.some((x) => hit(x, firstName));
  const lastHit = !!lastName && tw.some((x) => hit(x, lastName));

  if (firstHit && lastHit) return { score: 95, part: 'full' };
  if (firstHit) return { score: 74, part: 'first' };
  if (lastHit) return { score: 70, part: 'last' };
  if (t.includes(n) || n.includes(t)) return { score: 62, part: 'partial' };

  let hits = 0;
  nw.forEach((w) => { if (tw.some((x) => hit(x, w))) hits++; });
  if (hits > 0) return { score: Math.round((hits / nw.length) * 68), part: 'partial' };
  return { score: 0, part: 'none' };
}

export type Candidate<T> = { item: T; score: number; part: MatchPart };

/** کاندیدهای مشابه از میان همهٔ دانش‌آموزان (اول نام کامل، بعد نام/فامیل) */
export function findCandidates<T extends { name: string }>(transcript: string, items: T[], minScore = 55, limit = 6): Candidate<T>[] {
  return items
    .map((item) => ({ item, ...nameMatch(transcript, item.name) }))
    .filter((m) => m.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export const PART_LABEL: Record<MatchPart, string> = {
  full: 'نام کامل',
  first: 'نام کوچک',
  last: 'نام خانوادگی',
  partial: 'تطبیق نسبی',
  none: 'نامشخص',
};

export type VoiceHandle = { stop: () => void };

function nativeModule(): any {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('expo-speech-recognition');
    return mod?.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

function webSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function isVoiceSupported(): boolean {
  if (Platform.OS === 'web') return webSupported();
  const M = nativeModule();
  if (!M) return false;
  try {
    if (typeof M.isRecognitionAvailable === 'function' && !M.isRecognitionAvailable()) return false;
  } catch {
    /* اگر این متد در نسخهٔ نصب‌شده نبود، خوش‌بین می‌مانیم */
  }
  return true;
}

/** ترجیح می‌دهیم تشخیص روی دستگاه انجام شود (حریم خصوصی + سرعت) */
export const VOICE_LANG = 'fa-IR';

/**
 * شروع تشخیص گفتار فارسی.
 * - وب: Web Speech API مرورگر
 * - نیتیو (اندروید/iOS): `expo-speech-recognition` (تشخیص سیستم، ترجیحاً روی دستگاه)
 */
export function startVoice(onResult: (text: string) => void, onEnd: () => void, onError: (msg: string) => void): VoiceHandle | null {
  if (Platform.OS !== 'web') return startNativeVoice(onResult, onEnd, onError);
  if (!webSupported()) return null;
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = 'fa-IR';
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 3;
  let finalText = '';
  rec.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
    }
    onResult((finalText + ' ' + interim).trim());
  };
  rec.onerror = (e: any) => onError(e?.error || 'error');
  rec.onend = () => onEnd();
  try { rec.start(); } catch { return null; }
  return { stop: () => { try { rec.stop(); } catch {} } };
}


// ------------------------------------------------------------------ native
function startNativeVoice(
  onResult: (text: string) => void,
  onEnd: () => void,
  onError: (msg: string) => void,
): VoiceHandle | null {
  const M = nativeModule();
  if (!M) {
    onError('native-module-missing');
    return null;
  }

  let done = false;
  const subs: { remove: () => void }[] = [];
  const cleanup = () => {
    subs.forEach((s) => { try { s.remove(); } catch {} });
    subs.length = 0;
  };
  const finish = () => {
    if (done) return;
    done = true;
    cleanup();
    onEnd();
  };

  (async () => {
    try {
      const perm = await M.requestPermissionsAsync();
      if (!perm?.granted) {
        onError(perm?.restricted ? 'restricted' : 'permission-denied');
        finish();
        return;
      }
      if (Platform.OS === 'android' && typeof M.getSpeechRecognitionServices === 'function') {
        const services = M.getSpeechRecognitionServices();
        if (!services || services.length === 0) {
          onError('service-not-installed');
          finish();
          return;
        }
      }

      subs.push(M.addListener('result', (e: any) => {
        const list = Array.isArray(e?.results) ? e.results : [];
        const text = list.map((r: any) => r?.transcript || '').join(' ').trim();
        if (text) onResult(text);
      }));
      subs.push(M.addListener('error', (e: any) => {
        onError(String(e?.error || e?.message || 'error'));
        finish();
      }));
      subs.push(M.addListener('end', () => finish()));

      M.start({
        lang: VOICE_LANG,
        interimResults: true,
        continuous: false,
        maxAlternatives: 3,
        requiresOnDeviceRecognition: false,
        addsPunctuation: false,
      });
    } catch (err: any) {
      onError(String(err?.message || 'start-failed'));
      finish();
    }
  })();

  return {
    stop: () => {
      try { M.stop(); } catch {}
      // اگر رویداد end نیامد، خودمان تمام می‌کنیم
      setTimeout(finish, 1200);
    },
  };
}

/** پیام خطای خوانا برای کاربر */
export function voiceErrorFa(code: string): string {
  const map: Record<string, string> = {
    'permission-denied': 'اجازهٔ میکروفن داده نشد. در تنظیمات برنامه اجازهٔ میکروفن را روشن کنید.',
    restricted: 'دسترسی میکروفن/تشخیص گفتار توسط دستگاه محدود شده است (کنترل والدین یا تنظیمات).',
    'service-not-installed': 'سرویس تشخیص گفتار گوگل روی گوشی نصب نیست. از Play Store «Speech Recognition & Synthesis» را نصب کنید.',
    'language-not-supported': 'زبان فارسی (fa-IR) در سرویس تشخیص گفتار گوشی نصب نیست. در تنظیمات Google، بستهٔ زبان فارسی را دانلود کنید.',
    'service-not-allowed': 'سرویس تشخیص گفتار در دسترس نیست.',
    'audio-capture': 'میکروفن در دسترس نیست (شاید برنامهٔ دیگری از آن استفاده می‌کند).',
    network: 'برای تشخیص گفتار به اینترنت نیاز است.',
    'start-failed': 'شروع تشخیص گفتار ناموفق بود. دوباره تلاش کنید.',
    'native-module-missing': 'ماژول تشخیص گفتار نصب نیست؛ نسخهٔ اپ را دوباره نصب کنید.',
  };
  return map[code] || 'تشخیص گفتار با خطا مواجه شد. می‌توانید نام را تایپ کنید.';
}
