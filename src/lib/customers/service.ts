import { prisma } from "@/lib/prisma";
import { cleanText } from "@/lib/invoices/format";
import { formatPhone, normalizeName, normalizePhone } from "@/lib/invoices/identity";
import { ensureLedgerSchema } from "@/lib/ledger-schema";

export function customerMatchKey(input: {
  name: string;
  phone?: string | null;
  company?: string | null;
  email?: string | null;
}) {
  const phone = normalizePhone(input.phone);
  if (phone.length >= 10) return `phone:${phone}`;
  const company = normalizeName(input.company || "");
  if (company.length >= 2) return `company:${company}`;
  const email = (input.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  return `name:${normalizeName(input.name) || "unknown"}`;
}

export async function attachInquiryCustomer(inquiryId: string) {
  await ensureLedgerSchema();
  const inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId } });
  if (!inquiry) return null;
  if (inquiry.customerId) {
    return prisma.shopCustomer.findUnique({ where: { id: inquiry.customerId } });
  }
  const matchKey = customerMatchKey(inquiry);
  const phone = formatPhone(inquiry.phone) || null;
  const existing = await prisma.shopCustomer.findUnique({ where: { matchKey } });
  const customer = existing
    ? await prisma.shopCustomer.update({
        where: { id: existing.id },
        data: {
          name: cleanText(inquiry.name, 120) || existing.name,
          company: inquiry.company?.trim() || existing.company,
          phone: phone || existing.phone,
          email: inquiry.email?.trim().toLowerCase() || existing.email,
        },
      })
    : await prisma.shopCustomer.create({
        data: {
          matchKey,
          name: cleanText(inquiry.name, 120) || "Customer",
          company: inquiry.company?.trim() || null,
          phone,
          email: inquiry.email?.trim().toLowerCase() || null,
          updatedAt: new Date(),
        },
      });
  await prisma.inquiry.update({
    where: { id: inquiry.id },
    data: { customerId: customer.id },
  });
  return customer;
}

async function linkLooseInquiries() {
  const loose = await prisma.inquiry.findMany({
    where: { customerId: null },
    take: 300,
    orderBy: { createdAt: "asc" },
  });
  for (const inquiry of loose) {
    await attachInquiryCustomer(inquiry.id);
  }
}

function money(value: number) {
  return Math.round(value * 100) / 100;
}

function quoteSell(quote: {
  discount: number;
  shipping: number;
  chargeSalesTax: boolean;
  salesTaxRate: number;
  items: Array<{ quantity: number; sellPrice: number }>;
}) {
  const subtotal = money(quote.items.reduce((sum, item) => sum + item.quantity * item.sellPrice, 0));
  const discount = money(Math.min(quote.discount, subtotal));
  const shipping = money(quote.shipping);
  const rate = quote.chargeSalesTax ? money(quote.salesTaxRate) : 0;
  const salesTax = quote.chargeSalesTax ? money(((subtotal - discount) * rate) / 100) : 0;
  return money(subtotal - discount + shipping + salesTax);
}

export async function listCustomers(query?: string) {
  await ensureLedgerSchema();
  await linkLooseInquiries();
  const q = query?.trim();
  const rows = await prisma.shopCustomer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { company: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: {
      inquiries: {
        orderBy: { createdAt: "desc" },
        include: { quotations: { select: { id: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return rows.map((row) => {
    const latest = row.inquiries[0];
    return {
      id: row.id,
      name: row.name,
      company: row.company || "",
      phone: row.phone || "",
      email: row.email || "",
      inquiries: row.inquiries.length,
      quotations: row.inquiries.reduce((sum, inquiry) => sum + inquiry.quotations.length, 0),
      latestSubject: latest?.subject || "",
      latestStatus: latest?.status || "",
    };
  });
}

export async function getCustomerFile(id: string) {
  await ensureLedgerSchema();
  await linkLooseInquiries();
  const row = await prisma.shopCustomer.findUnique({
    where: { id },
    include: {
      inquiries: {
        orderBy: { createdAt: "desc" },
        include: {
          quotations: {
            orderBy: { createdAt: "desc" },
            include: {
              items: { select: { quantity: true, sellPrice: true } },
            },
          },
        },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    company: row.company || "",
    phone: row.phone || "",
    email: row.email || "",
    inquiries: row.inquiries.map((inquiry) => ({
      id: inquiry.id,
      subject: inquiry.subject,
      message: inquiry.message,
      status: inquiry.status,
      productInterest: inquiry.productInterest || "",
      quantity: inquiry.quantity || "",
      reply: inquiry.reply || "",
      createdAt: inquiry.createdAt.toISOString(),
      quotations: inquiry.quotations.map((quote) => ({
        id: quote.id,
        number: quote.number,
        status: quote.status,
        sellTotal: quoteSell(quote),
      })),
    })),
  };
}
