import { isHtmlMediaType } from "@/lib/files/agent-file-rules";

// Headers for a stored file. HTML is always a download, never a page in our origin.

function safeDownloadName(name: string | undefined): string {
  const cleaned = (name ?? "file").replaceAll(/["\\\r\n]/g, "").slice(0, 120);
  return cleaned || "file";
}

export function storedFileHeaders(input: {
  cacheControl: string;
  contentType: string;
  fileName?: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "Cache-Control": input.cacheControl,
    "Content-Type": input.contentType,
    "X-Content-Type-Options": "nosniff",
  };
  if (isHtmlMediaType(input.contentType)) {
    headers["Content-Disposition"] =
      `attachment; filename="${safeDownloadName(input.fileName)}"`;
    headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
    headers["X-Frame-Options"] = "DENY";
  }
  return headers;
}
