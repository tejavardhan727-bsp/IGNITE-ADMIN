import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn<T extends Record<string, unknown>> {
  key: keyof T;
  label: string;
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, '').trim();
  return (cleaned || 'Report').slice(0, 31);
}

/**
 * Exports tabular data as a real Microsoft Excel (.xlsx) workbook with auto-sized columns.
 */
export function downloadExcel<T extends Record<string, unknown>>(
  filename: string,
  sheetName: string,
  columns: readonly ExportColumn<T>[],
  rows: T[],
) {
  const headerRow = columns.map((c) => c.label);
  const dataRows = rows.map((row) => columns.map((c) => formatCellValue(row[c.key])));
  const worksheet = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);

  worksheet['!cols'] = columns.map((col, colIdx) => {
    const maxLen = Math.max(
      col.label.length,
      ...dataRows.map((r) => (r[colIdx] ? r[colIdx].length : 0)),
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName(sheetName));
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, safeName);
}

/**
 * Exports multiple sheets into a single Excel (.xlsx) workbook.
 */
export function downloadMultiSheetExcel(
  filename: string,
  sheets: {
    sheetName: string;
    columns: readonly { key: string; label: string }[];
    rows: Record<string, unknown>[];
  }[],
) {
  const workbook = XLSX.utils.book_new();
  sheets.forEach((sheet) => {
    const headerRow = sheet.columns.map((c) => c.label);
    const dataRows = sheet.rows.map((row) =>
      sheet.columns.map((c) => formatCellValue(row[c.key])),
    );
    const worksheet = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
    worksheet['!cols'] = sheet.columns.map((col, colIdx) => {
      const maxLen = Math.max(
        col.label.length,
        ...dataRows.map((r) => (r[colIdx] ? r[colIdx].length : 0)),
      );
      return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
    });
    XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName(sheet.sheetName));
  });
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, safeName);
}

/**
 * Exports tabular data as a formatted PDF report with IGNITE 2.0 header and page numbers.
 */
export function downloadPdf<T extends Record<string, unknown>>(
  filename: string,
  title: string,
  subtitle: string,
  columns: readonly ExportColumn<T>[],
  rows: T[],
) {
  const orientation = columns.length > 6 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 36;

  // Brand eyebrow
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(166, 38, 38); // Minimal warm red accent (#A62626)
  doc.text('IGNITE 2.0  ·  AICTE IDEA LAB, PESCE, MANDYA', marginX, 34);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(26, 23, 21); // Warm charcoal (#1A1715)
  doc.text(title, marginX, 54);

  // Subtitle & generated date
  const stamp = new Date().toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 94, 83); // Warm brown muted (#6B5E53)
  doc.text(`${subtitle}  ·  Generated ${stamp}`, marginX, 70);

  // Subtle horizontal divider
  doc.setDrawColor(214, 206, 196);
  doc.setLineWidth(0.75);
  doc.line(marginX, 80, pageWidth - marginX, 80);

  const body = rows.map((row) => columns.map((c) => formatCellValue(row[c.key])));
  const fontSize = columns.length > 14 ? 6.2 : columns.length > 10 ? 7 : 8.2;

  autoTable(doc, {
    startY: 92,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head: [columns.map((c) => c.label)],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize,
      cellPadding: columns.length > 12 ? 3.5 : 5,
      textColor: [26, 23, 21],
      lineColor: [224, 218, 210],
      lineWidth: 0.4,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [35, 31, 29], // #231F1D
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: fontSize + 0.3,
    },
    alternateRowStyles: {
      fillColor: [250, 248, 245], // #FAF8F5
    },
    didDrawPage: (data) => {
      const pageHeight = doc.internal.pageSize.getHeight();
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(107, 94, 83);
      doc.text(
        `IGNITE 2.0 Admin Portal  ·  ${rows.length} record${rows.length === 1 ? '' : 's'}`,
        marginX,
        pageHeight - 18,
      );
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 18,
        { align: 'right' },
      );
    },
  });

  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  doc.save(safeName);
}
