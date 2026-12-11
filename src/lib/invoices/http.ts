import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { InvoiceError } from "@/lib/invoices/errors";
import { resolvePrisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { firstIssue } from "@/lib/invoices/schema";

export async function readJson(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    throw new InvoiceError("Invalid request body.", 400);
  }
  return body;
}

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new InvoiceError(firstIssue(parsed.error), 400);
  return parsed.data;
}

export async function adminInvoice(
  req: NextRequest,
  scope: string,
  budget: { limit: number; windowMs: number },
  run: (actor: string) => Promise<NextResponse>
) {
  const session = await requireAdmin();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const actor = session.user.email || "admin";
  const gate = rateLimit(clientKey(req, `invoice:${scope}:${actor}`), budget);
  if (!gate.ok) {
    return NextResponse.json(
      { error: "Too many invoice actions. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }
  try {
    await resolvePrisma();
    return await run(actor);
  } catch (error) {
    if (error instanceof InvoiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[invoices]", error);
    return NextResponse.json(
      { error: "Could not complete that invoice action." },
      { status: 500 }
    );
  }
}
