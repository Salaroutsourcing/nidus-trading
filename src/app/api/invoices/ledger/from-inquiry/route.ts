import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { fromInquirySchema } from "@/lib/invoices/schema";
import { createFromInquiry } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return adminInvoice(req, "from-inquiry", { limit: 30, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const input = parseBody(fromInquirySchema, await readJson(req));
    return NextResponse.json(await createFromInquiry(input.inquiryId, actor));
  });
}
