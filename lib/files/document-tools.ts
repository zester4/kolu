import "server-only";

import type { ToolSet, UIMessageStreamWriter } from "ai";
import {
  createSpreadsheetTool,
  createWordDocumentTool,
} from "@/lib/ai/tools/office-document";
import { createPdfDocumentTool } from "@/lib/ai/tools/pdf-document";
import { createPresentationTool } from "@/lib/ai/tools/powerpoint";
import { createSendFileTool } from "@/lib/ai/tools/send-file";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import type { ChatMessage } from "@/lib/types";

export { storedFileResult } from "@/lib/files/file-result";

// PDF, Word, spreadsheet, PowerPoint and sendFile, shared by chat and by unattended runs.
export function createDocumentFileTools({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}): ToolSet {
  return {
    createPdfDocument: createPdfDocumentTool({ dataStream, onFile, userId }),
    createPresentation: createPresentationTool({ dataStream, onFile, userId }),
    createSpreadsheet: createSpreadsheetTool({ dataStream, onFile, userId }),
    createWordDocument: createWordDocumentTool({ dataStream, onFile, userId }),
    sendFile: createSendFileTool({ dataStream, onFile, userId }),
  };
}
