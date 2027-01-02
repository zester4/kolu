// Rules for files the agent creates and sends. Pure, so they can be tested directly.
// HTML may be stored, but a stored HTML file must never execute in our origin.
// Serve it only as a download (Content-Disposition: attachment and
// X-Content-Type-Options: nosniff). Any inline preview belongs in a sandboxed
// iframe without allow-same-origin, with a strict CSP, or on a separate origin.

export const MAX_AGENT_FILE_BYTES = 10 * 1024 * 1024;

export const AGENT_FILE_TYPES = {
  "application/json": ".json",
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    ".pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "image/gif": ".gif",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "text/csv": ".csv",
  "text/html": ".html",
  "text/markdown": ".md",
  "text/plain": ".txt",
} as const;

export type AgentFileMediaType = keyof typeof AGENT_FILE_TYPES;

export const AGENT_FILE_MEDIA_TYPES = Object.keys(AGENT_FILE_TYPES) as [
  AgentFileMediaType,
  ...AgentFileMediaType[],
];

// The extension a file must carry for its type, so downloads open correctly.
export function extensionFor(mediaType: AgentFileMediaType): string {
  return AGENT_FILE_TYPES[mediaType];
}

export function mimeFromFileName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  for (const [mediaType, extension] of Object.entries(AGENT_FILE_TYPES)) {
    if (lower.endsWith(extension)) {
      return mediaType;
    }
  }
  return "application/octet-stream";
}

export function isHtmlMediaType(mediaType: string): boolean {
  return mediaType.toLowerCase().split(";")[0]?.trim() === "text/html";
}

// Binary formats (PDF, Office files and images) travel as base64; the rest are text.
export function isBinaryAgentFile(mediaType: AgentFileMediaType): boolean {
  return (
    mediaType === "application/pdf" ||
    mediaType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mediaType ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mediaType ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    mediaType.startsWith("image/")
  );
}

// A safe name: letters, digits, dashes and underscores, with the right extension.
export function normalizeAgentFileName(
  rawName: string,
  mediaType: AgentFileMediaType
): string {
  const extension = extensionFor(mediaType);
  const base = rawName
    .trim()
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,6}$/, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (!base) {
    throw new Error("Give the file a name using letters or numbers.");
  }
  return `${base}${extension}`;
}

// Decodes the content the agent supplies. Text is stored as UTF-8; PDF must be
// base64, because it is binary.
export function decodeAgentFileContent(input: {
  content: string;
  encoding: "base64" | "text";
  mediaType: AgentFileMediaType;
}): Buffer {
  if (isBinaryAgentFile(input.mediaType) && input.encoding !== "base64") {
    throw new Error("PDF, Office and image files must be sent as base64.");
  }
  const data =
    input.encoding === "base64"
      ? Buffer.from(input.content, "base64")
      : Buffer.from(input.content, "utf8");
  if (data.byteLength === 0) {
    throw new Error("The file is empty.");
  }
  if (data.byteLength > MAX_AGENT_FILE_BYTES) {
    throw new Error("The file is larger than 10 MB.");
  }
  return data;
}
