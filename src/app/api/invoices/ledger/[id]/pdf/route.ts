import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { renderInvoicePdf } from "@/lib/invoices/pdf";
import { invoicePdf } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "pdf", { limit: 60, windowMs: 10 * 60 * 1000 }, async () => {
    const { id } = await ctx.params;
    const { filename, document } = await invoicePdf(id);
    const pdf = await renderInvoicePdf(document);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}
