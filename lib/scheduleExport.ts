/**
 * خروجی و اشتراک‌گذاری برنامهٔ کلاسی — نسخهٔ بومی (اندروید/iOS)
 * PDF با expo-print ساخته می‌شود (فونت فارسی سیستم به‌درستی شکل می‌گیرد)
 * و تصویر PNG با react-native-view-shot از نمای پوستر گرفته می‌شود.
 * هر دو می‌توانند «در دستگاه ذخیره» شوند یا با منوی اشتراک به پیام‌رسان‌ها بروند.
 */
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import { captureRef } from 'react-native-view-shot';
import { buildPosterHtml, PosterData } from './schedulePoster';

export type ExportResult = 'shared' | 'saved' | 'printed' | 'failed';
export type ExportMode = 'save' | 'share';

const shareFile = async (uri: string, mimeType: string, UTI: string, dialogTitle: string): Promise<ExportResult> => {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle });
    return 'shared';
  }
  return 'saved';
};

/** ذخیرهٔ فایل در حافظهٔ دستگاه (اندروید: انتخاب پوشه با SAF · iOS: برنامهٔ فایل‌ها) */
const saveFile = async (uri: string, fileName: string, mimeType: string, UTI: string): Promise<ExportResult> => {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (Platform.OS === 'android' && SAF) {
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      const perm = await SAF.requestDirectoryPermissionsAsync();
      if (perm?.granted && perm.directoryUri) {
        const target = await SAF.createFileAsync(perm.directoryUri, fileName, mimeType);
        await FileSystem.writeAsStringAsync(target, b64, { encoding: 'base64' });
        return 'saved';
      }
    } catch {
      // اگر کاربر اجازه نداد، منوی اشتراک با گزینهٔ «ذخیره در فایل‌ها» باز می‌شود
    }
  }
  return shareFile(uri, mimeType, UTI, 'ذخیره در دستگاه (فایل‌ها / دانلودها)');
};

/** ساخت PDF از برنامه — mode: save (ذخیره در دستگاه) یا share (پیام‌رسان‌ها) */
export async function exportSchedulePdf(data: PosterData, mode: ExportMode = 'share'): Promise<ExportResult> {
  try {
    const { uri } = await Print.printToFileAsync({ html: buildPosterHtml(data) });
    if (mode === 'save') return await saveFile(uri, 'moallemyar-barname.pdf', 'application/pdf', 'com.adobe.pdf');
    return await shareFile(uri, 'application/pdf', 'com.adobe.pdf', 'اشتراک‌گذاری برنامهٔ کلاسی (PDF)');
  } catch {
    return 'failed';
  }
}

/** گرفتن تصویر PNG از نمای پوستر — mode: save یا share */
export async function exportSchedulePng(_data: PosterData, fileName: string, ref?: any, mode: ExportMode = 'share'): Promise<ExportResult> {
  try {
    if (!ref) return 'failed';
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    const name = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;
    if (mode === 'save') return await saveFile(uri, name, 'image/png', 'public.png');
    return await shareFile(uri, 'image/png', 'public.png', 'اشتراک‌گذاری تصویر برنامهٔ کلاسی');
  } catch {
    return 'failed';
  }
}
