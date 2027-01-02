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

Approvals that are `approved` with no `missionId` and never moved to `sent` or `failed` can be listed, then replayed, with:

```bash
pnpm exec tsx --conditions=react-server scripts/replay-approved-standalone-approvals.ts
pnpm exec tsx --conditions=react-server scripts/replay-approved-standalone-approvals.ts --yes
```

Without `--yes` the script only lists rows. Do not run `--yes` against production unless the owner asks.

## Tests

- [`lib/decisions/meeting-approval-policy.test.ts`](../lib/decisions/meeting-approval-policy.test.ts)
- [`lib/missions/standalone-execute.test.ts`](../lib/missions/standalone-execute.test.ts)
- [`lib/composio/assigned-apps.test.ts`](../lib/composio/assigned-apps.test.ts)
