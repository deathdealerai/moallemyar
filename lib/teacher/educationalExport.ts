import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Packer } from 'docx';
import type { EducationalDocument } from './educationalDocuments';
import { educationalDocumentHtml } from './educationalDocuments';
import { makeEducationalDocx } from './educationalDocx';

export type EducationalExportResult = 'saved' | 'shared' | 'printed' | 'failed';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function shareOrSaveUri(uri: string, fileName: string, mimeType: string, UTI: string): Promise<EducationalExportResult> {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (Platform.OS === 'android' && SAF) {
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      const permission = await SAF.requestDirectoryPermissionsAsync();
      if (permission?.granted && permission.directoryUri) {
        const destination = await SAF.createFileAsync(permission.directoryUri, fileName, mimeType);
        await FileSystem.writeAsStringAsync(destination, base64, { encoding: 'base64' });
        return 'saved';
      }
    } catch {
      // در صورت لغو انتخاب پوشه، منوی اشتراک‌گذاری گزینهٔ Files را فراهم می‌کند.
    }
  }
  try {
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle: `ذخیره یا ارسال ${fileName}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}

export async function exportEducationalDocx(document: EducationalDocument): Promise<EducationalExportResult> {
  try {
    const fileName = `${document.fileName}.docx`;
    const base64 = await Packer.toBase64String(makeEducationalDocx(document));
    const root = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!root) return 'failed';
    const uri = `${root}${fileName}`;
    await FileSystem.writeAsStringAsync(uri, base64, { encoding: 'base64' });
    return await shareOrSaveUri(uri, fileName, DOCX_MIME, 'org.openxmlformats.wordprocessingml.document');
  } catch {
    return 'failed';
  }
}

export async function exportEducationalPdf(document: EducationalDocument): Promise<EducationalExportResult> {
  try {
    const fileName = `${document.fileName}.pdf`;
    const result = await Print.printToFileAsync({ html: educationalDocumentHtml(document) });
    return await shareOrSaveUri(result.uri, fileName, 'application/pdf', 'com.adobe.pdf');
  } catch {
    return 'failed';
  }
}
