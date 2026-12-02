"use client";

import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";

export type AnyToolPart = {
  type: string;
  toolName?: string;
  toolCallId: string;
  state: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

type StepStatus = "running" | "error" | "pending" | undefined;

type Action = {
  id: string;
  text: string;
  status: StepStatus;
  body?: { label: string; text: string };
};

// Tool name from either a static part ("tool-sandboxRun") or a dynamic one.
export function getToolName(part: AnyToolPart) {
  if (part.type === "dynamic-tool") {
    return part.toolName ?? "tool";
  }
  return part.type.replace(/^tool-/, "");
}

// Tools rendered as a grouped activity trace. Tools with their own card
// (weather, documents, suggestions) are excluded and keep their layout.
const CUSTOM_TOOLS = new Set([
  "getWeather",
  "createDocument",
  "updateDocument",
  "requestSuggestions",
]);

export function isActivityPart(part: { type: string }) {
  if (part.type === "dynamic-tool") {
    return true;
  }
  return part.type.startsWith("tool-") && !CUSTOM_TOOLS.has(part.type.slice(5));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown, fallback = "") {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function clip(text: string, max = 60) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// 90 -> "1m 30s", 300 -> "5m", 45 -> "45s"
export function formatDelay(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) {
    return `${rest}s`;
  }
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
}

// The first word of a shell command that is not a flag, e.g. the pattern in
// `grep -rn "cacheKey" src` is cacheKey.
function searchPattern(command: string) {
  const tokens = command.trim().split(/\s+/).slice(1);
  const pattern = tokens.find((token) => !token.startsWith("-"));
  return pattern ? pattern.replace(/^["']|["']$/g, "") : "";
}

type Copy = { running: string; done: string };

function copyFor(name: string, input: Record<string, unknown>): Copy {
  const path = str(input.path, "a file");
  const command = str(input.command, "a command");

  if (name === "sandboxRun" && /^\s*(grep|rg)\b/.test(command)) {
    const pattern = searchPattern(command);
    const target = pattern ? ` for ${clip(pattern, 40)}` : "";
    return {
      done: `Searched the code${target}`,
      running: `Searching the code${target}`,
    };
  }

  if (/web/i.test(name) && /search|fetch/i.test(name)) {
    const query = str(input.query, str(input.url, ""));
    const target = query ? ` for ${clip(query, 50)}` : "";
    return {
      done: `Searched the web${target}`,
      running: `Searching the web${target}`,
    };
  }

  if (/email|mail/i.test(name)) {
    const to = str(input.to, str(input.recipient, ""));
    const target = to ? ` to ${clip(to, 40)}` : "";
    return {
      done: `Sent email${target}`,
      running: `Sending email${target}`,
    };
  }

  switch (name) {
    case "sandboxCreate":
      return { done: "Created a sandbox", running: "Creating a sandbox" };
    case "sandboxRun":
      return {
        done: `Ran ${clip(command)}`,
        running: `Running ${clip(command)}`,
      };
    case "sandboxWriteFile":
      return { done: `Wrote ${path}`, running: `Writing ${path}` };
    case "sandboxReadFile":
      return { done: `Read ${path}`, running: `Reading ${path}` };
    case "sandboxEditFile":
      return { done: `Edited ${path}`, running: `Editing ${path}` };
    case "sandboxListFiles":
      return { done: `Listed ${path}`, running: `Listing ${path}` };
    case "sandboxMoveFile":
      return { done: "Moved a file", running: "Moving a file" };
    case "sandboxDeleteFile":
      return { done: `Deleted ${path}`, running: `Deleting ${path}` };
    case "sandboxFileLink":
      return {
        done: `Created a link for ${path}`,
        running: `Creating a link for ${path}`,
      };
    case "sandboxPreviewLink": {
      const port = typeof input.port === "number" ? input.port : "?";
      return {
        done: `Opened a preview on port ${port}`,
        running: `Opening a preview on port ${port}`,
      };
    }
    case "sandboxStop":
      return { done: "Stopped the sandbox", running: "Stopping the sandbox" };
    case "sandboxStart":
      return { done: "Started the sandbox", running: "Starting the sandbox" };
    case "sandboxDelete":
      return { done: "Deleted the sandbox", running: "Deleting the sandbox" };
    case "sandboxList":
      return { done: "Listed sandboxes", running: "Listing sandboxes" };
    case "timerSet": {
      const delay = Number(input.delaySeconds);
      const when = Number.isFinite(delay) ? ` in ${formatDelay(delay)}` : "";
      return {
        done: `Set a check-back${when}`,
        running: `Setting a check-back${when}`,
      };
    }
    case "timerRecurring":
      return {
        done: "Scheduled a recurring check",
        running: "Scheduling a recurring check",
      };
    case "timerCancel":
      return { done: "Cancelled a timer", running: "Cancelling a timer" };
    case "timerList":
      return { done: "Checked timers", running: "Checking timers" };
    case "createTask":
      return {
        done: `Created task "${clip(str(input.title, "task"), 40)}"`,
        running: `Creating task "${clip(str(input.title, "task"), 40)}"`,
      };
    case "updateTask":
      return { done: "Updated a task", running: "Updating a task" };
    case "listTasks":
      return { done: "Listed tasks", running: "Listing tasks" };
    case "createPlan":
      return { done: "Created a plan", running: "Creating a plan" };
    case "getPlan":
      return { done: "Reviewed a plan", running: "Reviewing a plan" };
    case "updatePlanStep":
      return { done: "Updated a plan step", running: "Updating a plan step" };
    case "replanSteps":
      return { done: "Re-planned", running: "Re-planning" };
    case "saveMemory":
      return {
        done: `Saved "${clip(str(input.key, "a fact"), 40)}"`,
        running: `Saving "${clip(str(input.key, "a fact"), 40)}"`,
      };
    case "listMemory":
      return { done: "Read saved facts", running: "Reading saved facts" };
    case "forgetMemory":
      return {
        done: `Forgot "${clip(str(input.key, "a fact"), 40)}"`,
        running: `Forgetting "${clip(str(input.key, "a fact"), 40)}"`,
      };
    case "getTime":
      return { done: "Checked the time", running: "Checking the time" };
    case "convertTimeZone":
      return { done: "Converted time zones", running: "Converting time zones" };
    case "dateMath":
      return { done: "Calculated a date", running: "Calculating a date" };
    default: {
      // Unknown tools: name the action from the tool, and the target from the
      // first short text input, so the row still says what is happening.
      const label = name
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]/g, " ")
        .toLowerCase();
      const firstText = Object.values(input).find(
        (value): value is string =>
          typeof value === "string" && value.length > 0
      );
      const target = firstText ? `: ${clip(firstText, 50)}` : "";
      const title = label.charAt(0).toUpperCase() + label.slice(1);
      return {
        done: `${title}${target}`,
        running: `${title}${target}`,
      };
    }
  }
}

// Reads one tool part into one action row: its text, status, and any output
// worth showing on demand (command output, file contents, errors).
function toAction(part: AnyToolPart): Action {
  const name = getToolName(part);
  const input = asRecord(part.input);
  const output = asRecord(part.output);
  const copy = copyFor(name, input);
  const id = part.toolCallId;

  if (part.state === "output-error") {
    return {
      body: part.errorText
        ? { label: "Error", text: part.errorText }
        : undefined,
      id,
      status: "error",
      text: copy.done,
    };
  }

  if (part.state === "output-available") {
    const error = str(output.error);
    const exitCode = typeof output.exitCode === "number" ? output.exitCode : 0;
    if (error || exitCode !== 0) {
      const message = error || `Exited with code ${exitCode}`;
      const stdout = str(output.output);
      return {
        body: {
          label: "Error",
          text: stdout ? `${message}\n\n${stdout}` : message,
        },
        id,
        status: "error",
        text: copy.done,
      };
    }

    const body =
      name === "sandboxRun" && str(output.output)
        ? { label: "Output", text: str(output.output) }
        : name === "sandboxReadFile" && str(output.content)
          ? { label: "Contents", text: str(output.content) }
          : undefined;

    return { body, id, status: undefined, text: copy.done };
  }

  if (part.state === "input-streaming" || part.state === "input-available") {
    return { id, status: "running", text: copy.running };
  }

  // approval-requested and similar states: waiting, not running.
  return { id, status: "pending", text: copy.running };
}

function ActionIcon({ status }: { status: StepStatus }) {
  if (status === "running") {
    return <LoaderCircleIcon className="animate-spin" />;
  }
  if (status === "error") {
    return <CircleAlertIcon />;
  }
  if (status === "pending") {
    return <CircleIcon />;
  }
  return <CircleCheckIcon />;
}

// One action: the check mark and the action text sit on the same line. Only
// rows with output or an error can expand, so the list stays short by default.
function ActionRow({ action }: { action: Action }) {
  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? action.status === "error";
  const line = (
    <TraceLine status={action.status}>
      <TraceIcon>
        <ActionIcon status={action.status} />
      </TraceIcon>
      <TraceTitle>{action.text}</TraceTitle>
      {action.status === "error" ? (
        <TraceDescription className="text-destructive">Failed</TraceDescription>
      ) : null}
    </TraceLine>
  );

  if (!action.body) {
    return line;
  }

  return (
    <TraceCollapsible onOpenChange={setOpen} open={expanded}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <CodeBlock className="my-1 ml-1" size="sm">
          <CodeBlockContent className="max-h-64" wrap>
            {action.body.text}
          </CodeBlockContent>
        </CodeBlock>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

// A run of consecutive tool calls, shown as a plain list of actions. No step
// counts or summary header: each row says what the agent did.
export function ActivityTrace({ parts }: { parts: AnyToolPart[] }) {
  const actions = useMemo(() => parts.map(toAction), [parts]);

  return (
    <Trace>
      {actions.map((action) => (
        <ActionRow action={action} key={action.id} />
      ))}
    </Trace>
  );
}
