import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { searchParties } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  return adminInvoice(req, "parties", { limit: 120, windowMs: 10 * 60 * 1000 }, async () => {
    const q = new URL(req.url).searchParams.get("q") || "";
    return NextResponse.json(await searchParties(q));
  });
}
