/**
 * معلم‌یار — ارائه‌دهندههای AI افزوده (مشترک کلاینت/سرور)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * هر ارائه‌دهنده سازگار با OpenAI /chat/completions است:
 *  • کلید شخصی معلم از پنل کلیدها (همین دستگاه) می‌آید
 *  • کلید پلتفرم اختیاری از env سرور (OPENAI_API_KEYS / …) — هرگز وارد باندل نمی‌شود
 *  • فید moallemyar-keys فقط برای Gemini/Groq است
 * این ماژول فقط داده است (بدون fetch و بدون دامنهٔ خارجی در زمان اجرا).
 */
export type ExtraProviderId = 'openai' | 'deepseek' | 'mistral';

export type ExtraProvider = {
  id: ExtraProviderId;
  label: string;
  /** نام env سرور برای کلیدهای پلتفرم (اختیاری) */
  env: string;
  /** ترتیب ترجیح مدل‌ها */
  models: string[];
};

/**
 * فقط دادهٔ امن برای کلاینت (برچسب/شناسه/مدل) — دامنهٔ API عمداً اینجا نیست
 * تا وارد باندل مرورگر نشود؛ دامنهها فقط در aiRemote (ماژول سمت سرور) زندگی می‌کنند.
 */
export const EXTRA_PROVIDERS: ExtraProvider[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    env: 'OPENAI_API_KEYS',
    models: ['gpt-4o-mini', 'gpt-4.1-mini'],
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    env: 'DEEPSEEK_API_KEYS',
    models: ['deepseek-chat'],
  },
  {
    id: 'mistral',
    label: 'Mistral',
    env: 'MISTRAL_API_KEYS',
    models: ['mistral-small-latest', 'mistral-small-2506'],
  },
];

export function extraProvider(id: string): ExtraProvider | null {
  return EXTRA_PROVIDERS.find((p) => p.id === id) || null;
}

export function isExtraProviderId(id: unknown): id is ExtraProviderId {
  return typeof id === 'string' && EXTRA_PROVIDERS.some((p) => p.id === id);
}
