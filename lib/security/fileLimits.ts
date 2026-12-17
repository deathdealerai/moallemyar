/** Shared ceiling for user-selected import files; keeps parsing work and memory bounded. */
export const MAX_IMPORT_FILE_BYTES = 20 * 1024 * 1024;

export function isOversizedImportFile(size: unknown): boolean {
  return typeof size === 'number' && Number.isFinite(size) && size > MAX_IMPORT_FILE_BYTES;
}
