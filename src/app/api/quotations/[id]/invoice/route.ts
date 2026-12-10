import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { quotationToInvoice } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "quote-invoice", { limit: 30, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const { id } = await ctx.params;
    return NextResponse.json(await quotationToInvoice(id, actor));
  });
}
