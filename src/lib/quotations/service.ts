import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { InvoiceError } from "@/lib/invoices/errors";
import { businessYear, cleanText, emptyToNull } from "@/lib/invoices/format";
import { createDraft } from "@/lib/invoices/service";
import { ensureLedgerSchema } from "@/lib/ledger-schema";
import type { QuoteBody } from "@/lib/quotations/schema";
import type {
  QuoteAdmin,
  QuoteExpenseAdmin,
  QuoteLineAdmin,
  QuoteListItem,
  QuotePublic,
  QuoteStatus,
} from "@/lib/quotations/types";

const LOCKED = new Set(["ACCEPTED", "DECLINED", "EXPIRED", "INVOICED"]);

function money(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

function qty(value: number) {
  return Math.round(value * 1000) / 1000;
}

function readyError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
    throw new InvoiceError(
      "Quotations are not on this database yet. Run npx prisma db push, then reload.",
      503
    );
  }
  throw error;
}

async function nextNumber(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<Array<{ lastNumber: number | bigint }>>`
    INSERT INTO "InvoiceSequence" ("id", "lastNumber", "updatedAt")
    VALUES (${id}, 1, NOW())
    ON CONFLICT ("id") DO UPDATE
    SET "lastNumber" = "InvoiceSequence"."lastNumber" + 1,
        "updatedAt" = NOW()
    RETURNING "lastNumber"
  `;
  const raw = rows[0]?.lastNumber;
  const value = typeof raw === "bigint" ? Number(raw) : Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new InvoiceError("Could not allocate a quotation number.", 500);
  }
  return value;
}

function quoteNumber(year: number, sequence: number) {
  return `NT-Q-${year}-${String(sequence).padStart(6, "0")}`;
}

type RecordWithLines = Prisma.QuotationGetPayload<{
  include: { items: true; expenses: true };
}>;

function present(record: RecordWithLines): QuoteAdmin {
  const items: QuoteLineAdmin[] = [...record.items]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => {
      const quantity = qty(item.quantity);
      const sellPrice = money(item.sellPrice);
      const buyPrice = money(item.buyPrice);
      const lineExpense = money(item.lineExpense);
      return {
        description: item.description,
        sku: item.sku || "",
        unit: item.unit || "Nos",
        quantity,
        sellPrice,
        amount: money(quantity * sellPrice),
        sourceName: item.sourceName || "",
        sourceRef: item.sourceRef || "",
        buyPrice,
        lineExpense,
        lineCost: money(quantity * (buyPrice + lineExpense)),
      };
    });
  const expenses: QuoteExpenseAdmin[] = [...record.expenses]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((expense) => ({
      label: expense.label,
      amount: money(expense.amount),
      note: expense.note || "",
    }));
  const sellSubtotal = money(items.reduce((sum, item) => sum + item.amount, 0));
  const discount = money(Math.min(record.discount, sellSubtotal));
  const shipping = money(record.shipping);
  const rate = record.chargeSalesTax ? money(record.salesTaxRate) : 0;
  const salesTax = record.chargeSalesTax ? money(((sellSubtotal - discount) * rate) / 100) : 0;
  const sellTotal = money(sellSubtotal - discount + shipping + salesTax);
  const costTotal = money(items.reduce((sum, item) => sum + item.lineCost, 0));
  const expenseTotal = money(expenses.reduce((sum, expense) => sum + expense.amount, 0));
  const margin = money(sellSubtotal - discount + shipping - costTotal - expenseTotal);
  const base = sellSubtotal - discount + shipping;
  const marginPercent = base > 0 ? money((margin / base) * 100) : 0;
  const validUntil = record.validUntil ? record.validUntil.toISOString() : null;
  const expired = Boolean(record.validUntil && record.validUntil.getTime() < Date.now() && record.status !== "INVOICED");
  const status = record.status as QuoteStatus;
  return {
    id: record.id,
    number: record.number,
    status,
    customerName: record.customerName,
    company: record.company || "",
    email: record.email || "",
    phone: record.phone || "",
    address: record.address || "",
    city: record.city || "",
    ntn: record.ntn || "",
    validUntil,
    expired,
    incoterm: record.incoterm || "",
    leadTime: record.leadTime || "",
    paymentTerms: record.paymentTerms || "",
    deliveryTerms: record.deliveryTerms || "",
    warranty: record.warranty || "",
    notes: record.notes || "",
    discount,
    shipping,
    chargeSalesTax: record.chargeSalesTax,
    salesTaxRate: money(record.salesTaxRate || 18),
    items,
    sellSubtotal,
    salesTax,
    sellTotal,
    issuedOn: record.createdAt.toISOString(),
    inquiryId: record.inquiryId,
    publicToken: record.publicToken,
    internalNotes: record.internalNotes || "",
    expenses,
    costTotal,
    expenseTotal,
    margin,
    marginPercent,
    salesInvoiceId: record.salesInvoiceId,
    editable: !LOCKED.has(status),
  };
}

export function toPublic(quote: QuoteAdmin): QuotePublic {
  return {
    number: quote.number,
    status: quote.status,
    customerName: quote.customerName,
    company: quote.company,
    email: quote.email,
    phone: quote.phone,
    address: quote.address,
    city: quote.city,
    ntn: quote.ntn,
    validUntil: quote.validUntil,
    expired: quote.expired,
    incoterm: quote.incoterm,
    leadTime: quote.leadTime,
    paymentTerms: quote.paymentTerms,
    deliveryTerms: quote.deliveryTerms,
    warranty: quote.warranty,
    notes: quote.notes,
    discount: quote.discount,
    shipping: quote.shipping,
    chargeSalesTax: quote.chargeSalesTax,
    salesTaxRate: quote.salesTaxRate,
    items: quote.items.map((item) => ({
      description: item.description,
      sku: item.sku,
      unit: item.unit,
      quantity: item.quantity,
      sellPrice: item.sellPrice,
      amount: item.amount,
    })),
    sellSubtotal: quote.sellSubtotal,
    salesTax: quote.salesTax,
    sellTotal: quote.sellTotal,
    issuedOn: quote.issuedOn,
  };
}

function toList(quote: QuoteAdmin): QuoteListItem {
  return {
    id: quote.id,
    number: quote.number,
    status: quote.status,
    customerName: quote.customerName,
    company: quote.company,
    sellTotal: quote.sellTotal,
    margin: quote.margin,
    validUntil: quote.validUntil,
    updatedAt: quote.issuedOn,
  };
}

const include = { items: true, expenses: true } as const;

async function load(id: string) {
  try {
    const record = await prisma.quotation.findUnique({ where: { id }, include });
    if (!record) throw new InvoiceError("Quotation not found.", 404);
    return record;
  } catch (error) {
    if (error instanceof InvoiceError) throw error;
    readyError(error);
  }
}

export async function listQuotations(): Promise<QuoteListItem[]> {
  try {
    await ensureLedgerSchema();
    const rows = await prisma.quotation.findMany({
      include,
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    return rows.map((row) => {
      const quote = present(row);
      return { ...toList(quote), updatedAt: row.updatedAt.toISOString() };
    });
  } catch (error) {
    readyError(error);
  }
}

function cleanBody(input: QuoteBody) {
  const items = input.items.map((item) => ({
    description: cleanText(item.description, 200),
    sku: emptyToNull(item.sku),
    unit: cleanText(item.unit || "Nos", 16) || "Nos",
    quantity: qty(item.quantity),
    sellPrice: money(item.sellPrice),
    sourceName: emptyToNull(item.sourceName),
    sourceRef: emptyToNull(item.sourceRef),
    buyPrice: money(item.buyPrice || 0),
    lineExpense: money(item.lineExpense || 0),
  }));
  const expenses = (input.expenses || [])
    .filter((expense) => expense.label.trim())
    .map((expense) => ({
      label: cleanText(expense.label, 80),
      amount: money(expense.amount),
      note: emptyToNull(expense.note),
    }));
  const validUntil = input.validUntil?.trim() ? new Date(input.validUntil) : null;
  if (validUntil && Number.isNaN(validUntil.getTime())) {
    throw new InvoiceError("Validity date is not a real date.", 400);
  }
  return {
    customerName: cleanText(input.customerName, 120),
    company: emptyToNull(input.company),
    email: emptyToNull(input.email)?.toLowerCase() ?? null,
    phone: cleanText(input.phone || "", 30),
    address: emptyToNull(input.address),
    city: emptyToNull(input.city),
    ntn: emptyToNull(input.ntn),
    validUntil,
    incoterm: emptyToNull(input.incoterm),
    leadTime: emptyToNull(input.leadTime),
    paymentTerms: emptyToNull(input.paymentTerms),
    deliveryTerms: emptyToNull(input.deliveryTerms),
    warranty: emptyToNull(input.warranty),
    notes: emptyToNull(input.notes),
    internalNotes: input.internalNotes?.trim()
      ? cleanText(input.internalNotes, 2000)
      : null,
    discount: money(input.discount || 0),
    shipping: money(input.shipping || 0),
    chargeSalesTax: input.chargeSalesTax,
    salesTaxRate: money(input.salesTaxRate ?? 18),
    items,
    expenses,
  };
}

const DEFAULT_TERMS = {
  incoterm: "Ex-stock, Rawalpindi",
  leadTime: "Subject to stock confirmation",
  paymentTerms: "100% advance before dispatch",
  deliveryTerms: "Delivery at buyer’s site on request",
  warranty: "As per manufacturer warranty",
};

export async function createQuotation(input: QuoteBody, actor: string) {
  const body = cleanBody(input);
  const { items, expenses, ...header } = body;
  const now = new Date();
  const year = businessYear(now);
  try {
    const record = await prisma.$transaction(async (tx) => {
      const number = quoteNumber(year, await nextNumber(tx, `quotation-${year}`));
      return tx.quotation.create({
        data: {
          number,
          publicToken: randomBytes(18).toString("base64url"),
          status: "DRAFT",
          ...header,
          validUntil: header.validUntil ?? new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
          incoterm: header.incoterm ?? DEFAULT_TERMS.incoterm,
          leadTime: header.leadTime ?? DEFAULT_TERMS.leadTime,
          paymentTerms: header.paymentTerms ?? DEFAULT_TERMS.paymentTerms,
          deliveryTerms: header.deliveryTerms ?? DEFAULT_TERMS.deliveryTerms,
          warranty: header.warranty ?? DEFAULT_TERMS.warranty,
          createdByEmail: actor,
          items: { create: items.map((item, index) => ({ ...item, sortOrder: index })) },
          expenses: { create: expenses.map((expense, index) => ({ ...expense, sortOrder: index })) },
        },
        include,
      });
    });
    return present(record);
  } catch (error) {
    readyError(error);
  }
}

export async function getQuotation(id: string) {
  return present(await load(id));
}

export async function updateQuotation(id: string, input: QuoteBody) {
  const current = await load(id);
  if (LOCKED.has(current.status)) {
    throw new InvoiceError("This quotation is locked. Reopen it before changing prices.", 409);
  }
  const body = cleanBody(input);
  const { items, expenses, ...header } = body;
  const record = await prisma.quotation.update({
    where: { id },
    data: {
      ...header,
      items: {
        deleteMany: {},
        create: items.map((item, index) => ({ ...item, sortOrder: index })),
      },
      expenses: {
        deleteMany: {},
        create: expenses.map((expense, index) => ({ ...expense, sortOrder: index })),
      },
    },
    include,
  });
  return present(record);
}

export async function setQuotationStatus(id: string, status: Exclude<QuoteStatus, "INVOICED">) {
  const current = await load(id);
  if (current.status === "INVOICED") {
    throw new InvoiceError("This quotation already became an invoice.", 409);
  }
  if (status === "SENT" && !current.phone.trim()) {
    throw new InvoiceError("Add the customer phone before sending the quotation.", 400);
  }
  if ((status === "SENT" || status === "ACCEPTED") && current.items.every((item) => item.sellPrice <= 0)) {
    throw new InvoiceError("Add a selling price before sending this quotation.", 400);
  }
  const record = await prisma.quotation.update({
    where: { id },
    data: { status },
    include,
  });
  return present(record);
}

export async function quotationFromInquiry(inquiryId: string, actor: string) {
  let inquiry;
  try {
    inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId } });
  } catch (error) {
    readyError(error);
  }
  if (!inquiry) throw new InvoiceError("Inquiry not found.", 404);
  const quantity = Number(String(inquiry.quantity || "").replace(/[^\d.]/g, ""));
  const quote = await createQuotation(
    {
      customerName: inquiry.name,
      company: inquiry.company || "",
      email: inquiry.email,
      phone: inquiry.phone || "",
      address: "",
      city: "",
      ntn: "",
      validUntil: "",
      incoterm: DEFAULT_TERMS.incoterm,
      leadTime: DEFAULT_TERMS.leadTime,
      paymentTerms: DEFAULT_TERMS.paymentTerms,
      deliveryTerms: DEFAULT_TERMS.deliveryTerms,
      warranty: DEFAULT_TERMS.warranty,
      notes: inquiry.message,
      internalNotes: `Opened from inquiry “${inquiry.subject}”.`,
      discount: 0,
      shipping: 0,
      chargeSalesTax: false,
      salesTaxRate: 18,
      items: [
        {
          description: inquiry.productInterest || inquiry.subject,
          sku: "",
          unit: "Nos",
          quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
          sellPrice: 0,
          sourceName: "",
          sourceRef: "",
          buyPrice: 0,
          lineExpense: 0,
        },
      ],
      expenses: [],
    },
    actor
  );
  await prisma.quotation.update({ where: { id: quote.id }, data: { inquiryId } });
  if (inquiry.status === "NEW" || inquiry.status === "REPLIED") {
    await prisma.inquiry.update({ where: { id: inquiryId }, data: { status: "CONVERTED" } });
  }
  return getQuotation(quote.id);
}

export async function quotationToInvoice(id: string, actor: string) {
  const quote = present(await load(id));
  if (quote.salesInvoiceId) {
    return { quotation: quote, invoiceId: quote.salesInvoiceId };
  }
  if (quote.sellTotal <= 0) {
    throw new InvoiceError("Add selling prices before turning this into an invoice.", 400);
  }
  const phone = quote.phone.trim();
  if (phone.length < 7) {
    throw new InvoiceError("Add a customer phone before creating the invoice.", 400);
  }
  const address = quote.address.trim() || [quote.city, "Pakistan"].filter(Boolean).join(", ");
  const invoice = await createDraft(
    {
      customer: {
        name: quote.customerName,
        company: quote.company,
        email: quote.email,
        phone,
        address: address.length >= 5 ? address : `${address} Pakistan`,
        city: quote.city,
        ntn: quote.ntn,
        strn: "",
        registered: Boolean(quote.ntn),
      },
      items: quote.items.map((item) => ({
        description: item.description,
        sku: item.sku,
        hsCode: "",
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: item.sellPrice,
      })),
      discount: quote.discount,
      shipping: quote.shipping,
      kind: quote.chargeSalesTax ? "SALES_TAX" : "COMMERCIAL",
      applyFurtherTax: false,
      salesTaxRate: quote.chargeSalesTax ? quote.salesTaxRate : 0,
      buyerRegistered: Boolean(quote.ntn),
      notes: quote.notes,
      poNumber: quote.number,
    },
    actor,
    `quote-${quote.id}`
  );
  const record = await prisma.quotation.update({
    where: { id },
    data: { status: "INVOICED", salesInvoiceId: invoice.id },
    include,
  });
  return { quotation: present(record), invoiceId: invoice.id };
}

export async function publicQuotation(token: string) {
  try {
    await ensureLedgerSchema();
    const record = await prisma.quotation.findUnique({ where: { publicToken: token }, include });
    if (!record) return null;
    return toPublic(present(record));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return null;
    throw error;
  }
}
