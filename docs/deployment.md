# Deployment

This page is the deploy guide for a new developer. The host split itself is explained in [hosting.md](hosting.md). Read that first if you have not seen why Vercel and Railway are separate.

## Why there are two hosts

Vercel fluid compute is a good fit for the UI, live chat, and short webhook handlers. It is a poor fit for work that stays busy: mission cycles, hourly sweeps, billing retries, and a socket that must stay open. Those jobs run on Railway, a persistent worker that QStash can call after the original request has ended.

Vercel keeps Vercel Workflow (`durableChatTurn`, `durableEventTurn`, `durableRecipeRun`). Railway keeps Upstash Workflow missions and the QStash worker paths, including `/api/approvals/deliver`. Coming in [#517](https://github.com/zester4/yed/pull/517), Railway also holds the persistent Discord Gateway listener. Discord Interactions still arrive on Vercel.

## Build

```bash
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` applies migrations, then runs `next build`. CI uses Node 22 and pnpm 12.17.0. Production and Vercel builds fail if `POSTGRES_URL` is missing, so migrations cannot be skipped silently.

Cache Components is on in `next.config.ts`. Route files must not export `runtime`, `dynamic`, `revalidate`, `fetchCache`, or `dynamicParams`. `maxDuration` is allowed up to 300 seconds, the Vercel Hobby limit. CI runs `pnpm test:next` to scan `app/` for those exports and for any `maxDuration` over 300, and to check `vercel.json` for the same cap, then `pnpm exec next build` with dummy env and no extra migration step.

`vercel.json` sets the framework to Next.js. `next.config.ts` wraps the app with BotID and Vercel Workflow. Enable BotID Deep Analysis in the Vercel Firewall rules if the plan includes it. See [bot-protection.md](bot-protection.md).

Railway uses the same build and starts with `pnpm start`. Railway sets `PORT`.

## What runs where

| Work | Host | Why |
| --- | --- | --- |
| UI, `POST /api/chat`, provider webhooks | Vercel | Short requests, public origin |
| Vercel Workflow chat, event, and recipe runs | Vercel | `start()` and `getRun()` need the Vercel World |
| QStash worker paths, including `/api/approvals/deliver` | Railway | Persistent worker, signed callbacks |
| Upstash Workflow missions | Railway | `waitForEvent` and `sleep` |
| Watchdog, daily check, autopilot, billing retry, recipes-tick | Railway | Hourly or scheduled work |
| Recipe and event workflow starts discovered on Railway | Vercel, woken by Railway | `start()` must not run on Railway |
| Discord Gateway listener (#517) | Railway | Long-lived connection |

## How requests flow

1. A person or provider hits `PUBLIC_API_BASE_URL` on Vercel.
2. If the turn creates an approval, Vercel publishes a QStash job to `QSTASH_WORKER_BASE_URL` + `/api/approvals/deliver`. Railway posts the card and records `deliveries`. If QStash is not configured, the creating host delivers the card directly.
3. QStash schedules call Railway for missions, the watchdog, daily check, autopilot, billing, and `recipes-tick`.
4. `recipes-tick` lists due recipes. Only when something is due does it publish to Vercel `/api/agent/recipes`. `start(durableRecipeRun)` stays on Vercel.
5. The Railway watchdog re-queues stale events to Vercel `/api/agent/event` and wakes Vercel `/api/agent/recipes-recover` for stale recipe runs. It does not call `start()` itself.
6. The same watchdog retries failed approval cards and heals approvals that were marked approved but never executed. Boot runs that heal once as well.

## Rules for adding a feature

- Webhooks and Vercel Workflow starts go on Vercel. Add a primary path to `QSTASH_PRIMARY_PATHS` when Railway must wake that start.
- Long-running or scheduled work goes on Railway. Add the path to `QSTASH_WORKER_PATHS`.
- Never start a Vercel Workflow run on Railway. Hand off to `PUBLIC_API_BASE_URL`.
- Do not add `@workflow/world-postgres` or point `WORKFLOW_TARGET_WORLD` at Postgres so Railway can host Vercel Workflow.
- Do not point Slack, Telegram, Discord, WhatsApp, Photon, Resend email, Composio, Polar, Recall, or Twilio webhooks at Railway. Discord Interactions stay on Vercel; Railway only holds the Gateway socket.
- Put a long-lived connection on Railway, then forward events to Vercel if the turn needs Vercel Workflow.
- Deploy the same commit to both hosts.

## Env matrix

Set the same value on both hosts when the row says both. A secret that only one host reads can stay off the other, but sharing the production set is safer than letting the two drift.

| Variable | Vercel | Railway | Notes |
| --- | --- | --- | --- |
| `AUTH_SECRET` | yes | yes | Sessions. Also the fallback HMAC key for approval buttons. |
| `APPROVAL_CALLBACK_SECRET` | yes | yes | Signs approval buttons. Railway posts the card; Vercel verifies the press. Falls back to `AUTH_SECRET`. |
| `POSTGRES_URL` | yes | yes | Required at build time so migrations run. |
| `AI_GATEWAY_API_KEY` | yes | yes | Chat, missions, decisions. Vercel may use OIDC instead. |
| `PUBLIC_API_BASE_URL` | yes | yes | Vercel production origin, including on Railway. |
| `APP_URL` | yes | no | Links in email. |
| `QSTASH_TOKEN` | yes | yes | Publishes jobs, including `/api/approvals/deliver`. |
| `QSTASH_CURRENT_SIGNING_KEY` | yes | yes | Verifies QStash callbacks. |
| `QSTASH_NEXT_SIGNING_KEY` | yes | yes | Second signing key during rotation. |
| `QSTASH_WORKER_BASE_URL` | yes | yes | Railway public HTTPS origin, no trailing slash. Single-host deploys set it to the Vercel origin. |
| `REDIS_URL` | yes | yes | Channels, locks, rate limits. |
| `BLOB_READ_WRITE_TOKEN` | yes | yes | Files the worker may send. |
| Channel tokens and webhook secrets | yes | yes | Vercel receives webhooks. Railway sends notices and approval cards. |
| `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID` | yes | yes | Vercel verifies Interactions. Railway holds the Gateway and forwards events. |
| `WHATSAPP_UPDATE_TEMPLATE` | if WhatsApp | if WhatsApp | Approval card outside the 24-hour window. |
| `COMPOSIO_API_KEY` | yes | yes | Apps tools on chat and missions. |
| `RESEND_API_KEY` | yes | yes, when Email is a channel | Auth mail and inbound downloads on Vercel. Railway sends mission, reminder, and approval email. |
| `RESEND_CHANNEL_FROM_ADDRESS` | if Email | if Email | Channel sender. Railway needs it for proactive email and approval cards. |
| `RESEND_CHANNEL_FROM_NAME` | optional | optional | Falls back to `CHANNEL_BOT_NAME`. |
| `RESEND_CHANNEL_INBOUND_ADDRESS` | if Email | no | Shown on Settings. Defaults to the from-address. |
| `RESEND_WEBHOOK_SECRET` | if Email | no | Verifies `/api/webhooks/resend` on Vercel. |
| `EMAIL_FROM` | yes | no | Auth and contact-form sender. |
| Recall, Twilio, Polar, computer, Forge, Reach | yes | if that worker path uses it | Webhook secrets stay required on Vercel. |
| `ACCOUNT_PURGE_ENABLED` | no | yes | Daily purge runs from the worker tick. Dry run until `true`. |
| `WORKFLOW_TARGET_WORLD` | do not set | do not set | Vercel provides the Workflow world. |
| `WORKFLOW_POSTGRES_URL` | do not set | do not set | Railway must not host Vercel Workflow. |
| `EXTERNAL_FETCH_TIMEOUT_MS` | optional | optional | Default 15000. |

There is no separate env var for approval delivery. The job uses `QSTASH_TOKEN` and `QSTASH_WORKER_BASE_URL`. The full commented list is [`.env.example`](../.env.example).

`ACCOUNT_PURGE_ENABLED=true` only after you want the daily closed-account purge to delete data. Until then the `30 3 * * *` job is a dry run. See [payment/polar.md](payment/polar.md).

Decisions use the same gateway key as chat. They are on by default.

## Deploy order

Deploy Railway first when a migration or a worker route changed, then Vercel. Both hosts must run the same commit before QStash schedules are trusted.

1. Confirm `POSTGRES_URL` is set on the host you are about to build. `pnpm build` applies migrations.
2. Deploy Railway. Build with `pnpm build`, start with `pnpm start`, Node 22, pnpm 12.17.0.
3. Deploy Vercel from `main`. Other branches do not get a Vercel preview from this project.
4. Set `PUBLIC_API_BASE_URL` on both hosts to the Vercel production origin.
5. Set `QSTASH_WORKER_BASE_URL` on both hosts to the Railway public HTTPS origin, with no trailing slash.
6. Set `APPROVAL_CALLBACK_SECRET` to the same value on both hosts, or leave both unset so both fall back to the same `AUTH_SECRET`.
7. Redeploy both after those env changes. Startup registers daily check, autopilot, watchdog, number billing, and the billing-charge retry sweep against `QSTASH_WORKER_BASE_URL`. The retry sweep runs at minute 0 (`0 * * * *`), with the other hourly ticks.
8. Check the logs and the checklist below.

A single-host deploy sets `QSTASH_WORKER_BASE_URL` to the same public origin as `PUBLIC_API_BASE_URL`. If the worker URL is missing or invalid on Vercel or Railway, startup logs a warning and does **not** point worker schedules at the Vercel production origin. Preview deploys (`VERCEL_ENV` other than `production`) do not register or rewrite QStash schedules. Railway `pnpm start` loads `instrumentation.ts`. When Discord env is set, that boot path starts the persistent Gateway listener and releases its Redis leader lock on SIGTERM.

## Checklist

Both hosts:

- [ ] Same git commit
- [ ] `POSTGRES_URL`, `AUTH_SECRET`, `AI_GATEWAY_API_KEY`
- [ ] `PUBLIC_API_BASE_URL` is the Vercel HTTPS origin
- [ ] `QSTASH_WORKER_BASE_URL` is the Railway HTTPS origin, or the Vercel origin on a single-host deploy
- [ ] `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`
- [ ] `APPROVAL_CALLBACK_SECRET` matches on both hosts, or both fall back to the same `AUTH_SECRET`
- [ ] `GET /ping` returns `pong`

Vercel:

- [ ] Provider webhooks point at `PUBLIC_API_BASE_URL`, not Railway
- [ ] Resend email webhook is `https://YOUR_DOMAIN/api/webhooks/resend`, with `RESEND_WEBHOOK_SECRET` on Vercel
- [ ] Slack Interactivity Request URL is `https://YOUR_DOMAIN/api/webhooks/slack`
- [ ] Telegram webhook includes `callback_query` and `message_reaction` (startup and channel status repair this)
- [ ] `WORKFLOW_TARGET_WORLD` and `WORKFLOW_POSTGRES_URL` are unset

Railway:

- [ ] `pnpm start` is the start command
- [ ] Channel tokens are present if the worker sends notices or approval cards
- [ ] If Email is a preferred update channel: `RESEND_API_KEY`, `RESEND_CHANNEL_FROM_ADDRESS`, and `REDIS_URL`. `RESEND_WEBHOOK_SECRET` stays on Vercel. See [email-channel.md](email-channel.md).
- [ ] Logs show `[qstash] target hosts` with the current Vercel and Railway origins
- [ ] Logs do not show `kolu-sandy.vercel.app`

## Schedules

Startup creates the QStash schedules automatically when `PUBLIC_API_BASE_URL` or `QSTASH_WORKER_BASE_URL` and `QSTASH_TOKEN` are set. If `QSTASH_WORKER_BASE_URL` is set, daily-check, watchdog, and memory-maintain callbacks register against that worker origin.

The scripts below are an optional manual fallback:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-daily-check.ts
pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts
pnpm exec tsx --conditions=react-server scripts/schedule-memory-maintain.ts
```

These scripts are idempotent: they report the existing schedule id if it is already there. Startup uses the same reconcile path. Each tick is stored under a stable QStash schedule id derived from its path, and any extra schedule for that path is deleted. Memory maintain uses cron `0 * * * *`; reconcile replaces a leftover `15 * * * *` schedule for that path. After this change deploys, the next production boot (or a re-run of the scripts above) replaces leftover random-id schedules. If two copies of the same tick are still listed in the QStash console, delete the extras and leave one schedule per path.

## Webhooks

Point each provider at the Vercel production origin:

| Provider | Path |
| --- | --- |
| Slack | `/api/webhooks/slack` (events and Interactivity) |
| Telegram | `/api/webhooks/telegram` |
| Discord | `/api/webhooks/discord` (Interactions endpoint) |
| WhatsApp | `/api/webhooks/whatsapp` |
| Photon | `/api/webhooks/photon` |
| Resend (email channel) | `/api/webhooks/resend` |
| Composio | `/api/webhooks/composio` |
| Recall | `/api/webhooks/recall` |
| Polar | `/api/webhooks/polar` |

Operator steps: [channel-integrations.md](channel-integrations.md), [whatsapp.md](whatsapp.md), [imessage-photon.md](imessage-photon.md), [email-channel.md](email-channel.md), [meetings-recall-setup.md](meetings-recall-setup.md), [payment/polar.md](payment/polar.md), [voice-calls.md](voice-calls.md).

## Troubleshooting

| Log line | What it means | What to do |
| --- | --- | --- |
| `[qstash] target hosts` | Startup printed the primary and worker origins | Confirm primary is the current Vercel host and worker is the current Railway host |
| `[qstash] PUBLIC_API_BASE_URL is missing or is not a public https origin` | Event and recipe starts have nowhere safe to land | Set `PUBLIC_API_BASE_URL` to the Vercel HTTPS origin on both hosts |
| `[qstash] QSTASH_WORKER_BASE_URL is missing` | Worker schedules were not pointed at Vercel, on purpose | Set the Railway origin on both hosts |
| `[qstash] QSTASH_WORKER_BASE_URL is set but is not a public https origin` | The value is localhost, http, or not a URL | Use the public `https://` Railway origin, no path |
| `[qstash] refusing silent use of blocked host` | A QStash origin is still `kolu-sandy.vercel.app` | That Vercel account is blocked. Point `PUBLIC_API_BASE_URL` and `QSTASH_WORKER_BASE_URL` at the current hosts. A GitHub check named `Vercel – kolu` fails for the same blocked account and is not an app failure |
| `[qstash] skipping schedule registration because this is not a production deployment` | Preview or non-production Vercel | Expected. Production `VERCEL_ENV` registers schedules |
| `[workflow] this host is not the Vercel Workflow runtime` | This process will refuse `start()` and `getRun()` | Expected on Railway. On Vercel, the deployment is not identifying itself as Vercel |
| `[workflow] refusing to … on this host` | Something on Railway called `start()` or `getRun()` | Hand the work to Vercel `/api/agent/event`, `/api/agent/recipes`, or `/api/agent/recipes-recover` |
| QStash 401 on Railway | Signature check used the localhost URL | Keep `QSTASH_WORKER_BASE_URL` equal to the public Railway origin QStash publishes to |
| Approval card never arrives | Delivery job did not run, or channel tokens are missing on the worker | Check QStash for `/api/approvals/deliver`, then the hourly watchdog retry |

Health check: `GET /ping` returns `pong`.

## Preview notes

`vercel.json` deploys `main` only. Other branches do not get a Vercel preview from this project. Preview deploys, when they exist, do not register or rewrite QStash schedules. Polar sandbox webhooks cannot reach a preview that has Vercel Deployment Protection enabled. QStash and Composio need a public HTTPS URL.

## Health

`GET /ping` returns `pong`.
