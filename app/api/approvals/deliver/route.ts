import { deliverApprovalCard } from "@/lib/approvals/deliver";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

export const maxDuration = 60;

async function handler(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    approvalId?: unknown;
  } | null;
  if (typeof body?.approvalId !== "string") {
    return Response.json({ error: "approvalId required" }, { status: 400 });
  }
  const result = await deliverApprovalCard(body.approvalId);
  return Response.json(result);
}

export const POST = verifyQStashAppRouter(handler);
