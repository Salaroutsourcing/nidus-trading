import { NextResponse } from "next/server";
import { prisma, resolvePrisma } from "@/lib/prisma";

export async function GET() {
  await resolvePrisma();
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json(categories);
}
