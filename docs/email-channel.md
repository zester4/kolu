# Email channel

Yed can be reached by email. A person links their address once, then emails the bot and gets replies in the same thread. The channel is built the same way as Telegram and Slack, on the Resend chat adapter (`@resend/chat-sdk-adapter`). It does not use Vercel Connect.

## Where to start

- `lib/channels/providers.ts`: the provider list (`email`), the thread prefix (`resend:` → `email`), and `emailConfigured()`.
- `lib/channels/email-config.ts`: reads the sender address.
- `lib/channels/email-inbound.ts`: link commands, quoted-history stripping, loop guards, and SPF/DKIM/DMARC verdicts.
- `lib/channels/bot.ts`: `createEmailAdapter()` and the `resend` adapter entry, added only when configured.
- `app/api/webhooks/resend/route.ts`: the inbound webhook. It checks the Svix signature on the raw body, ignores events other than `email.received`, and remembers the Svix id and Resend email id so a retry does not reply twice.
- `lib/channels/status.ts`: `getEmailStatus()`, shown on the Settings page.
- `components/chat/channels-settings.tsx`: the Email entry (the `/link` command and instructions).
- `lib/auth/public-webhook-routes.ts`: `/api/webhooks/resend` is public, because Resend signs each request.

## What was built

- A fifth linkable channel, `email`. The database column is a 16-character varchar, so no migration was needed.
- A webhook at `/api/webhooks/resend`. Cache Components requires the default Node.js runtime, so the route does not export `runtime`. It keeps `maxDuration = 300`. Resend signs each inbound email (Svix). The route checks the signature, then the adapter passes the message to the shared channel handler. The agent turn uses the same durable path as the other channels, including the 45-second delivery wait.
- Linking uses the same one-time code as the other channels. The person emails `/link CODE`. The parser accepts a signature, a quoted reply, an HTML-only body, and a code in the subject. The sender address is matched case-insensitively.
- Replies from an address that is not linked get a short instruction to link. They do not reach the agent.
- Follow-ups stay on the same Chat SDK thread through `In-Reply-To` and `References`. The first message is subscribed. Quoted history is stripped before the agent sees the text.
- Mail from the channel from-address, auto-replies (`Auto-Submitted`, `X-Autoreply`), `Precedence: bulk` or `list`, bounces, and no-reply senders is ignored. Each sender is rate-limited.
- When Resend includes SPF, DKIM, and DMARC results on the received email, a DMARC fail (or SPF and DKIM both fail) is ignored. If those results are missing, the webhook signature still proves Resend accepted the message, but a forged `From` is possible. Treat that as a residual risk.
- Replies go out through Resend from `RESEND_CHANNEL_FROM_ADDRESS` as HTML. Email has no edits, reactions or typing indicators, so those adapter operations are not used.
- Agent files, including PDF, DOCX, XLSX, PPTX, and HTML, are sent with the Resend SDK as attachments on the same thread, with `In-Reply-To` and `References`. HTML is attached as a download, not rendered as the email body. The chat adapter itself cannot attach files. Durable turns deliver from the workflow step, which looks up the last inbound Message-ID stored for that thread.
- Inbound attachments are listed on `message.raw.attachments`, downloaded through Resend's receiving attachments API, and stored through the existing channel attachment pipeline. When Resend reports `application/octet-stream`, the filename decides the type, so `.pptx`, `.html`, and `.xlsx` stay documents.
- Approvals have no buttons in email. The origin-aware dispatcher posts the card to the email thread when the request came from email, or when Email is the preferred update channel. The card includes a link to Missions and the reply codes `APPROVE XXXXXXXX` / `REJECT XXXXXXXX`. Those replies are parsed before the agent runs and decided by `decideMissionApproval`. After a decision, the same thread gets a short result email.
- Proactive updates use the stored thread, and `openDM` if that post fails, so Email can be the preferred update channel for missions, reminders, follow-ups, and the daily check.

## How it works

1. Settings shows the bot address and a link code.
2. The person emails the address with `/link CODE`.
3. Resend posts the message to `/api/webhooks/resend`. The route verifies the signature and the adapter builds a thread with the `resend:` prefix.
4. The shared handler reads the command, consumes the code, and links the sender's address to the Yed account.
5. Later emails in that thread are handled like any other channel message, and replies are sent back by email.

Channel identity: the thread ID includes the sender address. The sender's address is the user identity.

## Setup

Do these steps in the Resend dashboard and on the host that serves Yed. Vercel Connect is not used.

1. Verify a sending domain in Resend (Domains → Add domain, then the DNS records Resend shows). Create an API key (`RESEND_API_KEY`, already used for app email).
2. Enable receiving on that domain, or use the account's `<id>.resend.app` receiving address. For a custom domain, add the MX record Resend shows so mail to the channel address reaches Resend.
3. Set `RESEND_CHANNEL_FROM_ADDRESS` to an address on the verified domain. Optionally set `RESEND_CHANNEL_FROM_NAME`. If people email a different receiving address, set `RESEND_CHANNEL_INBOUND_ADDRESS`.
4. In Resend, create a webhook for the `email.received` event only, pointing at `https://<vercel-origin>/api/webhooks/resend`. Copy its signing secret into `RESEND_WEBHOOK_SECRET`.
5. Set the Vercel variables listed below. Redeploy.
6. If QStash worker sends run on Railway, set the Railway variables listed below, and redeploy the worker with the same commit. The webhook itself stays on the Vercel origin (`PUBLIC_API_BASE_URL`). Do not set `RESEND_WEBHOOK_SECRET` on Railway unless that host also receives the webhook.

The Settings page shows Email as ready when the key, the webhook secret, and a valid from-address are set and `REDIS_URL` is present. Status also shows the domain, that the webhook secret is set, and the last inbound time.

## Settings and environment

| Variable | Required | Host | Purpose |
| --- | --- | --- | --- |
| `RESEND_API_KEY` | yes | both | Sends replies and worker-side proactive email. Already used for app email. |
| `RESEND_WEBHOOK_SECRET` | yes | Vercel | Verifies inbound webhooks. |
| `RESEND_CHANNEL_FROM_ADDRESS` | yes | both | Sender for channel replies. Bare or `Name <address>`. |
| `RESEND_CHANNEL_FROM_NAME` | no | both | From display name when the address has none. |
| `RESEND_CHANNEL_INBOUND_ADDRESS` | no | Vercel | Address people email, if it differs from the From address. |
| `CHANNEL_BOT_NAME` | no | both | Display name when neither from-name nor the address has one. |
| `EMAIL_FROM` | for auth mail | Vercel | Confirmation, reset, invite, and contact-form sender. |
| `LEGAL_CONTACT_EMAIL` | no | Vercel | Public contact-form inbox. |
| `REDIS_URL` | yes | both | Chat SDK state. Vercel also uses it for webhook idempotency and last inbound. |
| `PUBLIC_API_BASE_URL` | yes | both | Vercel origin. Resend webhooks stay here, not on Railway. |

`FROM_ADDRESS` is only used by the adapter's example apps. Yed does not read it.

## Checks

- `pnpm test:channels` covers the provider list, the configured check, the thread mapping, the sender parser, webhook signatures, linking, loop guards, quoted history, and approval reply codes.
- `pnpm test:next` fails if any `app/` page, layout, or route exports a Cache Components-incompatible segment config (`runtime`, `dynamic`, `revalidate`, `fetchCache`, `dynamicParams`), or if any `app/` `maxDuration` or `vercel.json` function `maxDuration` is over 300.
- Typecheck and lint pass.

## Not verified

- A real inbound email through Resend to the deployed webhook.
- The `/link` round trip from a real mailbox.
- Reply formatting in real mail clients.

## Root causes

CI `validate` failed at `.github/workflows/ci.yml` (`pnpm audit --audit-level=high`) because `@resend/chat-sdk-adapter` pulled `@react-email/render` → `html-to-text` → `htmlparser2` → `domutils@3.2.2`, which has two high advisories (`GHSA-42h4-gpjh-8xhf`, `GHSA-67qx-9g9r-35qr`). The override `domutils: ">=4.1.0"` in `pnpm-workspace.yaml` is the fix.

The Vercel production build then failed because `app/api/webhooks/resend/route.ts` exported `runtime = "nodejs"`. Cache Components rejects that export even when the value is the default Node.js runtime. Main already dropped that export. CI now scans `app/` for the same class of export (`pnpm test:next`) and runs `next build` without a second migration step, so a later route cannot reintroduce the failure.
