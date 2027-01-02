import "server-only";

import type { ModelMessage } from "ai";
import { eq } from "drizzle-orm";
import { start } from "workflow/api";
import { ownerTimeZone } from "@/lib/ai/agent-context";
import type { ChatToolContext } from "@/lib/ai/chat-tools";
import { unattendedModelId } from "@/lib/ai/models";
import { preloadedSkillSlugFromInstructions } from "@/lib/ai/preloaded-skill";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { getUserTimeZone } from "@/lib/business/store";
import { channelTurnFromSavedParts } from "@/lib/channels/saved-reply";
import { db } from "@/lib/db/queries";
import { message } from "@/lib/db/schema";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import { rememberSkill } from "@/lib/skills/loaded-store";
import { durableChatTurn } from "@/lib/workflows/chat-turn";
import { durableChatMaxSteps } from "@/lib/workflows/durable-flag";
import { resolveToolManifestStep } from "@/lib/workflows/tool-steps";
import { assertDurableWorkflowWorld } from "@/lib/workflows/world-guard";

// Approval-pause copy lives with the saved-reply reader.
export {
  CHANNEL_APPROVAL_REPLY,
  NO_UPDATE_REPLY,
} from "@/lib/channels/saved-reply";

export type DeliverableFile = Pick<
  StoredAgentFile,
  "mediaType" | "name" | "pathname"
>;

export type ChannelTurnInput = {
  assistantMessageId: string;
  chatId: string;
  group?: boolean;
  instructions: string;
  messages: ModelMessage[];
  provider?: string;
  threadId: string;
  turnId?: string;
  userId: string;
};

export type ChannelTurn = {
  deliveredByWorkflow: boolean;
  files: DeliverableFile[];
  reply: string;
};

// A channel turn on the durable workflow, the same one the web chat uses
// (the production default). The run saves its own reply and delivers it from
// a final step, so a turn longer than the webhook wait still reaches the owner.
export async function runDurableChannelTurn(
  input: ChannelTurnInput
): Promise<ChannelTurn> {
  if (!(await entitledPlanFor(input.userId))) {
    throw new Error("Choose a plan to use the agent.");
  }
  assertDurableWorkflowWorld("start a channel turn");
  const preloadedSkillSlug = preloadedSkillSlugFromInstructions(
    input.instructions
  );
  if (preloadedSkillSlug) {
    await rememberSkill(input.userId, input.chatId, preloadedSkillSlug);
  }
  const context: ChatToolContext = {
    channel: true,
    channelThreadId: input.threadId,
    chatId: input.chatId,
    group: input.group,
    includeChusky: false,
    modelId: unattendedModelId(),
    preloadedSkillSlug,
    provider: input.provider,
    providerOptions: {},
    supportsTools: true,
    threadId: input.threadId,
    timeZone: ownerTimeZone(await getUserTimeZone(input.userId)),
    userId: input.userId,
    userType: "regular",
  };
  const manifest = await resolveToolManifestStep(context);
  const run = await start(durableChatTurn, [
    {
      assistantMessageId: input.assistantMessageId,
      context,
      instructions: input.instructions,
      manifest,
      maxSteps: durableChatMaxSteps(),
      messages: input.messages,
      modelName: unattendedModelId(),
      turnId: input.turnId,
    },
  ]);
  run.readable.pipeTo(new WritableStream()).catch(() => undefined);
  await run.returnValue;

  const [saved] = await db
    .select()
    .from(message)
    .where(eq(message.id, input.assistantMessageId))
    .limit(1);
  if (!saved) {
    throw new Error("Durable channel turn saved no reply.");
  }
  const turn = channelTurnFromSavedParts(saved.parts, input.userId);
  return { deliveredByWorkflow: true, ...turn };
}
