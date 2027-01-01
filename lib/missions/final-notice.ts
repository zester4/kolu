// The last line a mission owner reads. Pure, so it can be tested. The body is used after
// "Mission finished." and never says the goal was missed when the only open item is the
// owner's decision.
export function missionLimitSummary(input: {
  cycles: number;
  maxCycles: number;
  pendingApprovals: number;
}): string {
  if (input.pendingApprovals > 0) {
    const n = input.pendingApprovals;
    return `All ${input.cycles} cycle${input.cycles === 1 ? "" : "s"} done; ${n} approval${
      n === 1 ? " is" : "s are"
    } waiting for you in Missions.`;
  }
  return `Reached the cycle limit of ${input.maxCycles}. Open plan steps are listed in the plan.`;
}

// What the watchdog does with an active mission. Pure, so each case is tested.
// "wait": the mission is waiting on the owner, so it is left alone.
// "finish": the cycle limit is reached and nothing is pending, so it ends with an accurate notice.
// "restart": the run never began and is below the limit, so it starts again.
// "leave": nothing to do.
export function watchdogDecision(input: {
  cycles: number;
  maxCycles: number;
  orphaned: boolean;
  pendingApprovals: number;
}): "wait" | "finish" | "restart" | "leave" {
  if (input.pendingApprovals > 0) {
    return "wait";
  }
  if (input.cycles >= input.maxCycles) {
    return "finish";
  }
  return input.orphaned ? "restart" : "leave";
}
