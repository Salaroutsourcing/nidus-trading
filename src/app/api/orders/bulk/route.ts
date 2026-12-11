import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { prisma, resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  status: z.string().refine((value): value is OrderStatus =>
    (ORDER_STATUSES as readonly string[]).includes(value),
  ),
});

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide ids and a valid status." }, { status: 400 });
  }

  const result = await prisma.order.updateMany({
    where: { id: { in: parsed.data.ids } },
    data: { status: parsed.data.status },
  });

  return NextResponse.json({ updated: result.count });
}
