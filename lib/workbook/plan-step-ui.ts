// How a workbook plan step looks once its status is known. Pure, so the
// strikethrough, check, and progress rules can be tested without the page.

export const PLAN_STEP_STATUSES = [
  "pending",
  "in_progress",
  "done",
  "skipped",
] as const;

export type PlanStepStatus = (typeof PLAN_STEP_STATUSES)[number];

export const PLAN_STEP_STATUS_LABEL: Record<PlanStepStatus, string> = {
  done: "Done",
  in_progress: "In progress",
  pending: "Pending",
  skipped: "Skipped",
};

export function isPlanStepStatus(value: string): value is PlanStepStatus {
  return (PLAN_STEP_STATUSES as readonly string[]).includes(value);
}

export function planStepStatusLabel(status: string): string {
  return isPlanStepStatus(status) ? PLAN_STEP_STATUS_LABEL[status] : status;
}

// Done and skipped both count toward "N of M steps finished".
export function planStepIsFinished(status: string): boolean {
  return status === "done" || status === "skipped";
}

export function finishedPlanStepCount(
  steps: readonly { status: string }[]
): number {
  return steps.filter((step) => planStepIsFinished(step.status)).length;
}

export function planStepProgressPercent(
  steps: readonly { status: string }[]
): number {
  if (steps.length === 0) {
    return 0;
  }
  return Math.round((finishedPlanStepCount(steps) / steps.length) * 100);
}

// Done steps strike through in muted type. Other statuses keep the body colour.
export function planStepTitleClass(status: string): string {
  if (status === "done") {
    return "text-muted-foreground line-through decoration-muted-foreground/80 transition-[color,text-decoration-color] duration-200 ease-[var(--ease-smooth)]";
  }
  if (status === "skipped") {
    return "text-muted-foreground transition-[color,text-decoration-color] duration-200 ease-[var(--ease-smooth)]";
  }
  return "text-foreground transition-[color,text-decoration-color] duration-200 ease-[var(--ease-smooth)]";
}

export function planStepShowsFilledCheck(status: string): boolean {
  return status === "done";
}
