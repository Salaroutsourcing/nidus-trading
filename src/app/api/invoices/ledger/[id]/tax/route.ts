import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { taxModeSchema } from "@/lib/invoices/schema";
import { setTaxMode } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "tax", { limit: 60, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const { id } = await ctx.params;
    const input = parseBody(taxModeSchema, await readJson(req));
    const invoice = await setTaxMode(id, input.mode, actor, {
      applyFurtherTax: input.applyFurtherTax,
      salesTaxRate: input.salesTaxRate,
    });
    return NextResponse.json(invoice);
  });
}
