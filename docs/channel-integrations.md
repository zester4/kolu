# Connecting Telegram, Slack, Discord and Email to Yed

Yed uses the Chat SDK webhook adapters. A linking code is only the final pairing step: the provider must first deliver the direct message to Yed's webhook.

WhatsApp, iMessage, and Email use the same Redis state and linking flow. Their provider setup is in [whatsapp.md](whatsapp.md), [imessage-photon.md](imessage-photon.md), and [email-channel.md](email-channel.md).

## Shared deployment configuration

Set these server-side environment variables on the same deployment that serves Yed:

- `REDIS_URL`: required by the Chat SDK state adapter for Slack, Telegram, Discord, WhatsApp, iMessage, and Email. A missing value makes the webhook return 503. Production must use Redis, not the in-memory adapter, so subscriptions and locks are shared across instances.
- `CHANNEL_TRANSCRIPTION_MODEL`: optional. Voice notes use `microsoft/mai-transcribe-2.5` unless this names another AI Gateway transcription model. Set `off` to leave voice notes unread.
- `PUBLIC_API_BASE_URL`: the public HTTPS origin of the production app, with no trailing slash. Example: `https://yed.example.com`. On Vercel, Yed can fall back to `VERCEL_PROJECT_PRODUCTION_URL`, but setting this explicitly avoids pointing a provider at the wrong deployment.

Redeploy after changing environment variables. Do not expose any of these values to the browser.

## Telegram

Set:

- `TELEGRAM_BOT_TOKEN`: token from BotFather.
- `TELEGRAM_WEBHOOK_SECRET_TOKEN`: a random secret token used to authenticate Telegram webhook deliveries.

In Yed, open **Settings → Channels** and press **Connect bot to Yed** or generate a Telegram linking code. Yed calls Telegram's `setWebhook` API for:

```text
https://YOUR_DOMAIN/api/webhooks/telegram
```

The webhook is configured with `allowed_updates: ["message", "callback_query", "message_reaction"]` and the secret token. `callback_query` delivers Approve and Decline presses. Refresh channel status; it re-registers the webhook when the URL or allowed updates are stale. Startup does the same repair.

Outbound Telegram messages are formatted as HTML by [`lib/channels/telegram-html.ts`](../lib/channels/telegram-html.ts) and sent with the Bot API. Chat SDK still receives the webhook. See [telegram-formatting.md](telegram-formatting.md). If missions run on the Railway worker, redeploy that worker with the same commit.

Then open a private chat with the bot, press **Start**, and send the generated command exactly as shown, for example `/link A1B2C3D4E5F6`. Telegram delivers `/start` and `/link` as bot commands, including the deep-link form `/start CODE`. Yed answers those commands in a private chat with the same pairing or linking reply as a plain `Hi`. In a group, slash commands from people who are not already linked stay ignored.

## Slack

Set:

- `SLACK_BOT_TOKEN`: the Bot User OAuth Token (`xoxb-...`).
- `SLACK_SIGNING_SECRET`: the app's signing secret from Slack **Basic Information**.

In the Slack app configuration:

1. Under **Event Subscriptions**, enable events and set the Request URL to `https://YOUR_DOMAIN/api/webhooks/slack`.
2. Subscribe to the bot event **`message.im`**. This is required for direct messages; subscribing only to `app_mention` or channel messages will not deliver a private DM containing a linking code.
3. Under **Interactivity & Shortcuts**, turn Interactivity on and set the Request URL to `https://YOUR_DOMAIN/api/webhooks/slack`. Button presses arrive as `block_actions` and are decided by `decideMissionApproval`.
4. Under **OAuth & Permissions**, grant the bot at least `im:history` and `chat:write`. The Chat SDK's standard manifest also includes `im:read` and `users:read`.
5. Reinstall the app to the workspace after changing scopes or event subscriptions.

Slack sends a URL-verification challenge when the Request URL is saved. The Yed route delegates that request to the Chat SDK webhook handler. After Slack marks the URL verified, open a direct message with the installed bot and send the generated command exactly as shown, for example `link A1B2C3D4E5F6`.

The Settings page can verify that the bot token works with Slack's `auth.test` API, but Slack does not expose the app's event-subscription configuration through that bot-token check. A valid token alone does **not** prove that direct messages are being delivered. Confirm `message.im` and the verified Request URL in the Slack app settings.

## Discord

Discord uses its own bot account. Yed does not use Vercel Connect for Discord; the credentials are plain environment variables. Set:

- `DISCORD_BOT_TOKEN`: the bot token from the Developer Portal **Bot** page. Discord shows it once.
- `DISCORD_PUBLIC_KEY`: the application's public key from **General Information**. Yed uses it to verify interactions signed by Discord.
- `DISCORD_APPLICATION_ID`: the application ID from **General Information**.

In the Discord Developer Portal:

1. Create an application, then open **Bot**, reset the token, and enable **Message Content Intent**. Server Members Intent is not needed.
2. In **General Information**, set **Interactions Endpoint URL** to `https://YOUR_DOMAIN/api/webhooks/discord`. Discord sends a signed PING; Yed answers it.
3. In **OAuth2 → URL Generator**, select the `bot` and `applications.commands` scopes with Send Messages, Send Messages in Threads, Create Public Threads, Read Message History, Add Reactions and Attach Files. Open the generated URL to add the bot to a server.
4. Leave **Message Content Intent** on. Without it, Gateway messages arrive with empty text and linking codes never match.

Discord sends regular messages and reactions only over a persistent Gateway connection, which a serverless function cannot hold open. On the Vercel + Railway split, Railway starts that connection when Discord env is set. One replica holds a Redis leader lock, discord.js heartbeats and resumes the session, and each event is forwarded to Vercel `https://YOUR_DOMAIN/api/webhooks/discord` with the bot token. Duplicate Discord message ids are dropped so a reconnect cannot double-reply. Interactions (PING, `/link`, Approve and Decline buttons) go straight to the same Vercel webhook and are checked with the application public key.

The QStash 280-second listener is off by default. Set `DISCORD_GATEWAY_QSTASH=1` only when there is no Railway process to hold the socket. That fallback schedule calls `/api/discord/gateway` every 4 minutes (`*/4 * * * *`) so each 280-second slice overlaps the next. The route's `maxDuration` is 300 seconds, the Vercel Hobby limit. The schedule calls `QSTASH_WORKER_BASE_URL` when the split is on, otherwise the production origin. The route accepts a QStash signature or `Authorization: Bearer CRON_SECRET`.

Requirements and checks:

- Vercel needs `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `REDIS_URL`, and `PUBLIC_API_BASE_URL`.
- Railway needs the same Discord variables and `REDIS_URL` so it can open the Gateway and forward events. `PUBLIC_API_BASE_URL` stays the Vercel origin. Railway starts with `pnpm start`, which loads `instrumentation.ts` and the persistent listener.
- Optional on both hosts: `DISCORD_MENTION_ROLE_IDS`, `DISCORD_RESPOND_TO_CHANNEL_IDS`, `DISCORD_API_URL`. Optional fallback: `DISCORD_GATEWAY_QSTASH=1` and `CRON_SECRET`.
- Settings → Channels shows the bot name when Discord accepts the token.
- Confirm Railway logs show `[discord-gateway] listener started` with `"mode":"persistent"`. On SIGTERM the process releases the Redis leader lock so another replica can take over.
- The persistent loop starts only on Railway. It stays off on Vercel, during `next build`, on the edge runtime, and in tests. A non-Vercel Node host that is not Railway can opt in with `DISCORD_GATEWAY_PERSISTENT=1`.

Then, in Yed, open **Settings → Channels**, generate a code for Discord, and send `link CODE` or `/link CODE` in a direct message with the bot. Linking happens only in a DM. In a server channel, the bot answers when it is mentioned, and only for people who are already linked. Approval cards with private details stay in the DM. Messages over 2,000 characters are sent as several Discord messages, in order, and fenced code stays intact. Files up to Discord's 20 MiB default upload limit go as attachments, including PDF, Word, Excel, PowerPoint, and HTML. HTML is attached as a `.html` file, not rendered in the message.

## Expected behavior

1. Yed Settings generates a provider-specific code that expires after 10 minutes and can only be used once.
2. The user sends the code to the bot in a private conversation. On Telegram that command is `/link CODE` or `/start CODE`. On Discord it is `link CODE` or `/link CODE`. On Email it is `/link CODE` on the first line. A first `/start` or other private slash command from an unlinked user gets the pairing instructions.
3. Yed replies with either a successful link confirmation or a specific invalid/expired/already-linked/rate-limited message.
4. The linked conversation appears under **Connected conversations** in Yed Settings.

If the bot gives no reply at all, check the function logs for `[slack-webhook]`, `[telegram-webhook]`, `[discord-webhook]`, `[discord-gateway]` and `[channels]`. If the webhook route is never reached, the problem is provider configuration or URL delivery. A private Telegram `/start` or `/link` that logs `[channels] slash command received` and then stays silent is a handler bug, not a webhook URL problem. If `[channels] inbound message` appears, delivery works and the remaining failure is in Yed's handler or database path.
