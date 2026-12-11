import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma, resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  mode: z.enum(["set", "adjust"]),
  value: z.number().int().min(-100000).max(100000),
});

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bulk stock request" },
      { status: 400 },
    );
  }

  const { ids, mode, value } = parsed.data;
  if (mode === "set" && value < 0) {
    return NextResponse.json({ error: "Stock cannot be negative." }, { status: 400 });
  }

  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, stock: true, name: true, sku: true },
  });
  if (products.length === 0) {
    return NextResponse.json({ error: "No matching products." }, { status: 404 });
  }

  const updates = products.map((product) => {
    const next =
      mode === "set" ? value : Math.max(0, product.stock + value);
    return { id: product.id, stock: next, name: product.name, sku: product.sku };
  });

  await prisma.$transaction(
    updates.map((row) =>
      prisma.product.update({ where: { id: row.id }, data: { stock: row.stock } }),
    ),
  );

  return NextResponse.json({
    updated: updates.length,
    products: updates,
  });
}
