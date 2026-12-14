/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * پیوندهای رسمی «معلمانه‌ها» — «مرجع واحد» نشانی شبکه‌های اجتماعی.
 * هر جای برنامه (پیوندها، تنظیمات، اشتراک‌گذاری) از همین‌جا خوانده می‌شود
 * تا نشانی‌ها یک‌جا به‌روزرسانی شوند و پارامترهای ردیابی در نشانی نمانَد.
 */

export type SocialLink = {
  /** شناسهٔ پایدار (برای کلید فهرست) */
  id: 'instagram' | 'telegram';
  /** نام کانال — همان‌طور که کاربر می‌بیند */
  title: string;
  /** شناسهٔ کاربری در شبکهٔ اجتماعی */
  handle: string;
  /** نشانی کامل و تمیز */
  url: string;
  /** رنگ رسمی شبکهٔ اجتماعی */
  color: string;
  /** نام آیکون Ionicons */
  icon: string;
};

export const INSTAGRAM_URL = 'https://www.instagram.com/moallemaneha';
export const TELEGRAM_URL = 'https://t.me/moallemaneha_edu';

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'instagram',
    title: 'اینستاگرام معلمانه‌ها',
    handle: 'moallemaneha',
    url: INSTAGRAM_URL,
    color: '#E1306C',
    icon: 'logo-instagram',
  },
  {
    id: 'telegram',
    title: 'تلگرام معلمانه‌ها',
    handle: 'moallemaneha_edu',
    url: TELEGRAM_URL,
    color: '#229ED9',
    icon: 'paper-plane',
  },
];

/** نشانی ایمیل رسمی پدیدآورنده */
export const CONTACT_EMAIL = 'mahdihematiedu@gmail.com';
/** صفحهٔ پژوهشی پدیدآورنده در سیویلیکا */
export const CIVILICA_URL = 'https://civilica.com/p/78040/';

export type ContactLink = {
  id: 'instagram' | 'telegram' | 'email' | 'civilica';
  title: string;
  subtitle: string;
  url: string;
  color: string;
  icon: string;
};

/** همهٔ راه‌های ارتباطی — «مرجع واحد» برای صفحهٔ «درباره ما» */
export const CONTACT_LINKS: ContactLink[] = [
  ...SOCIAL_LINKS.map((s) => ({ id: s.id, title: s.title, subtitle: `@${s.handle}`, url: s.url, color: s.color, icon: s.icon })),
  { id: 'email', title: 'ایمیل', subtitle: CONTACT_EMAIL, url: `mailto:${CONTACT_EMAIL}`, color: '#4F7B7E', icon: 'mail-outline' },
  { id: 'civilica', title: 'سیویلیکا', subtitle: 'civilica.com/p/78040', url: CIVILICA_URL, color: '#2E5AAC', icon: 'school-outline' },
];
