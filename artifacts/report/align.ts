// Column alignment for a Markdown table cell. The Markdown separator row (`:---`, `:---:`,
// `---:`) sets it; the renderer passes it on as the cell's align value. Pure, so the mapping
// is tested.

export type CellAlignment = "left" | "center" | "right";

export function cellAlignment(value: unknown): CellAlignment | null {
  return value === "left" || value === "center" || value === "right"
    ? value
    : null;
}
