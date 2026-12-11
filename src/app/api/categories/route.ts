import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma, resolvePrisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const categoryBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  image: z.string().trim().max(1000).optional().nullable(),
  icon: z.string().trim().max(1000).optional().nullable(),
  featured: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  slug: z.string().trim().min(1).max(160).optional(),
});

const reorderBody = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(200),
});

async function uniqueCategorySlug(base: string, excludeId?: string) {
  let slug = slugify(base) || "category";
  let n = 0;
  while (true) {
    const candidate = n === 0 ? slug : `${slug}-${n}`;
    const existing = await prisma.category.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    n += 1;
  }
}

export async function GET() {
  await resolvePrisma();
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json(categories);
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();

  const parsed = categoryBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid category" }, { status: 400 });
  }

  const data = parsed.data;
  const maxSort = await prisma.category.aggregate({ _max: { sortOrder: true } });
  const sortOrder = data.sortOrder ?? (maxSort._max.sortOrder ?? -1) + 1;
  const slug = await uniqueCategorySlug(data.slug || data.name);

  const category = await prisma.category.create({
    data: {
      name: data.name,
      slug,
      description: data.description || null,
      image: data.image || null,
      icon: data.icon || null,
      featured: data.featured ?? false,
      sortOrder,
    },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json(category, { status: 201 });
}

/** Batch reorder: orderedIds[0] becomes sortOrder 0, etc. */
export async function PATCH(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();

  const parsed = reorderBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide orderedIds." }, { status: 400 });
  }

  await prisma.$transaction(
    parsed.data.orderedIds.map((id, index) =>
      prisma.category.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );

  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json(categories);
}
