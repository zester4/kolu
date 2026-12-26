import type { Metadata } from "next";
import { requirePlatformOwner } from "@/lib/admin/guard";
import { loadDailySignups, loadPlatformTotals } from "@/lib/admin/stats";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Owner",
};

function Card({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-2 font-semibold text-3xl tabular-nums">
        {value.toLocaleString("en-US")}
      </p>
      {note ? (
        <p className="mt-1 text-muted-foreground text-xs">{note}</p>
      ) : null}
    </div>
  );
}

function SignupBars({ days }: { days: { day: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const width = 600;
  const height = 120;
  const gap = 4;
  const barWidth = (width - gap * (days.length - 1)) / days.length;
  return (
    <svg
      aria-label="New accounts per day, last 30 days"
      className="h-40 w-full"
      preserveAspectRatio="none"
      role="img"
      viewBox={`0 0 ${width} ${height}`}
    >
      {days.map((d, i) => {
        const h = (d.count / max) * (height - 4);
        return (
          <rect
            className="fill-primary"
            height={Math.max(h, d.count > 0 ? 2 : 0)}
            key={d.day}
            rx={2}
            width={barWidth}
            x={i * (barWidth + gap)}
            y={height - h}
          >
            <title>{`${d.day}: ${d.count}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

export default async function OwnerPage() {
  await requirePlatformOwner();
  const [totals, daily] = await Promise.all([
    loadPlatformTotals(),
    loadDailySignups(),
  ]);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <header>
        <h1 className="font-semibold text-2xl">Owner</h1>
        <p className="text-muted-foreground text-sm">
          Platform numbers across every account. Visible to the platform owner
          only.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Card label="Accounts" value={totals.accounts} />
        <Card label="Verified accounts" value={totals.verified} />
        <Card
          label="Guest sessions"
          note="Not signed up yet"
          value={totals.guests}
        />
        <Card label="New in last 7 days" value={totals.newLast7Days} />
        <Card label="New in last 30 days" value={totals.newLast30Days} />
        <Card
          label="Deletion requested"
          note="Waiting for purge"
          value={totals.pendingDeletion}
        />
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 font-medium">New accounts, last 30 days</h2>
        <SignupBars days={daily} />
        <div className="mt-2 flex justify-between text-muted-foreground text-xs">
          <span>{daily[0]?.day}</span>
          <span>{daily.at(-1)?.day}</span>
        </div>
      </section>
    </main>
  );
}
