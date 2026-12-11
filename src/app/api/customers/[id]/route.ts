import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getCustomerFile } from "@/lib/customers/service";
import { resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();
  const { id } = await ctx.params;
  const file = await getCustomerFile(id);
  if (!file) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  return NextResponse.json(file);
}
