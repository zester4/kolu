// Spreadsheet formulas, number formats, and formula-injection guards. Pure, so the
// rules are tested without writing a workbook.

const SAFE_FORMULA =
  /^=?[A-Za-z][A-Za-z0-9.]*\(|^=?[A-Z]{1,3}\d+([+\-*/][A-Z0-9.()]+)+$/i;

const INJECTION_PREFIX = /^[=+\-@\t\r]/;

export type SpreadsheetCell = {
  format?: string;
  formula?: string;
  text: string;
};

// A cell the agent meant as a formula. Anything else that starts with =, +, - or @
// is stored as text so a value from a CSV or a connected app cannot run in Excel.
export function isIntendedFormula(formula: string): boolean {
  const trimmed = formula.trim();
  if (!trimmed) {
    return false;
  }
  const withEquals = trimmed.startsWith("=") ? trimmed : `=${trimmed}`;
  return SAFE_FORMULA.test(withEquals) && !/[;\\]/.test(withEquals);
}

export function formulaBody(formula: string): string {
  const trimmed = formula.trim();
  return trimmed.startsWith("=") ? trimmed.slice(1) : trimmed;
}

// Prefix a leading formula character so Excel treats the cell as text.
export function escapeFormulaInjection(text: string): string {
  const trimmed = text.trimStart();
  if (!trimmed) {
    return text;
  }
  if (INJECTION_PREFIX.test(trimmed)) {
    return `'${text}`;
  }
  return text;
}

export function columnLetter(index: number): string {
  let n = index;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = `${String.fromCharCode(65 + rem)}${out}`;
    n = Math.floor((n - 1) / 26);
  }
  return out || "A";
}

export function cellAddress(column: number, row: number): string {
  return `${columnLetter(column)}${row}`;
}

export function expandRowFormula(formula: string, row: number): string {
  return formulaBody(formula).replaceAll("{row}", String(row));
}

export function sumFormula(
  column: number,
  firstRow: number,
  lastRow: number
): string {
  const letter = columnLetter(column);
  return `SUM(${letter}${firstRow}:${letter}${lastRow})`;
}

export function averageFormula(
  column: number,
  firstRow: number,
  lastRow: number
): string {
  const letter = columnLetter(column);
  return `AVERAGE(${letter}${firstRow}:${letter}${lastRow})`;
}

export function numericValues(values: (string | number)[]): number[] {
  const numbers: number[] = [];
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      numbers.push(value);
    }
  }
  return numbers;
}

export function cachedSum(values: (string | number)[]): number {
  return numericValues(values).reduce((sum, value) => sum + value, 0);
}

export function cachedAverage(values: (string | number)[]): number {
  const numbers = numericValues(values);
  if (numbers.length === 0) {
    return 0;
  }
  return cachedSum(numbers) / numbers.length;
}

export function numberFormatFor(
  text: string,
  explicit?: string
): string | undefined {
  if (explicit) {
    return explicit;
  }
  const trimmed = text.trim();
  if (/^-?\d+(\.\d+)?%$/.test(trimmed)) {
    return "0.0%";
  }
  if (/^-?\$\d/.test(trimmed) || /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed)) {
    return "#,##0.00";
  }
  if (/^-?\d+\.\d+$/.test(trimmed)) {
    return "#,##0.00";
  }
  if (/^-?\d+$/.test(trimmed) && !/^-?0\d/.test(trimmed)) {
    return "#,##0";
  }
}

export function parseSpreadsheetCell(raw: unknown): SpreadsheetCell {
  if (typeof raw === "string") {
    return { text: raw };
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { text: String(raw) };
  }
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    const text = String(
      record.text ?? record.value ?? record.content ?? record.label ?? ""
    );
    const formula =
      typeof record.formula === "string" ? record.formula : undefined;
    const format =
      typeof record.format === "string" ? record.format : undefined;
    return { format, formula, text };
  }
  return { text: String(raw ?? "") };
}
