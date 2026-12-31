import { elevation, RADII, SPACE, TYPE, type ElevationLevel } from './design/tokens';

/**
 * مقیاس‌های مشترک طراحی — همهٔ کامپوننت‌ها از همین‌ها استفاده می‌کنند.
 * کار ۵۵: این‌ها دیگر عدد دستی نیستند؛ از توکن‌های `lib/design/tokens.ts` می‌آیند:
 *   • SP روی شبکهٔ ۸ پیکسلی (۴/۸/۱۲/۱۶/۲۴/۳۲) — پیش‌تر ۲۲ و ۳۰ بود (خارج از شبکه)
 *   • R با ۴ پله + pill — پیش‌تر ۶ مقدار پراکنده بود
 */
export const R = { xs: RADII.sm, sm: RADII.sm2, md: RADII.md, lg: RADII.lg, xl: RADII.xl, pill: RADII.pill };
export const SP = { xs: SPACE.xxs, sm: SPACE.xs, md: SPACE.sm, lg: SPACE.md, xl: SPACE.lg, xxl: SPACE.xl };
export const FS = TYPE;

/** سایهٔ کارت = سطح ارتفاع ۱ (سایهٔ محیطی نرم) */
export function cardShadow(theme: Theme, level: ElevationLevel = 1) {
  return elevation(level, theme.dark, theme.shadow);
}

/** سایهٔ شیت/اسنک = سطح ۳ */
export function overlayShadow(theme: Theme) {
  return elevation(3, theme.dark, theme.shadow);
}

/** رنگی امن برای متن سفید: حفظ ته‌رنگ برند همراه با کنتراست حداقل WCAG AA */
export function contrastSafeColor(color: string, minimum = 4.7): string {
  const parse = (value: string) => {
    const raw = value.replace('#', '').trim();
    const hex = raw.length === 3 ? raw.split('').map((part) => part + part).join('') : raw;
    if (!/^[0-9a-f]{6}$/i.test(hex)) return [79, 63, 173] as [number, number, number];
    return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16)) as [number, number, number];
  };
  const luminance = (rgb: [number, number, number]) => {
    const linear = rgb.map((channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };
  const toHex = (rgb: [number, number, number]) => `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
  let rgb = parse(color);
  // روی سفید، هرچه روشنایی کمتر باشد کنتراست بیشتر است؛ تیره‌سازی تدریجی رنگ را قابل‌پیش‌بینی نگه می‌دارد.
  for (let attempt = 0; attempt < 32 && 1.05 / (luminance(rgb) + 0.05) < minimum; attempt += 1) {
    rgb = rgb.map((channel) => channel * 0.94) as [number, number, number];
  }
  return toHex(rgb);
}

/** رنگ سطح کنش اصلی وقتی روی آن متن یا آیکون سفید قرار می‌گیرد */
export function primaryActionColor(theme: Theme): string {
  return contrastSafeColor(theme.primary);
}

/** گرادیان برند با کنتراست خوانا روی هر تم، از جمله تم‌های روشن و تیره */
export function primaryGradient(theme: Theme): [string, string] {
  return [contrastSafeColor(theme.primaryDeep), primaryActionColor(theme)];
}

/** تجزیهٔ رنگ hex/rgba به اجزای ۰–۲۵۵ و آلفا */
function parseColor(value: string): { r: number; g: number; b: number; a: number } {
  const raw = (value || '').trim();
  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex.slice(0, 6);
    if (!/^[0-9a-f]{6}$/i.test(full)) return { r: 0, g: 0, b: 0, a: 1 };
    const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16), a: alpha };
  }
  const m = raw.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(',').map((x) => parseFloat(x));
    return { r: parts[0] || 0, g: parts[1] || 0, b: parts[2] || 0, a: parts.length > 3 ? parts[3] : 1 };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

const relativeLuminance = (c: { r: number; g: number; b: number }) => {
  const f = [c.r, c.g, c.b].map((channel) => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return f[0] * 0.2126 + f[1] * 0.7152 + f[2] * 0.0722;
};

const contrastRatio = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => {
  const [x, y] = [relativeLuminance(a), relativeLuminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const toHexColor = (c: { r: number; g: number; b: number }) =>
  `#${[c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/**
 * رنگ متن خوانا روی «پس‌زمینهٔ تُن‌دار» — همان چیزی که در قرص‌ها/نشان‌ها استفاده می‌کنیم
 * (مثل bg: color + '18'). پیش‌تر متنِ نشان‌ها روی تُنِ ۹٪ خودش کنتراست ۲٫۶:۱ داشت و
 * زیر استاندارد WCAG AA بود. این‌جا تُن روی سطح واقعی (کارت) ترکیب می‌شود و رنگ متن
 * تا رسیدن به ۴٫۶:۱ تیره/روشن‌تر می‌شود؛ تهرنگ برند حفظ می‌ماند.
 */
export function readableOnTint(color: string, tint: string, backdrop: string, dark = false, minimum = 4.6): string {
  const fg = parseColor(color);
  const t = parseColor(tint);
  const back = parseColor(backdrop);
  const surface = {
    r: t.r * t.a + back.r * (1 - t.a),
    g: t.g * t.a + back.g * (1 - t.a),
    b: t.b * t.a + back.b * (1 - t.a),
  };
  let out = { r: fg.r, g: fg.g, b: fg.b };
  for (let i = 0; i < 40 && contrastRatio(out, surface) < minimum; i += 1) {
    out = dark
      ? { r: out.r + (255 - out.r) * 0.08, g: out.g + (255 - out.g) * 0.08, b: out.b + (255 - out.b) * 0.08 }
      : { r: out.r * 0.9, g: out.g * 0.9, b: out.b * 0.9 };
  }
  return toHexColor(out);
}

/**
 * جوهرِ خوانا روی یک سطح پُررنگ (دکمه/چیپِ فعال): سفید یا تیره — هرکدام کنتراست بیشتری داد.
 * چرا لازم شد؟ در تم تیره رنگ اصلی روشن است و متن سفید روی آن ۲٫۱:۱ می‌شد (زیر WCAG AA)؛
 * در تم روشن همان سطح تیره است و سفید درست است. این تابع هر دو حالت و همهٔ تم‌ها را پوشش می‌دهد.
 */
export function inkOn(fill: string, theme: Theme): string {
  const surface = parseColor(fill);
  const white = { r: 255, g: 255, b: 255 };
  const darkInk = parseColor(theme.dark ? '#08181A' : '#0A2B29');
  return contrastRatio(white, surface) >= contrastRatio(darkInk, surface) ? '#FFFFFF' : toHexColor(darkInk);
}

/** آیا این رنگ روشن است؟ (متن‌های روشن روی لایهٔ نیمه‌شفاف نباید تیره شوند) */
export function isLightColor(value: string, threshold = 0.55): boolean {
  return relativeLuminance(parseColor(value)) > threshold;
}


export type Theme = {
  dark: boolean;
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  subtext: string;
  muted: string;
  border: string;
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  tabBar: string;
  shadow: string;
};

export const lightTheme: Theme = {
  dark: false,
  bg: '#FAFAF7',        // سفید گرم — صفحه روشن و خلوت
  card: '#FFFFFF',
  cardAlt: '#F1F7F6',   // خاکستری خیلی روشن با ته‌رنگ فیروزه
  text: '#14292B',
  subtext: '#486163',
  muted: '#5A7073',   // تیره‌تر از نسخهٔ قبل تا کنتراست ۴٫۵:۱ روی سفید و پس‌زمینهٔ گرم رعایت شود
  border: '#E3EDEC',
  primary: '#127470',   // فیروزه‌ای ملایم — راهنمای اصلی رنگ (۴٫۸:۱ روی تُنِ ملایم، AA)
  primaryDeep: '#0F5F6B', // عمقی برای گرادیان/دکمه مهم (تمایل سورمه‌ای)
  primarySoft: '#E2F2F0',
  accent: '#0F8078',    // ۴٫۸:۱ روی سفید — پیش‌تر ۲٫۶:۱ بود و متن نشان‌ها ناخوانا
  success: '#0F7A38',   // ۵٫۴:۱
  warning: '#A85A05',   // ۵٫۱:۱
  danger: '#C42B31',    // ۵٫۶:۱ — فقط موارد واقعاً فوری
  tabBar: '#FFFFFF',
  shadow: '#1C3A38',
};

export const darkTheme: Theme = {
  dark: true,
  bg: '#0B1516',
  card: '#122021',
  cardAlt: '#182D2E',
  text: '#EAF6F5',
  subtext: '#A7C3C3',
  muted: '#85A3A3',
  border: '#1F3A3A',
  primary: '#4FC3BD',
  primaryDeep: '#2A9D96',
  primarySoft: '#143231',
  accent: '#7BD8D2',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F2686C',
  tabBar: '#0E1C1D',
  shadow: '#000000',
};

// تم ارغوانی برای معلم خانم
export const femaleLightTheme: Theme = {
  dark: false,
  bg: '#FBF3FA',
  card: '#FFFFFF',
  cardAlt: '#FAEEF8',
  text: '#2B1430',
  subtext: '#6B4A6B',
  muted: '#8A5F84',
  border: '#F2E2EF',
  primary: '#A21CAF',
  primaryDeep: '#7A1485',
  primarySoft: '#F7E4F5',
  accent: '#C84FC9',
  success: '#15803D',
  warning: '#B45309',
  danger: '#C42B31',
  tabBar: '#FFFFFF',
  shadow: '#3A0F3A',
};

export const femaleDarkTheme: Theme = {
  dark: true,
  bg: '#1A0F1C',
  card: '#271528',
  cardAlt: '#331A33',
  text: '#F7ECF6',
  subtext: '#CDAECC',
  muted: '#B79BB5',
  border: '#3A1F3A',
  primary: '#D946C9',
  primaryDeep: '#A21CAF',
  primarySoft: '#3A1A3A',
  accent: '#E879D8',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F2686C',
  tabBar: '#1E1220',
  shadow: '#000000',
};


/* ------------------------------------------------------------------ */
/* تم‌های شش‌گانه — هر آواتار یک تم رنگی مستقل                          */
/* آواتار سوم هر جنس همان تم فعلی است (سازگاری با ظاهر پیشین)          */
/* ------------------------------------------------------------------ */

/** آقا ۱ — آبی اقیانوسی */
export const blueLightTheme: Theme = {
  dark: false, bg: '#F5F8FE', card: '#FFFFFF', cardAlt: '#EAF1FD', text: '#0F1B33', subtext: '#46536E',
  muted: '#8894AC', border: '#E2E9F6', primary: '#2563EB', primaryDeep: '#1D4ED8', primarySoft: '#E5EDFD',
  accent: '#3B82F6', success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#0F2A5A',
};
export const blueDarkTheme: Theme = {
  dark: true, bg: '#0B1220', card: '#141E33', cardAlt: '#1B2740', text: '#EEF3FD', subtext: '#B0BED8',
  muted: '#6F7F9C', border: '#23314C', primary: '#6FA0FF', primaryDeep: '#2F62C9', primarySoft: '#1A2947',
  accent: '#93B7FF', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#101827', shadow: '#000000',
};

/** آقا ۲ — فیروزه‌ای */
export const tealLightTheme: Theme = {
  dark: false, bg: '#F4FAFA', card: '#FFFFFF', cardAlt: '#E8F5F6', text: '#10302F', subtext: '#45605F',
  muted: '#8AA3A2', border: '#DCEDEE', primary: '#0E7C86', primaryDeep: '#0B5F67', primarySoft: '#E0F4F5',
  accent: '#14A8B4', success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#0B3A3D',
};
export const tealDarkTheme: Theme = {
  dark: true, bg: '#081718', card: '#0F2426', cardAlt: '#152F32', text: '#E9F7F7', subtext: '#A9C6C6',
  muted: '#6E8E8E', border: '#1C3A3D', primary: '#37C2CC', primaryDeep: '#177F88', primarySoft: '#123033',
  accent: '#6AD6DE', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#0B1D1F', shadow: '#000000',
};

/** بانو ۱ — سرخابی */
export const roseLightTheme: Theme = {
  dark: false, bg: '#FDF5F7', card: '#FFFFFF', cardAlt: '#FAE9EF', text: '#33101C', subtext: '#6E3F4E',
  muted: '#AE8B96', border: '#F5DFE6', primary: '#C2255C', primaryDeep: '#9D1B48', primarySoft: '#FBE4EC',
  accent: '#E0457B', success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#4A0F1F',
};
export const roseDarkTheme: Theme = {
  dark: true, bg: '#1A0D12', card: '#2A121A', cardAlt: '#361A24', text: '#FCEFF3', subtext: '#D6AEBB',
  muted: '#9C7A85', border: '#43202B', primary: '#F2688F', primaryDeep: '#B7305A', primarySoft: '#3A1A24',
  accent: '#FB93AE', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1E1015', shadow: '#000000',
};

/** بانو ۲ — کهربایی */
export const amberLightTheme: Theme = {
  dark: false, bg: '#FDF9F2', card: '#FFFFFF', cardAlt: '#FAF0E1', text: '#33220C', subtext: '#6B5133',
  muted: '#A89A85', border: '#F3E7D3', primary: '#B45309', primaryDeep: '#92400E', primarySoft: '#FDF0DD',
  accent: '#D97706', success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#4A2C07',
};
export const amberDarkTheme: Theme = {
  dark: true, bg: '#17110A', card: '#241A0F', cardAlt: '#302214', text: '#FBF1E4', subtext: '#D4BB99',
  muted: '#9C866A', border: '#3B2A18', primary: '#F2A54B', primaryDeep: '#A96212', primarySoft: '#33240F',
  accent: '#FFC078', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1B1309', shadow: '#000000',
};

export const FONT = undefined; // system default; Persian renders fine

/** نقشهٔ آواتار → تم: هر شش آواتار یک ظاهر رنگی مجزا دارند */

// تم گرم نارنجی برای «نومعلم آقا»
export const orangeLightTheme: Theme = {
  dark: false, bg: '#FDF7F0', card: '#FFFFFF', cardAlt: '#F8EDE0', text: '#33220C', subtext: '#6B5133', muted: '#8A7458',
  border: '#F0E3D0', primary: '#D97A29', primaryDeep: '#A85A18', primarySoft: '#FAEADB', accent: '#E89A4F',
  success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#3A2A12',
};
export const orangeDarkTheme: Theme = {
  dark: true, bg: '#17110A', card: '#241A0F', cardAlt: '#302214', text: '#FBF1E4', subtext: '#D4BB99', muted: '#A98F6E',
  border: '#3A2B1A', primary: '#E8A25E', primaryDeep: '#D97A29', primarySoft: '#33240F', accent: '#F0B878',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1C1409', shadow: '#000000',
};

// تم فیروزه‌ای-خاکستری برای «نومعلم بانو»
export const slateTealLightTheme: Theme = {
  dark: false, bg: '#F2F7F9', card: '#FFFFFF', cardAlt: '#E7F1F3', text: '#122A30', subtext: '#41606A', muted: '#62808B',
  border: '#DFEBEE', primary: '#3E9C96', primaryDeep: '#2A7370', primarySoft: '#DFF0EE', accent: '#6FBDB6',
  success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#123A40',
};
export const slateTealDarkTheme: Theme = {
  dark: true, bg: '#0B171B', card: '#132429', cardAlt: '#1A3138', text: '#EAF6F8', subtext: '#A8C6CC', muted: '#7FA0A8',
  border: '#22404A', primary: '#5FBDB6', primaryDeep: '#3E9C96', primarySoft: '#153438', accent: '#84CFC9',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#0E1D22', shadow: '#000000',
};

// تم سبز برای «معلم مجرب آقا»
export const greenLightTheme: Theme = {
  dark: false, bg: '#F3F8F2', card: '#FFFFFF', cardAlt: '#E9F3E8', text: '#1B2E1A', subtext: '#4A6647', muted: '#6C8768',
  border: '#DFEDDC', primary: '#2F7D4F', primaryDeep: '#1F5C38', primarySoft: '#DFF0E2', accent: '#5AA375',
  success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#1C3A22',
};
export const greenDarkTheme: Theme = {
  dark: true, bg: '#0C160D', card: '#152417', cardAlt: '#1D3220', text: '#EFF7EE', subtext: '#B2CBB0', muted: '#88A685',
  border: '#27452B', primary: '#5FBE82', primaryDeep: '#2F7D4F', primarySoft: '#163421', accent: '#7FD09B',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#101D12', shadow: '#000000',
};

// تم آلویی برای «معلم مجرب بانو»
export const plumLightTheme: Theme = {
  dark: false, bg: '#F9F4F8', card: '#FFFFFF', cardAlt: '#F4E9F1', text: '#33182B', subtext: '#6E4560', muted: '#8E6680',
  border: '#EEDFEA', primary: '#92557F', primaryDeep: '#6E3A5F', primarySoft: '#F2E2EE', accent: '#B57BA3',
  success: '#15803D', warning: '#B45309', danger: '#C42B31', tabBar: '#FFFFFF', shadow: '#3A1E30',
};
export const plumDarkTheme: Theme = {
  dark: true, bg: '#170D15', card: '#251622', cardAlt: '#321F2E', text: '#F9EDF5', subtext: '#D2B2C7', muted: '#A67E99',
  border: '#3F2A3A', primary: '#C98CB4', primaryDeep: '#92557F', primarySoft: '#33202E', accent: '#DCA9CC',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1C1019', shadow: '#000000',
};

export type ThemePair = { light: Theme; dark: Theme };
export const THEME_BY_AVATAR: Record<string, ThemePair> = {
  'male-serious': { light: blueLightTheme, dark: blueDarkTheme },
  'male-thoughtful': { light: tealLightTheme, dark: tealDarkTheme },
  'male-happy': { light: lightTheme, dark: darkTheme },            // آقا ۳ = ظاهر فعلی
  'female-serious': { light: roseLightTheme, dark: roseDarkTheme },
  'female-thoughtful': { light: amberLightTheme, dark: amberDarkTheme },
  'female-happy': { light: femaleLightTheme, dark: femaleDarkTheme }, // بانو ۳ = ظاهر فعلی
  // آواتارهای جدید — «نومعلم» و «معلم مجرب» با تم اختصاصی خودشان
  'male-nomoallem': { light: orangeLightTheme, dark: orangeDarkTheme },
  'male-mojerreb': { light: greenLightTheme, dark: greenDarkTheme },
  'female-nomoallem': { light: slateTealLightTheme, dark: slateTealDarkTheme },
  'female-mojerreb': { light: plumLightTheme, dark: plumDarkTheme },
};

/** انتخاب تم بر اساس آواتار (و در صورت نبود آواتار، بر اساس جنس) */
export function themeForAvatar(avatarId: string | undefined, gender: 'male' | 'female' | undefined, dark: boolean): Theme {
  const pair = avatarId ? THEME_BY_AVATAR[avatarId] : undefined;
  if (pair) return dark ? pair.dark : pair.light;
  if (gender === 'female') return dark ? femaleDarkTheme : femaleLightTheme;
  return dark ? darkTheme : lightTheme;
}
