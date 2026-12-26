import "server-only";

import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { isDecisionsEnabled } from "@/lib/decisions/config";

type ApprovalDecision = "user-approval" | "approved";

const BASE_RULES: Record<
  string,
  (input: Record<string, unknown>) => ApprovalDecision
> = {
  ...chuskyApprovalRules,
  callPlace: () => "user-approval",
};

// Chat tools that already wait for the owner. When decisions are off, this is
// the same map as toolApprovalRules. When they are on, approve_for_me and auto
// can turn a wait into a run.
export function toolApprovalRulesFor(userId: string) {
  const wrapped: Record<
    string,
    (input: Record<string, unknown>) => Promise<ApprovalDecision>
  > = {};
  for (const [name, rule] of Object.entries(BASE_RULES)) {
    wrapped[name] = async (input) => {
      const base = rule(input);
      if (base === "approved" || !isDecisionsEnabled()) {
        return base;
      }
      const approvalMode = await loadApprovalMode(userId);
      const gate = await evaluateApprovalGate({
        action: name === "callPlace" ? "place_call" : "pay",
        approvalMode,
        name,
        payload: input,
        userId,
      });
      return gate.autoApprove ? "approved" : "user-approval";
    };
  }
  return wrapped;
}
