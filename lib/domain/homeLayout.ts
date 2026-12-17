/** Layout rules for the teacher-home quick actions; kept pure for responsive regression tests. */
export function quickActionRows<T>(items: readonly T[], viewportWidth: number, twoColumnMinWidth = 560): T[][] {
  const safeWidth = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const columns = safeWidth < twoColumnMinWidth ? 1 : 2;
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}
