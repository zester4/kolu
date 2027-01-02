import { composioCallsFromTool } from "@/lib/composio/tool-calls";
import type { MissionAction } from "@/lib/missions/rules";

// Hard-coded critical actions. No model score can skip human approval for these
// when the owner chose Approve for me. Matching uses tool and action names, never
// words inside an email, chat message, or other payload body.

const MONEY =
  /(?:^|_)(?:PAY|PAYMENT|PAYMENTS|CHARGE|TRANSFER|WITHDRAW|PURCHASE|CHECKOUT|BUY|REFUND|PAYOUT)(?:_|$)/i;
const DELETE =
  /(?:^|_)(?:DELETE|REMOVE|DESTROY|TRASH|PURGE|REVOKE|WIPE|ARCHIVE_ALL|CANCEL_ALL)(?:_|$)/i;
const AUTH =
  /(?:^|_)(?:PASSWORD|PERMISSION|OAUTH|AUTHORIZE|REVOKE|ROLE|ACL|API_KEY|CREDENTIAL|ACCOUNT_CHANGE)(?:_|$)/i;
const AUTH_FACTOR = /(?:^|_)(?:MFA|2FA)(?:_|$)/i;
const LEGAL =
  /(?:^|_)(?:CONTRACT|LEGAL|COMMIT_TERMS|SIGN_AGREEMENT|NDA|LIEN)(?:_|$)/i;

export type CriticalCheckInput = {
  action?: MissionAction | string | null;
  name: string;
  payload?: unknown;
};

function innerNames(input: CriticalCheckInput): string[] {
  const names = [input.name];
  for (const call of composioCallsFromTool(input.name, input.payload)) {
    names.push(call.toolSlug);
  }
  if (/MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i.test(input.name)) {
    const visit = (value: unknown) => {
      if (!value || typeof value !== "object") {
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          visit(item);
        }
        return;
      }
      const record = value as Record<string, unknown>;
      for (const key of ["tool_slug", "toolSlug", "slug"]) {
        const slug = record[key];
        if (typeof slug === "string" && slug.trim()) {
          names.push(slug.trim());
        }
      }
      for (const nested of Object.values(record)) {
        if (nested && typeof nested === "object") {
          visit(nested);
        }
      }
    };
    visit(input.payload);
  }
  return [...new Set(names)];
}

function haystack(input: CriticalCheckInput): string {
  return innerNames(input).join(" ");
}

export function isCriticalAction(input: CriticalCheckInput): boolean {
  if (input.action === "pay" || input.action === "delete") {
    return true;
  }
  const text = haystack(input);
  return (
    MONEY.test(text) ||
    DELETE.test(text) ||
    AUTH.test(text) ||
    AUTH_FACTOR.test(text) ||
    LEGAL.test(text)
  );
}

export function criticalReason(input: CriticalCheckInput): string | null {
  if (!isCriticalAction(input)) {
    return null;
  }
  if (input.action === "delete" || DELETE.test(haystack(input))) {
    return "Deletions and removals always wait for the owner.";
  }
  if (input.action === "pay" || MONEY.test(haystack(input))) {
    return "Money movement, refunds, and payouts always wait for the owner.";
  }
  if (AUTH.test(haystack(input)) || AUTH_FACTOR.test(haystack(input))) {
    return "Auth, permission, and account changes always wait for the owner.";
  }
  return "Contracts and legal commitments always wait for the owner.";
}
