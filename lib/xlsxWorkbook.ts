export type WorkbookInputType = 'array' | 'base64' | 'string';

/** Keep the spreadsheet parser in a lazy chunk; ordinary app startup does not need it. */
export async function loadXlsx(): Promise<any> {
  const imported: any = await import('xlsx');
  return imported.default || imported;
}

/** Read all worksheets as a flat, display-oriented text grid for student roster mapping. */
export async function workbookToTextGrid(data: unknown, type: WorkbookInputType): Promise<string[][]> {
  const XLSX = await loadXlsx();
  const workbook = XLSX.read(data, { type, cellDates: false, raw: false });
  const grid: string[][] = [];

  for (const name of workbook.SheetNames || []) {
    const sheet = workbook.Sheets?.[name];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      blankrows: false,
      defval: '',
    }) as unknown[][];

    for (const row of rows) {
      grid.push((row || []).map((cell) => (cell == null ? '' : String(cell))));
    }
  }

  return grid;
}
