import "server-only";

import { discordApiFetch } from "@/lib/channels/discord-http";
import { discordConfigured } from "@/lib/channels/providers";

// Registers /link CODE so Discord slash commands follow the same one-time code
// flow as a plain "link CODE" direct message.
export async function registerDiscordLinkCommand(): Promise<void> {
  if (!discordConfigured()) {
    return;
  }
  const applicationId = process.env.DISCORD_APPLICATION_ID;
  if (!applicationId) {
    return;
  }
  const response = await discordApiFetch(
    `/applications/${applicationId}/commands`,
    {
      body: JSON.stringify([
        {
          description: "Link this Discord account to Yed",
          name: "link",
          options: [
            {
              description: "One-time code from Yed Settings → Channels",
              name: "code",
              required: true,
              type: 3,
            },
          ],
          type: 1,
        },
      ]),
      method: "PUT",
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    console.error("[discord-gateway] could not register /link", {
      error: errorText.slice(0, 200),
      status: response.status,
    });
  }
}
