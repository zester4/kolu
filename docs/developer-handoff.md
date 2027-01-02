# Developer handoff

This is the current handoff for the whole Yed project, including the review-gap work on this branch. Start with [README.md](../README.md), [docs/README.md](README.md), and [review-gaps.md](review-gaps.md). The repository is `zester4/yed`. The product name is Yed.

Merges are left to the owner. Related fixes belong in one pull request so production deploys once. This branch is based on latest `main`, which already includes PR 498.

## Current state

`main` is the source of truth. Production has already applied every migration through `0098`. This tree's latest migration is listed in [database.md](database.md).

The default chat model is `openai/gpt-6-luna`. Decisions use TypeSafe Jev `typesafe-ai/jev-1.16.0` through the Vercel AI Gateway. `DECISIONS_ENABLED` is the global off switch. New Jev checks run live; they are not held in shadow mode. Every decision is still written to `DecisionLog`.

Skill loading is optional. When Jev is confident, Yed pre-loads that one skill body before acting. Jev sees only skill names, short descriptions, and category names. If routing fails or no skill applies, Yed uses professional judgment and tools still run.

Follow-ups after meetings and calls send recaps only to people who attended, and only when a verified email is known. A name is never turned into an address.

## Recent changes (January 1 and 2, 2027)

These pull requests are merged into `main`, newest first. Each one updated its own docs.

| PR | What changed |
| --- | --- |
| #517 | Discord is a linkable channel. One persistent Discord Gateway runs on Railway, guarded by a Redis leader lock, and forwards events to Vercel at `/api/webhooks/discord`. It never runs on Vercel, in builds, or in tests. `/link` links an account. Approvals go to DMs only, with HMAC-signed buttons. See [channel-integrations.md](channel-integrations.md). |
| #520 | CI runs `pnpm test:next`, which scans `app/` for route segment config that breaks Cache Components (`runtime`, `dynamic`, `dynamicParams`, `revalidate`, `fetchCache`), and runs a full `next build`. Routes may keep `maxDuration` only. |
| #518 | Approvals go through one dispatcher. A card goes to the chat it came from plus the owner's preferred channel, with buttons on web, Telegram, Slack and Discord and APPROVE/REJECT codes by email. Callbacks are HMAC-signed with `APPROVAL_CALLBACK_SECRET`. Cards expire, and every delivered copy is updated after a decision. Stuck approved actions heal automatically in the Railway watchdog (`lib/approvals/heal.ts`), so no manual replay script is needed. Confirmed in production on January 2, when a stuck approved prospect email went out. See [approvals.md](approvals.md). |
| #516 | Email channel on the Resend chat adapter, with Svix signature checks, a DMARC/SPF/DKIM spoof guard, reply-loop limits and attachments. See [email-channel.md](email-channel.md). |
| #519 | File formats: PowerPoint decks (`createPresentation`), safe HTML downloads, and Excel formulas with native charts. |
| #515 | Reliability across the hosting split. Railway never starts Vercel workflows. Adds a retry ledger, cancel lock release, step budgets, watchdog isolation and 15 second external timeouts. |
| #514 | Meeting and call agents send emails, book meetings and post in meeting chat with their assigned apps without approval. Only destructive actions wait. |
| #510 to #513 | Approvals through `unifiedApprovalDecision` in `lib/decisions/unified.ts` only, owner commitment reminders limited to due items and one notice per 4 hours, Plans and Meetings UI polish. |

### Hosting and environment

Vercel runs the UI, chat, provider webhooks and Vercel Workflow. Railway runs QStash missions, the watchdog, scheduled jobs and the Discord Gateway. Read [hosting.md](hosting.md) and [deployment.md](deployment.md) for why hosting is split and how to deploy. Every variable is listed in `.env.example`.

- `APPROVAL_CALLBACK_SECRET` is set to the same value on Vercel and on the Railway worker. Both hosts must match, or approval buttons fail.
- To turn on email, set `RESEND_CHANNEL_FROM_ADDRESS` on both hosts and `RESEND_WEBHOOK_SECRET` on Vercel. Then point a Resend `email.received` webhook at `/api/webhooks/resend`.
- To turn on Discord, set `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` and `DISCORD_APPLICATION_ID` on both hosts. In the Developer Portal, enable Message Content Intent and set the Interactions URL to `/api/webhooks/discord`. On Railway, check the logs for `[discord-gateway] listener started`.
- The `Vercel – kolu` GitHub check fails with "Account is blocked". It belongs to an old Vercel account and can be ignored.
- No manual scripts are needed after deploy: schedules self-register at boot, migrations run in `pnpm build`, and stuck approvals heal in the watchdog. The only manual scripts are the opt-in `cleanup-decision-memory.ts` (deletes data, kept manual on purpose), `backfill-onboarding-memory.ts`, and the dev-time `build-skills.ts`.

### Still to verify

- A real approval from each channel in production.
- Discord and email end to end, once their keys are set.

## Where to start

| Area | Code |
| --- | --- |
| Chat and durable turns | `app/(chat)/api/chat/route.ts`, `lib/workflows/` |
| Decisions, skill routing, approvals | `lib/decisions/`, [decisions.md](decisions.md) |
| Skills | `.yed/skills/`, `lib/skills/` |
| Missions | `lib/missions/` |
| Events and recipes | `lib/agent-events/`, `lib/recipes/` |
| Meetings and Recall | `lib/meetings/`, [meetings-recall-setup.md](meetings-recall-setup.md) |
| File handles and Composio attachments | `lib/files/handles.ts`, `lib/composio/stage-files.ts`, [composio-files.md](composio-files.md) |
| Telegram HTML sends | `lib/channels/telegram-html.ts`, `lib/channels/telegram-send.ts`, [telegram-formatting.md](telegram-formatting.md) |
| Follow-ups | `lib/followups/`, [follow-through.md](follow-through.md) |
| Schema and migrations | `lib/db/schema.ts`, `lib/db/migrations/` |
| Approval delivery, callbacks, healing | `lib/approvals/`, `lib/channels/approvals.ts` |
| Discord channel | `lib/channels/discord-*.ts` |
| Email channel | `lib/channels/email-*.ts`, [email-channel.md](email-channel.md) |
| Hosting split | [hosting.md](hosting.md), [deployment.md](deployment.md) |
| CI | `.github/workflows/ci.yml` |

## Architecture

Yed is a Next.js App Router app. Chat, event, and recipe turns use Vercel Workflow. Missions use Upstash Workflow on QStash. PostgreSQL is the source of truth.

When decisions are on, `User.approvalMode` is the single source of truth: `always_ask`, `approve_for_me`, or `auto`. Payments, deletions, phone calls, and meeting joins follow that mode. Ordinary emails, replies, and bookings run. Memory deletion (`forgetMemory`, `deleteMemoryFile`) always asks, including in `auto` and when decisions are off. Other ordinary writes run. See [approvals.md](approvals.md).

Jev skill routing groups the catalog by business category, picks a category, then a skill. The chosen skill body is loaded only after that pick.

A pasted meeting link is matched to the owner's synced calendar event with the same URL around that time. When a match exists, the bot is sent through Recall Calendar V2 so participant emails can be provided. If that event already has a bot, Yed reuses the existing meeting and bot. Otherwise Yed uses Create Bot.

## Key decisions

- Keep the three approval modes and their thresholds.
- Keep `DECISIONS_ENABLED` as the kill switch. Do not add a second shadow rollout for the new checks.
- Do not send full `SKILL.md` bodies or reference files to Jev.
- Do not invent an email from a display name.
- Do not change browser tools, onboarding, or the design system as part of unrelated work.
- Guest chat keeps the skill tools `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`.

## How to continue

1. Read this page and the guide for the area you are changing.
2. Branch from latest `main`.
3. Update docs in the same change.
4. After editing `.yed/skills`, run `pnpm exec tsx scripts/build-skills.ts` and commit the generated files.
5. Run `pnpm check`, `pnpm exec tsc --noEmit`, and the unit suites for the area you touched.
6. Push the branch and open or update one pull request against `main`.
7. Leave the merge to the owner.

## Remaining testing

- Manual mission QA in `docs/reach/mission-audit/` is still Not Run until a person runs it.
- Confirm Jev skill routing pre-loads a matching skill and does not block tools when nothing matches.
- Confirm an urgent event is not skipped as FYI, and a low-value event can be skipped before credits are reserved.
- Confirm `missionDone` keeps working when Jev is not confident the goal was delivered, and that a mission can still finish after repeated unconfident checks.
- Confirm a pasted meeting link that matches a synced calendar event creates a calendar bot.
- Ask Recall support to enable participant emails. Then join a calendar-linked meeting and check that `participant_events.update` stores emails on the roster.
- Confirm Follow-ups can confirm an unresolved participant in one step, and that later meetings reuse the saved name-to-email mapping.

## Pull request workflow

Keep related work in one pull request. Push the branch, open the PR against `main`, wait for CI, and leave merge to the owner. Do not merge unless the owner asks.
