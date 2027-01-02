import { composioCallsFromTool } from "@/lib/composio/tool-calls";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function firstString(
  record: Record<string, unknown> | null,
  keys: string[]
): string | null {
  if (!record) {
    return null;
  }
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function innerCalls(name: string, payload: unknown) {
  if (name === "COMPOSIO_MULTI_EXECUTE_TOOL") {
    const tools = asRecord(payload)?.tools;
    if (!Array.isArray(tools)) {
      return [];
    }
    return tools.flatMap((item) => {
      const record = asRecord(item);
      const slug =
        typeof record?.tool_slug === "string"
          ? record.tool_slug
          : typeof record?.toolSlug === "string"
            ? record.toolSlug
            : null;
      if (!slug) {
        return [];
      }
      return [
        {
          args: asRecord(record?.arguments) ?? asRecord(record?.args) ?? record,
          slug,
        },
      ];
    });
  }
  const calls = composioCallsFromTool(name, payload);
  if (calls.length > 0) {
    return calls.map((call) => ({
      args: asRecord(payload),
      slug: call.toolSlug,
    }));
  }
  return [{ args: asRecord(payload), slug: name }];
}

function maskEmail(value: string): string {
  const at = value.indexOf("@");
  if (at <= 1) {
    return value;
  }
  return `${value.slice(0, Math.min(5, at))}...${value.slice(at)}`;
}

// Short owner-facing line for something the meeting or call agent just did.
export function meetingActionNotice(input: {
  name: string;
  payload: unknown;
  surface: "call" | "meeting";
}): string | null {
  const where = input.surface === "call" ? "on a call" : "in a meeting";
  if (input.name === "send_meeting_chat") {
    return "Posted a message in the meeting chat.";
  }
  const calls = innerCalls(input.name, input.payload);
  const lines: string[] = [];
  for (const call of calls) {
    const slug = call.slug.toUpperCase();
    const recipient = firstString(call.args, [
      "recipient_email",
      "to",
      "email",
      "recipient",
    ]);
    if (slug.includes("SEND_EMAIL") || slug.includes("REPLY")) {
      lines.push(
        recipient
          ? `Sent an email to ${maskEmail(recipient)}.`
          : "Sent an email."
      );
      continue;
    }
    if (slug.includes("CREATE_EVENT") || slug.includes("BOOK")) {
      lines.push("Booked a calendar event.");
      continue;
    }
    if (
      slug.includes("ADD_ROW") ||
      slug.includes("APPEND") ||
      slug.includes("UPDATE")
    ) {
      lines.push(`Updated ${slug.split("_")[0]?.toLowerCase() ?? "an app"}.`);
      continue;
    }
    if (slug.includes("CREATE") || slug.includes("SEND")) {
      lines.push(`Ran ${call.slug} ${where}.`);
    }
  }
  return lines.length > 0 ? lines.join(" ") : null;
}

export function approvalOutcomeNotice(input: {
  ok: boolean;
  payload: unknown;
  reason: string;
  toolName: string;
}): string {
  if (input.ok) {
    const done = meetingActionNotice({
      name: input.toolName,
      payload: input.payload,
      surface: "meeting",
    });
    return done
      ? `Approved and ${done.charAt(0).toLowerCase()}${done.slice(1)}`
      : "Approved and carried out.";
  }
  return input.reason;
}
