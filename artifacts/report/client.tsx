import { PrinterIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { toast } from "sonner";
import { getSuggestions } from "@/artifacts/actions";
import { Artifact } from "@/components/chat/create-artifact";
import { DiffView } from "@/components/chat/diffview";
import { DocumentSkeleton } from "@/components/chat/document-skeleton";
import {
  ClockRewind,
  CopyIcon,
  DownloadIcon,
  MessageIcon,
  PenIcon,
  RedoIcon,
  UndoIcon,
} from "@/components/chat/icons";
import { downloadReportHtml, printReportAsPdf } from "./export";
import { ReportBody } from "./renderer";
import type { ReportSuggestion } from "./suggestions";
import { SuggestionsPanel } from "./suggestions-panel";
import { parseReportTheme, reportStylesheet, themeVariables } from "./theme";

// A read-only report. It has its own renderer and stylesheet, so it reads like a document:
// numbered sections, a key-message callout, framed tables, line-by-line code, math and diagrams.
type ReportArtifactMetadata = {
  suggestions: ReportSuggestion[];
};

export const reportArtifact = new Artifact<"report", ReportArtifactMetadata>({
  actions: [
    {
      description: "View changes",
      icon: <ClockRewind size={18} />,
      isDisabled: ({ currentVersionIndex }) => currentVersionIndex === 0,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("toggle");
      },
    },
    {
      description: "View Previous version",
      icon: <UndoIcon size={18} />,
      isDisabled: ({ currentVersionIndex }) => currentVersionIndex === 0,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("prev");
      },
    },
    {
      description: "View Next version",
      icon: <RedoIcon size={18} />,
      isDisabled: ({ isCurrentVersion }) => isCurrentVersion,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("next");
      },
    },
    {
      description: "Copy to clipboard",
      icon: <CopyIcon size={18} />,
      onClick: ({ content }) => {
        navigator.clipboard.writeText(parseReportTheme(content).body);
        toast.success("Copied to clipboard!");
      },
    },
    {
      description: "Download as a styled HTML file",
      icon: <DownloadIcon size={18} />,
      onClick: ({ content }) => {
        const { body, theme } = parseReportTheme(content);
        if (!downloadReportHtml(body, theme)) {
          toast.error("The report could not be downloaded. Try again.");
        }
      },
    },
    {
      description: "Save as PDF",
      icon: <PrinterIcon size={18} />,
      onClick: ({ content }) => {
        const { body, theme } = parseReportTheme(content);
        if (!printReportAsPdf(body, theme)) {
          toast.error("Allow pop-ups for this site to save the PDF.");
        }
      },
    },
  ],
  content: ({
    content,
    currentVersionIndex,
    getDocumentContentById,
    isCurrentVersion,
    isLoading,
    metadata,
    mode,
    onSaveContent,
    status,
  }) => {
    if (isLoading) {
      return <DocumentSkeleton artifactKind="report" />;
    }

    if (mode === "diff") {
      const selectedContent = getDocumentContentById(currentVersionIndex);
      const prevContent =
        currentVersionIndex > 0
          ? getDocumentContentById(currentVersionIndex - 1)
          : selectedContent;

      return (
        <div className="flex flex-row px-4 py-8 md:px-16 md:py-12 lg:px-20">
          <DiffView newContent={selectedContent} oldContent={prevContent} />
        </div>
      );
    }

    const { body, theme } = parseReportTheme(content);
    return (
      <div
        className="report-root flex flex-row px-4 py-8 md:px-16 md:py-12 lg:px-20"
        style={themeVariables(theme) as CSSProperties}
      >
        <style>{reportStylesheet(theme, ".report-root")}</style>
        <div className="mx-auto w-full min-w-0 max-w-3xl">
          <div data-report-body="">
            <ReportBody markdown={body} streaming={status === "streaming"} />
          </div>
          {isCurrentVersion && metadata ? (
            <SuggestionsPanel
              content={content}
              onSaveContent={onSaveContent}
              suggestions={metadata.suggestions}
            />
          ) : null}
        </div>
      </div>
    );
  },
  description: "Useful for reports with tables, code, formulas and diagrams.",
  initialize: async ({ documentId, setMetadata }) => {
    const suggestions = await getSuggestions({ documentId });
    setMetadata({ suggestions });
  },
  kind: "report",
  onStreamPart: ({ streamPart, setArtifact, setMetadata }) => {
    if (streamPart.type === "data-suggestion") {
      setMetadata((metadata) => ({
        suggestions: [...metadata.suggestions, streamPart.data],
      }));
    }
    if (streamPart.type === "data-textDelta") {
      setArtifact((draftArtifact) => ({
        ...draftArtifact,
        content: draftArtifact.content + streamPart.data,
        isVisible:
          draftArtifact.status === "streaming" &&
          draftArtifact.content.length > 400 &&
          draftArtifact.content.length < 450
            ? true
            : draftArtifact.isVisible,
        status: "streaming",
      }));
    }
  },
  toolbar: [
    {
      description: "Add final polish",
      icon: <PenIcon />,
      onClick: ({ sendMessage }) => {
        sendMessage({
          parts: [
            {
              text: "Please add final polish to this report: check the wording and grammar, keep the section structure consistent, make sure every table and code block reads clearly, and make the key message state the main finding.",
              type: "text",
            },
          ],
          role: "user",
        });
      },
    },
    {
      description: "Request suggestions",
      icon: <MessageIcon />,
      onClick: ({ sendMessage }) => {
        sendMessage({
          parts: [
            {
              text: "Please suggest improvements to this report: evidence that is missing, points that are unclear, and recommendations that could be stronger.",
              type: "text",
            },
          ],
          role: "user",
        });
      },
    },
    {
      description: "Add a chart",
      icon: <PenIcon />,
      onClick: ({ sendMessage }) => {
        sendMessage({
          parts: [
            {
              text: "Please add a chart to this report that shows its key figures, as a Mermaid pie or xychart diagram, placed where it helps most.",
              type: "text",
            },
          ],
          role: "user",
        });
      },
    },
  ],
});
