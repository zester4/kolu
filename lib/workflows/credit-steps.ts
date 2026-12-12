import { FatalError } from "workflow";
import { creditCostFor } from "@/lib/billing/credit-rules";
import { checkChatCredits, spendCredits } from "@/lib/billing/credits";

// Checked before each model step of a durable turn. A step that finds no credits
// stops the turn with a fatal error, so it is not retried.
export async function creditCheckStep({
  modelId,
  userId,
}: {
  modelId: string;
  userId: string;
}) {
  "use step";
  const gate = await checkChatCredits({ modelId, userId });
  if (!gate.ok) {
    throw new FatalError(`Chat stopped: ${gate.code}`);
  }
}

// Charged after each model step succeeds. A step that fails is not charged.
export async function creditChargeStep({
  modelId,
  userId,
}: {
  modelId: string;
  userId: string;
}) {
  "use step";
  const credits = creditCostFor(modelId);
  if (credits === null) {
    return;
  }
  await spendCredits({ credits, kind: "credit_chat", userId });
}
