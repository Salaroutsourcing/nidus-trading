import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { quoteBodySchema, quoteStatusSchema } from "@/lib/quotations/schema";
import { getQuotation, setQuotationStatus, updateQuotation } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "quote-read", { limit: 120, windowMs: 10 * 60 * 1000 }, async () => {
    const { id } = await ctx.params;
    return NextResponse.json(await getQuotation(id));
  });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "quote-update", { limit: 60, windowMs: 10 * 60 * 1000 }, async () => {
    const { id } = await ctx.params;
    const body = await readJson(req);
    if (body && typeof body === "object" && "status" in body && Object.keys(body).length === 1) {
      const { status } = parseBody(quoteStatusSchema, body);
      return NextResponse.json(await setQuotationStatus(id, status));
    }
    return NextResponse.json(await updateQuotation(id, parseBody(quoteBodySchema, body)));
  });
}
