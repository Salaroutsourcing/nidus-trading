import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { quoteBodySchema } from "@/lib/quotations/schema";
import { createQuotation, listQuotations } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  return adminInvoice(req, "quote-list", { limit: 120, windowMs: 10 * 60 * 1000 }, async () => {
    return NextResponse.json(await listQuotations());
  });
}

export async function POST(req: NextRequest) {
  return adminInvoice(req, "quote-create", { limit: 40, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const input = parseBody(quoteBodySchema, await readJson(req));
    return NextResponse.json(await createQuotation(input, actor));
  });
}
