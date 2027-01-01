import "server-only";

import { noticeParts } from "@/lib/owner/notice-rules";

// Posts a short update to the owner's preferred linked channel (Slack, Telegram,
// iMessage or WhatsApp). Returns whether the update reached the channel. A failed
// post never fails the run that produced it.
export async function postToOwnerChannel({
  scope,
  text,
  userId,
}: {
  scope: string;
  text: string;
  userId: string;
}): Promise<boolean> {
  try {
    const { getPreferredChannelForUser, postChannelUpdate } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(userId);
    if (!preferred?.threadId) {
      return false;
    }
    // A long notice (such as a full draft) goes as several messages, in order, so
    // nothing is cut. Only a failure on the first message means it did not reach the channel.
    const [first, ...rest] = noticeParts(text);
    await postChannelUpdate({ text: first, threadId: preferred.threadId });
    for (const part of rest) {
      try {
        // Parts must reach the owner in order, so each waits for the one before it.
        // biome-ignore lint/performance/noAwaitInLoops: ordered delivery, one part at a time
        await postChannelUpdate({ text: part, threadId: preferred.threadId });
      } catch (error) {
        console.error(`[${scope}] Unable to post part of the owner update`, {
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
        break;
      }
    }
    return true;
  } catch (error) {
    console.error(`[${scope}] Unable to post the owner update`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}
