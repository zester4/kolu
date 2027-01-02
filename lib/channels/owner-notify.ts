import "server-only";

import { noticeParts } from "@/lib/owner/notice-rules";

const PART_RETRIES = 2;

export async function postNoticeParts({
  parts,
  post,
}: {
  parts: string[];
  post: (text: string) => Promise<void>;
}): Promise<boolean> {
  for (const part of parts) {
    let sent = false;
    for (let attempt = 0; attempt <= PART_RETRIES; attempt += 1) {
      try {
        // Parts must reach the owner in order, so each waits for the one before it.
        // A failed part is retried without sending earlier parts again.
        // biome-ignore lint/performance/noAwaitInLoops: ordered delivery, one part at a time
        await post(part);
        sent = true;
        break;
      } catch (error) {
        if (attempt === PART_RETRIES) {
          console.error(
            "[owner-notify] Unable to post part of the owner update",
            {
              errorName: error instanceof Error ? error.name : "UnknownError",
            }
          );
        }
      }
    }
    if (!sent) {
      return false;
    }
  }
  return parts.length > 0;
}

// Posts a short update to the owner's preferred linked channel (Slack, Telegram,
// Discord, iMessage, WhatsApp or Email). Returns whether the update reached the channel. A failed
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
    const parts = noticeParts(text);
    const { threadId } = preferred;
    const ok = await postNoticeParts({
      parts,
      post: (part) => postChannelUpdate({ text: part, threadId }),
    });
    if (!ok) {
      console.error(`[${scope}] Unable to post the owner update`);
    }
    return ok;
  } catch (error) {
    console.error(`[${scope}] Unable to post the owner update`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}
