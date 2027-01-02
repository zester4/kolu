# Documents

PDF, Word and spreadsheet files are built from one document model. PowerPoint decks use [`lib/documents/powerpoint.ts`](../lib/documents/powerpoint.ts). HTML files are stored through `sendFile` and served only as downloads. Start with [`lib/documents/block-schema.ts`](../lib/documents/block-schema.ts) and [`lib/ai/tools/pdf-document.ts`](../lib/ai/tools/pdf-document.ts).

## Where to start

| Area | Code |
| --- | --- |
| Block reader | `lib/documents/block-schema.ts` |
| Markdown path | `lib/documents/markdown-blocks.ts` |
| Tool input | `lib/documents/tool-input.ts` |
| PDF / Word / Excel / PowerPoint | `lib/documents/pdf-engine.ts`, `word.ts`, `excel.ts`, `powerpoint.ts` |
| HTML downloads | `lib/files/agent-file-rules.ts`, `lib/files/serve-headers.ts` |
| Skill | `.yed/skills/documents/SKILL.md` |

## What was built

`createPdfDocument` failed in production when every block used `type` instead of `kind`, so the reader marked all 33 blocks `unknown`. The reader now accepts `kind`, `type`, `block`, `blockType` and `element`, ignores case, and maps synonyms such as `h1`, `text`, `list`, `quote`, `divider` and `page_break`. A footer block becomes the footer field. Unknown blocks with text become paragraphs. Empty leftovers are dropped with a warning, and the tool still succeeds when any usable block remains.

`markdown` is the reliable input. It uses the same remark/mdast parser as channel formatting. Documents can also carry letterhead fields, a header, numbered lists, code, dividers and rich text.

`createSpreadsheet` writes formulas with cached values, a totals row, frozen headers, autofilter, number formats and native Excel charts. `createPresentation` writes a 16:9 `.pptx` with native charts and optional speaker notes.

## How it works

1. If `markdown` is set and `blocks` is empty, convert markdown to blocks.
2. Normalise each block, parse it, and collect warnings.
3. Draw the PDF, Word, Excel or PowerPoint file and return the `file:` handle.
4. HTML from `sendFile` is stored as `text/html` and served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`, so it never runs in the app origin.

## Tests

```bash
pnpm test:documents
```
