import type { Metadata } from "next";
import { LiveRefresh } from "@/components/admin/live-refresh";
import {
  AlertList,
  BarChart,
  CohortTable,
  Feed,
  Funnel,
  Kpi,
  money,
  number,
  Panel,
  PlanCards,
} from "@/components/admin/panels";
import { requirePlatformOwner } from "@/lib/admin/guard";
import { percent } from "@/lib/admin/metrics";
import {
  loadAlerts,
  loadCohorts,
  loadDailyCalls,
  loadDailyCost,
  loadFeed,
  loadFunnel,
  loadRevenue,
  loadTotals,
} from "@/lib/admin/stats";
import { PLANS } from "@/lib/billing/plans";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Owner",
};

function change(now: number, before: number) {
  if (before === 0) {
    return now > 0 ? { text: `+${now} new`, tone: "good" as const } : null;
  }
  const diff = Math.round(((now - before) / before) * 100);
  return {
    text: `${diff >= 0 ? "+" : ""}${diff}% vs last week`,
    tone: diff >= 0 ? ("good" as const) : ("bad" as const),
  };
}

export default async function OwnerPage() {
  await requirePlatformOwner();
  const now = new Date();

  const [totals, revenue, cohorts, calls, cost, feed] = await Promise.all([
    loadTotals(),
    loadRevenue(),
    loadCohorts(now),
    loadDailyCalls(now),
    loadDailyCost(now),
    loadFeed(),
  ]);
  const [funnel, alerts] = await Promise.all([
    loadFunnel(totals.accounts),
    loadAlerts(totals, revenue),
  ]);

  const newWeek = change(totals.newLast7Days, totals.newPrev7Days);
  const activation = percent(totals.onboarded, totals.accounts);
  const costTotal = cost.reduce((sum, p) => sum + p.value, 0);
  const callsTotal = calls.reduce((sum, p) => sum + p.value, 0);
  const margin =
    revenue.mrrUsd > 0 ? revenue.mrrUsd - costTotal * (30 / 14) : null;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-xs uppercase tracking-widest">
            Owner
          </p>
          <h1 className="font-semibold text-3xl tracking-tight">Platform</h1>
          <p className="mt-1 text-muted-foreground text-sm">
            Every account and business, in one place. Only you can see this
            page.
          </p>
        </div>
        <LiveRefresh />
      </header>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Monthly revenue"
          sub={`${number(revenue.paying)} paying · from plan prices`}
          tone="good"
          value={money(revenue.mrrUsd)}
        />
        <Kpi
          label="Accounts"
          sub={newWeek?.text ?? "No new accounts this week"}
          tone={newWeek?.tone ?? "neutral"}
          value={number(totals.accounts)}
        />
        <Kpi
          label="Finished setup"
          sub={`${activation}% of accounts`}
          value={number(totals.onboarded)}
        />
        <Kpi
          label="Calls, last 14 days"
          sub={`${number(callsTotal)} calls`}
          value={number(callsTotal)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          note="Last 14 days"
          title="Calls per day"
        >
          <BarChart label="Calls per day, last 14 days" points={calls} />
        </Panel>
        <Panel note="Estimated" title="Margin">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Revenue / month</span>
              <span className="tabular-nums">{money(revenue.mrrUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Usage cost, 14 days</span>
              <span className="tabular-nums">{money(costTotal)}</span>
            </div>
            <div className="flex justify-between border-border border-t pt-3 font-medium">
              <span>Left after usage (30-day)</span>
              <span className="tabular-nums">
                {margin === null ? "—" : money(margin)}
              </span>
            </div>
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel note="Live counts" title="Plans">
          <PlanCards
            plans={PLANS.map((p) => ({
              count: revenue.counts[p.id],
              id: p.id,
              name: p.name,
              priceUsd: p.priceUsd,
            }))}
          />
        </Panel>
        <Panel note="Needs attention" title="Alerts">
          <AlertList alerts={alerts} />
        </Panel>
        <Panel note="Account to paying" title="Funnel">
          <Funnel steps={funnel} />
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          note="Share still active each week"
          title="Cohorts"
        >
          <CohortTable rows={cohorts} />
        </Panel>
        <Panel note="Latest first" title="Live feed">
          <Feed items={feed} />
        </Panel>
      </section>

      <footer className="pt-2 text-muted-foreground text-xs">
        Revenue uses the price list in code. Cost is the sum of recorded usage
        events.
      </footer>
    </main>
  );
}
