import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { BusinessWorkspace } from "@/components/business/business-workspace";
import {
  getBlueprint,
  getBusinessDashboard,
} from "@/lib/business-artifacts/store";
import type { BlueprintData } from "@/lib/business-artifacts/types";

export default async function BusinessPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const [blueprint, dashboard] = await Promise.all([
    getBlueprint(session.user.id),
    getBusinessDashboard(session.user.id),
  ]);

  return (
    <BusinessWorkspace
      dashboard={{
        activeMissionsList: dashboard.activeMissionsList.map((item) => ({
          ...item,
          updatedAt: item.updatedAt.toISOString(),
        })),
        metrics: dashboard.metrics,
        pendingApprovalsList: dashboard.pendingApprovalsList.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })),
        recentTasks: dashboard.recentTasks.map((item) => ({
          ...item,
          dueAt: item.dueAt?.toISOString() ?? null,
          updatedAt: item.updatedAt.toISOString(),
        })),
      }}
      initialBlueprint={
        blueprint
          ? {
              ...blueprint,
              approvedAt: blueprint.approvedAt?.toISOString() ?? null,
              createdAt: blueprint.createdAt.toISOString(),
              data: blueprint.data as BlueprintData,
              revisions: blueprint.revisions.map((revision) => ({
                createdAt: revision.createdAt.toISOString(),
                id: revision.id,
                status: revision.status,
                version: revision.version,
              })),
              updatedAt: blueprint.updatedAt.toISOString(),
            }
          : null
      }
    />
  );
}
