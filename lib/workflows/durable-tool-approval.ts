import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import { chatToolApprovalStep } from "@/lib/workflows/chat-approval-step";

const TOOL_NAMES = [...Object.keys(chuskyApprovalRules), "callPlace"] as const;

// Same tools as toolApprovalRules, but each decision can consult Jev when
// DECISIONS_ENABLED is on. The step keeps database and gateway calls out of
// the workflow body.
export function durableToolApprovalRules(userId: string) {
  return Object.fromEntries(
    TOOL_NAMES.map((toolName) => [
      toolName,
      (payload: Record<string, unknown>) =>
        chatToolApprovalStep({ payload, toolName, userId }),
    ])
  );
}
