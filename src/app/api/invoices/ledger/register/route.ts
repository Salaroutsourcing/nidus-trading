import { NextRequest, NextResponse } from "next/server";
import { adminInvoice } from "@/lib/invoices/http";
import { listRegister } from "@/lib/invoices/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  return adminInvoice(req, "register", { limit: 60, windowMs: 10 * 60 * 1000 }, async () => {
    const url = new URL(req.url);
    const yearRaw = url.searchParams.get("year");
    const year = yearRaw && yearRaw !== "all" ? Number(yearRaw) : undefined;
    return NextResponse.json(
      await listRegister({
        q: url.searchParams.get("q") || undefined,
        year: year && Number.isInteger(year) ? year : undefined,
      })
    );
  });
}
