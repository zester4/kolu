// The looks a report can be shown in. The agent picks one with a `theme:` line in a
// front-matter block at the top of the report. The panel and the downloads use it.
export type ReportTheme = {
  name: string;
  label: string;
  accent: string;
  accentSoft: string;
  text: string;
  muted: string;
  border: string;
  surface: string;
  // Numbered sections and accent badges. Off for "plain", which is ordinary Markdown.
  numbered: boolean;
};

export const REPORT_THEMES: Record<string, ReportTheme> = {
  ember: {
    accent: "#b45309",
    accentSoft: "#fdf4e7",
    border: "#f1dcc0",
    label: "Ember, for incidents and urgent updates",
    muted: "#7c6a55",
    name: "ember",
    numbered: true,
    surface: "#ffffff",
    text: "#2a1d0e",
  },
  forest: {
    accent: "#3f6b2f",
    accentSoft: "#eef5ea",
    border: "#d4e3cb",
    label: "Forest green, for sustainability and growth reports",
    muted: "#5d6e55",
    name: "forest",
    numbered: true,
    surface: "#ffffff",
    text: "#1f2a1b",
  },
  ink: {
    accent: "#111827",
    accentSoft: "#f3f4f6",
    border: "#e5e7eb",
    label: "Ink, for minimal, high-contrast documents",
    muted: "#6b7280",
    name: "ink",
    numbered: true,
    surface: "#ffffff",
    text: "#111827",
  },
  navy: {
    accent: "#1e3a5f",
    accentSoft: "#e8eef6",
    border: "#d5dde8",
    label: "Navy, for finance and formal reports",
    muted: "#5b6b82",
    name: "navy",
    numbered: true,
    surface: "#ffffff",
    text: "#1b2536",
  },
  plain: {
    accent: "#2563eb",
    accentSoft: "#eff6ff",
    border: "#e2e8f0",
    label: "Plain, an ordinary Markdown document with no decoration",
    muted: "#64748b",
    name: "plain",
    numbered: false,
    surface: "#ffffff",
    text: "#0f172a",
  },
  slate: {
    accent: "#334155",
    accentSoft: "#f1f5f9",
    border: "#dbe2ea",
    label: "Slate, for plain, neutral documents",
    muted: "#64748b",
    name: "slate",
    numbered: true,
    surface: "#ffffff",
    text: "#0f172a",
  },
  teal: {
    accent: "#0f766e",
    accentSoft: "#e6f4f2",
    border: "#cde5e1",
    label: "Teal, for product and operations updates",
    muted: "#5a6f6b",
    name: "teal",
    numbered: true,
    surface: "#ffffff",
    text: "#17302c",
  },
};

export const DEFAULT_REPORT_THEME = "navy";

// Reads an optional front-matter block such as "---\ntheme: teal\n---".
// Returns the theme and the report text without that block.
export function parseReportTheme(content: string): {
  body: string;
  theme: ReportTheme;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
  if (!match) {
    // While the block is still streaming, hide it rather than show its lines.
    const partial =
      /^---\r?\n[\s\S]*$/.test(content) && !content.includes("\n---", 4);
    return {
      body: partial ? "" : content,
      theme: REPORT_THEMES[DEFAULT_REPORT_THEME],
    };
  }
  const named = /^\s*theme\s*:\s*([a-z]+)\s*$/im.exec(match[1])?.[1];
  const theme =
    (named && REPORT_THEMES[named]) || REPORT_THEMES[DEFAULT_REPORT_THEME];
  return { body: content.slice(match[0].length), theme };
}

// The CSS variables a report reads, so the panel and the downloads match.
export function themeVariables(theme: ReportTheme): Record<string, string> {
  return {
    "--report-accent": theme.accent,
    "--report-accent-soft": theme.accentSoft,
    "--report-border": theme.border,
    "--report-muted": theme.muted,
    "--report-surface": theme.surface,
    "--report-text": theme.text,
  };
}

const SERIF =
  '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// The stylesheet for every part of a report. The report renderer gives each element a
// class (rpt-*), and this is the only place those classes are styled. The panel scopes
// it to its own element; a download scopes it to the document's main element.
export function reportStylesheet(theme: ReportTheme, root: string): string {
  // Text, muted text and borders come from the app's own variables, so the report follows
  // light and dark mode like the rest of the app. A download has no app variables, so it
  // falls back to the theme's colours. Accent tints are made from the accent itself, so they
  // work on a light or a dark background.
  const vars = `${root} {
  --rpt-text: var(--foreground, ${theme.text});
  --rpt-muted: var(--muted-foreground, ${theme.muted});
  --rpt-border: var(--border, ${theme.border});
  --rpt-accent: ${theme.accent};
  --rpt-accent-soft: color-mix(in srgb, ${theme.accent} 11%, transparent);
  --rpt-stripe: color-mix(in srgb, currentColor 4%, transparent);
}`;
  const numbering = theme.numbered
    ? `${root} .rpt-h2 { counter-increment: section; }
${root} .rpt-h2::before { content: counter(section, decimal-leading-zero); flex: none; min-width: 2.2em;
  text-align: center; background: ${theme.accent}; color: #ffffff; border-radius: 8px; padding: 3px 7px;
  font: 700 12px/1.4 ${SANS}; font-variant-numeric: tabular-nums; }`
    : "";
  return `
${vars}
${root} { counter-reset: section; font: 16px/1.7 ${SANS}; color: var(--rpt-text); }
${root} .rpt-h1 { font: 700 clamp(28px, 5vw, 38px)/1.12 ${SERIF}; letter-spacing: -0.02em;
  color: var(--rpt-text); margin: 0 0 14px; }
${root} .rpt-h1::before { content: ""; display: block; width: 56px; height: 4px; border-radius: 2px;
  background: var(--rpt-accent); margin-bottom: 18px; }
${root} .rpt-h2 { display: flex; align-items: center; gap: 12px; font: 650 clamp(20px, 3.6vw, 23px)/1.25 ${SERIF};
  color: var(--rpt-text); letter-spacing: -0.01em; margin: 44px 0 14px; padding-bottom: 10px;
  border-bottom: 1px solid var(--rpt-border); scroll-margin-top: 24px; }
${numbering}
${
  theme.numbered
    ? ""
    : `${root} .rpt-h1::before { display: none; }
${root} .rpt-h2 { font: 700 19px/1.3 ${SANS}; border-bottom: 0; padding-bottom: 0; }`
}
${root} .rpt-h3 { font: 650 17px/1.4 ${SANS}; color: var(--rpt-text); margin: 26px 0 8px; }
${root} .rpt-p { margin: 0 0 14px; }
${root} .rpt-list { margin: 0 0 16px; padding-left: 22px; }
${root} .rpt-list li { margin: 5px 0; padding-left: 2px; }
${root} .rpt-list li::marker { color: var(--rpt-accent); font-weight: 700; }
${root} .rpt-link { color: var(--rpt-accent); text-decoration: none; border-bottom: 1px solid var(--rpt-border); }
${root} .rpt-link:hover { border-bottom-color: var(--rpt-accent); }
${root} .rpt-quote { margin: 20px 0; padding: 14px 18px; background: var(--rpt-accent-soft);
  border-left: 4px solid var(--rpt-accent); border-radius: 0 12px 12px 0; font-size: 16px; line-height: 1.6; }
${root} .rpt-quote > :first-child { margin-top: 0; }
${root} .rpt-quote > :last-child { margin-bottom: 0; }
${root} .rpt-hr { border: 0; height: 1px; margin: 36px 0; background: linear-gradient(to right, transparent, var(--rpt-border), transparent); }
${root} .rpt-table-wrap { margin: 18px 0; border: 1px solid var(--rpt-border); border-radius: 12px; overflow-x: auto; }
${root} .rpt-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 14px;
  font-variant-numeric: tabular-nums; }
${root} .rpt-th { background: var(--rpt-accent-soft); color: var(--rpt-accent); text-align: left; font-size: 12px;
  font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; padding: 9px 14px; white-space: nowrap; }
${root} .rpt-td { border-top: 1px solid var(--rpt-border); padding: 9px 14px; vertical-align: top; }
${root} .rpt-table thead th { border-bottom: 1px solid var(--rpt-border); }
${root} .rpt-table tbody tr:nth-child(even) { background: var(--rpt-stripe); }
${root} .rpt-table tbody tr:hover { background: var(--rpt-accent-soft); }
${root} .rpt-td { min-width: 7rem; }
${root} [data-align="left"] { text-align: left; }
${root} [data-align="center"] { text-align: center; }
${root} [data-align="right"] { text-align: right; }
${root} .rpt-table td:first-child { font-weight: 600; }
${root} .rpt-p, ${root} .rpt-list li, ${root} .rpt-quote { text-wrap: pretty; }
${root} .rpt-h1, ${root} .rpt-h2, ${root} .rpt-h3 { text-wrap: balance; }
${root} .rpt-code { font: 13px/1.5 ${MONO}; background: var(--rpt-accent-soft); color: var(--rpt-accent);
  padding: 1px 6px; border-radius: 6px; }
${root} .rpt-figure { margin: 18px 0; border: 1px solid var(--rpt-border); border-radius: 12px; overflow: hidden;
  background: #0f172a; }
${root} .rpt-figure-head { display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 7px 12px; background: rgba(255,255,255,0.06); color: #94a3b8; font: 600 11px/1.4 ${SANS};
  text-transform: uppercase; letter-spacing: 0.08em; }
${root} .rpt-copy { border: 0; background: transparent; color: #cbd5e1; font: 600 11px/1 ${SANS};
  padding: 4px 8px; border-radius: 6px; cursor: pointer; }
${root} .rpt-copy:hover { background: rgba(255,255,255,0.1); }
${root} .rpt-code-block { margin: 0; padding: 12px 0; overflow-x: auto; color: #e2e8f0; font: 13px/1.6 ${MONO}; }
${root} .rpt-line { display: grid; grid-template-columns: 2.6em minmax(0, 1fr); padding: 0 14px 0 0; }
${root} .rpt-line-no { color: #64748b; text-align: right; padding-right: 14px; user-select: none; }
${root} .rpt-line-text { white-space: pre; }
${root} .rpt-img { max-width: 100%; height: auto; border-radius: 10px; }
${root} .rpt-toc { border: 1px solid var(--rpt-border); border-radius: 14px; padding: 16px 20px; margin: 0 0 26px; background: transparent; }
${root} .rpt-toc-title { margin: 0 0 6px; font: 700 11px/1.4 ${SANS}; color: var(--rpt-muted); text-transform: uppercase; letter-spacing: 0.08em; }
${root} .rpt-toc ol { margin: 0; padding-left: 0; list-style: none; counter-reset: toc; }
${root} .rpt-toc li { counter-increment: toc; display: flex; gap: 10px; padding: 4px 0; }
${root} .rpt-toc li::before { content: counter(toc, decimal-leading-zero); color: var(--rpt-accent); font: 700 13px/1.6 ${SANS}; }
${root} .rpt-toc a { color: var(--rpt-text); text-decoration: none; }
${root} .rpt-toc a:hover { color: var(--rpt-accent); }
@media (max-width: 640px) {
  ${root} { font-size: 15px; }
  ${root} .rpt-h2 { margin: 32px 0 12px; }
}`;
}

// Escapes a value for a CSS string, so a title cannot break out of the stylesheet.
function cssString(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ");
}

// A complete download or print stylesheet: the base page plus the report's own styles.
// Printing repeats the title and page number in the footer.
export function reportCss(theme: ReportTheme, title = "Report"): string {
  return `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #eef1f5; }
main.report { max-width: 780px; margin: 32px auto; padding: 52px 52px; background: ${theme.surface};
  border-radius: 18px; box-shadow: 0 1px 2px rgba(15,23,42,.06), 0 12px 40px rgba(15,23,42,.08);
  -webkit-font-smoothing: antialiased; }
${reportStylesheet(theme, "main.report")}
@page { margin: 20mm 18mm 22mm; @bottom-left { content: "${cssString(title)}"; font: 9pt ${SANS}; color: var(--rpt-muted); }
  @bottom-right { content: counter(page); font: 9pt ${SANS}; color: var(--rpt-muted); } }
@media print {
  body { background: #ffffff; }
  main.report { max-width: none; margin: 0; padding: 0; border-radius: 0; box-shadow: none; background: #ffffff; }
  .rpt-h2, .rpt-h3, .rpt-table-wrap, .rpt-quote, .rpt-figure { break-inside: avoid; }
  .rpt-h2 { break-after: avoid; }
  .rpt-link { color: inherit; }
  .rpt-copy { display: none; }
}
@media (max-width: 640px) { main.report { margin: 0; padding: 28px 20px; border-radius: 0; box-shadow: none; } }`;
}

// The title of a report: its first heading, or a plain fallback.
export function reportTitle(body: string): string {
  const heading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim();
  return heading ? heading.replace(/[*_`]/g, "") : "Report";
}

// The contents list goes straight after the title, or first when there is no title.
function placeContents(bodyHtml: string, contentsHtml: string): string {
  if (contentsHtml === "" || !bodyHtml.includes("</h1>")) {
    return `${contentsHtml}${bodyHtml}`;
  }
  return bodyHtml.replace("</h1>", `</h1>${contentsHtml}`);
}

// A complete, self-contained HTML document for the rendered report body.
export function reportDocument(
  bodyHtml: string,
  theme: ReportTheme,
  title: string,
  contentsHtml = ""
): string {
  const safeTitle = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>${reportCss(theme, title)}</style>
</head>
<body>
<main class="report">${placeContents(bodyHtml, contentsHtml)}</main>
</body>
</html>`;
}

// A safe file name from the report title.
export function reportFileName(title: string, extension: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "report"}.${extension}`;
}
