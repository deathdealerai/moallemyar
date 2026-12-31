/**
 * معلم‌یار — خروجی فایل اینفوگرافیک در وب: SVG (دانلود) و PDF (چاپ مرورگر)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 */
import { infographicFileName, infographicPdfHtml, svgDimensions } from './infographicExportUtils';
import type { InfographicFileResult } from './infographicFiles';

function downloadBlob(content: string, mime: string, fileName: string): boolean {
  try {
    const g = globalThis as any;
    if (!g?.document || !g?.URL?.createObjectURL) return false;
    const blob = new g.Blob([content], { type: mime });
    const url = g.URL.createObjectURL(blob);
    const anchor = g.document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    g.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => g.URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export async function exportInfographicSvg(svg: string, title: string): Promise<InfographicFileResult> {
  return downloadBlob(svg, 'image/svg+xml;charset=utf-8', infographicFileName(title, 'svg')) ? 'saved' : 'failed';
}

/** چاپ بدون پاپ‌آپ: iframe هم‌مبدأ (مسدودکنندهٔ پاپ‌آپ نمی‌تواند جلویش را بگیرد) */
function printViaIframe(html: string, waitMs = 450): Promise<InfographicFileResult> {
  return new Promise((resolve) => {
    try {
      const doc0 = document;
      const iframe = doc0.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.setAttribute('tabindex', '-1');
      iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;';
      doc0.body.appendChild(iframe);
      const win = iframe.contentWindow;
      const doc = win?.document;
      if (!win || !doc) {
        iframe.remove();
        resolve('failed');
        return;
      }
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try {
          win.focus();
          win.print();
          resolve('printed');
        } catch {
          resolve('failed');
        }
        setTimeout(() => iframe.remove(), 60_000);
      }, waitMs);
    } catch {
      resolve('failed');
    }
  });
}

export async function exportInfographicPdf(svg: string, title: string): Promise<InfographicFileResult> {
  try {
    const dimensions = svgDimensions(svg) || { width: 900, height: 1200 };
    return await printViaIframe(infographicPdfHtml(svg, title, dimensions));
  } catch {
    return 'failed';
  }
}
