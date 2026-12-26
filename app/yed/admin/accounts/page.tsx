import type { Metadata } from "next";
import { Suspense } from "react";
import { number, Panel } from "@/components/admin/panels";
import { requirePlatformOwner } from "@/lib/admin/guard";
import { loadAccounts } from "@/lib/admin/operations";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Accounts",
};

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

async function AccountsContent() {
  await requirePlatformOwner();
  const accounts = await loadAccounts();

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-semibold text-2xl tracking-tight">Accounts</h1>
        <p className="mt-1 text-muted-foreground text-sm">
          The 100 most recent accounts. Emails are masked.
        </p>
      </header>

      <Panel note={`${number(accounts.length)} shown`} title="Newest first">
        {accounts.length === 0 ? (
          <p className="text-muted-foreground text-sm">No accounts yet.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-border border-b text-left text-muted-foreground text-xs">
                  <th className="py-2 pr-3 font-normal">Email</th>
                  <th className="py-2 pr-3 font-normal">Signed up</th>
                  <th className="py-2 pr-3 font-normal">Setup</th>
                  <th className="py-2 pr-3 font-normal">Verified</th>
                  <th className="py-2 pr-3 font-normal">Plan</th>
                  <th className="py-2 pr-3 text-right font-normal">Chats</th>
                  <th className="py-2 pr-3 text-right font-normal">Calls</th>
                  <th className="py-2 text-right font-normal">Missions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr
                    className="border-border border-b last:border-0"
                    key={a.id}
                  >
                    <td className="py-2 pr-3">{a.email}</td>
                    <td className="py-2 pr-3 text-muted-foreground tabular-nums">
                      {dateFmt.format(a.createdAt)}
                    </td>
                    <td className="py-2 pr-3">
                      {a.onboarded ? "Finished" : "Not yet"}
                    </td>
                    <td className="py-2 pr-3">{a.verified ? "Yes" : "No"}</td>
                    <td className="py-2 pr-3">
                      {a.plan ? `${a.plan} · ${a.status ?? "active"}` : "None"}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {number(a.chats)}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {number(a.calls)}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {number(a.missions)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function AccountsSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-14 w-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-96 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function AccountsPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Suspense fallback={<AccountsSkeleton />}>
        <AccountsContent />
      </Suspense>
    </main>
  );
}
