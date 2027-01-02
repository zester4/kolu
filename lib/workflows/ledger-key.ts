import { createHash } from "node:crypto";
import { stableStringify } from "@/lib/missions/action-key";

export function canonicalArgsHash(input: unknown): string {
  return createHash("sha256").update(stableStringify(input)).digest("hex");
}

export function recipeToolLedgerId(input: {
  args: unknown;
  runId: string;
  toolName: string;
}): string {
  return `recipe:${input.runId}:${input.toolName}:${canonicalArgsHash(input.args)}`;
}

export function channelDeliveryLedgerId(messageId: string): string {
  return `channel-delivery:${messageId}`;
}
