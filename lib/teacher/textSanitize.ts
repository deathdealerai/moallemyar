/**
 * معلم‌یار — پاکسازی متن خروجی هوش مصنوعی
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مدل‌ها گاهی برای کلمات انگلیسی/اعداد علامت دلار ($) و برای ریاضی LaTeX
 * می‌آورند که متن فارسی معلم (سؤال، جزوه، طرح درس) را خراب می‌کند.
 * این ماژول:
 *  ۱) دستورهای ریاضی ساده را به نویسهٔ ساده تبدیل می‌کند (×، ÷، √، توان، …)
 *  ۲) هر علامت دلار باقی‌مانده را حذف می‌کند
 * فقط بیرون بلوک‌های کد معمولی (``` … ```) اعمال میشود تا نمونه‌کد دست نخورد؛
 * بلوک‌های فرمان moallemyar-action و json از پاکسازی سود می‌برند (JSON بدون $ سالم می‌ماند).
 */

const SUPER = ['⁰','¹','²','³','⁴','⁵','⁶','⁷','⁸','⁹'];
const SUB = ['₀','₁','₂','₃','₄','₅','₆','₇','₈','₉'];

function digitsTo(script: string, table: string[]): string {
  return script.replace(/\d/g, (d) => table[Number(d)] ?? d);
}

/** تبدیل LaTeX سادهٔ ریاضی به متن ساده + حذف علامت‌های دلار */
function cleanMath(t: string): string {
  let s = t;
  // \frac{a}{b} → a/b و \sqrt{x} → √(x)  (تو در توی ساده)
  s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2');
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
  // توان/زیرنویس کروکی‌دار → نویسهٔ فوقانی/زیرنویس
  s = s.replace(/\^\{(\d+)\}/g, (_, d) => digitsTo(d, SUPER));
  s = s.replace(/_\{(\d+)\}/g, (_, d) => digitsTo(d, SUB));
  // توان بدون کروکی: x^2 → x²
  s = s.replace(/\^(\d)/g, (_, d) => SUPER[Number(d)] ?? d);
  // نمادهای رایج ریاضی
  s = s
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\infty/g, '∞')
    .replace(/\\%/g, '%');
  // \left \right و فاصله‌گذاری‌های LaTeX
  s = s.replace(/\\left|\\right/g, '');
  s = s.replace(/\\[,;!]/g, '');
  // حذف همهٔ علامت‌های دلار (جداکنندهٔ LaTeX و دلار اضافه)
  s = s.replace(/\$/g, '');
  return s;
}

/** آیا متن اصلاً نشانه‌ای از $ یا LaTeX دارد؟ (اغلب پاسخ‌ها دست نمی‌خورند) */
function needsClean(t: string): boolean {
  return t.includes('$') || t.includes('\\') || t.includes('^');
}

/**
 * پاکسازی متن کامل خروجی AI (مسیر جریان: هر delta با متن تا این لحظه صدا زده میشود).
 * بلوک‌های کد معمولی دست‌نخورده می‌مانند؛ بلوک‌های فرمان/JSON پاکسازی می‌شوند.
 */
export function sanitizeAiText(input: string): string {
  if (!input || !needsClean(input)) return input;
  const parts = input.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, i) => {
      if (i % 2 === 0) return cleanMath(part);
      // داخل بلوک کد: فقط فرمان‌ها/JSONها پاک شوند (کد bash/js دست نمی‌خورد)
      return /^```(?:moallemyar-action|json)\b/.test(part) ? cleanMath(part) : part;
    })
    .join('');
}
