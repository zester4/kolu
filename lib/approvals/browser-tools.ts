import { CHUSKY_PURCHASE_TOOLS } from "@/lib/ai/tools/chuskybrowser/approval-rules";

// These tools need the live browser session in the owner's tab. A channel
// decision records the yes, and the web chat continues the turn.
const BROWSER_CONTINUATION = new Set<string>(CHUSKY_PURCHASE_TOOLS);

export function chatToolNeedsBrowserContinuation(toolName: string): boolean {
  return BROWSER_CONTINUATION.has(toolName);
}
