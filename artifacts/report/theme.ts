// Looks a report can be shown in. The agent picks one with a `theme:` line in a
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
};

export const REPORT_THEMES: Record<string, ReportTheme> = {
  forest: {
    accent: "#3f6b2f",
    accentSoft: "#eef5ea",
    border: "#d4e3cb",
    label: "Forest green, for sustainability and growth reports",
    muted: "#5d6e55",
    name: "forest",
    surface: "#ffffff",
    text: "#1f2a1b",
  },
  navy: {
    accent: "#1e3a5f",
    accentSoft: "#e8eef6",
    border: "#d5dde8",
    label: "Navy, for finance and formal reports",
    muted: "#5b6b82",
    name: "navy",
    surface: "#ffffff",
    text: "#1b2536",
  },
  slate: {
    accent: "#334155",
    accentSoft: "#f1f5f9",
    border: "#dbe2ea",
    label: "Slate, for plain, neutral documents",
    muted: "#64748b",
    name: "slate",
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

// Styles for a report, scoped under a root selector. The panel scopes them to its own
// element; a download scopes them to the document's main element.
//
// The design: a large title with an accent rule, numbered sections, a tinted key-message
// callout, tables with a labelled header and a soft frame, and quiet, even spacing.
export function reportRules(theme: ReportTheme, root: string): string {
  const r = (selector: string) =>
    selector
      .split(",")
      .map((part) => `${root} ${part.trim()}`)
      .join(", ");
  return `
${root} { counter-reset: section; }
${r("h1")} { color: ${theme.text}; font-size: 34px; line-height: 1.15; letter-spacing: -0.02em;
  font-weight: 750; margin: 0 0 14px; }
${r("h1")}::before { content: ""; display: block; width: 56px; height: 4px; border-radius: 2px;
  background: ${theme.accent}; margin-bottom: 18px; }
${r("h2")} { counter-increment: section; display: flex; align-items: center; gap: 12px;
  color: ${theme.text}; font-size: 21px; font-weight: 700; letter-spacing: -0.01em;
  margin: 44px 0 16px; }
${r("h2")}::before { content: counter(section, decimal-leading-zero); flex: none; min-width: 2.4em;
  text-align: center; background: ${theme.accent}; color: #ffffff; border-radius: 8px;
  padding: 4px 8px; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
${r("h3")} { color: ${theme.text}; font-size: 16.5px; font-weight: 650; margin: 26px 0 8px; }
${r("p")} { margin: 0 0 14px; }
${r("ul, ol")} { padding-left: 22px; margin: 0 0 16px; }
${r("li")} { margin: 4px 0; }
${r("li::marker")} { color: ${theme.accent}; }
${r("a")} { color: ${theme.accent}; text-decoration: none; border-bottom: 1px solid ${theme.border}; }
${r("blockquote")} { margin: 20px 0; padding: 16px 20px; background: ${theme.accentSoft};
  border-left: 4px solid ${theme.accent}; border-radius: 0 12px 12px 0; color: ${theme.text};
  font-size: 16px; line-height: 1.6; }
${r("blockquote p")} { margin: 0; }
${r("table")} { width: 100%; border: 1px solid ${theme.border}; border-radius: 12px;
  border-collapse: separate; border-spacing: 0; overflow: hidden; margin: 18px 0; font-size: 14px;
  font-variant-numeric: tabular-nums; }
${r("th")} { background: ${theme.accentSoft}; color: ${theme.accent}; text-align: left;
  font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
  padding: 10px 14px; }
${r("td")} { border-top: 1px solid ${theme.border}; padding: 10px 14px; vertical-align: top; }
${r(":not(pre) > code")} { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace;
  background: ${theme.accentSoft}; color: ${theme.accent}; padding: 1px 6px; border-radius: 6px; }
${r("pre")} { background: #0f172a; color: #e2e8f0; padding: 16px 18px; border-radius: 12px;
  overflow: auto; font-size: 13px; line-height: 1.6; }
${r("hr")} { border: 0; height: 1px; margin: 36px 0;
  background: linear-gradient(to right, transparent, ${theme.border}, transparent); }
${r("img, svg")} { max-width: 100%; height: auto; }
${root} .report-toc { border: 1px solid ${theme.border}; border-radius: 14px; padding: 18px 22px;
  margin: 0 0 28px; background: ${theme.surface}; }
${root} .report-toc-title { margin: 0 0 8px; font-size: 12px; font-weight: 700; color: ${theme.muted};
  text-transform: uppercase; letter-spacing: 0.08em; }
${root} .report-toc ol { margin: 0; padding-left: 0; list-style: none; counter-reset: toc; }
${root} .report-toc li { counter-increment: toc; display: flex; gap: 10px; padding: 5px 0; }
${root} .report-toc li::before { content: counter(toc, decimal-leading-zero); color: ${theme.accent};
  font-weight: 700; font-size: 13px; font-variant-numeric: tabular-nums; }
${root} .report-toc a { color: ${theme.text}; border-bottom: 0; }
${root} .report-toc a:hover { color: ${theme.accent}; }
${root} [id] { scroll-margin-top: 24px; }`;
}

// Escapes a value for a CSS string, so a title cannot break out of the stylesheet.
function cssString(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ");
}

// A complete download or print stylesheet: the base page plus the report rules.
// Printing repeats the title and page number in the footer.
export function reportCss(theme: ReportTheme, title = "Report"): string {
  return `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #eef1f5; color: ${theme.text};
  font: 16px/1.7 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased; }
main.report { max-width: 780px; margin: 40px auto; padding: 56px 52px; background: ${theme.surface};
  border-radius: 18px; box-shadow: 0 1px 2px rgba(15,23,42,.06), 0 12px 40px rgba(15,23,42,.08); }
${reportRules(theme, "main.report")}
@page { margin: 20mm 18mm 22mm; @bottom-left { content: "${cssString(title)}"; font-size: 9pt; color: ${theme.muted}; }
  @bottom-right { content: counter(page); font-size: 9pt; color: ${theme.muted}; } }
@media print {
  body { background: #ffffff; }
  main.report { max-width: none; margin: 0; padding: 0; border-radius: 0; box-shadow: none; background: #ffffff; }
  h2, h3, table, blockquote, pre { page-break-inside: avoid; }
  h2 { page-break-after: avoid; }
  a { color: inherit; }
}`;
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

// A complete, self-contained HTML document for the rendered report body. The contents
// list, when given, sits under the title.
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
