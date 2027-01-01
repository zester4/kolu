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

export function missionWaitingNotice(input: {
  cycles: number;
  pendingApprovals: number;
}): string {
  return `Mission finished. ${missionLimitSummary({
    cycles: input.cycles,
    maxCycles: input.cycles,
    pendingApprovals: input.pendingApprovals,
  })}`;
}

export function missionApprovedNotice(recipient?: string | null): string {
  const who = recipient?.trim();
  return who
    ? `Mission finished. Approved and sent to ${who}.`
    : "Mission finished. Approved and sent.";
}

export function missionDeclinedNotice(): string {
  return "Mission finished. You declined, so nothing was sent.";
}

export function missionExpiredNotice(): string {
  return "Mission finished. The approval expired, so nothing was sent.";
}

export function approvalRecipient(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const record = payload as {
    contact?: unknown;
    input?: unknown;
    recipients?: unknown;
  };
  if (typeof record.contact === "string" && record.contact.trim()) {
    return record.contact.trim();
  }
  if (Array.isArray(record.recipients)) {
    for (const item of record.recipients) {
      if (typeof item === "string" && item.trim()) {
        return item.trim();
      }
      if (
        item &&
        typeof item === "object" &&
        "address" in item &&
        typeof (item as { address: unknown }).address === "string"
      ) {
        const address = (item as { address: string }).address.trim();
        if (address) {
          return address;
        }
      }
    }
  }
  if (record.input && typeof record.input === "object") {
    const input = record.input as { to?: unknown; recipient?: unknown };
    if (typeof input.to === "string" && input.to.trim()) {
      return input.to.trim();
    }
    if (typeof input.recipient === "string" && input.recipient.trim()) {
      return input.recipient.trim();
    }
  }
  return null;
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
  status?: string;
}): "wait" | "finish" | "restart" | "leave" {
  if (input.status === "waiting_owner" || input.pendingApprovals > 0) {
    return "wait";
  }
  if (input.cycles >= input.maxCycles) {
    return "finish";
  }
  return input.orphaned ? "restart" : "leave";
}

// Remaining work is only the owner's decision: this mission raised the pending
// approval, and every other plan step is done or the agent recorded that it is
// waiting on the owner.
export function onlyOwnerDecisionRemains(input: {
  openPlanSteps: number;
  pendingApprovals: number;
  recordedWaitingOnOwner: boolean;
}): boolean {
  if (input.pendingApprovals <= 0) {
    return false;
  }
  return input.openPlanSteps <= 0 || input.recordedWaitingOnOwner;
}

export function recordedWaitingOnOwner(input: {
  approvalIds: readonly string[];
  events: readonly { summary: string }[];
  waitKey?: string | null;
}): boolean {
  if (input.waitKey && input.approvalIds.includes(input.waitKey)) {
    return true;
  }
  return input.events.some((event) => {
    const text = event.summary.toLowerCase();
    if (text.includes("waiting on the owner's decision")) {
      return true;
    }
    return input.approvalIds.some((id) =>
      text.includes(`waiting for ${id.toLowerCase()}`)
    );
  });
}
