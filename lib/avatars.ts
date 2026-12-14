// مجموعه آواتارهای فلت (پرتره چندضلعی): پنج آقا و پنج بانو (نومعلم و معلم مجرب با تم اختصاصی)
// نکتهٔ سازگاری: «ظاهر فعلی برنامه» روی آواتار سوم هر جنس می‌نشیند
// (male-happy = سومین آقا، female-happy = سومین بانو) تا داده‌های قبلی کاربر
// و ظاهر آشنای پیشین بدون تغییر بماند.
export type AvatarId =
  | 'male-happy' | 'male-serious' | 'male-thoughtful'
  | 'female-happy' | 'female-serious' | 'female-thoughtful'
  | 'male-nomoallem' | 'male-mojerreb' | 'female-nomoallem' | 'female-mojerreb';

export type AvatarGender = 'male' | 'female';

export const AVATARS: { id: AvatarId; gender: AvatarGender; label: string; mood: string; source: any }[] = [
  // آقایان — آواتار سوم همان ظاهر فعلی برنامه است
  { id: 'male-serious', gender: 'male', label: 'آقا ۱', mood: 'رسمی', source: require('../assets/avatar-male-serious.png') },
  { id: 'male-thoughtful', gender: 'male', label: 'آقا ۲', mood: 'متفکر', source: require('../assets/avatar-male-thoughtful.png') },
  { id: 'male-happy', gender: 'male', label: 'آقا ۳', mood: 'شاد (ظاهر فعلی)', source: require('../assets/avatar-male-happy.png') },
  { id: 'male-nomoallem', gender: 'male', label: 'نومعلم آقا', mood: 'آرام', source: require('../assets/avatar-nomoallem-male.png') },
  { id: 'male-mojerreb', gender: 'male', label: 'معلم مجرب آقا', mood: 'آرام', source: require('../assets/avatar-mojerreb-male.png') },
  // بانوان — آواتار سوم همان ظاهر فعلی برنامه است
  { id: 'female-serious', gender: 'female', label: 'بانو ۱', mood: 'رسمی', source: require('../assets/avatar-female-serious.png') },
  { id: 'female-thoughtful', gender: 'female', label: 'بانو ۲', mood: 'متفکر', source: require('../assets/avatar-female-thoughtful.png') },
  { id: 'female-happy', gender: 'female', label: 'بانو ۳', mood: 'شاد (ظاهر فعلی)', source: require('../assets/avatar-female-happy.png') },
  { id: 'female-nomoallem', gender: 'female', label: 'نومعلم بانو', mood: 'آرام', source: require('../assets/avatar-nomoallem-female.png') },
  { id: 'female-mojerreb', gender: 'female', label: 'معلم مجرب بانو', mood: 'آرام', source: require('../assets/avatar-mojerreb-female.png') },
];

export const AVATAR_IDS: AvatarId[] = AVATARS.map((a) => a.id);

/** آواتار پیش‌فرض هر جنس = آواتار سوم (ظاهر فعلی برنامه) */
export const DEFAULT_AVATAR: Record<AvatarGender, AvatarId> = { male: 'male-happy', female: 'female-happy' };

export const maleAvatars = () => AVATARS.filter((a) => a.gender === 'male');
export const femaleAvatars = () => AVATARS.filter((a) => a.gender === 'female');

export function avatarSource(id: AvatarId | string | undefined, gender: AvatarGender | undefined) {
  const found = AVATARS.find((a) => a.id === id);
  if (found) return found.source;
  // پیش‌فرض بر اساس جنسیت (آواتار سوم = ظاهر فعلی)
  const fallbackId = DEFAULT_AVATAR[gender === 'female' ? 'female' : 'male'];
  return (AVATARS.find((a) => a.id === fallbackId) || AVATARS[0]).source;
}
