# Hosting map

Yed runs on two hosts. This page is the map of which host serves which work.

## Hosts

| Host | Role | Env that identifies it |
| --- | --- | --- |
| Vercel | UI, live chat, provider webhooks, and every Vercel Workflow run | `VERCEL`, `VERCEL_DEPLOYMENT_ID` |
| Railway | Heavy QStash HTTP work and Upstash Workflow missions | `RAILWAY_ENVIRONMENT`, `RAILWAY_PUBLIC_DOMAIN`, `QSTASH_WORKER_BASE_URL` |

`PUBLIC_API_BASE_URL` is the Vercel origin on both hosts. `QSTASH_WORKER_BASE_URL` is the Railway origin on both hosts. A missing or invalid worker URL does not fall back to the Vercel origin. See [deployment.md](deployment.md).

## What Vercel runs

- Browser UI and `POST /api/chat`
- Provider webhooks: Slack, Telegram, Discord Interactions and forwarded Gateway events, WhatsApp, Photon, Resend email, Composio, Polar, Recall, Twilio
- Vercel Workflow: `durableChatTurn`, `durableEventTurn`, `durableRecipeRun`
- `start()`, `getRun()`, and `/.well-known/workflow/` 
- Primary QStash paths: `/api/agent/event`, `/api/agent/recipes`, `/api/agent/recipes-recover`

Vercel Workflow uses the Vercel World automatically when `VERCEL_DEPLOYMENT_ID` is present. Do not set `WORKFLOW_TARGET_WORLD` on Vercel.

## What Railway runs

Worker paths in [`lib/qstash/origin.ts`](../lib/qstash/origin.ts):

- `/api/workflows/missions` (Upstash Workflow)
- `/api/missions/watchdog`
- `/api/agent/daily-check`, `/api/agent/autopilot`, `/api/agent/callback`
- `/api/agent/recipes-tick` (lists due recipes, then wakes Vercel `/api/agent/recipes`)
- `/api/agent/memory-maintain`, `/api/agent/followup`, `/api/agent/account-purge`
- `/api/billing/charges/retry`, `/api/voice/numbers/billing`, `/api/forge/poll`
- `/api/webhooks/recall/worker`
- Discord Gateway listener, started at boot only on Railway (`RAILWAY_ENVIRONMENT` or another `RAILWAY_*` signal). One Railway replica holds the Redis leader lock and forwards events to Vercel `/api/webhooks/discord`. The loop never starts on Vercel, during `next build`, on the edge runtime, or in tests.

Missions use Upstash Workflow (`waitForEvent` and `sleep`), not Vercel `createHook`.

## Workflow world

Railway does **not** need `@workflow/world-postgres`. Vercel Workflow stays on Vercel.

The one worker path that used to start a Vercel Workflow run was the hourly watchdog: `recoverStaleRecipeRuns()` called `start(durableRecipeRun)`. That recovery now wakes Vercel `/api/agent/recipes-recover`, the same handoff `recipes-tick` uses for due recipes.

If `start()` or `getRun()` is invoked on Railway, the process logs and throws instead of writing the Local World (`.workflow-data`), which is wiped on deploy and is not shared across replicas.

Startup also logs the QStash primary and worker origins and errors if either still points at the blocked `kolu-sandy.vercel.app` host.

## Env per host

Both hosts: `AUTH_SECRET`, `POSTGRES_URL`, `AI_GATEWAY_API_KEY`, QStash token and signing keys, `PUBLIC_API_BASE_URL`, `QSTASH_WORKER_BASE_URL`.

Vercel only needs the Workflow runtime that Vercel provides. Do not add `WORKFLOW_TARGET_WORLD` or `WORKFLOW_POSTGRES_URL`. Discord on Vercel: `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `REDIS_URL`. `instrumentation.ts` also runs on Vercel, but the persistent Gateway loop stays off whenever `VERCEL` is set.

Railway does not start Vercel Workflow. It still needs the same commit as Vercel so mission Telegram and email notices match. Railway starts with `pnpm start`. That loads `instrumentation.ts`. The Discord Gateway listener starts only when Discord env is set and a Railway signal such as `RAILWAY_ENVIRONMENT` is present. On SIGTERM the listener releases the Redis leader lock. Discord on Railway: `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `REDIS_URL`, and `PUBLIC_API_BASE_URL` so forwarded events reach Vercel. Optional `DISCORD_GATEWAY_PERSISTENT=1` starts the listener on a non-Vercel Node host that is not Railway. Optional `DISCORD_GATEWAY_QSTASH=1` turns on the QStash fallback listener. Optional `CRON_SECRET` authorizes that fallback route. Optional `DISCORD_MENTION_ROLE_IDS`, `DISCORD_RESPOND_TO_CHANNEL_IDS`, and `DISCORD_API_URL` are read by the adapter on both hosts. When Email is a preferred update channel, Railway also needs `RESEND_API_KEY`, `RESEND_CHANNEL_FROM_ADDRESS`, and `REDIS_URL`. Keep `RESEND_WEBHOOK_SECRET` on Vercel.

Optional: `EXTERNAL_FETCH_TIMEOUT_MS` (default 15000) bounds Telegram, Discord, Composio HTTP, and Composio tool execution.
