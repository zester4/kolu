# Missions that wait on the owner

Start here: `lib/missions/final-notice.ts` (notices and decisions), then
`lib/missions/workflow.ts` (the cycle loop), then `lib/missions/approval-resume.ts`
(the decision handler), then `lib/missions/watchdog.ts`.

## What was wrong

A five-cycle mission raised one approval in cycle 5 and waited for the owner. These
things went wrong:

1. **The watchdog restarted past the limit.** `restartIfOrphaned` treated a live
   waiting run as never begun, because the workflow records `wfr_…` on the
   `started` event (`lib/missions/workflow.ts`) while the mission stores the bare
   run id. `runStartState` compared those strings exactly, so `ownStarts` stayed 0.
   After the grace period the watchdog started cycle 6.
2. **The mission stayed `active` after the last cycle.** `waiting` means "between
   cycles". There was no waiting-on-owner status, so the approval card still said
   "Waiting for you" while the mission looked unfinished.
3. **Jev could still block completion.** `missionDone` refused while any plan step
   was open (`lib/missions/planner.ts`), and a 0.47 score kept the mission running
   even when the only open item was the owner's decision.
4. **The waiting notice was never sent.** Approvals were settled inside
   `handleApproval` before the limit finish, and the watchdog returned `wait`
   without notifying.
5. **A dead run could not finish the approval.** `decideMissionApproval` only
   signalled the workflow. If that run had ended, the approved send never ran.
6. **Owner notices were cut, and a later split part could fail while the post
   still returned true.**

## What this change builds

- **`waiting_owner` status.** Used when the remaining open work is only pending
  approvals this mission raised (every other plan step done, the agent recorded
  that it is waiting on the owner, or the last cycle raised an approval). It is
  not the between-cycle `waiting` status. The column is already `varchar(16)`, so
  no migration is needed.
- **Workflow.** After a cycle, `ownerWaitStateStep` decides whether to enter
  `waiting_owner`. The run then ends. At the cycle limit it sends
  `Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions.`
  once. It does not start another cycle.
- **Jev short-circuit.** `evaluateMissionDone` treats that case as
  delivered-pending and allows completion before Jev. Jev still judges genuine
  unfinished work. A 0.47 score cannot keep this case running.
- **Approval resume.** `decideMissionApproval` still goes through
  `unifiedApprovalDecision` at the original gate. After the owner decides,
  `resumeMissionAfterApproval` executes an approved action once through
  `executeApprovedActionStep` / `claimApprovalForSend`, then completes or starts
  the next cycle. It does not need a live waiting run. Duplicate deliveries are
  no-ops.
- **Watchdog.** `waiting_owner` is never restarted. At the limit with nothing
  pending and a never-begun run, it finishes with the accurate limit line and
  does not start cycle N+1. `runStartState` compares bare run ids, so a live run
  is not classified as never begun. Overdue approvals on a waiting mission are
  expired and the mission is completed.
- **Notices.** Approve, decline, expiry, and waiting each have one accurate line.
  A decline after a pending approval never ends with "Goal reached".
- **Owner channel.** `postNoticeParts` returns false if any part fails, retries
  only the failed part, and does not resend earlier parts. A single token longer
  than a part is hard-split. Telegram HTML is built per part, so tags are not
  split.

## Mission states

```
active ──cycle──► waiting (between cycles) ──► active
   │
   ├── last cycle / only owner decision left ──► waiting_owner
   │                                              │
   │                         approve ─────────────┼──► completed
   │                         decline / expire ────┘     (nothing sent)
   │
   └── goal reached, no pending approval ──► completed
```

`waiting_owner` can still be paused or stopped. It is not terminal.

## Final notices

- Waiting: `Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions.`
- Approved: `Mission finished. Approved and sent to alex@selithub.example.`
- Declined: `Mission finished. You declined, so nothing was sent.`
- Expired: `Mission finished. The approval expired, so nothing was sent.`
- Limit, nothing pending: `Mission finished. Reached the cycle limit of 5. Open plan steps are listed in the plan.`

## The `[blocked]` marker

The literal `[blocked]` is not in this repository, not in `node_modules`, and not
produced by `shouldHoldForSafety` (`lib/decisions/enforce.ts`), Telegram HTML
(`lib/channels/telegram-html.ts`), or `postChannelUpdate` (`lib/channels/bot.ts`).
The Telegram formatter keeps `[PRICING — owner to confirm before sending]` intact.

Two in-repo cuts could shorten a cycle notice:

- `lib/missions/planner.ts` used to slice the cycle summary at 1,500 characters.
  That slice is gone.
- `lib/ai/tools/owner-notify.ts` used to refuse a `notifyOwner` message longer
  than 1,000 characters. The tool now accepts a full draft.

Neither path appends `[blocked]`. The marker therefore comes from outside this
code: the model text, a Telegram client, or another upstream filter. This
environment had no live Telegram chat, so that last hop was not observed.

## Verification

- `lib/missions/waiting-owner-scenario.test.ts`: 5-cycle run enters
  `waiting_owner`, sends one waiting notice, never starts cycle 6; watchdog
  `restartIfOrphaned`; approve / decline / genuine expiry; low Jev score.
- `lib/channels/owner-notify.test.ts`: cycle-4 placeholder delivered intact,
  partial failure returns false, Telegram tags stay whole.
- Typecheck, lint, the unit suites, and the chat-path Playwright test pass.
