import { NextRequest, NextResponse } from "next/server";
import { adminInvoice, parseBody, readJson } from "@/lib/invoices/http";
import { draftSchema } from "@/lib/invoices/schema";
import { createDraft, listInvoices } from "@/lib/invoices/service";
import type { InvoiceKind } from "@/lib/invoices/totals";
import type { InvoiceStatus } from "@/lib/invoices/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const WRITE = { limit: 40, windowMs: 10 * 60 * 1000 };
const READ = { limit: 120, windowMs: 10 * 60 * 1000 };

function enumValue<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  if (!value) return undefined;
  return allowed.includes(value as T) ? (value as T) : undefined;
}

export async function GET(req: NextRequest) {
  return adminInvoice(req, "list", READ, async () => {
    const url = new URL(req.url);
    const yearRaw = url.searchParams.get("year");
    const year = yearRaw && yearRaw !== "all" ? Number(yearRaw) : undefined;
    const data = await listInvoices({
      q: url.searchParams.get("q") || undefined,
      kind: enumValue<InvoiceKind>(url.searchParams.get("kind"), ["COMMERCIAL", "SALES_TAX"]),
      status: enumValue<InvoiceStatus>(url.searchParams.get("status"), ["DRAFT", "ISSUED", "VOID"]),
      year: year && Number.isInteger(year) ? year : undefined,
      cursor: url.searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(data);
  });
}

export async function POST(req: NextRequest) {
  return adminInvoice(req, "create", WRITE, async (actor) => {
    const key = req.headers.get("idempotency-key")?.trim() || undefined;
    if (key && !/^[A-Za-z0-9_-]{8,80}$/.test(key)) {
      return NextResponse.json({ error: "Invalid idempotency key." }, { status: 400 });
    }
    const input = parseBody(draftSchema, await readJson(req));
    const invoice = await createDraft(
      {
        ...input,
        buyerRegistered: input.buyerRegistered ?? input.customer?.registered ?? false,
        poNumber: input.poNumber || "",
        notes: input.notes || "",
        terms: input.terms || "",
        paymentDetails: input.paymentDetails || "",
      },
      actor,
      key
    );
    return NextResponse.json(invoice);
  });
}
