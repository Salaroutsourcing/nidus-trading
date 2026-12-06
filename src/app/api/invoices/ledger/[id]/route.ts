import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { updateDraftSchema } from "@/lib/invoices/schema";
import { getInvoice, updateDraft } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };
const WRITE = { limit: 60, windowMs: 10 * 60 * 1000 };

export async function GET(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "read", { limit: 120, windowMs: 10 * 60 * 1000 }, async () => {
    const { id } = await ctx.params;
    return NextResponse.json(await getInvoice(id));
  });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  return adminInvoice(req, "update", WRITE, async (actor) => {
    const { id } = await ctx.params;
    const input = parseBody(updateDraftSchema, await readJson(req));
    const invoice = await updateDraft(id, input, actor);
    return NextResponse.json(invoice);
  });
}
