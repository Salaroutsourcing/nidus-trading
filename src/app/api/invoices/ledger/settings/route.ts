import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { settingsSchema } from "@/lib/invoices/schema";
import { getInvoiceSettings, saveInvoiceSettings } from "@/lib/invoices/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  return adminInvoice(req, "settings-read", { limit: 60, windowMs: 10 * 60 * 1000 }, async () => {
    return NextResponse.json(await getInvoiceSettings());
  });
}

export async function PUT(req: NextRequest) {
  return adminInvoice(req, "settings-write", { limit: 20, windowMs: 10 * 60 * 1000 }, async () => {
    const input = parseBody(settingsSchema, await readJson(req));
    return NextResponse.json(await saveInvoiceSettings(input));
  });
}
