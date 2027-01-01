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
- **`lib/owner/notice-rules.ts`**: the cap is 3,800 characters (under Telegram's 4,096), and notices are
  cut only at a space or a line break.

## Final notices

- Approved and executed: the existing approval path records the send; the mission then finishes with
  "Mission finished. Goal reached. …" as before.
- Waiting: "Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions."
- Declined or expired: unchanged in this PR. The approval path still records the decision.

## Not done in this PR

- **The waiting state as a run outcome.** `handleApproval` (`workflow.ts:298`) still blocks the run in
  `waitForApproval` (`:330`) until the owner decides or the approval expires. A proper `waiting` status
  that ends the run and resumes on the decision needs a change to the approval resume path. It was not
  built here, so the run still sits in `waitForApproval`.
- **Jev short-circuit.** The completion check is not yet told about pending approvals. The planner's
  `missionDone` path (`lib/missions/planner.ts`) is unchanged.
- **The `[blocked]` marker.** The literal is not in this repository, so it is added outside this code,
  most likely by the messaging layer. The truncation that caused the cut is fixed.
- **Notices longer than 3,800 characters** are cut at a word boundary, not split into several messages.

## Verification

- `lib/missions/final-notice.test.ts` (9 tests): the accurate summary, the watchdog decision cases, and the
  5-cycle reproduction.
- `lib/owner/notice-rules.test.ts` (9 tests): a draft with a bracketed placeholder is delivered intact,
  long notices cut at a word boundary, and the cap stays under Telegram's limit.
- Lint, types, and every `test:*` suite pass.
