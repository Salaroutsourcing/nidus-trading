import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma, resolvePrisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { notifyNewInquiry } from "@/lib/notify";
import { attachInquiryCustomer } from "@/lib/customers/service";
import { ensureLedgerSchema } from "@/lib/ledger-schema";

const inquirySchema = z.object({
  name: z.string().min(2, "Please enter your full name."),
  email: z.string().email("Please enter a valid email address."),
  phone: z.string().optional(),
  company: z.string().optional(),
  subject: z.string().min(3, "Please add a short subject."),
  message: z
    .string()
    .min(10, "Please describe your requirement in at least 10 characters."),
  productInterest: z.string().optional(),
  specification: z.string().optional(),
  quantity: z.string().optional(),
  // Hidden field: real users never fill this, bots usually do.
  website: z.string().max(0).optional(),
});

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await resolvePrisma();
    await ensureLedgerSchema();
    const inquiries = await prisma.inquiry.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        quotations: {
          select: { id: true, number: true, status: true },
          orderBy: { createdAt: "desc" },
        },
        salesInvoices: {
          where: { status: { not: "VOID" } },
          select: { id: true, referenceNumber: true, status: true, kind: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    return NextResponse.json(inquiries);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      const inquiries = await prisma.inquiry.findMany({ orderBy: { createdAt: "desc" } });
      return NextResponse.json(inquiries);
    }
    throw error;
  }
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "inquiry"), {
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many inquiries from this connection. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message || "Please check the form fields.";
    return NextResponse.json(
      { error: first, fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  // Silently accept honeypot hits so bots do not learn they were filtered.
  const { website: _website, specification, ...data } = parsed.data;
  if (_website) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const spec = specification?.trim();
  const productInterest = [data.productInterest?.trim(), spec]
    .filter(Boolean)
    .join(" — ");
  const message =
    spec && !data.message.toLowerCase().includes(spec.toLowerCase())
      ? `Required specification: ${spec}\n\n${data.message}`
      : data.message;

  const inquiry = await prisma.inquiry.create({
    data: {
      ...data,
      productInterest: productInterest || null,
      message,
      email: data.email.toLowerCase(),
      status: "NEW",
    },
  });
  await attachInquiryCustomer(inquiry.id).catch(() => null);

  await notifyNewInquiry({
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone,
    company: inquiry.company,
    subject: inquiry.subject,
    message: inquiry.message,
    productInterest: inquiry.productInterest,
    quantity: inquiry.quantity,
  });

  return NextResponse.json(inquiry, { status: 201 });
}
