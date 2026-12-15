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

export function base64FromPngDataUri(uri: string): string | null {
  const match = String(uri || '').match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/i);
  return match?.[1] || null;
}
