---
name: documents
description: Create PDF, Word, spreadsheet, PowerPoint and HTML files. Use when the person asks for a report, invoice, quote, proposal, receipt, letter, contract, meeting minutes, an Excel file of numbers, a slide deck, or an HTML mockup.
tools:
  - createPdfDocument
  - createWordDocument
  - createSpreadsheet
  - createPresentation
  - sendFile
---

# Documents

Use `createPdfDocument` for a file to keep, print, email or share. Use `createWordDocument` when the person will edit or sign it. Use `createSpreadsheet` for numbers they will sort, sum or chart. Use `createPresentation` for a PowerPoint deck. Use `sendFile` with `text/html` for an HTML report, landing mockup or email template; the file is a download, never a page in the app.

## Preferred input

Pass `markdown` first. Headings, paragraphs, lists, tables, quotes and code become blocks. Use `blocks` only when you need a chart, totals row, signature or sandbox table source.

```json
{
  "title": "Invoice INV-1042",
  "kind": "invoice",
  "accent": "#1e3a5f",
  "markdown": "## Bill to Acme Ltd\n\n| Description | Amount |\n| --- | ---: |\n| Design sprint | 2,400.00 |\n\n**Total due 2,400.00**"
}
```

## Templates

- **Invoice / receipt:** letterhead fields, key dates, amount column right-aligned, totals, payment note.
- **Quote / proposal:** cover optional, scope, price table, validity date.
- **Letter:** company name, address and contact, then the body.
- **Report / minutes:** headings, short paragraphs, tables for figures, decisions and owners.
- **Contract:** parties, terms as numbered lists, signature block.

## Branding and amounts

Use the company's own logo and accent only. Never invent a logo. Write amounts as text, right-align amount columns, and put the total last and strong.

## Spreadsheets and decks

A spreadsheet table may give a formula on a cell or a column. Numeric columns get a totals row with SUM unless `totals` is `average` or `false`. Chart blocks become native Excel charts (`bar`, `column`, `line`, `pie`, `donut`). Text that starts with `=`, `+`, `-` or `@` is stored as text unless it is an intended formula.

A deck uses layouts title, section, bullets, two-column, table, chart, image, quote, stats and closing. Chart slides take `bar`, `column`, `line` or `pie`. Put speaker notes on the slide when the person will present it.

HTML from `sendFile` is a download. Do not tell the person to open it as a page in Yed.

## After the file exists

The tool returns a `file:` handle and a url. To attach it to email or another connected app, pass that handle in the attachment field. Keep files within the tool size limits. Do not say the file exists until the tool returns a url.
