import { eq } from "drizzle-orm";
import { channelTurnFromSavedParts } from "@/lib/channels/saved-reply";
import { db } from "@/lib/db/queries";
import { message } from "@/lib/db/schema";
import { channelDeliveryLedgerId } from "@/lib/workflows/ledger-key";
import { withStepErrors } from "@/lib/workflows/step-errors";
import { runToolOnce } from "@/lib/workflows/tool-ledger";

export async function deliverChannelReplyStep(input: {
  assistantMessageId: string;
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
    const turn = channelTurnFromSavedParts(saved.parts, input.userId);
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
