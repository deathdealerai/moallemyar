export type DataTransferFormat = 'json' | 'xlsx' | 'csv';

/** Only the three requested data formats may be picked; print formats stay output-only. */
export function transferFormatFromName(name: string, mime = ''): DataTransferFormat | null {
  const extension = String(name || '').match(/\.([^.\\/]+)$/)?.[1]?.toLowerCase();
  if (extension) {
    if (extension === 'json') return 'json';
    if (extension === 'csv') return 'csv';
    if (extension === 'xlsx') return 'xlsx';
    return null;
  }
  if (/^application\/json(?:;|$)/i.test(mime)) return 'json';
  if (/^(?:text\/csv|application\/csv|text\/comma-separated-values)(?:;|$)/i.test(mime)) return 'csv';
  if (/spreadsheetml\.sheet/i.test(mime)) return 'xlsx';
  return null;
}
