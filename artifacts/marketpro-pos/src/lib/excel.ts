import * as XLSX from 'xlsx';

export interface ExcelSheet {
  name: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  colWidths?: number[];
}

export function exportToExcel(sheets: ExcelSheet[], filename: string) {
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    const aoa = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    const cols = sheet.headers.map((h, i) => {
      const maxData = Math.max(...sheet.rows.map(r => String(r[i] ?? '').length));
      return { wch: sheet.colWidths?.[i] ?? Math.max(h.length, maxData) + 2 };
    });
    ws['!cols'] = cols;

    const headerRange = XLSX.utils.decode_range(ws['!ref'] ?? 'A1');
    for (let c = headerRange.s.c; c <= headerRange.e.c; c++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c });
      if (!ws[cellAddress]) continue;
      ws[cellAddress].s = {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '2563EB' } },
        alignment: { horizontal: 'center' },
      };
    }

    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  }

  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function formatNum(n: number | null | undefined): number {
  return Math.round(n ?? 0);
}
