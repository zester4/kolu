# Documents

PDF, Word and spreadsheet files are built from one document model. PowerPoint decks use [`lib/documents/powerpoint.ts`](../lib/documents/powerpoint.ts). HTML files are stored through `sendFile` and served only as downloads. Start with [`lib/documents/block-schema.ts`](../lib/documents/block-schema.ts) and [`lib/ai/tools/pdf-document.ts`](../lib/ai/tools/pdf-document.ts).

These tools need no extra environment variables. They run on Vercel and Railway with the same stored-file path as the other document tools.

## Where to start

| Area | Code |
| --- | --- |
| Block reader | `lib/documents/block-schema.ts` |
| Markdown path | `lib/documents/markdown-blocks.ts` |
| Tool input | `lib/documents/tool-input.ts`, `lib/ai/tools/powerpoint.ts` |
| PDF / Word / Excel / PowerPoint | `lib/documents/pdf-engine.ts`, `word.ts`, `excel.ts`, `powerpoint.ts` |
| Excel formulas and charts | `lib/documents/excel-formula.ts`, `excel-charts.ts` |
| HTML downloads | `lib/files/agent-file-rules.ts`, `lib/files/serve-headers.ts` |
| Tool registry | `lib/files/document-tools.ts` |
| Skill | `.yed/skills/documents/SKILL.md` |

## Tools

| Tool | File | Use |
| --- | --- | --- |
| `createPdfDocument` | `.pdf` | A file to keep, print, email or share |
| `createWordDocument` | `.docx` | A file the person will edit or sign |
| `createSpreadsheet` | `.xlsx` | Numbers to sort, sum or chart |
| `createPresentation` | `.pptx` | A deck to present |
| `sendFile` | `text/html` and the other allowed types | HTML reports, landing mockups, email templates, and other files |

Chat, missions, recipes, timers and autopilot receive these tools through `createDocumentFileTools`.

## What was built

`createPdfDocument` failed in production when every block used `type` instead of `kind`, so the reader marked all 33 blocks `unknown`. The reader now accepts `kind`, `type`, `block`, `blockType` and `element`, ignores case, and maps synonyms such as `h1`, `text`, `list`, `quote`, `divider` and `page_break`. A footer block becomes the footer field. Unknown blocks with text become paragraphs. Empty leftovers are dropped with a warning, and the tool still succeeds when any usable block remains.

`markdown` is the reliable input. It uses the same remark/mdast parser as channel formatting. Documents can also carry letterhead fields, a header, numbered lists, code, dividers and rich text.

### PowerPoint

`createPresentation` writes a 16:9 `.pptx` with `pptxgenjs`. Input is `title`, `accent`, optional `theme` (`light` or `dark`), `logo`, `companyName`, and `slides`. Layouts: `title`, `section`, `bullets`, `two-column`, `table`, `chart`, `image`, `quote`, `stats`, `closing`. Chart slides take `bar`, `column`, `line` or `pie` and stay editable in PowerPoint. Speaker notes are optional on each slide.

### HTML

`sendFile` accepts `text/html` for a report, landing mockup or email template. A stored HTML file is never rendered in the app origin. [`storedFileHeaders`](../lib/files/serve-headers.ts) serves it with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and a sandbox CSP. The chat card is a download. Channels send it as a document attachment.

### Excel formulas and charts

`createSpreadsheet` keeps each table on its own sheet, with a frozen header, autofilter, column widths and number formats. A cell or a column may carry a formula. Numeric columns get a totals row with `SUM`, or `AVERAGE` when `totals` is `average`. Formulas store a cached result so a preview can show the value. Chart blocks become native Excel charts (`bar`, `column`, `line`, `pie`, `donut`) on their data sheets. ExcelJS writes the workbook; [`injectExcelCharts`](../lib/documents/excel-charts.ts) adds the chart XML.

Text from untrusted data that starts with `=`, `+`, `-` or `@` is stored as text, not as a formula.

## How it works

1. If `markdown` is set and `blocks` is empty, convert markdown to blocks.
2. Normalise each block, parse it, and collect warnings.
3. Draw the PDF, Word, Excel or PowerPoint file and return the `file:` handle.
4. HTML from `sendFile` is stored as `text/html` and served as a download, so it never runs in the app origin.

## Tests

```bash
pnpm test:documents
pnpm test:files
```
