import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { getBillingParty, listBillingParties, searchParties } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  return adminInvoice(req, "parties", { limit: 120, windowMs: 10 * 60 * 1000 }, async () => {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (id) {
      const party = await getBillingParty(id);
      if (!party) {
        return NextResponse.json({ error: "Customer not found." }, { status: 404 });
      }
      return NextResponse.json(party);
    }
    const q = url.searchParams.get("q") || "";
    const suggest = url.searchParams.get("suggest") === "1";
    if (suggest) {
      return NextResponse.json(await searchParties(q));
    }
    return NextResponse.json(await listBillingParties(q));
  });
}
