import { NextResponse } from "next/server";
import { renderQuotationPdf } from "@/lib/quotations/pdf";
import { publicQuotation } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const quote = await publicQuotation(token);
  if (!quote) return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
  const pdf = await renderQuotationPdf(quote);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${quote.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
