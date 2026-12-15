/**
 * تشخیص خودکار مسیر پاسخ دستیار معلم‌یار.
 * تصویر به موتور تصویرسازی می‌رود؛ درخواست گفتاری با TTS خوانده می‌شود؛
 * بقیهٔ درخواست‌ها به موتور متنی آنلاین سپرده می‌شوند.
 */
import { isImageRequest } from './imageGen';

export type RequestMode = 'image' | 'voice' | 'text';

const VOICE_OUTPUT_REQUEST = /(?:با\s*صدای?\s*(?:بلند\s*)?(?:جواب|پاسخ|توضیح|بخوان|بخون|بگو)?|به\s*صورت\s*صوتی|(?:جواب|پاسخ)\s*صوتی|(?:read|say|speak).{0,24}(?:aloud|out\s*loud)|voice\s+(?:answer|reply)|audio\s+answer)/i;

/** درخواست صریح برای شنیدن پاسخ با صدای سیستم (نه صرفاً ورودی میکروفون). */
export function isVoiceOutputRequest(text: string): boolean {
  return VOICE_OUTPUT_REQUEST.test((text || '').trim());
}

/** اولویت: تصویرسازیِ صریح، سپس خواندن با صدا، در غیر این صورت پاسخ متنی. */
export function inferRequestMode(text: string): RequestMode {
  if (isImageRequest(text)) return 'image';
  if (isVoiceOutputRequest(text)) return 'voice';
  return 'text';
}
