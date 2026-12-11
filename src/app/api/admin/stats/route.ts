import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getDashboardMetrics } from "@/lib/admin/dashboard-metrics";
import { resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await resolvePrisma();
  const metrics = await getDashboardMetrics();
  return NextResponse.json(metrics);
}
