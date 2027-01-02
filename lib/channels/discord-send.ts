import { noticeParts } from "@/lib/owner/notice-rules";

// Discord rejects a message over 2,000 characters. The adapter would cut a longer
// one to "..." itself, so Yed splits it first. Parts stay under 1,900 characters so
// the split never lands exactly at the limit.
export const DISCORD_TEXT_PART_CHARS = 1900;
// Default bot upload limit as of 3 September 2026. Boosted servers may allow more.
export const DISCORD_MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const DISCORD_PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export const DISCORD_HTML_MIME = "text/html";

// Discord accepts these as ordinary file attachments. HTML stays a download,
// never message content that Discord would try to render.
export function discordOutboundAttachment(input: {
  filename: string;
  mimeType: string;
}): { filename: string; mimeType: string } {
  const mime = input.mimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  const name = input.filename.trim() || "file";
  if (mime === DISCORD_HTML_MIME || name.toLowerCase().endsWith(".html")) {
    return {
      filename: name.toLowerCase().endsWith(".html") ? name : `${name}.html`,
      mimeType: DISCORD_HTML_MIME,
    };
  }
  if (
    mime === DISCORD_PPTX_MIME ||
    mime.includes("presentationml") ||
    name.toLowerCase().endsWith(".pptx")
  ) {
    return {
      filename: name.toLowerCase().endsWith(".pptx") ? name : `${name}.pptx`,
      mimeType: DISCORD_PPTX_MIME,
    };
  }
  return {
    filename: name,
    mimeType: mime || "application/octet-stream",
  };
}

const FENCE_LINE = /^```/;

type Block = { fence: boolean; text: string };

function isFenceLine(line: string): boolean {
  return FENCE_LINE.test(line.trimStart());
}

function fenceLanguage(openLine: string): string {
  return openLine.trimStart().slice(3).trim();
}

function splitBlocks(text: string): Block[] {
  const lines = text.split("\n");
  const blocks: Block[] = [];
  let current: string[] = [];
  let inFence = false;

  const flush = (fence: boolean) => {
    if (current.length === 0) {
      return;
    }
    blocks.push({ fence, text: current.join("\n") });
    current = [];
  };

  for (const line of lines) {
    if (!inFence && isFenceLine(line)) {
      flush(false);
      inFence = true;
      current.push(line);
      continue;
    }
    if (inFence) {
      current.push(line);
      if (isFenceLine(line) && current.length > 1) {
        flush(true);
        inFence = false;
      }
      continue;
    }
    current.push(line);
  }
  flush(inFence);
  return blocks;
}

function wrapFence(language: string, body: string): string {
  const open = language ? `\`\`\`${language}` : "```";
  return `${open}\n${body}\n\`\`\``;
}

function splitLongFence(block: string, limit: number): string[] {
  const lines = block.split("\n");
  const open = lines[0] ?? "```";
  const language = fenceLanguage(open);
  const closed = lines.length > 1 && isFenceLine(lines.at(-1) ?? "");
  const inner = lines.slice(1, closed ? -1 : undefined).join("\n");
  const wrapperOverhead = wrapFence(language, "").length;
  const innerLimit = Math.max(1, limit - wrapperOverhead);
  return noticeParts(inner, innerLimit).map((part) =>
    wrapFence(language, part)
  );
}

function packPlain(text: string, limit: number): string[] {
  if (text.length <= limit) {
    return text ? [text] : [];
  }
  return noticeParts(text, limit);
}

// Splits plain message text into Discord-sized parts, in order. A fenced code
// block stays intact when it fits. A longer fence is split and each part is
// reopened so Discord still renders it as code.
export function splitDiscordText(
  text: string,
  limit = DISCORD_TEXT_PART_CHARS
): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.length <= limit) {
    return [trimmed];
  }

  const packed: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current) {
      packed.push(current);
      current = "";
    }
  };

  const append = (piece: string) => {
    if (!piece) {
      return;
    }
    if (!current) {
      current = piece;
      return;
    }
    const joined = `${current}\n${piece}`;
    if (joined.length <= limit) {
      current = joined;
      return;
    }
    pushCurrent();
    current = piece;
  };

  for (const block of splitBlocks(trimmed)) {
    if (block.fence) {
      if (block.text.length <= limit) {
        append(block.text);
        continue;
      }
      pushCurrent();
      for (const piece of splitLongFence(block.text, limit)) {
        packed.push(piece);
      }
      continue;
    }
    if (block.text.length <= limit) {
      append(block.text);
      continue;
    }
    pushCurrent();
    for (const piece of packPlain(block.text, limit)) {
      packed.push(piece);
    }
  }
  pushCurrent();
  return packed;
}

export function discordTextFromPostable(postable: unknown): string | null {
  if (typeof postable === "string") {
    return postable;
  }
  if (!postable || typeof postable !== "object") {
    return null;
  }
  const record = postable as Record<string, unknown>;
  if ("card" in record || "files" in record) {
    return null;
  }
  if (typeof record.markdown === "string") {
    return record.markdown;
  }
  if (typeof record.raw === "string") {
    return record.raw;
  }
  return null;
}
