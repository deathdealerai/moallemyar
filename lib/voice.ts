import { Platform } from 'react-native';

// منطق تطبیق نام به فایل محض `lib/nameMatch.ts` منتقل شد تا بدون react-native
// در فرمان‌های اجرایی هوش مصنوعی و تست‌ها هم قابل استفاده باشد؛ اینجا فقط بازصادر می‌شود.
export { normalizeFa, matchScore, nameMatch, findCandidates, PART_LABEL } from './nameMatch';
export type { MatchPart, NameMatch, Candidate } from './nameMatch';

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
    // بازسازی کامل از آرایهٔ نتایج (بدون انباشت تکراری) — رویدادها ممکن است از ابتدا بازپخش شوند
    let interim = '';
    finalText = '';
    for (let i = 0; i < e.results.length; i++) {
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
    'not-allowed': 'اجازهٔ میکروفن داده نشد. در تنظیمات برنامه/مرورگر اجازهٔ میکروفن را روشن کنید و دوباره تلاش کنید.',
    'no-speech': 'چیزی شنیده نشد؛ نزدیک‌تر به میکروفن دوباره بگو.',
    aborted: 'تشخیص گفتار متوقف شد؛ دوباره تلاش کن.',
    'start-failed': 'شروع تشخیص گفتار ناموفق بود. دوباره تلاش کنید.',
    'native-module-missing': 'ماژول تشخیص گفتار نصب نیست؛ نسخهٔ اپ را دوباره نصب کنید.',
  };
  return map[code] || 'تشخیص گفتار با خطا مواجه شد. می‌توانید نام را تایپ کنید.';
}
