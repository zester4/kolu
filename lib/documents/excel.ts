import ExcelJS from "exceljs";
import {
  chartFormulaRef,
  type ExcelChartKind,
  type ExcelChartSpec,
  injectExcelCharts,
} from "@/lib/documents/excel-charts";
import {
  averageFormula,
  cachedAverage,
  cachedSum,
  escapeFormulaInjection,
  expandRowFormula,
  isIntendedFormula,
  numberFormatFor,
  sumFormula,
} from "@/lib/documents/excel-formula";
import { imageSize } from "@/lib/documents/image-size";
import type { Block, DocumentModel } from "@/lib/documents/model";
import { loadImage } from "@/lib/documents/pdf-engine";

// Writes a document as a spreadsheet. Each table becomes a sheet, named from the heading above it,
// so the numbers stay numbers and can be summed. Key values, totals and the text go on a summary
// sheet; chart data gets its own sheet with a native Excel chart. Pure apart from the workbook it builds.

const NUMBER = /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;
const PERCENT = /^-?\d+(\.\d+)?%$/;

// A cell's text becomes a number when it is one. Leading zeros and codes such as C-1011 stay text,
// so identifiers keep their form.
export function cellValue(text: string): {
  value: string | number;
  format?: string;
} {
  const trimmed = text.trim();
  if (PERCENT.test(trimmed) && !/^-?0\d/.test(trimmed)) {
    return { format: "0.0%", value: Number.parseFloat(trimmed) / 100 };
  }
  if (NUMBER.test(trimmed) && !/^-?0\d/.test(trimmed)) {
    return { value: Number.parseFloat(trimmed.replace(/,/g, "")) };
  }
  return { value: escapeFormulaInjection(text) };
}

// Excel sheet names: at most 31 characters, no []:*?/\ , and unique within the workbook.
export function sheetName(raw: string, taken: Set<string>): string {
  const base = (
    raw
      .replace(/[[\]:*?/\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "Sheet"
  ).slice(0, 28);
  let name = base;
  let counter = 2;
  while (taken.has(name.toLowerCase())) {
    name = `${base.slice(0, 26)} ${counter}`;
    counter += 1;
  }
  taken.add(name.toLowerCase());
  return name;
}

function styleHeader(row: ExcelJS.Row, accent: string) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = {
    fgColor: { argb: `FF${accent}` },
    pattern: "solid",
    type: "pattern",
  };
  row.alignment = { vertical: "middle" };
}

function fitWidths(sheet: ExcelJS.Worksheet) {
  for (const column of sheet.columns) {
    let widest = 10;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      const shown =
        typeof cell.value === "object" &&
        cell.value &&
        "result" in cell.value &&
        cell.value.result !== undefined
          ? String(cell.value.result)
          : String(cell.value ?? "");
      widest = Math.max(widest, Math.min(60, shown.length + 2));
    });
    column.width = widest;
  }
}

function excelChartKind(chart: string): ExcelChartKind {
  if (
    chart === "line" ||
    chart === "pie" ||
    chart === "donut" ||
    chart === "bar" ||
    chart === "column"
  ) {
    return chart;
  }
  return "column";
}

function writeValue(
  cell: ExcelJS.Cell,
  text: string,
  formula: string | undefined,
  format: string | undefined,
  row: number
) {
  if (formula && isIntendedFormula(formula)) {
    const parsed = cellValue(text);
    cell.value = {
      formula: expandRowFormula(formula, row),
      result: typeof parsed.value === "number" ? parsed.value : text,
    };
  } else {
    const parsed = cellValue(text);
    cell.value = parsed.value;
    if (parsed.format) {
      cell.numFmt = parsed.format;
    }
  }
  const numFmt = numberFormatFor(text, format);
  if (numFmt && !cell.numFmt) {
    cell.numFmt = numFmt;
  }
}

// The picture at the top of the summary sheet, when the agent was given a logo. An SVG is drawn
// from its PNG, because spreadsheets take PNG and JPEG.
async function logoPicture(logo: string | undefined): Promise<{
  buffer: Buffer;
  extension: "png" | "jpeg";
  height: number;
  width: number;
} | null> {
  if (!logo) {
    return null;
  }
  const loaded = await loadImage(logo, "logo");
  const preview =
    loaded.kind === "svg" ? (loaded.png ?? loaded.bytes) : loaded.bytes;
  const natural = imageSize(
    preview,
    loaded.kind === "svg" || loaded.kind === "png" ? "png" : "jpeg"
  ) ?? { height: 1, width: 1 };
  const scale = Math.min(56 / natural.width, 56 / natural.height, 1);
  return {
    buffer: Buffer.from(preview) as Buffer<ArrayBuffer>,
    extension: loaded.kind === "jpeg" ? "jpeg" : "png",
    height: natural.height * scale || 56,
    width: natural.width * scale || 56,
  };
}

export async function renderXlsx(doc: DocumentModel): Promise<Buffer> {
  const accent = doc.accent.replace("#", "").toUpperCase();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yed";
  workbook.title = doc.title;
  const taken = new Set<string>();
  const charts: ExcelChartSpec[] = [];

  const summary = workbook.addWorksheet(sheetName("Summary", taken));
  const picture = await logoPicture(doc.logo);
  // With a logo, the title sits below it; without one, the title is on the first row.
  const titleRow = picture ? 5 : 1;
  if (picture) {
    summary.addImage(
      workbook.addImage({
        buffer: picture.buffer as unknown as NonNullable<
          ExcelJS.Image["buffer"]
        >,
        extension: picture.extension,
      }),
      {
        ext: { height: picture.height, width: picture.width },
        tl: { col: 0, row: 0 },
      }
    );
  }
  summary.getCell(`A${titleRow}`).value = doc.title;
  summary.getCell(`A${titleRow}`).font = {
    bold: true,
    color: { argb: `FF${accent}` },
    size: 16,
  };
  let row = titleRow + 1;
  if (doc.subtitle) {
    summary.getCell(`A${row}`).value = doc.subtitle;
    row += 1;
  }
  row += 1;

  let lastHeading = "";
  let tableNumber = 0;
  let chartNumber = 0;
  for (const block of doc.blocks as Block[]) {
    if (block.kind === "heading") {
      lastHeading = block.text;
      summary.getCell(`A${row}`).value = block.text;
      summary.getCell(`A${row}`).font = {
        bold: true,
        size: block.level === 1 ? 14 : 12,
      };
      row += 1;
    } else if (
      block.kind === "paragraph" ||
      block.kind === "callout" ||
      block.kind === "code"
    ) {
      summary.getCell(`A${row}`).value = escapeFormulaInjection(block.text);
      summary.getCell(`A${row}`).alignment = { wrapText: true };
      row += 1;
    } else if (block.kind === "bullets") {
      for (const item of block.items) {
        summary.getCell(`A${row}`).value = escapeFormulaInjection(item.trim());
        row += 1;
      }
    } else if (block.kind === "keyValues") {
      for (const item of block.items) {
        summary.getCell(`A${row}`).value = item.label;
        summary.getCell(`A${row}`).font = { bold: true };
        const parsed = cellValue(item.value);
        summary.getCell(`B${row}`).value = parsed.value;
        if (parsed.format) {
          summary.getCell(`B${row}`).numFmt = parsed.format;
        }
        row += 1;
      }
      row += 1;
    } else if (block.kind === "totals") {
      for (const item of block.items) {
        summary.getCell(`A${row}`).value = item.label;
        summary.getCell(`A${row}`).font = { bold: item.strong === true };
        const parsed = cellValue(item.value);
        summary.getCell(`B${row}`).value = parsed.value;
        summary.getCell(`B${row}`).font = { bold: item.strong === true };
        if (parsed.format) {
          summary.getCell(`B${row}`).numFmt = parsed.format;
        }
        row += 1;
      }
      row += 1;
    } else if (block.kind === "table") {
      tableNumber += 1;
      const name = sheetName(
        lastHeading || block.caption || `Table ${tableNumber}`,
        taken
      );
      const sheet = workbook.addWorksheet(name);
      const header = sheet.addRow(block.columns.map((column) => column.label));
      styleHeader(header, accent);
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      const firstDataRow = 2;
      for (const [rowIndex, values] of block.rows.entries()) {
        const excelRow = firstDataRow + rowIndex;
        const dataRow = sheet.addRow(
          values.map((value) => cellValue(value).value)
        );
        for (const [index, value] of values.entries()) {
          const cell = dataRow.getCell(index + 1);
          const columnFormula = block.columns[index]?.formula;
          const cellFormula =
            block.cellFormulas?.[rowIndex]?.[index] ?? undefined;
          writeValue(
            cell,
            value,
            cellFormula ?? columnFormula,
            block.columns[index]?.format,
            excelRow
          );
          if (block.columns[index]?.align === "right") {
            cell.alignment = { horizontal: "right" };
          }
        }
      }
      const lastDataRow = firstDataRow + block.rows.length - 1;
      if (block.rows.length > 0 && block.totals !== false) {
        const totalsRowNumber = lastDataRow + 1;
        const totalsRow = sheet.getRow(totalsRowNumber);
        totalsRow.getCell(1).value = "Total";
        totalsRow.getCell(1).font = { bold: true };
        for (const [index] of block.columns.entries()) {
          if (index === 0) {
            continue;
          }
          const numbers = block.rows.map(
            (values) => cellValue(values[index] ?? "").value
          );
          const numeric = numbers.filter(
            (value): value is number => typeof value === "number"
          );
          if (numeric.length === 0) {
            continue;
          }
          const useAverage = block.totals === "average";
          const formula = useAverage
            ? averageFormula(index + 1, firstDataRow, lastDataRow)
            : sumFormula(index + 1, firstDataRow, lastDataRow);
          const result = useAverage
            ? cachedAverage(numeric)
            : cachedSum(numeric);
          const cell = totalsRow.getCell(index + 1);
          cell.value = { formula, result };
          cell.font = { bold: true };
          const format = numberFormatFor(
            String(numeric[0] ?? ""),
            block.columns[index]?.format
          );
          if (format) {
            cell.numFmt = format;
          }
        }
      }
      const filterEnd = lastDataRow;
      sheet.autoFilter = {
        from: { column: 1, row: 1 },
        to: { column: block.columns.length, row: filterEnd },
      };
      fitWidths(sheet);
    } else if (block.kind === "chart") {
      chartNumber += 1;
      const name = sheetName(`Chart ${chartNumber} ${block.title}`, taken);
      const sheet = workbook.addWorksheet(name);
      styleHeader(sheet.addRow(["Category", block.unit ?? "Value"]), accent);
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      for (const point of block.points) {
        sheet.addRow([escapeFormulaInjection(point.label), point.value]);
      }
      const lastPointRow = 1 + block.points.length;
      sheet.autoFilter = {
        from: { column: 1, row: 1 },
        to: { column: 2, row: lastPointRow },
      };
      fitWidths(sheet);
      charts.push({
        categories: chartFormulaRef(name, "A", 2, lastPointRow),
        chart: excelChartKind(block.chart),
        sheetFile: `sheet${workbook.worksheets.length}.xml`,
        title: block.title,
        values: chartFormulaRef(name, "B", 2, lastPointRow),
      });
    }
  }
  summary.getColumn(1).width = 40;
  summary.getColumn(2).width = 22;

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return injectExcelCharts(buffer, charts);
}
