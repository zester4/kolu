# Missions that wait on the owner

Start here: `lib/missions/final-notice.ts` (the decisions and the final line), then
`lib/missions/watchdog.ts` (`restartIfOrphaned`), then `lib/missions/workflow.ts` (the cycle loop).

## What was wrong

A five-cycle mission raised one approval in cycle 5 and waited for the owner. Three things went wrong:

1. **The watchdog restarted past the limit.** `lib/missions/watchdog.ts:25` (`restartIfOrphaned`)
   restarted any active run that looked orphaned with `startCycle: row.cycles + 1` (line 54), with no
   check against `rules.maxCycles` and no check for pending approvals. The run started cycle 6.
2. **The final line blamed the goal.** `lib/missions/workflow.ts:139` and `:211` said the limit was
   reached "before the goal was complete", even when the only open item was the owner's approval.
3. **Owner notices were cut mid-word.** `lib/owner/notice-rules.ts:5` capped notices at 1,000
   characters, and `:26` fell back to a mid-word cut unless a space fell in the last 40%. A draft with
   a bracketed placeholder was cut at "…before se".

## What was built

- **`lib/missions/final-notice.ts`** (pure, tested):
  - `missionLimitSummary`: "All 5 cycles done; 1 approval is waiting for you in Missions." when
    approvals are pending, otherwise "Reached the cycle limit of N."
  - `watchdogDecision`: `wait` (pending approvals), `finish` (at the limit), `restart` (never began and
    below the limit), or `leave`.
- **`lib/missions/watchdog.ts`**: the watchdog asks `watchdogDecision` first. It never restarts a mission
  waiting on the owner, and at the limit it only finishes a run that never began, so a live run is not
  cut short. Finishing sets `completed`, records one event, and sends one notice.
- **`lib/missions/workflow.ts`**: both limit finishes use the accurate summary, read through the durable
  step `limit-summary` (`limitSummaryStep` in `lib/missions/steps.ts`).
- **`lib/missions/store.ts`**: `countPendingMissionApprovals`. No migration.
- **`lib/owner/notice-rules.ts`**: `noticeParts` splits a notice into parts of at most 3,800 characters
  (under Telegram's 4,096). A part ends at a paragraph break, then a line break, then a space, and never
  inside a word or an open `[placeholder]`. Nothing is cut. `lib/channels/owner-notify.ts` posts the parts in
  order.
- **`lib/decisions/mission-complete.ts`**: Jev is told how many approvals are waiting for the owner. An
  approval waiting on the owner is delivered-pending and does not block completion. `planner.ts`
  passes the count into `missionDone`.
- **`lib/missions/workflow.ts`**: `shouldExecuteApproval` is the rule for a decision. Only an approval runs
  the action. A decline or an expiry sends nothing.

## Final notices

- Approved and executed: the existing approval path records the send; the mission then finishes with
  "Mission finished. Goal reached. …" as before.
- Waiting: "Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions."
- Declined or expired: unchanged in this PR. The approval path still records the decision.

## Still open

- **The waiting state as a run outcome.** `handleApproval` (`workflow.ts:298`) still blocks the run in
  `waitForApproval` (`:330`) until the owner decides or the approval expires. A proper `waiting` status
  that ends the run and resumes on the decision needs a change to the approval resume path. It was not
  built here, so the run still sits in `waitForApproval`.
- **Approval resume as a new run.** The run still blocks in `waitForApproval` until the owner decides or the
  approval expires. Making it end and resume on the decision changes durable run semantics. It needs its
  own review and tests against QStash, so it is not in this change.
- **The `[blocked]` marker.** The literal is not in this repository (checked with `git grep` on this branch).
  The truncation that caused the cut is fixed. The marker itself is not located.

## Verification

- `lib/missions/final-notice.test.ts` (9 tests): the accurate summary, the watchdog decision cases, and the
  5-cycle reproduction.
- `lib/owner/notice-rules.test.ts` (9 tests): a draft with a bracketed placeholder is delivered intact,
  long notices cut at a word boundary, and the cap stays under Telegram's limit.
- `lib/missions/approval-resume.test.ts`: approve runs the action once; decline and expiry send nothing.
- `lib/owner/notice-rules.test.ts`: splitting keeps every word, keeps a `[placeholder]` whole, and splits at
  paragraph breaks.
- `lib/decisions/mission-complete.test.ts`: Jev's check is told about a pending approval.
- Typecheck and lint pass. The mission, owner, decision and channel test files pass (244 tests).
