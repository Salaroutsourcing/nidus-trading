import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { prisma, resolvePrisma } from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/utils";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { notifyNewQuoteRequest } from "@/lib/notify";
import { findWorkshopProduct } from "@/lib/workshop-tools";
import { ensureLedgerSchema } from "@/lib/ledger-schema";

const orderSchema = z.object({
  customerName: z.string().min(2),
  customerEmail: z.string().email(),
  customerPhone: z.string().min(7),
  company: z.string().optional(),
  shippingAddress: z.string().min(5),
  city: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await resolvePrisma();
  await ensureLedgerSchema();
  const orders = await prisma.order.findMany({
    include: {
      items: true,
      salesInvoices: {
        where: { status: { not: "VOID" } },
        select: { id: true, referenceNumber: true, status: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(orders);
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "order"), {
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many quote requests from this connection. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message || "Please check the form fields.";
    return NextResponse.json({ error: first }, { status: 400 });
  }

  const session = await auth();
  await resolvePrisma();
  const data = parsed.data;
  const productIds = data.items.map((i) => i.productId);
  const listedId = (id: string) => id.startsWith("tool-") || id.startsWith("item-");
  const dbIds = productIds.filter((id) => !listedId(id));
  const products = dbIds.length
    ? await prisma.product.findMany({
        where: { id: { in: dbIds }, active: true },
      })
    : [];
  const listed = productIds.map((id) => {
    const stored = products.find((product) => product.id === id);
    if (stored) return stored;
    return findWorkshopProduct(id);
  });

  if (listed.some((product) => !product)) {
    return NextResponse.json({ error: "Invalid products in quote list" }, { status: 400 });
  }

  // Inquiry-first: store trackable quote request without public pricing / stock deduction
  const lineItems = data.items.map((item, index) => {
    const product = listed[index]!;
    return {
      productId: product.id.startsWith("tool-") || product.id.startsWith("item-") ? null : product.id,
      name: product.name,
      sku: product.sku,
      price: 0,
      quantity: item.quantity,
      total: 0,
    };
  });

  const itemSummary = lineItems
    .map((i) => `${i.name} × ${i.quantity} (${i.sku})`)
    .join("; ");

  try {
    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId: session?.user?.id,
          customerName: data.customerName,
          customerEmail: data.customerEmail.toLowerCase(),
          customerPhone: data.customerPhone,
          company: data.company,
          shippingAddress: data.shippingAddress,
          city: data.city,
          notes: data.notes,
          status: "PENDING",
          subtotal: 0,
          discount: 0,
          tax: 0,
          shipping: 0,
          total: 0,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      await tx.inquiry.create({
        data: {
          name: data.customerName,
          email: data.customerEmail.toLowerCase(),
          phone: data.customerPhone,
          company: data.company,
          subject: `Quote request ${created.orderNumber}`,
          message: [
            data.notes || "Quote request submitted from catalog quote list.",
            `Items: ${itemSummary}`,
            `Address: ${data.shippingAddress}${data.city ? `, ${data.city}` : ""}`,
          ].join("\n\n"),
          productInterest: itemSummary.slice(0, 500),
          quantity: String(lineItems.reduce((s, i) => s + i.quantity, 0)),
          status: "NEW",
          userId: session?.user?.id,
        },
      });

      return created;
    });

    await notifyNewQuoteRequest({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      company: order.company,
      city: order.city,
      shippingAddress: order.shippingAddress,
      notes: order.notes,
      itemSummary,
    });

    return NextResponse.json(order, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Quote request failed" },
      { status: 400 }
    );
  }
}
