import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma, resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await resolvePrisma();

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ orders: [], quotations: [], invoices: [] });
  }

  const [orders, quotations, invoices] = await Promise.all([
    prisma.order.findMany({
      where: {
        OR: [
          { orderNumber: { contains: q } },
          { customerName: { contains: q } },
          { customerEmail: { contains: q } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        status: true,
        total: true,
      },
    }),
    prisma.quotation.findMany({
      where: {
        OR: [
          { number: { contains: q } },
          { customerName: { contains: q } },
          { company: { contains: q } },
          { email: { contains: q } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        number: true,
        customerName: true,
        status: true,
      },
    }),
    prisma.salesInvoice.findMany({
      where: {
        OR: [
          { referenceNumber: { contains: q } },
          { party: { name: { contains: q } } },
          { party: { customerReference: { contains: q } } },
          { party: { ntn: { contains: q.replace(/\D/g, "") || q } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        kind: true,
        party: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    orders: orders.map((row) => ({
      id: row.id,
      label: row.orderNumber,
      detail: `${row.customerName} · ${row.status}`,
      href: `/admin/orders?q=${encodeURIComponent(row.orderNumber)}`,
    })),
    quotations: quotations.map((row) => ({
      id: row.id,
      label: row.number,
      detail: `${row.customerName} · ${row.status}`,
      href: `/admin/quotations/${row.id}`,
    })),
    invoices: invoices.map((row) => ({
      id: row.id,
      label: row.referenceNumber,
      detail: `${row.party.name} · ${row.kind} · ${row.status}`,
      href: `/admin/invoices/${row.id}`,
    })),
  });
}
