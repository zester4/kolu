import { toolApprovalRulesFor } from "@/lib/decisions/chat-approval";

// Durable chat evaluates tool approval inside the workflow. The Jev check and
// the owner's approval mode run here, in a step with Node access.
export async function chatToolApprovalStep(input: {
  payload: Record<string, unknown>;
  toolName: string;
  userId: string;
}): Promise<"user-approval" | "approved"> {
  "use step";

  const rules = toolApprovalRulesFor(input.userId);
  const rule = rules[input.toolName];
  if (!rule) {
    return "approved";
  }
  return await rule(input.payload);
}
