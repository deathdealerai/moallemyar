/**
 * معلم‌یار — ارائه‌دهندههای AI افزوده (مشترک کلاینت/سرور)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * هر ارائه‌دهنده سازگار با OpenAI /chat/completions است:
 *  • کلید شخصی معلم از پنل کلیدها (همین دستگاه) می‌آید
 *  • کلید پلتفرم اختیاری از env سرور (OPENAI_API_KEYS / …) — هرگز وارد باندل نمی‌شود
 *  • فید moallemyar-keys فقط برای Gemini/Groq است
 * این ماژول فقط داده است (بدون fetch و بدون دامنهٔ خارجی در زمان اجرا).
 *
 * قاعدهٔ ترتیب زنجیره (تصمیم معلم، ۱۴ دسامبر ۲۰۲۶): ۱) رایگان‌بودن ۲) سرعت.
 * زنجیرهٔ کامل: Gemini (~۰٫۷–۱s) ← Groq (~۰٫۲s) ← Pollinations بدون کلید (~۰٫۴s)
 * ← Cloudflare (~۱۰–۱۷s) ← OpenRouter ← Requesty (~۱۷–۳۰s) ← پولی‌ها (OpenAI/DeepSeek/Mistral).
 * پس درون این فهرست هم رایگان‌ها مقدم‌اند و پولی‌ها آخر. SambaNova فقط-کلید-شخصی است (keyOnly)
 */
export type ExtraProviderId = 'cloudflare' | 'sambanova' | 'openrouter' | 'requesty' | 'openai' | 'deepseek' | 'mistral';

export type ExtraProvider = {
  id: ExtraProviderId;
  label: string;
  /** نام env سرور برای کلیدهای پلتفرم (اختیاری) */
  env: string;
  /** فقط با کلید شخصی معلم کار می‌کند؛ کلید env سرور نادیده گرفته می‌شود */
  keyOnly?: boolean;
  /** توضیح کوتاه شرط استفاده که در پنل کلیدها نشان داده می‌شود */
  keyHint?: string;
  /** ترتیب ترجیح مدل‌ها */
  models: string[];
};

/**
 * فقط دادهٔ امن برای کلاینت (برچسب/شناسه/مدل) — دامنهٔ API عمداً اینجا نیست
 * تا وارد باندل مرورگر نشود؛ دامنهها فقط در aiRemote (ماژول سمت سرور) زندگی می‌کنند.
 */
export const EXTRA_PROVIDERS: ExtraProvider[] = [
  {
    id: 'cloudflare',
    label: 'Cloudflare',
    env: 'CLOUDFLARE_API_TOKEN',
    models: ['@cf/qwen/qwen3.8-27b', '@cf/google/gemma-4-26b-a4b-it', '@cf/openai/gpt-oss-20b', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
  },
  {
    id: 'sambanova',
    label: 'SambaNova',
    // فقط با کلید شخصی معلم (keyOnly): حساب پلتفرم روش پرداخت ندارد و HTTP 402
    // (PAYMENT_METHOD_REQUIRED) می‌دهد (۱ دی ۱۴۰۵). پس زنجیرهٔ سرور هرگز
    // خودبه‌خود SambaNova را صدا نمی‌زند؛ فقط اگر معلم کلید حساب خودش را که روش
    // پرداخت دارد در پنل کلیدها بگذارد امتحان می‌شود. شناسه‌ها با /v1/models
    // بررسی شدند: gpt-oss-120b ← gemma-4-31B-it ← GLM-5.3 ← MiniMax-M3.1-Flash.
    env: '',
    keyOnly: true,
    keyHint: 'SambaNova فقط با کلید شخصی کار می‌کند و حساب آن باید روش پرداخت داشته باشد؛ وگرنه سرویس خطای ۴۰۲ می‌دهد.',
    models: ['gpt-oss-120b', 'gemma-4-31B-it', 'GLM-5.3', 'MiniMax-M3.1-Flash'],
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    env: 'OPENROUTER_API_KEY',
    // «openrouter/free» شناسهٔ مدل نیست، بلکه مسیریابِ مدل‌های رایگان (Free Models
    // Router) است: خودش یک مدل :free با ظرفیت آزاد انتخاب می‌کند — مقاوم‌ترین گزینه،
    // پس اول می‌آید. بقیه مدل‌های :free صریح‌اند تا اگر مسیریاب پاسخ نداد، نوبتشان برسد.
    models: [
      'openrouter/free',
      'google/gemma-4-31b-it:free',
      'z-ai/glm-5.3:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'google/gemma-4-26b-a4b-it:free',
      'nvidia/nemotron-3.5-lightning:free',
    ],
  },
  {
    id: 'requesty',
    label: 'Requesty',
    env: 'REQUESTY_API_KEY',
    // مسیریاب سازگار با OpenAI. سهمیهٔ رایگان (بررسی ۱ دی ۱۴۰۵):
    // ۲۰ درخواست در دقیقه و ۲۰۰ در روز، مشترک بین همهٔ مدل‌های رایگان، بدون کارت.
    // آزمایش واقعی با همین کلید (۱ دی ۱۴۰۵): gemma-4-31b-it پاسخ فارسیِ کامل و
    // روان داد (جریان ۷ قطعه، ۱۷٫۷ ثانیه)؛ مدل‌های «reasoning» نمره‌ای کل بودجهٔ
    // توکن را خوردند و متن ندادند، پس اول می‌آیند ولی با آگاهی از کندی‌شان.
    models: [
      'google/gemma-4-31b-it',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3-ultra-550b-a55b',
    ],
  },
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
