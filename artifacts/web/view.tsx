"use client";

import { Code2, Eye, Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { WebPreview } from "@/components/chat/web-preview";
import { cn } from "@/lib/utils";

// The web artifact's panel: a Preview / Code switch, and a full-screen control. While the
// page is still being written, the source is shown, because a half-written page cannot run.
export const WebView = ({
  source,
  streaming,
  title,
}: {
  source: string;
  streaming: boolean;
  title: string;
}) => {
  const [view, setView] = useState<"preview" | "code">("preview");
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const showCode = streaming || view === "code";
  const showPreview = useCallback(() => setView("preview"), []);
  const showSource = useCallback(() => setView("code"), []);
  const toggleFullscreen = useCallback(
    () => setFullscreen((value) => !value),
    []
  );

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col",
        fullscreen
          ? "fixed inset-0 z-50 bg-background"
          : "h-full min-h-[70dvh] w-full"
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5 text-muted-foreground text-xs">
        <fieldset className="m-0 flex min-w-0 items-center gap-1 rounded-md border-0 bg-muted/60 p-0.5">
          <legend className="sr-only">View</legend>
          <button
            aria-pressed={!showCode}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded px-2 font-medium",
              showCode
                ? "text-muted-foreground"
                : "bg-background text-foreground shadow-sm"
            )}
            disabled={streaming}
            onClick={showPreview}
            type="button"
          >
            <Eye size={14} />
            Preview
          </button>
          <button
            aria-pressed={showCode}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded px-2 font-medium",
              showCode
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground"
            )}
            onClick={showSource}
            type="button"
          >
            <Code2 size={14} />
            Code
          </button>
        </fieldset>
        <button
          aria-label={fullscreen ? "Exit full screen" : "Full screen"}
          className="inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={toggleFullscreen}
          type="button"
        >
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>
      <div className="min-h-0 flex-1">
        {showCode ? (
          <pre className="m-0 h-full min-h-[60dvh] w-full overflow-auto whitespace-pre p-4 font-mono text-xs leading-relaxed">
            {source}
          </pre>
        ) : (
          <WebPreview source={source} title={title} />
        )}
      </div>
    </div>
  );
};
