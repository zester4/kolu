import { eq } from "drizzle-orm";
import { channelTurnFromSavedParts } from "@/lib/channels/saved-reply";
import { db } from "@/lib/db/queries";
import { message } from "@/lib/db/schema";
import { channelDeliveryLedgerId } from "@/lib/workflows/ledger-key";
import { withStepErrors } from "@/lib/workflows/step-errors";
import { runToolOnce } from "@/lib/workflows/tool-ledger";

export async function deliverChannelReplyStep(input: {
  assistantMessageId: string;
  chatId?: string;
  group?: boolean;
  provider?: string;
  threadId: string;
  userId: string;
}): Promise<void> {
  "use step";

  await withStepErrors("deliverChannelReply", async () => {
    const [saved] = await db
      .select()
      .from(message)
      .where(eq(message.id, input.assistantMessageId))
      .limit(1);
    if (!saved) {
      throw new Error("Durable channel turn saved no reply.");
    }
    const { deliveryWherePosted, approvalDestinations } = await import(
      "@/lib/approvals/destinations"
    );
    const { originFromChatContext } = await import("@/lib/approvals/origin");
    const { getPreferredChannelForUser } = await import("@/lib/channels/bot");
    const preferred = await getPreferredChannelForUser(input.userId);
    const where = deliveryWherePosted(
      approvalDestinations({
        origin: originFromChatContext({
          channel: true,
          chatId: input.chatId ?? "",
          group: input.group,
          provider: input.provider,
          threadId: input.threadId,
        }),
        preferred: preferred?.threadId
          ? { provider: preferred.provider, threadId: preferred.threadId }
          : null,
      })
    );
    const turn = channelTurnFromSavedParts(saved.parts, input.userId, where);
    await runToolOnce(
      "channelDeliverReply",
      async () => {
        const { deliverSavedChannelTurn } = await import(
          "@/lib/channels/deliver-saved-turn"
        );
        await deliverSavedChannelTurn({
          files: turn.files,
          reply: turn.reply,
          threadId: input.threadId,
        });
        return { delivered: true };
      },
      channelDeliveryLedgerId(input.assistantMessageId)
    );
  });
}
