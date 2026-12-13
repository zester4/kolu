// Rules for the suggestions on a report. Pure, so they are tested without the database
// or the panel.

export type ReportSuggestion = {
  description: string | null;
  id: string;
  isResolved: boolean;
  originalText: string;
  suggestedText: string;
};

// The suggestions still waiting for a decision.
export function openSuggestions(
  suggestions: ReportSuggestion[]
): ReportSuggestion[] {
  return suggestions.filter((item) => !item.isResolved);
}

// Replaces the first exact occurrence of the original passage with the suggested one.
// When the passage is no longer in the report (it was edited since the suggestion was
// made), nothing changes and applied is false, so the owner is told rather than surprised.
export function applySuggestion(
  content: string,
  originalText: string,
  suggestedText: string
): { applied: boolean; content: string } {
  if (originalText.trim() === "") {
    return { applied: false, content };
  }
  const index = content.indexOf(originalText);
  if (index === -1) {
    return { applied: false, content };
  }
  return {
    applied: true,
    content:
      content.slice(0, index) +
      suggestedText +
      content.slice(index + originalText.length),
  };
}
