"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  type BlueprintData,
  EMPTY_BLUEPRINT,
} from "@/lib/business-artifacts/types";
import { cn } from "@/lib/utils";

type Revision = {
  createdAt: string;
  id: string;
  status: string;
  version: number;
};

type Blueprint = {
  approvedAt: string | null;
  createdAt: string;
  data: BlueprintData;
  id: string;
  revisions: Revision[];
  status: "draft" | "approved";
  updatedAt: string;
  version: number;
};

type Metrics = {
  activeMissions: number;
  activePlans: number;
  completedTasks: number;
  openTasks: number;
  overdueTasks: number;
  pendingApprovals: number;
};

type Dashboard = {
  activeMissionsList: {
    cycles: number;
    id: string;
    status: string;
    title: string;
    updatedAt: string;
  }[];
  metrics: Metrics;
  pendingApprovalsList: {
    action: string;
    createdAt: string;
    id: string;
    summary: string;
  }[];
  recentTasks: {
    dueAt: string | null;
    id: string;
    priority: string;
    status: string;
    title: string;
    updatedAt: string;
  }[];
};

function splitLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function Input(props: React.ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn(
        "h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
        props.className
      )}
    />
  );
}

export function BusinessWorkspace({
  initialBlueprint,
  dashboard,
}: {
  initialBlueprint: Blueprint | null;
  dashboard: Dashboard;
}) {
  const [blueprint, setBlueprint] = useState<Blueprint | null>(
    initialBlueprint
  );
  const [data, setData] = useState<BlueprintData>(
    initialBlueprint?.data ?? EMPTY_BLUEPRINT
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"overview" | "blueprint" | "history">(
    "overview"
  );

  const handleOverviewTab = useCallback(() => setTab("overview"), []);
  const handleBlueprintTab = useCallback(() => setTab("blueprint"), []);
  const handleHistoryTab = useCallback(() => setTab("history"), []);
  const handleCompanyNameChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setData((current) => ({ ...current, companyName: event.target.value })),
    []
  );
  const handleIndustryChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setData((current) => ({ ...current, industry: event.target.value })),
    []
  );
  const handleWebsiteChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setData((current) => ({ ...current, website: event.target.value })),
    []
  );
  const handleDescriptionChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({ ...current, description: event.target.value })),
    []
  );
  const handleBusinessModelChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({ ...current, businessModel: event.target.value })),
    []
  );
  const handleCurrencyChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setData((current) => ({
        ...current,
        currency: event.target.value.toUpperCase(),
      })),
    []
  );
  const handleTimeZoneChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setData((current) => ({ ...current, timeZone: event.target.value })),
    []
  );
  const handleLocationsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        locations: splitLines(event.target.value),
      })),
    []
  );
  const handleTeamRolesChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        teamRoles: splitLines(event.target.value).map((line) => {
          const [role = "", owner = "", responsibilities = ""] = line
            .split("|")
            .map((part) => part.trim());
          return { owner, responsibilities, role };
        }),
      })),
    []
  );
  const handleRevenueStreamsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        revenueStreams: splitLines(event.target.value).map((line) => {
          const [
            name = "",
            model = "",
            price = "",
            currency = "USD",
            cadence = "",
          ] = line.split("|").map((part) => part.trim());
          return {
            cadence,
            currency: currency.toUpperCase(),
            model,
            name,
            price,
          };
        }),
      })),
    []
  );
  const handlePoliciesChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        policies: splitLines(event.target.value).map((line) => {
          const [name = "", category = "", rule = ""] = line
            .split("|")
            .map((part) => part.trim());
          return { category, name, rule };
        }),
      })),
    []
  );
  const handleWorkflowsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        workflows: splitLines(event.target.value).map((line) => {
          const [name = "", trigger = "", steps = ""] = line
            .split("|")
            .map((part) => part.trim());
          return {
            name,
            steps: steps
              .split(";")
              .map((step) => step.trim())
              .filter(Boolean),
            trigger,
          };
        }),
      })),
    []
  );
  const handleProductsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        products: splitLines(event.target.value),
      })),
    []
  );
  const handleSegmentsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        customerSegments: splitLines(event.target.value),
      })),
    []
  );
  const handlePrinciplesChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        operatingPrinciples: splitLines(event.target.value),
      })),
    []
  );
  const handleGoalsChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        goals: splitLines(event.target.value).map((line) => {
          const [name, metric = "", target = ""] = line
            .split("|")
            .map((part) => part.trim());
          return { metric, name, target };
        }),
      })),
    []
  );
  const handleApprovalRulesChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setData((current) => ({
        ...current,
        approvalRules: splitLines(event.target.value).map((line) => {
          const [action, policy = "approval required", limit = ""] = line
            .split("|")
            .map((part) => part.trim());
          return {
            action,
            limit,
            requiresApproval: !policy.toLowerCase().includes("pre-approved"),
          };
        }),
      })),
    []
  );
  const handleOpenBlueprint = useCallback(() => setTab("blueprint"), []);

  const save = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/business/blueprint", {
        body: JSON.stringify({
          expectedVersion: blueprint?.version ?? 0,
          ...data,
        }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Could not save the Blueprint");
      }
      setBlueprint(result.blueprint);
      setData(result.blueprint.data);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the Blueprint"
      );
    } finally {
      setSaving(false);
    }
  }, [data, blueprint?.version]);

  const approve = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/business/blueprint", {
        body: JSON.stringify({
          action: "approve",
          expectedVersion: blueprint?.version,
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Could not approve the Blueprint");
      }
      setBlueprint(result.blueprint);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not approve the Blueprint"
      );
    } finally {
      setSaving(false);
    }
  }, [blueprint?.version]);

  const restoreRevision = useCallback(
    async (version: number) => {
      if (!blueprint) {
        return;
      }
      setSaving(true);
      setError("");
      try {
        const response = await fetch("/api/business/blueprint", {
          body: JSON.stringify({
            action: "restore",
            expectedVersion: blueprint.version,
            version,
          }),
          headers: { "content-type": "application/json" },
          method: "POST",
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "Could not restore revision");
        }
        setBlueprint(result.blueprint);
        setData(result.blueprint.data);
        setTab("blueprint");
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Could not restore revision"
        );
      } finally {
        setSaving(false);
      }
    },
    [blueprint]
  );

  const handleRestoreRevision = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      const version = Number(event.currentTarget.dataset.version);
      if (Number.isSafeInteger(version) && version > 0) {
        await restoreRevision(version);
      }
    },
    [restoreRevision]
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Business workspace
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Your business, understood.
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Give Kolu an accurate operating model, then use live work signals to
            decide what needs attention.
          </p>
        </div>
        <Badge
          variant={blueprint?.status === "approved" ? "default" : "secondary"}
        >
          {blueprint
            ? `Blueprint v${blueprint.version} · ${blueprint.status}`
            : "Blueprint not set up"}
        </Badge>
      </div>

      <div className="mt-6 flex gap-1 border-b">
        <button
          className={cn(
            "border-b-2 px-3 py-2 text-sm capitalize",
            tab === "overview"
              ? "border-primary font-medium"
              : "border-transparent text-muted-foreground"
          )}
          onClick={handleOverviewTab}
          type="button"
        >
          Command center
        </button>
        <button
          className={cn(
            "border-b-2 px-3 py-2 text-sm capitalize",
            tab === "blueprint"
              ? "border-primary font-medium"
              : "border-transparent text-muted-foreground"
          )}
          onClick={handleBlueprintTab}
          type="button"
        >
          Blueprint
        </button>
        <button
          className={cn(
            "border-b-2 px-3 py-2 text-sm capitalize",
            tab === "history"
              ? "border-primary font-medium"
              : "border-transparent text-muted-foreground"
          )}
          onClick={handleHistoryTab}
          type="button"
        >
          History
        </button>
      </div>

      {tab === "overview" ? (
        <section className="pt-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [
                "Open work",
                dashboard.metrics.openTasks,
                "Tasks not yet completed",
              ],
              [
                "Overdue",
                dashboard.metrics.overdueTasks,
                "Open tasks past their due date",
              ],
              [
                "Active plans",
                dashboard.metrics.activePlans,
                "Plans currently in progress",
              ],
              [
                "Completed tasks",
                dashboard.metrics.completedTasks,
                "Recorded completed tasks",
              ],
              [
                "Active missions",
                dashboard.metrics.activeMissions,
                "Background work in progress",
              ],
              [
                "Pending approvals",
                dashboard.metrics.pendingApprovals,
                "Waiting for your decision",
              ],
            ].map(([label, value, hint]) => (
              <div className="rounded-xl border bg-card p-4" key={label}>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-3xl font-semibold tabular-nums">
                  {value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <h2 className="font-medium">Business context</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {blueprint?.data.companyName ||
                  "Complete the Blueprint so Kolu knows which business it is supporting."}
              </p>
              <Button
                className="mt-4"
                onClick={handleOpenBlueprint}
                variant="outline"
              >
                Set up Blueprint
              </Button>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <h2 className="font-medium">Operational signal</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {dashboard.metrics.overdueTasks
                  ? `${dashboard.metrics.overdueTasks} overdue task(s) need attention.`
                  : "No overdue tasks are currently recorded."}{" "}
                These figures come from Kolu's task and plan records.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                This is a live snapshot at page load, not a financial report.
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-medium">Work needing attention</h2>
                <Link
                  className="text-xs text-muted-foreground hover:text-foreground"
                  href="/workbook?tab=tasks"
                >
                  All tasks
                </Link>
              </div>
              <div className="mt-3 grid gap-2">
                {dashboard.recentTasks.length ? (
                  dashboard.recentTasks.map((item) => (
                    <div
                      className="flex items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
                      key={item.id}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.priority} priority · {item.status}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs text-muted-foreground">
                        {item.dueAt
                          ? new Date(item.dueAt).toLocaleDateString()
                          : "No due date"}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No open tasks recorded.
                  </p>
                )}
              </div>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-medium">Active missions</h2>
                <Link
                  className="text-xs text-muted-foreground hover:text-foreground"
                  href="/missions"
                >
                  View missions
                </Link>
              </div>
              <div className="mt-3 grid gap-2">
                {dashboard.activeMissionsList.length ? (
                  dashboard.activeMissionsList.map((item) => (
                    <div
                      className="flex items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
                      key={item.id}
                    >
                      <p className="min-w-0 truncate text-sm font-medium">
                        {item.title}
                      </p>
                      <Badge variant="secondary">{item.status}</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No active missions.
                  </p>
                )}
              </div>
            </div>
            <div className="rounded-xl border bg-card p-4 lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-medium">Pending approvals</h2>
                <Link
                  className="text-xs text-muted-foreground hover:text-foreground"
                  href="/missions"
                >
                  Review approvals
                </Link>
              </div>
              <div className="mt-3 grid gap-2">
                {dashboard.pendingApprovalsList.length ? (
                  dashboard.pendingApprovalsList.map((item) => (
                    <div
                      className="flex items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
                      key={item.id}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {item.action.replaceAll("_", " ")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No approvals waiting for you.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {tab === "blueprint" ? (
        <section className="max-w-3xl pt-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Business Blueprint</h2>
            <p className="text-sm text-muted-foreground">
              The approved operating context Kolu should consult before planning
              or acting. Saving creates a new draft revision; approval is a
              separate step.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="company-name">Company name</label>
              <Input
                id="company-name"
                onChange={handleCompanyNameChange}
                placeholder="Your company"
                value={data.companyName}
              />
            </div>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="business-industry">Industry</label>
              <Input
                id="business-industry"
                onChange={handleIndustryChange}
                placeholder="Industry"
                value={data.industry}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-website">Website</label>
              <Input
                id="business-website"
                onChange={handleWebsiteChange}
                placeholder="https://"
                value={data.website}
              />
            </div>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="business-currency">
                Operating currency (ISO 4217)
              </label>
              <Input
                id="business-currency"
                maxLength={3}
                onChange={handleCurrencyChange}
                placeholder="USD"
                value={data.currency}
              />
            </div>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="business-time-zone">Time zone</label>
              <Input
                id="business-time-zone"
                onChange={handleTimeZoneChange}
                placeholder="Africa/Accra"
                value={data.timeZone}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-model">Business model</label>
              <Textarea
                id="business-model"
                onChange={handleBusinessModelChange}
                placeholder="How the business creates value, serves customers and earns revenue."
                rows={3}
                value={data.businessModel}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-locations">
                Locations and service areas
              </label>
              <Textarea
                id="business-locations"
                onChange={handleLocationsChange}
                placeholder="One location or service area per line"
                rows={3}
                value={data.locations.join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-team-roles">
                Team roles and responsibilities
              </label>
              <Textarea
                id="business-team-roles"
                onChange={handleTeamRolesChange}
                placeholder="Role | Owner | Responsibilities — one role per line"
                rows={4}
                value={data.teamRoles
                  .map(
                    (item) =>
                      `${item.role} | ${item.owner} | ${item.responsibilities}`
                  )
                  .join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-revenue-streams">
                Revenue streams and pricing
              </label>
              <Textarea
                id="business-revenue-streams"
                onChange={handleRevenueStreamsChange}
                placeholder="Name | Model | Price | Currency | Billing cadence — one stream per line"
                rows={4}
                value={data.revenueStreams
                  .map(
                    (item) =>
                      `${item.name} | ${item.model} | ${item.price} | ${item.currency} | ${item.cadence}`
                  )
                  .join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-policies">
                Operating policies
              </label>
              <Textarea
                id="business-policies"
                onChange={handlePoliciesChange}
                placeholder="Policy | Category | Rule — one policy per line"
                rows={4}
                value={data.policies
                  .map(
                    (item) => `${item.name} | ${item.category} | ${item.rule}`
                  )
                  .join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-workflows">
                Core business workflows
              </label>
              <Textarea
                id="business-workflows"
                onChange={handleWorkflowsChange}
                placeholder="Workflow | Trigger | Step 1; Step 2; Step 3 — one workflow per line"
                rows={4}
                value={data.workflows
                  .map(
                    (item) =>
                      `${item.name} | ${item.trigger} | ${item.steps.join("; ")}`
                  )
                  .join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-description">
                What the business does
              </label>
              <Textarea
                id="business-description"
                onChange={handleDescriptionChange}
                placeholder="Describe the business, customers and value proposition."
                rows={3}
                value={data.description}
              />
            </div>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="business-products">Products and services</label>
              <Textarea
                id="business-products"
                onChange={handleProductsChange}
                placeholder="One item per line"
                rows={4}
                value={data.products.join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor="business-segments">Customer segments</label>
              <Textarea
                id="business-segments"
                onChange={handleSegmentsChange}
                placeholder="One segment per line"
                rows={4}
                value={data.customerSegments.join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-principles">Operating principles</label>
              <Textarea
                id="business-principles"
                onChange={handlePrinciplesChange}
                placeholder="Policies, service standards and non-negotiable rules. One per line."
                rows={4}
                value={data.operatingPrinciples.join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-goals">Goals and targets</label>
              <Textarea
                id="business-goals"
                onChange={handleGoalsChange}
                placeholder="Grow recurring revenue | MRR | $20,000"
                rows={4}
                value={data.goals
                  .map((goal) =>
                    [goal.name, goal.metric, goal.target].join(" | ")
                  )
                  .join("\n")}
              />
            </div>
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <label htmlFor="business-approval-rules">Approval rules</label>
              <Textarea
                id="business-approval-rules"
                onChange={handleApprovalRulesChange}
                placeholder="Send external email | approval required | Any recipient"
                rows={4}
                value={data.approvalRules
                  .map((rule) =>
                    [
                      rule.action,
                      rule.requiresApproval
                        ? "approval required"
                        : "pre-approved",
                      rule.limit ?? "",
                    ].join(" | ")
                  )
                  .join("\n")}
              />
            </div>
          </div>
          {error ? (
            <p className="mt-3 text-sm text-destructive">{error}</p>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              disabled={saving || !data.companyName.trim()}
              onClick={save}
            >
              {saving ? "Saving…" : "Save draft revision"}
            </Button>
            <Button
              disabled={saving || !blueprint || blueprint.status === "approved"}
              onClick={approve}
              variant="outline"
            >
              Approve current revision
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Only the signed-in account owner can read or change this Blueprint
            in this release. Team roles and delegated approvals are not yet
            enabled.
          </p>
        </section>
      ) : null}

      {tab === "history" ? (
        <section className="max-w-3xl pt-5">
          <h2 className="font-semibold">Revision history</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Each save creates an immutable revision. Approval marks the current
            revision as approved.
          </p>
          <div className="mt-4 grid gap-2">
            {blueprint?.revisions.map((revision) => (
              <div
                className="flex items-center justify-between rounded-lg border p-3"
                key={revision.id}
              >
                <div>
                  <p className="text-sm font-medium">
                    Revision {revision.version}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(revision.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      revision.status === "approved" ? "default" : "secondary"
                    }
                  >
                    {revision.status}
                  </Badge>
                  <Button
                    data-version={revision.version}
                    disabled={saving || revision.version === blueprint.version}
                    onClick={handleRestoreRevision}
                    size="sm"
                    variant="outline"
                  >
                    Restore as draft
                  </Button>
                </div>
              </div>
            )) ?? (
              <p className="text-sm text-muted-foreground">No revisions yet.</p>
            )}
          </div>
        </section>
      ) : null}
    </main>
  );
}
