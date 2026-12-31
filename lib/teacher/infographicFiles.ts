/**
 * معلم‌یار — خروجی فایل اینفوگرافیک: SVG و PDF (نسخهٔ بومی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * خروجی‌ها: SVG (برداری و قابل ویرایش) · PNG (در infographicExport) · PDF (چاپ/A4).
 * وب نسخهٔ infographicFiles.web.ts را می‌گیرد که پنجرهٔ چاپ مرورگر را باز می‌کند.
 */
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { infographicFileName, infographicPdfHtml, svgDimensions } from './infographicExportUtils';

export type InfographicFileResult = 'saved' | 'shared' | 'printed' | 'failed';

/** SVG خام: نوشتن در حافظهٔ موقت و اشتراک‌گذاری/ذخیره */
export async function exportInfographicSvg(svg: string, title: string): Promise<InfographicFileResult> {
  try {
    const uri = `${FileSystem.cacheDirectory || ''}${infographicFileName(title, 'svg')}`;
    await FileSystem.writeAsStringAsync(uri, svg, { encoding: 'utf8' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/svg+xml', dialogTitle: 'ذخیرهٔ اینفوگرافیک SVG', UTI: 'public.svg-image' });
      return 'shared';
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}

/** PDF: همان SVG داخل یک صفحهٔ A4 راست‌به‌چپ چاپ می‌شود */
export async function exportInfographicPdf(svg: string, title: string): Promise<InfographicFileResult> {
  try {
    const dimensions = svgDimensions(svg) || { width: 900, height: 1200 };
    const { uri } = await Print.printToFileAsync({ html: infographicPdfHtml(svg, title, dimensions) });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'ذخیرهٔ اینفوگرافیک PDF', UTI: 'com.adobe.pdf' });
      return 'shared';
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}
