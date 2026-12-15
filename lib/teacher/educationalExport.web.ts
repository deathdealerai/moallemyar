import { Packer } from 'docx';
import type { EducationalDocument } from './educationalDocuments';
import { educationalDocumentHtml } from './educationalDocuments';
import { makeEducationalDocx } from './educationalDocx';

export type EducationalExportResult = 'saved' | 'shared' | 'printed' | 'failed';

function downloadBlob(blob: Blob, fileName: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export async function exportEducationalDocx(document: EducationalDocument): Promise<EducationalExportResult> {
  try {
    if (typeof window === 'undefined') return 'failed';
    const blob = await Packer.toBlob(makeEducationalDocx(document));
    return downloadBlob(blob, `${document.fileName}.docx`) ? 'saved' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function exportEducationalPdf(document: EducationalDocument): Promise<EducationalExportResult> {
  try {
    if (typeof window === 'undefined') return 'failed';
    // بازکردن پنجره قبل از هر await تا مسدودکنندهٔ popup مرورگر آن را نبندد.
    const printWindow = window.open('', '_blank');
    if (!printWindow) return 'failed';
    printWindow.opener = null;
    printWindow.document.open();
    printWindow.document.write(educationalDocumentHtml(document));
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      try { printWindow.print(); } catch { /* کاربر می‌تواند از منوی مرورگر چاپ را اجرا کند. */ }
    }, 350);
    return 'printed';
  } catch {
    return 'failed';
  }
}
