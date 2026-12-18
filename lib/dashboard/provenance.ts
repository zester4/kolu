// Where a figure the agent fetched itself came from, shown on the card so the owner can check it.
// Pure, so the wording is tested.

const MAX_TITLE = 80;

// A metric's hint line with its source added. A source alone reads "Source: …".
export function sourcedHint(
  hint: string | undefined,
  source: string | undefined
): string | undefined {
  const cite = source?.trim();
  if (!cite) {
    return hint;
  }
  return hint ? `${hint} · ${cite}` : `Source: ${cite}`;
}

// A table's title with its source added, kept within the title limit.
export function sourcedTitle(
  title: string,
  source: string | undefined
): string {
  const cite = source?.trim();
  if (!cite) {
    return title;
  }
  return `${title} · ${cite}`.slice(0, MAX_TITLE);
}
