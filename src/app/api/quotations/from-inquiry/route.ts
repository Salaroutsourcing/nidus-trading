import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { fromInquirySchema } from "@/lib/quotations/schema";
import { quotationFromInquiry } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return adminInvoice(req, "quote-from-inquiry", { limit: 40, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const { inquiryId } = parseBody(fromInquirySchema, await readJson(req));
    return NextResponse.json(await quotationFromInquiry(inquiryId, actor));
  });
}
