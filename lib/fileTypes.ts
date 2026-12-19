/** Accept modern and legacy Excel workbooks by extension or MIME type. */
export function isSpreadsheetFile(name: string, mime?: string): boolean {
  return /\.(xlsx|xls)$/i.test(name || '') || /spreadsheetml\.sheet|application\/vnd\.ms-excel/i.test(mime || '');
}
