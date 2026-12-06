import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { fromOrderSchema } from "@/lib/invoices/schema";
import { createFromOrder } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return adminInvoice(req, "from-order", { limit: 30, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const input = parseBody(fromOrderSchema, await readJson(req));
    return NextResponse.json(await createFromOrder(input.orderId, actor));
  });
}
