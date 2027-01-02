# Hosting map

Yed runs on two hosts. This page is the map a new developer needs: why the split exists, what runs where, how a request crosses from one host to the other, and the rules for adding work later. Deploy steps, the env matrix, and troubleshooting are in [deployment.md](deployment.md).

## Why the hosts are split

Vercel serves the product people open: the UI, live chat, and provider webhooks. Those requests should stay short. Vercel fluid compute bills for the time a function is busy, and a function that stays open for a mission cycle, an hourly sweep, or a socket is expensive and easy to cut off.

Railway is the persistent worker. It stays up between requests, so QStash can call it for missions, the watchdog, daily check, autopilot, billing, and the recipe due-check. Long-lived connections belong there too. [#517](https://github.com/zester4/yed/pull/517) adds the Discord Gateway listener on Railway for that reason: a Gateway socket cannot live inside a Vercel function.

The two hosts share one Postgres database, one Redis, and the same secrets. They do not share a workflow runtime. Vercel Workflow runs only on Vercel. Missions use Upstash Workflow on Railway.

## Hosts

| Host | Role | Env that identifies it |
| --- | --- | --- |
| Vercel | UI, live chat, provider webhooks, and every Vercel Workflow run | `VERCEL`, `VERCEL_ENV`, `VERCEL_DEPLOYMENT_ID` |
| Railway | Persistent worker for QStash HTTP work and Upstash Workflow missions | `RAILWAY_ENVIRONMENT`, `RAILWAY_PUBLIC_DOMAIN`, `RAILWAY_PROJECT_ID`, `RAILWAY_SERVICE_ID` |

`PUBLIC_API_BASE_URL` is the Vercel origin on both hosts. `QSTASH_WORKER_BASE_URL` is the Railway origin on both hosts. A missing or invalid worker URL does not fall back to the Vercel origin.

A single-host deploy sets `QSTASH_WORKER_BASE_URL` to the same public origin as `PUBLIC_API_BASE_URL`. The split is optional. The rules below still apply once the worker URL points at Railway.

## What Vercel runs

- Browser UI and `POST /api/chat`
- Provider webhooks: Slack, Telegram, Discord Interactions and forwarded Gateway events, WhatsApp, Photon, Resend email, Composio, Polar, Recall, Twilio
- Slack Interactivity, Telegram `callback_query`, and Discord Approve/Decline button presses, which arrive on those same webhook paths
- Email approval replies (`APPROVE` / `REJECT` codes) on the Resend webhook
- Vercel Workflow: `durableChatTurn`, `durableEventTurn`, `durableRecipeRun`
- `start()`, `getRun()`, and `/.well-known/workflow/`
- Primary QStash paths: `/api/agent/event`, `/api/agent/recipes`, `/api/agent/recipes-recover`

Vercel Workflow uses the Vercel World automatically when `VERCEL_DEPLOYMENT_ID` is present. Do not set `WORKFLOW_TARGET_WORLD` on Vercel.

## What Railway runs

Worker paths in [`lib/qstash/origin.ts`](../lib/qstash/origin.ts):

- `/api/workflows/missions` (Upstash Workflow)
- `/api/missions/watchdog` (missions, stale events, follow-ups, recipe recovery handoff, failed approval-card retry, approved-but-never-executed heal)
- `/api/approvals/deliver` (posts the approval card, records `deliveries`)
- `/api/agent/daily-check`, `/api/agent/autopilot`, `/api/agent/callback`
- `/api/agent/recipes-tick` (lists due recipes, then wakes Vercel `/api/agent/recipes`)
- `/api/agent/memory-maintain`, `/api/agent/followup`, `/api/agent/account-purge`
- `/api/billing/charges/retry`, `/api/voice/numbers/billing`, `/api/forge/poll`
- `/api/webhooks/recall/worker`
- Discord Gateway listener, started at boot only on Railway (`RAILWAY_ENVIRONMENT` or another `RAILWAY_*` signal). One Railway replica holds the Redis leader lock and forwards events to Vercel `/api/webhooks/discord`. The loop never starts on Vercel, during `next build`, on the edge runtime, or in tests. Optional `DISCORD_GATEWAY_QSTASH=1` turns on a QStash fallback that holds `/api/discord/gateway` for 280 seconds and is scheduled every 4 minutes, inside Vercel's 300-second function limit.

Missions use Upstash Workflow (`waitForEvent` and `sleep`), not Vercel `createHook`.

Coming in #517: the persistent Discord Gateway listener starts on Railway at boot. Discord Interactions and forwarded events still land on Vercel `/api/webhooks/discord`.

## How a request crosses hosts

```text
Provider webhook ──► Vercel PUBLIC_API_BASE_URL
                         │
                         ├─ chat / event / recipe ──► Vercel Workflow
                         │
                         └─ create approval ──► QStash ──► Railway /api/approvals/deliver
                                                              │
                                                              └─ card posted to Telegram, Slack, WhatsApp, iMessage, email, or web chat

QStash schedule ──► Railway QSTASH_WORKER_BASE_URL
                         │
                         ├─ mission, watchdog, daily check, autopilot, billing, recipes-tick
                         │
                         └─ recipes-tick or watchdog finds recipe work
                                │
                                └─ QStash ──► Vercel /api/agent/recipes
                                              or /api/agent/recipes-recover
                                              start(durableRecipeRun) stays on Vercel

Railway watchdog finds a stale event ──► Vercel /api/agent/event
                                         start(durableEventTurn) stays on Vercel
```

`QSTASH_WORKER_BASE_URL` tells both hosts where worker callbacks go. `PUBLIC_API_BASE_URL` tells Railway where to wake Vercel. QStash signs the public destination URL. On Railway, Next.js sits behind a reverse proxy, so `request.url` is a localhost URL. Worker routes verify against the public URL instead: `x-forwarded-host` plus `x-forwarded-proto` when the host is public, otherwise `QSTASH_WORKER_BASE_URL`, `RAILWAY_PUBLIC_DOMAIN`, or `PUBLIC_API_BASE_URL`.

## Workflow world guard

Railway does **not** use `@workflow/world-postgres`. Vercel Workflow stays on Vercel.

The watchdog used to call `recoverStaleRecipeRuns()`, which called `start(durableRecipeRun)`. That recovery now wakes Vercel `/api/agent/recipes-recover`, the same handoff `recipes-tick` uses for due recipes.

If `start()` or `getRun()` is invoked on Railway, [`assertDurableWorkflowWorld`](../lib/workflows/world-guard.ts) logs and throws. Railway must not fall back to the Local World (`.workflow-data`): that directory is wiped on deploy and is not shared across replicas.

Startup on a non-Vercel production host logs:

```text
[workflow] this host is not the Vercel Workflow runtime. Chat, event, and recipe starts must land on PUBLIC_API_BASE_URL. Local World is refused here.
```

That line on Railway is expected. The same line on Vercel means the process does not look like Vercel.

## Rules for new features

- Put browser UI, provider webhooks, and anything that calls Vercel Workflow `start()` or `getRun()` on Vercel.
- Put QStash schedules, Upstash Workflow missions, hourly sweeps, billing retries, and approval-card delivery on the worker. Add the path to `QSTASH_WORKER_PATHS` when QStash should call Railway.
- If Railway discovers work that must start a Vercel Workflow, publish to a primary path on `PUBLIC_API_BASE_URL`. Do not call `start()` on Railway.
- Do not add `@workflow/world-postgres` or `WORKFLOW_POSTGRES_URL` to make Railway run Vercel Workflow.
- Point provider webhooks at Vercel, never at Railway.
- Put long-lived connections, including the Discord Gateway listener from #517, on Railway. Forward the event to a Vercel webhook when the chat turn itself must run on Vercel.
- Keep both hosts on the same commit. Mission notices and approval cards are formatted by the worker.
- A new secret that signs or verifies a callback must be set on every host that signs or verifies it. Approval buttons are signed on the host that posts the card and verified on Vercel.

## Env per host

The full matrix is in [deployment.md](deployment.md#env-matrix). Both hosts need `AUTH_SECRET`, `POSTGRES_URL`, `AI_GATEWAY_API_KEY`, QStash token and signing keys, `PUBLIC_API_BASE_URL`, `QSTASH_WORKER_BASE_URL`, and `APPROVAL_CALLBACK_SECRET` (or the shared `AUTH_SECRET` fallback).

Vercel only needs the Workflow runtime that Vercel provides. Do not add `WORKFLOW_TARGET_WORLD` or `WORKFLOW_POSTGRES_URL`. Discord on Vercel: `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `REDIS_URL`. `instrumentation.ts` also runs on Vercel, but the persistent Gateway loop stays off whenever `VERCEL` is set.

Railway does not start Vercel Workflow. It still needs the same commit as Vercel so mission Telegram and email notices match. Railway starts with `pnpm start`. That loads `instrumentation.ts`. The Discord Gateway listener starts only when Discord env is set and a Railway signal such as `RAILWAY_ENVIRONMENT` is present. On SIGTERM the listener releases the Redis leader lock. Discord on Railway: `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `REDIS_URL`, and `PUBLIC_API_BASE_URL` so forwarded events reach Vercel. Optional `DISCORD_GATEWAY_PERSISTENT=1` starts the listener on a non-Vercel Node host that is not Railway. Optional `DISCORD_GATEWAY_QSTASH=1` turns on the QStash fallback listener, which holds the Gateway for 280 seconds and is scheduled every 4 minutes. Optional `CRON_SECRET` authorizes that fallback route. Optional `DISCORD_MENTION_ROLE_IDS`, `DISCORD_RESPOND_TO_CHANNEL_IDS`, and `DISCORD_API_URL` are read by the adapter on both hosts. When Email is a preferred update channel, Railway also needs `RESEND_API_KEY`, `RESEND_CHANNEL_FROM_ADDRESS`, and `REDIS_URL`. Keep `RESEND_WEBHOOK_SECRET` and `RESEND_CHANNEL_INBOUND_ADDRESS` on Vercel.

Optional: `EXTERNAL_FETCH_TIMEOUT_MS` (default 15000) bounds Telegram, Discord, Composio HTTP, and Composio tool execution.
