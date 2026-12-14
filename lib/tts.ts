/**
 * معلم‌یار — گفتار (Text-to-Speech) فارسی برای چت صوتی با دستیار هوشمند
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * اول `expo-speech` (اندروید/iOS/وب)، وگرنه `speechSynthesis` مرورگر؛
 * اگر هیچ‌کدام در دسترس نبود، صادقانه بی‌صدا می‌ماند (پیام مناسب در UI نمایش داده می‌شود).
 */
import { stripActionBlocks } from './teacher/aiActions';

let SpeechMod: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  SpeechMod = require('expo-speech');
} catch {
  SpeechMod = null;
}

export function isTtsSupported(): boolean {
  if (SpeechMod?.speak) return true;
  const g = globalThis as any;
  return !!(g?.speechSynthesis && g?.SpeechSynthesisUtterance);
}

/** متن را برای خواندن آماده می‌کند: بدون بلوک کد/فرمان، بدون نشانه‌های نگارشی سنگین */
export function cleanForSpeech(text: string): string {
  let t = stripActionBlocks(text || '');
  t = t.replace(/```[\s\S]*?```/g, ' ');
  t = t.replace(/[#*_>`~|]/g, ' ');
  t = t.replace(/[()\[\]{}«»]/g, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > 900) {
    const cut = t.slice(0, 900);
    const dot = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('؛'), cut.lastIndexOf('!'), cut.lastIndexOf('؟'));
    t = dot > 500 ? cut.slice(0, dot + 1) : cut + '…';
  }
  return t;
}

/** خواندن متن فارسی؛ onDone در پایان (یا در صورت خطا/توقف) صدا زده می‌شود */
export function speakFa(text: string, onDone?: () => void): void {
  const t = cleanForSpeech(text);
  if (!t) {
    onDone?.();
    return;
  }
  stopSpeak();
  if (SpeechMod?.speak) {
    try {
      SpeechMod.speak(t, {
        language: 'fa-IR',
        rate: 1.0,
        onDone: () => onDone?.(),
        onStopped: () => onDone?.(),
        onError: () => onDone?.(),
      });
      return;
    } catch {
      /* ادامه به fallback مرورگر */
    }
  }
  const g = globalThis as any;
  if (g?.speechSynthesis && g?.SpeechSynthesisUtterance) {
    try {
      const u = new g.SpeechSynthesisUtterance(t);
      u.lang = 'fa-IR';
      u.onend = () => onDone?.();
      u.onerror = () => onDone?.();
      g.speechSynthesis.speak(u);
      return;
    } catch {
      /* بدون گفتار */
    }
  }
  onDone?.();
}

export function stopSpeak() {
  try {
    SpeechMod?.stop?.();
  } catch {
    /* نادیده */
  }
  try {
    (globalThis as any)?.speechSynthesis?.cancel?.();
  } catch {
    /* نادیده */
  }
}
