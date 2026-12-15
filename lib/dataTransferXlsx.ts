import {
  buildPortableRows,
  portableRowCells,
  sectionMeta,
  TRANSFER_FORMAT,
  TRANSFER_VERSION,
  type PortableTable,
} from './dataTransferCore';

async function loadXlsx(): Promise<any> {
  const imported: any = await import('xlsx');
  return imported.default || imported;
}

function safeSheetName(name: string, used: Set<string>): string {
  const base = String(name || 'داده').replace(/[\\/?*\[\]:]/g, ' ').trim().slice(0, 31) || 'داده';
  let candidate = base, i = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` ${i++}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/** Parse every sheet as a raw grid, retaining dates and numbers for Persian mapping. */
export async function transferWorkbookToTables(bytes: Uint8Array): Promise<PortableTable[]> {
  const XLSX = await loadXlsx();
  const workbook = XLSX.read(bytes, { type: 'array', cellDates: true, cellNF: false, cellText: false, raw: true });
  const tables: PortableTable[] = [];
  for (const name of workbook.SheetNames || []) {
    const sheet = workbook.Sheets?.[name];
    if (!sheet) continue;
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '', raw: true }) as unknown[][];
    if (grid.length) tables.push({ name, grid });
  }
  return tables;
}

/** Full-fidelity, RTL XLSX: one guide sheet plus a separate sheet per populated section. */
export async function makeTransferXlsxBase64(data: Record<string, any>): Promise<string> {
  const XLSX = await loadXlsx();
  const workbook = XLSX.utils.book_new();
  const rows = buildPortableRows(data);
  const manifest = rows.find((row) => row.section === '__manifest__');
  const used = new Set<string>();
  const guideRows: any[][] = [
    ['قالب', TRANSFER_FORMAT],
    ['نسخه', TRANSFER_VERSION],
    ['زمان خروجی', new Date().toISOString()],
    ['بخش', 'کلید', 'ساختار'],
  ];
  try {
    const shapes = JSON.parse(manifest?.payload || '{}')?.sections || {};
    for (const [key, shape] of Object.entries(shapes)) guideRows.push(['بخش', key, shape]);
  } catch {}
  const guide = XLSX.utils.aoa_to_sheet(guideRows);
  (guide as any)['!rtl'] = true;
  XLSX.utils.book_append_sheet(workbook, guide, safeSheetName('راهنما', used));

  const populatedSections = [...new Set(rows.filter((row) => row.section !== '__manifest__').map((row) => row.section))];
  for (const key of populatedSections) {
    const meta = sectionMeta(key);
    const sheet = XLSX.utils.aoa_to_sheet(portableRowCells(rows.filter((row) => row.section === key)));
    (sheet as any)['!rtl'] = true;
    XLSX.utils.book_append_sheet(workbook, sheet, safeSheetName(meta?.label || key, used));
  }
  workbook.Workbook = { ...(workbook.Workbook || {}), Views: [{ RTL: true }] };
  return XLSX.write(workbook, { type: 'base64', bookType: 'xlsx', compression: true });
}
