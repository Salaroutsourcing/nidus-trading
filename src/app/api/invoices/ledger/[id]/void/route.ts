import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { voidSchema } from "@/lib/invoices/schema";
import { voidInvoice } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "void", { limit: 30, windowMs: 10 * 60 * 1000 }, async (actor) => {
    const { id } = await ctx.params;
    const input = parseBody(voidSchema, await readJson(req));
    return NextResponse.json(await voidInvoice(id, input.reason, actor));
  });
}
