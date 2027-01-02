# Email channel

Yed can be reached by email. A person links their address once, then emails the bot and gets replies in the same thread. The channel is built the same way as Telegram and Slack, on the Resend chat adapter (`@resend/chat-sdk-adapter`). It does not use Vercel Connect.

## Where to start

- `lib/channels/providers.ts`: the provider list (`email`), the thread prefix (`resend:` → `email`), and `emailConfigured()`.
- `lib/channels/email-config.ts`: reads the sender address.
- `lib/channels/bot.ts`: `createEmailAdapter()` and the `resend` adapter entry, added only when configured.
- `app/api/webhooks/resend/route.ts`: the inbound webhook, mirroring `app/api/webhooks/telegram/route.ts`.
- `lib/channels/status.ts`: `getEmailStatus()`, shown on the Settings page.
- `components/chat/channels-settings.tsx`: the Email entry (the `/link` command and instructions).
- `lib/auth/public-webhook-routes.ts`: `/api/webhooks/resend` is public, because Resend signs each request.

## What was built

- A fifth linkable channel, `email`. The database column is a 16-character varchar, so no migration was needed.
- A webhook at `/api/webhooks/resend`. Resend signs each inbound email (Svix). The adapter checks the signature, then passes the message to the shared channel handler.
- Linking uses the same one-time code as the other channels. The person emails the bot the command, for example `/link ABC123DEF456`, on the first line of the message.
- Replies go out through Resend from `RESEND_CHANNEL_FROM_ADDRESS`. Email has no edits, reactions or typing indicators, so the adapter's unsupported operations are not used.

## How it works

1. Settings shows the bot address and a link code.
2. The person emails the address with `/link CODE`.
3. Resend posts the message to `/api/webhooks/resend`. The adapter verifies the signature and builds a thread with the `resend:` prefix.
4. The shared handler reads the command, consumes the code, and links the sender's address to the Yed account.
5. Later emails in that thread are handled like any other channel message, and replies are sent back by email.

Channel identity: the thread ID includes the bot address, which is the channel. The sender's address is the user identity.

## Setup

1. Verify a sending domain in Resend, and create an API key (`RESEND_API_KEY`, already used for app email).
2. Set `RESEND_CHANNEL_FROM_ADDRESS` to an address on that domain.
3. In Resend, add an inbound-email webhook pointing at `https://<your-domain>/api/webhooks/resend`, with the `email.received` event. Copy its signing secret into `RESEND_WEBHOOK_SECRET`.
4. Deploy. The Settings page shows Email as ready when all three are set and `REDIS_URL` is present.

## Settings and environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | yes | Sends replies. Already used for app email. |
| `RESEND_WEBHOOK_SECRET` | yes | Verifies inbound webhooks. |
| `RESEND_CHANNEL_FROM_ADDRESS` | yes | Sender for channel replies. Bare or `Name <address>`. |
| `CHANNEL_BOT_NAME` | no | Display name when the sender has none. |

## Not included

- The adapter does not send attachments, and it does not send outgoing files. Inbound attachments are on `message.raw.attachments` and are not yet passed to the agent.
- No `openDM` proactive sends are wired to missions or notices. Owner notices still go through the existing channels.

## Checks

- `pnpm test:channels` covers the provider list, the configured check, the thread mapping, and the sender parser.
- Typecheck and lint pass.

## Not verified

- A real inbound email through Resend to the deployed webhook.
- The `/link` round trip from a real mailbox.
- Reply formatting in real mail clients.

## Root causes

None. This is a new channel, not a fix.
