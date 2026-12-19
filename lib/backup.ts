/**
 * پشتیبان‌گیری، بازیابی و اشتراک‌گذاری — با پشتیبانی کامل از وب، اندروید، iOS و ویندوز
 *
 * جدول رفتار هر سکو:
 *  ┌────────────┬─────────────────────────────┬──────────────────────────────┐
 *  │ سکو        │ «ذخیره اطلاعات»             │ «اشتراک‌گذاری بک‌آپ»         │
 *  ├────────────┼─────────────────────────────┼──────────────────────────────┤
 *  │ وب/ویندوز  │ پنجرهٔ Save As → Downloads  │ navigator.share فایل، وگرنه │
 *  │            │ (یا دانلود خودکار)          │ دانلود فایل برای پیوست      │
 *  │ اندروید    │ انتخاب پوشه (SAF) → Download│ منوی اشتراک‌گذاری سیستم      │
 *  │ iOS        │ برنامهٔ «فایل‌ها» (Share)    │ منوی اشتراک‌گذاری سیستم      │
 *  └────────────┴─────────────────────────────┴──────────────────────────────┘
 */
import { Platform, Share } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export type BackupResult = { ok: boolean; fileName: string; location: string; method?: string };
export type ShareResult = { ok: boolean; method: string; message: string };
export type PermItem = { icon: string; label: string; state: 'granted' | 'ask' | 'unsupported'; hint: string };

const DIR_KEY = 'moallemyar.backupDir.v1';
let cachedDir: string | null = null;

export function backupFileName(): string {
  return `moallemyar-backup-${new Date().toISOString().slice(0, 10)}.json`;
}

export function isWeb(): boolean {
  return Platform.OS === 'web';
}

export function isWindowsBrowser(): boolean {
  if (!isWeb() || typeof navigator === 'undefined') return false;
  return /Windows/i.test(navigator.userAgent || '');
}

export function platformLabel(): string {
  if (isWeb()) return isWindowsBrowser() ? 'ویندوز (مرورگر)' : 'مرورگر';
  if (Platform.OS === 'android') return 'اندروید';
  if (Platform.OS === 'ios') return 'iOS';
  return Platform.OS;
}

/* ------------------------------------------------------------------ */
/* وب                                                                   */
/* ------------------------------------------------------------------ */

function webDownload(fileName: string, json: string): BackupResult {
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { ok: true, fileName, location: 'پوشهٔ «دانلودها» (Downloads)', method: 'download' };
  } catch {
    return { ok: false, fileName, location: '' };
  }
}

/** ذخیرهٔ پشتیبان — وب/ویندوز: اگر مرورگر اجازه دهد پنجرهٔ «Save as» باز می‌شود */
async function saveOnWeb(fileName: string, json: string): Promise<BackupResult> {
  const picker = (typeof window !== 'undefined' && (window as any).showSaveFilePicker) as undefined | ((o: any) => Promise<any>);
  if (picker) {
    try {
      const handle = await picker({
        suggestedName: fileName,
        types: [{ description: 'فایل پشتیبان معلم‌یار', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(new Blob([json], { type: 'application/json' }));
      await writable.close();
      return { ok: true, fileName, location: 'پوشه‌ای که انتخاب کردید (مثلاً Downloads)', method: 'picker' };
    } catch (e: any) {
      if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) {
        // کاربر پنجره را بست یا مرورگر اجازه نداد → دانلود معمولی
      }
    }
  }
  return webDownload(fileName, json);
}

/* ------------------------------------------------------------------ */
/* اندروید — دسترسی به پوشهٔ دانلودها با SAF                            */
/* ------------------------------------------------------------------ */

async function rememberDir(uri: string) {
  cachedDir = uri;
  try {
    const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem(DIR_KEY, uri);
  } catch {}
}

async function recallDir(): Promise<string | null> {
  if (cachedDir) return cachedDir;
  try {
    const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
    const v = await AsyncStorage.getItem(DIR_KEY);
    if (v) cachedDir = v;
    return v;
  } catch {
    return null;
  }
}

async function forgetDir() {
  cachedDir = null;
  try {
    const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
    await AsyncStorage.removeItem(DIR_KEY);
  } catch {}
}

async function writeWithSaf(dirUri: string, fileName: string, json: string): Promise<string> {
  const SAF = (FileSystem as any).StorageAccessFramework;
  const fileUri: string = await SAF.createFileAsync(dirUri, fileName, 'application/json');
  await FileSystem.writeAsStringAsync(fileUri, json, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
  return fileUri;
}

async function saveOnAndroid(fileName: string, json: string): Promise<BackupResult> {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (SAF) {
    // ۱) اگر قبلاً پوشه‌ای انتخاب شده، بی‌سؤال همان‌جا بنویس
    const prev = await recallDir();
    if (prev) {
      try {
        await writeWithSaf(prev, fileName, json);
        return { ok: true, fileName, location: 'پوشه‌ای که قبلاً انتخاب کردید (مثلاً Download)', method: 'saf-cached' };
      } catch {
        await forgetDir();
      }
    }
    // ۲) اولین بار: کاربر پوشه را انتخاب می‌کند (پیشنهاد: Download)
    try {
      const perm = await SAF.requestDirectoryPermissionsAsync();
      if (perm?.granted && perm.directoryUri) {
        await rememberDir(perm.directoryUri);
        await writeWithSaf(perm.directoryUri, fileName, json);
        return { ok: true, fileName, location: 'پوشه‌ای که انتخاب کردید (مثلاً Download)', method: 'saf' };
      }
    } catch {}
  }
  // ۳) اگر کاربر اجازه نداد: فایل در حافظهٔ اپ ساخته و منوی اشتراک باز می‌شود
  try {
    const uri = FileSystem.cacheDirectory + fileName;
    await FileSystem.writeAsStringAsync(uri, json, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'ذخیرهٔ فایل پشتیبان در «فایل‌ها» یا «دانلودها»' });
      return { ok: true, fileName, location: 'مقصدی که در پنجرهٔ ذخیره انتخاب کردید', method: 'share-sheet' };
    }
  } catch {}
  return { ok: false, fileName, location: '' };
}

/* ------------------------------------------------------------------ */
/* iOS                                                                  */
/* ------------------------------------------------------------------ */

async function saveOnIos(fileName: string, json: string): Promise<BackupResult> {
  try {
    const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory!;
    const uri = dir + fileName;
    await FileSystem.writeAsStringAsync(uri, json, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'ذخیره در برنامهٔ «فایل‌ها»' });
      return { ok: true, fileName, location: 'برنامهٔ «فایل‌ها» (Save to Files) یا مقصد انتخابی', method: 'share-sheet' };
    }
  } catch {}
  return { ok: false, fileName, location: '' };
}

/* ------------------------------------------------------------------ */
/* API عمومی                                                            */
/* ------------------------------------------------------------------ */

export async function downloadBackup(data: any): Promise<BackupResult> {
  const json = JSON.stringify(data, null, 2);
  const fileName = backupFileName();
  if (isWeb()) return saveOnWeb(fileName, json);
  if (Platform.OS === 'android') return saveOnAndroid(fileName, json);
  if (Platform.OS === 'ios') return saveOnIos(fileName, json);
  return { ok: false, fileName, location: '' };
}

/** انتخاب فایل پشتیبان از گوشی/کامپیوتر و برگرداندن متن آن */
export async function pickBackupFile(): Promise<string | null> {
  if (isWeb()) {
    if (typeof document === 'undefined') return null;
    // اگر مرورگر «File System Access» دارد، تجربهٔ بهتری می‌دهد
    const opener = (window as any).showOpenFilePicker as undefined | ((o: any) => Promise<any[]>);
    if (opener) {
      try {
        const [handle] = await opener({ types: [{ description: 'فایل پشتیبان JSON', accept: { 'application/json': ['.json'] } }], multiple: false });
        const file = await handle.getFile();
        if (!/\.json$/i.test(file.name || '') && String(file.type || '').toLowerCase() !== 'application/json') return null;
        return await file.text();
      } catch (e: any) {
        if (e && e.name === 'AbortError') return null;
      }
    }
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = () => {
        const f = input.files && input.files[0];
        if (!f || (!/\.json$/i.test(f.name || '') && String(f.type || '').toLowerCase() !== 'application/json')) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve(null);
        reader.readAsText(f, 'utf-8');
      };
      input.click();
    });
  }
  try {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json'], copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return null;
    const asset = res.assets[0];
    const isJson = /\.json$/i.test(asset.name || '') || String(asset.mimeType || '').toLowerCase() === 'application/json';
    if (!isJson) return null;
    return await FileSystem.readAsStringAsync(asset.uri, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
  } catch {
    return null;
  }
}

/** روی همهٔ سکوها امکان انتخاب فایل داریم */
export const canPickBackup = true;

export function appShareUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const { origin, pathname } = window.location;
    if (origin && origin !== 'null') return origin + pathname;
  }
  return 'https://moallemyar-three.vercel.app/';
}

/** اشتراک‌گذاری برنامه (نشانی نصب) با پیام‌رسان‌ها، بلوتوث و شبکه‌های اجتماعی دستگاه */
export async function shareApp(): Promise<ShareResult> {
  const url = appShareUrl();
  const text = `اپلیکیشن «معلم‌یار» — دستیار هوشمند معلم — را از این نشانی نصب کنید:\n${url}`;

  if (isWeb()) {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (nav?.share) {
      try {
        await nav.share({ title: 'معلم‌یار', text, url });
        return { ok: true, method: 'web-share', message: 'پنجرهٔ اشتراک‌گذاری باز شد؛ پیام‌رسان یا شبکهٔ اجتماعی موردنظر را انتخاب کنید.' };
      } catch (e: any) {
        if (e && e.name === 'AbortError') return { ok: true, method: 'aborted', message: 'اشتراک‌گذاری لغو شد.' };
      }
    }
    try {
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(text);
        return { ok: true, method: 'clipboard', message: 'این مرورگر پنجرهٔ اشتراک‌گذاری ندارد؛ نشانی برنامه در حافظه کپی شد — در پیام‌رسان جای‌گذاری کنید.' };
      }
    } catch {}
    return { ok: false, method: 'none', message: 'این مرورگر امکان اشتراک‌گذاری ندارد. نشانی برنامه: ' + url };
  }

  try {
    const r = await Share.share({ message: text, url, title: 'معلم‌یار' }, { dialogTitle: 'ارسال نشانی معلم‌یار' });
    return r.action === Share.dismissedAction
      ? { ok: true, method: 'dismissed', message: 'اشتراک‌گذاری لغو شد.' }
      : { ok: true, method: 'share-sheet', message: 'پنجرهٔ اشتراک‌گذاری باز شد؛ پیام‌رسان، بلوتوث یا شبکهٔ اجتماعی موردنظر را انتخاب کنید.' };
  } catch {
    return { ok: false, method: 'none', message: 'امکان اشتراک‌گذاری در این دستگاه فراهم نشد.' };
  }
}

/** اشتراک‌گذاری «فایل» پشتیبان با پیام‌رسان‌ها و شبکه‌های اجتماعی موجود روی دستگاه */
export async function shareBackup(data: any): Promise<ShareResult> {
  const json = JSON.stringify(data, null, 2);
  const fileName = backupFileName();

  if (isWeb()) {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    try {
      if (typeof File !== 'undefined' && nav?.canShare && typeof nav.share === 'function') {
        const file = new File([json], fileName, { type: 'application/json' });
        if (nav.canShare({ files: [file] })) {
          await nav.share({ files: [file], title: fileName, text: 'فایل پشتیبان معلم‌یار' });
          return { ok: true, method: 'web-share-files', message: 'فایل پشتیبان به پنجرهٔ اشتراک‌گذاری تحویل داده شد.' };
        }
      }
    } catch (e: any) {
      if (e && e.name === 'AbortError') return { ok: true, method: 'aborted', message: 'اشتراک‌گذاری لغو شد.' };
    }
    const res = webDownload(fileName, json);
    return res.ok
      ? { ok: true, method: 'download', message: `این مرورگر اجازهٔ ارسال فایل را نمی‌دهد؛ فایل «${fileName}» در پوشهٔ دانلودها ذخیره شد و می‌توانید آن را در پیام‌رسان پیوست کنید.` }
      : { ok: false, method: 'none', message: 'امکان ساخت فایل پشتیبان در این مرورگر فراهم نشد.' };
  }

  try {
    const uri = (FileSystem.cacheDirectory || '') + fileName;
    await FileSystem.writeAsStringAsync(uri, json, { encoding: (FileSystem as any).EncodingType?.UTF8 ?? 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'ارسال فایل پشتیبان معلم‌یار', UTI: 'public.json' });
      return { ok: true, method: 'share-sheet', message: 'فایل پشتیبان به منوی اشتراک‌گذاری دستگاه تحویل داده شد (واتس‌اپ، تلگرام، بلوتوث، درایو…).' };
    }
    await Share.share({ message: json, title: fileName });
    return { ok: true, method: 'text-share', message: 'متن پشتیبان به منوی اشتراک‌گذاری تحویل داده شد.' };
  } catch {
    return { ok: false, method: 'none', message: 'امکان اشتراک‌گذاری فایل پشتیبان فراهم نشد.' };
  }
}

/* ------------------------------------------------------------------ */
/* گزارش دسترسی‌ها — برای نمایش در تنظیمات                              */
/* ------------------------------------------------------------------ */

export function permissionsReport(): PermItem[] {
  if (isWeb()) {
    const nav: any = typeof navigator !== 'undefined' ? navigator : {};
    const canSavePicker = typeof window !== 'undefined' && !!(window as any).showSaveFilePicker;
    const canShareFiles = !!(nav.canShare && nav.share);
    return [
      { icon: 'download-outline', label: 'ذخیرهٔ فایل در پوشهٔ دانلودها', state: 'granted', hint: 'همیشه در دسترس است' },
      { icon: 'folder-open-outline', label: 'انتخاب پوشهٔ ذخیره (Save as)', state: canSavePicker ? 'granted' : 'unsupported', hint: canSavePicker ? 'مرورگر از آن پشتیبانی می‌کند' : 'این مرورگر ندارد؛ فایل به دانلودها می‌رود' },
      { icon: 'document-attach-outline', label: 'خواندن فایل پشتیبان از دستگاه', state: 'granted', hint: 'با انتخاب فایل توسط خودتان' },
      { icon: 'share-social-outline', label: 'ارسال فایل به پیام‌رسان‌ها', state: canShareFiles ? 'granted' : 'unsupported', hint: canShareFiles ? 'Web Share API فعال است' : 'مرورگر پشتیبانی نمی‌کند؛ فایل دانلود می‌شود' },
    ];
  }
  if (Platform.OS === 'android') {
    return [
      { icon: 'folder-outline', label: 'دسترسی به پوشهٔ دانلودها (SAF)', state: 'ask', hint: 'بار اول یک‌بار پوشه را انتخاب می‌کنید؛ بعد از آن خودکار ذخیره می‌شود' },
      { icon: 'document-attach-outline', label: 'خواندن فایل پشتیبان', state: 'ask', hint: 'با انتخاب‌گر فایل سیستم، بدون دسترسی دائمی' },
      { icon: 'share-social-outline', label: 'منوی اشتراک‌گذاری (واتس‌اپ، تلگرام، بلوتوث)', state: 'granted', hint: 'به مجوز اضافه‌ای نیاز ندارد' },
      { icon: 'images-outline', label: 'ذخیرهٔ عکس فاکتور در گالری', state: 'ask', hint: 'فقط بار اول اجازهٔ Photos/Media گرفته می‌شود' },
    ];
  }
  return [
    { icon: 'folder-outline', label: 'ذخیره در برنامهٔ «فایل‌ها»', state: 'granted', hint: 'از طریق پنجرهٔ Save to Files' },
    { icon: 'document-attach-outline', label: 'خواندن فایل پشتیبان', state: 'ask', hint: 'با انتخاب‌گر فایل سیستم' },
    { icon: 'share-social-outline', label: 'منوی اشتراک‌گذاری', state: 'granted', hint: 'واتس‌اپ، تلگرام، AirDrop و…' },
    { icon: 'images-outline', label: 'ذخیرهٔ عکس فاکتور در گالری', state: 'ask', hint: 'مجوز افزودن به گالری فقط بار اول' },
  ];
}
