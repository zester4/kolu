"use client";

import { CheckIcon, XIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { resolveSuggestion } from "@/artifacts/actions";
import {
  applySuggestion,
  openSuggestions,
  type ReportSuggestion,
} from "@/artifacts/report/suggestions";
import { Button } from "@/components/ui/button";

// The suggestions for the report, below it. Accept changes the passage in the report and
// then marks the suggestion done. Dismiss only marks it done. Suggestions the owner has
// decided stop showing.
export function SuggestionsPanel({
  content,
  onSaveContent,
  suggestions,
}: {
  content: string;
  onSaveContent: (updatedContent: string, debounce: boolean) => void;
  suggestions: ReportSuggestion[];
}) {
  const [decided, setDecided] = useState<Set<string>>(() => new Set());
  const visible = useMemo(
    () => openSuggestions(suggestions).filter((item) => !decided.has(item.id)),
    [suggestions, decided]
  );

  const markDecided = useCallback((id: string) => {
    setDecided((current) => new Set(current).add(id));
  }, []);

  const accept = useCallback(
    async (item: ReportSuggestion) => {
      const next = applySuggestion(
        content,
        item.originalText,
        item.suggestedText
      );
      if (!next.applied) {
        toast.error(
          "That passage has changed, so this suggestion cannot be applied. Dismiss it or ask for new suggestions."
        );
        return;
      }
      onSaveContent(next.content, false);
      const result = await resolveSuggestion({ id: item.id });
      if (!result.ok) {
        toast.error(
          "The change was saved, but the suggestion could not be closed."
        );
      }
      markDecided(item.id);
    },
    [content, markDecided, onSaveContent]
  );

  const dismiss = useCallback(
    async (item: ReportSuggestion) => {
      const result = await resolveSuggestion({ id: item.id });
      if (!result.ok) {
        toast.error("The suggestion could not be dismissed. Try again.");
        return;
      }
      markDecided(item.id);
    },
    [markDecided]
  );

  if (visible.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Suggestions"
      className="mt-12 flex flex-col gap-3 border-border/70 border-t pt-8"
    >
      <h2 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
        Suggestions · {visible.length}
      </h2>
      <ul className="flex flex-col gap-3">
        {visible.map((item) => (
          <SuggestionItem
            item={item}
            key={item.id}
            onAccept={accept}
            onDismiss={dismiss}
          />
        ))}
      </ul>
    </section>
  );
}

// One suggestion. It binds its own handlers, so the list does not create new functions on
// every render.
function SuggestionItem({
  item,
  onAccept,
  onDismiss,
}: {
  item: ReportSuggestion;
  onAccept: (item: ReportSuggestion) => void;
  onDismiss: (item: ReportSuggestion) => void;
}) {
  const accept = useCallback(() => onAccept(item), [item, onAccept]);
  const dismiss = useCallback(() => onDismiss(item), [item, onDismiss]);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card/60 p-4">
      {item.description ? (
        <p className="text-muted-foreground text-sm">{item.description}</p>
      ) : null}
      <p className="text-sm line-through decoration-muted-foreground/60">
        {item.originalText}
      </p>
      <p className="rounded-md bg-primary/10 px-2 py-1 text-sm">
        {item.suggestedText}
      </p>
      <div className="flex justify-end gap-2">
        <Button onClick={dismiss} size="sm" type="button" variant="ghost">
          <XIcon aria-hidden className="size-4" /> Dismiss
        </Button>
        <Button onClick={accept} size="sm" type="button">
          <CheckIcon aria-hidden className="size-4" /> Accept
        </Button>
      </div>
    </li>
  );
}
