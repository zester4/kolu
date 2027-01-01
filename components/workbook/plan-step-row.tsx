// biome-ignore-all lint/performance/noJsxPropsBind: status handlers stay inline on these short rows.
"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  CircleDashedIcon,
  CircleIcon,
  CircleSlashIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  isPlanStepStatus,
  PLAN_STEP_STATUSES,
  type PlanStepStatus,
  planStepShowsFilledCheck,
  planStepStatusLabel,
  planStepTitleClass,
} from "@/lib/workbook/plan-step-ui";

const STATUS_DOT: Record<PlanStepStatus, string> = {
  done: "bg-emerald-600 dark:bg-emerald-400",
  in_progress: "bg-violet-600 dark:bg-violet-400",
  pending: "bg-muted-foreground/70",
  skipped: "bg-rose-600 dark:bg-rose-400",
};

const STATUS_PILL: Record<PlanStepStatus, string> = {
  done: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  in_progress: "bg-violet-500/10 text-violet-800 dark:text-violet-300",
  pending: "bg-muted text-muted-foreground",
  skipped: "bg-rose-500/10 text-rose-800 dark:text-rose-300",
};

export function PlanStepIcon({ status }: { status: string }) {
  if (planStepShowsFilledCheck(status)) {
    return (
      <span
        aria-label="Done"
        className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors duration-200"
        role="img"
      >
        <CheckIcon aria-hidden className="size-2.5" strokeWidth={3} />
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <CircleDashedIcon
        aria-label="In progress"
        className="mt-0.5 size-4 shrink-0 text-primary"
      />
    );
  }
  if (status === "skipped") {
    return (
      <CircleSlashIcon
        aria-label="Skipped"
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
    );
  }
  return (
    <CircleIcon
      aria-label="Pending"
      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
    />
  );
}

export function PlanStepStatusPicker({
  disabled,
  onChange,
  status,
  title,
}: {
  disabled?: boolean;
  onChange: (status: PlanStepStatus) => void;
  status: string;
  title: string;
}) {
  const current: PlanStepStatus = isPlanStepStatus(status) ? status : "pending";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Status for ${title}`}
          className={cn(
            // Fixed width so Pending / In progress / Done never shove the row.
            "inline-flex h-11 min-h-11 w-[8.25rem] shrink-0 items-center justify-between gap-1.5 rounded-full px-2.5 font-medium text-xs outline-none transition-colors duration-150",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            "disabled:pointer-events-none disabled:opacity-50 md:h-9 md:min-h-9",
            STATUS_PILL[current]
          )}
          disabled={disabled}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                STATUS_DOT[current]
              )}
            />
            <span className="truncate">{planStepStatusLabel(current)}</span>
          </span>
          <ChevronDownIcon
            aria-hidden
            className="size-3.5 shrink-0 opacity-70"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[8.25rem]">
        <DropdownMenuRadioGroup
          onValueChange={(value) => {
            if (isPlanStepStatus(value)) {
              onChange(value);
            }
          }}
          value={current}
        >
          {PLAN_STEP_STATUSES.map((option) => (
            <DropdownMenuRadioItem
              className="min-h-11 md:min-h-8"
              key={option}
              value={option}
            >
              <span
                aria-hidden
                className={cn("size-1.5 rounded-full", STATUS_DOT[option])}
              />
              {planStepStatusLabel(option)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PlanStepRow({
  archived,
  busy,
  onStatus,
  status,
  title,
}: {
  archived: boolean;
  busy?: boolean;
  onStatus: (status: PlanStepStatus) => void;
  status: string;
  title: string;
}) {
  return (
    <li className="flex min-w-0 items-start gap-2 text-sm">
      <PlanStepIcon status={status} />
      <span className={cn("min-w-0 flex-1 pt-0.5", planStepTitleClass(status))}>
        {title}
      </span>
      {archived ? null : (
        <PlanStepStatusPicker
          disabled={busy}
          onChange={onStatus}
          status={status}
          title={title}
        />
      )}
    </li>
  );
}
