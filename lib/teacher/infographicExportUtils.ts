/**
 * Pure helpers used by infographic export and its regression tests.
 */
export function infographicFileName(title: string, extension = 'png'): string {
  const ext = String(extension || 'png').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  const safeTitle = String(title || '')
    .normalize('NFC')
    .replace(/[\\/\\:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 48);
  return `moallemyar-${safeTitle || 'infographic'}.${ext}`;
}

export function svgDimensions(svg: string): { width: number; height: number } | null {
  const root = String(svg || '').match(/<svg\b([^>]*)>/i)?.[1];
  if (!root) return null;
  const width = Number(root.match(/\bwidth=["']([\d.]+)/i)?.[1]);
  const height = Number(root.match(/\bheight=["']([\d.]+)/i)?.[1]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || width > 10000 || height > 30000) return null;
  return { width: Math.round(width), height: Math.round(height) };
}

/**
 * HTML آمادهٔ چاپ A4 برای PDF اینفوگرافیک.
 * خودِ SVG با اندازهٔ اصلی‌اش در صفحه می‌نشیند تا متن‌ها برداری و خوانا بمانند.
 * فونت‌های B Titr / B Nazanin از مسیر /fonts بار می‌شوند (همان فایل‌های برند).
 */
export function infographicPdfHtml(svg: string, title: string, dimensions: { width: number; height: number }): string {
  const safeTitle = String(title || 'اینفوگرافیک معلم‌یار')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>${safeTitle}</title>
<style>
@font-face{font-family:'BTitr';src:url('/fonts/BTitr.woff2') format('woff2');font-display:block}
@font-face{font-family:'BNazanin';src:url('/fonts/BNazanin.woff2') format('woff2');font-display:block}
@page{size:A4 portrait;margin:10mm}
html,body{margin:0;padding:0;background:#fff}
.sheet{display:flex;align-items:center;justify-content:center;width:100%}
svg{width:100%;height:auto;max-height:277mm;display:block}
</style></head><body><div class="sheet">${svg}</div></body></html>`;
}

export function base64FromPngDataUri(uri: string): string | null {
  const match = String(uri || '').match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/i);
  return match?.[1] || null;
}
