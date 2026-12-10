import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { renderQuotationPdf } from "@/lib/quotations/pdf";
import { getQuotation, toPublic } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "quote-pdf", { limit: 40, windowMs: 10 * 60 * 1000 }, async () => {
    const { id } = await ctx.params;
    const pdf = await renderQuotationPdf(toPublic(await getQuotation(id)));
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="quotation.pdf"`,
      },
    });
  });
}
