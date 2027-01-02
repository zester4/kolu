# Approvals

Start here: [`lib/decisions/unified.ts`](../lib/decisions/unified.ts). Every chat, mission, event, call, and meeting approval goes through `unifiedApprovalDecision`. Do not add a second approval path.

## Policy

| Kind | What happens |
| --- | --- |
| Reads, drafts, ordinary email, replies, bookings, calendar creates and updates, sheet rows, documents | Run. The owner gets a short notice after a meeting or call action. |
| Meeting chat (`send_meeting_chat`) and the chat meeting tool (`meetingSendChat`) | Run. This is conversation in the meeting the agent is already in. |
| Ambiguous batch with no inner tool slug | Jev decides in `approve_for_me` and `auto`. High confidence and a safe score auto-approve. Low confidence holds. |
| Delete, trash, wipe, revoke, bulk archive or cancel | Wait for the owner, except `auto` when the injection guard is clear. |
| Payment, refund, payout, transfer, charge, purchase | Wait for the owner, except `auto` when the injection guard is clear. |
| Phone call, meeting join | Follow the owner's approval mode. |
| Memory deletion | Always asks. |
| Prompt injection | Holds the action. |

Money rules match the tool or inner action name. Words in an email body, such as pricing, cedis, MoMo, refunds, or payouts, do not make a send a money action.

A `COMPOSIO_MULTI_EXECUTE_TOOL` batch is classified by its inner tool slugs. The strictest inner action wins.

Apps that were not assigned to a meeting or call agent still cannot run. That check is tool availability, not approval.

## Modes

Stored on `User.approvalMode`. Default remains `always_ask`.

| Mode | What it does now |
| --- | --- |
| `always_ask` | Payments, deletions, phone calls, and meeting joins wait. Ordinary sends and bookings run. Jev is not asked. |
| `approve_for_me` | Same gated set. Jev may approve a routine gated or ambiguous action. Destructive actions and money movement still wait. An uncertain safety check asks. |
| `auto` | Gated actions run when the injection guard is clear. An uncertain check holds them. |

A mission created with `holdExternalSends` still sends follow-up recaps through `decideFollowupSend`. That path keeps verified-contact checks, and `always_ask` still waits before those recaps. Live meeting and call tools use the table above.

When decisions are off, the previous chat waits return: purchases, `callPlace`, and memory deletion.

## Why the meeting email and chat waited

1. Meeting tools wrap every call in `unifiedApprovalDecision` ([`lib/meetings/think-tools.ts`](../lib/meetings/think-tools.ts)).
2. `send_meeting_chat` was not listed in [`lib/missions/native-tool-rules.ts`](../lib/missions/native-tool-rules.ts), so [`classifyToolName`](../lib/missions/rules.ts) treated the `SEND` token as `send_outreach`.
3. Outbound sends used to follow the approval mode ([`lib/decisions/approval-policy.ts`](../lib/decisions/approval-policy.ts)). Default `always_ask` held them. In `approve_for_me`, [`isCriticalAction`](../lib/decisions/critical.ts) scanned the JSON payload, so a policy email that mentioned refunds or payouts matched the money rule. The Missions card then said `COMPOSIO_MULTI_EXECUTE_TOOL in a meeting` with `Money, refunds, billing, and pricing always wait for the owner.`

## Why Approve did nothing

1. The Missions page posts to [`app/api/missions/approvals/[id]/route.ts`](../app/api/missions/approvals/[id]/route.ts), which calls `decideMissionApproval`.
2. Meeting approvals have `missionId: null`. The mission resume path in [`lib/missions/approval-resume.ts`](../lib/missions/approval-resume.ts) returns immediately when there is no mission.
3. [`carryOutApprovedCall`](../lib/missions/service.ts) only special-cased `GMAIL_SEND_EMAIL` follow-ups. A meeting stores `COMPOSIO_MULTI_EXECUTE_TOOL` or `send_meeting_chat`.
4. `send_meeting_chat` is not in the mission native tool set, so the generic executor reported the tool missing. The approval flipped to approved and nothing ran.
5. [`executeApprovedActionStep`](../lib/missions/steps.ts) also skips rows with no mission.

Approved meeting and call actions now run through [`executeStandaloneApproval`](../lib/missions/standalone-execute.ts). The row is claimed once, the stored tool call is replayed, the result is written on the approval (`sent` or `failed` plus a note), and the owner gets a short notice. A meeting-chat post after the meeting has ended is marked failed with `Couldn't post to the meeting chat: the meeting has ended.` An email still goes out after the meeting ends.

The meeting agent can call `approvalStatus` with the approval id and tell the attendee whether the action is pending, sent, or failed.

## Stuck approved rows

An approval that is `approved` and never reached `sent` or `failed` is healed automatically. The hourly QStash watchdog on Railway, and the process boot, call [`healApprovedApprovals`](../lib/approvals/heal.ts). The sweep picks rows decided in the last 7 days, runs each once through `executeStandaloneApproval` or the mission resume path, and posts `Approved earlier and now sent to …` on the origin or preferred channel. The executor claims the row, so two sweeps cannot send twice. Rows older than 7 days are left alone.

[`scripts/replay-approved-standalone-approvals.ts`](../scripts/replay-approved-standalone-approvals.ts) calls the same function. It is not required in production.

## Delivery

Every stored approval records `origin` and `deliveries` on `MissionApproval`. The dispatcher posts the card to the origin thread, then to the preferred update channel when that is a different private conversation. Meetings, calls, and groups never receive the card. Discord is an origin surface: a DM gets the Approve and Decline card, and a server channel does not. A Discord guild thread is treated as a group, so the card goes to the owner's Discord DM or another private channel. If neither channel applies, the card is written into the web chat. Email has no buttons: the card includes a Missions link and `APPROVE` / `REJECT` codes of the first eight hex characters of the approval id. Those replies, and WhatsApp or iMessage `APPROVE A1B2` / `REJECT A1B2` codes, are decided by `decideMissionApproval` before the agent sees the message. After a decision, email copies get a short result email, and Discord copies are edited in place. Delivery is a QStash job at `/api/approvals/deliver` on the worker host, with the hourly watchdog retrying failed posts.

Chat tool holds also create a `MissionApproval` row, keyed by chat id and tool call id. Allow, Decline, and channel buttons all call `decideMissionApproval`. Browser purchase tools (`chusky_buy`, `chusky_pay_arm`, `chusky_pay_confirm_order`) still need the web chat continuation because they use the live browser session. Other held chat tools run once through `executeStandaloneApproval`.

Button callbacks are signed with `APPROVAL_CALLBACK_SECRET` on both Vercel and Railway. If it is unset, both hosts fall back to `AUTH_SECRET`. Delivery uses the existing QStash token and `QSTASH_WORKER_BASE_URL`; there is no separate approval-delivery env var. Unsigned legacy buttons still work during the transition, and only the linked owner can decide. Host rules: [deployment.md](deployment.md).

## Tests

- [`lib/decisions/meeting-approval-policy.test.ts`](../lib/decisions/meeting-approval-policy.test.ts)
- [`lib/missions/standalone-execute.test.ts`](../lib/missions/standalone-execute.test.ts)
- [`lib/composio/assigned-apps.test.ts`](../lib/composio/assigned-apps.test.ts)
- [`lib/approvals/`](../lib/approvals/)
- [`lib/channels/telegram-updates.test.ts`](../lib/channels/telegram-updates.test.ts)
