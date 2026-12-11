import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { listCustomers } from "@/lib/customers/service";
import { resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();
  const q = req.nextUrl.searchParams.get("q") || "";
  return NextResponse.json(await listCustomers(q));
}
