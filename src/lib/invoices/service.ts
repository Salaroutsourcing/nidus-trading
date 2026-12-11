import { Prisma } from "@prisma/client";
import { COMPANY } from "@/lib/constants";
import { prisma, usesSqliteBackend } from "@/lib/prisma";
import { InvoiceError } from "@/lib/invoices/errors";
import {
  businessYear,
  businessYearRange,
  cleanText,
  emptyToNull,
  formatCustomerReference,
  formatInvoiceReference,
  retentionDeadline,
} from "@/lib/invoices/format";
import { ensureInvoiceGuards } from "@/lib/invoices/guards";
import { formatPhone, identityKey, normalizePhone, normalizeTaxId } from "@/lib/invoices/identity";
import { getInvoiceSettings } from "@/lib/invoices/settings";
import { computeTotals, upliftUnitPrice, type InvoiceKind } from "@/lib/invoices/totals";
import type {
  InvoiceDocument,
  InvoiceDTO,
  InvoicePartyDTO,
  InvoiceStatus,
  InvoiceSummary,
  ReferenceRegisterRow,
} from "@/lib/invoices/types";

type CustomerInput = {
  name: string;
  company?: string | null;
  email?: string | null;
  phone: string;
  address: string;
  city?: string | null;
  ntn?: string | null;
  strn?: string | null;
  registered: boolean;
};

type LineInput = {
  description: string;
  sku?: string | null;
  hsCode?: string | null;
  unit?: string | null;
  quantity: number;
  unitPrice: number;
};

type DraftBody = {
  items: LineInput[];
  discount: number;
  shipping: number;
  kind: InvoiceKind;
  applyFurtherTax: boolean;
  salesTaxRate?: number;
  buyerRegistered: boolean;
  poNumber?: string | null;
  notes?: string | null;
  terms?: string | null;
  paymentDetails?: string | null;
  customer?: CustomerInput;
  hiddenChargePercent?: number;
  systemGenerated?: boolean;
};

const detailInclude = {
  party: true,
  items: { orderBy: { sortOrder: "asc" as const } },
  reference: true,
  events: { orderBy: { createdAt: "desc" as const }, take: 40 },
  order: { select: { orderNumber: true } },
  inquiry: { select: { id: true, subject: true } },
} satisfies Prisma.SalesInvoiceInclude;

type InvoiceRecord = Prisma.SalesInvoiceGetPayload<{ include: typeof detailInclude }>;

function money(amount: number) {
  return new Prisma.Decimal(amount.toFixed(2));
}

function quantity(amount: number) {
  return new Prisma.Decimal(amount.toFixed(3));
}

function num(value: Prisma.Decimal | number | string | null | undefined) {
  if (value == null) return 0;
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();
}

function numQty(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toNumber();
}

function isUnique(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function uniqueFields(error: Prisma.PrismaClientKnownRequestError) {
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  return [];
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
    throw new InvoiceError("Could not allocate a reference number.", 500);
  }
  return value;
}

function cleanLine(line: LineInput, index: number) {
  const hs = cleanText(line.hsCode || "", 20);
  if (hs && !/^[0-9A-Za-z.]{2,20}$/.test(hs)) {
    throw new InvoiceError(`Line ${index + 1} has an invalid HS code.`, 400);
  }
  const unit = cleanText(line.unit || "Nos", 16) || "Nos";
  return {
    description: cleanText(line.description, 200),
    sku: emptyToNull(line.sku),
    hsCode: hs || null,
    unit,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    sortOrder: index,
  };
}

function partyDTO(party: InvoiceRecord["party"]): InvoicePartyDTO {
  return {
    id: party.id,
    customerReference: party.customerReference,
    name: party.name,
    company: party.company,
    email: party.email,
    phone: party.phone ? formatPhone(party.phone) : null,
    address: party.address,
    city: party.city,
    ntn: party.ntn,
    strn: party.strn,
    registered: party.registered,
  };
}

function liveDocument(
  record: InvoiceRecord,
  sellerNtn: string | null,
  sellerStrn: string | null,
  terms: string | null,
  paymentDetails: string | null
): InvoiceDocument {
  const buyer = partyDTO(record.party);
  return {
    referenceNumber: record.referenceNumber,
    customerReference: record.party.customerReference,
    kind: record.kind as InvoiceKind,
    status: record.status as InvoiceStatus,
    issuedAt: record.issuedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    retainUntil: record.retainUntil.toISOString(),
    voidReason: record.voidReason,
    seller: {
      name: COMPANY.name,
      address: COMPANY.address,
      phone: COMPANY.phone,
      email: COMPANY.email,
      ntn: sellerNtn,
      strn: sellerStrn,
    },
    buyer: {
      name: buyer.name,
      company: buyer.company,
      email: buyer.email,
      phone: buyer.phone,
      address: buyer.address,
      city: buyer.city,
      ntn: buyer.ntn,
      strn: buyer.strn,
      registered: record.buyerRegistered,
    },
    items: record.items.map((item) => ({
      description: item.description,
      sku: item.sku,
      hsCode: item.hsCode,
      unit: item.unit,
      quantity: numQty(item.quantity),
      unitPrice: upliftUnitPrice(num(item.unitPrice), num(record.hiddenChargePercent)),
      lineTotal: num(item.lineTotal),
    })),
    subtotal: num(record.subtotal),
    discount: num(record.discount),
    taxableAmount: num(record.taxableAmount),
    salesTax: num(record.salesTax),
    furtherTax: num(record.furtherTax),
    shipping: num(record.shipping),
    total: num(record.total),
    salesTaxRate: num(record.salesTaxRate),
    furtherTaxRate: num(record.furtherTaxRate),
    poNumber: record.poNumber,
    notes: record.notes,
    terms,
    paymentDetails,
    orderNumber: record.order?.orderNumber ?? null,
    systemGenerated: record.systemGenerated,
  };
}

function parseDocument(raw: string | null) {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as InvoiceDocument;
    if (!value?.referenceNumber || !Array.isArray(value.items) || !value.buyer?.name) return null;
    return value;
  } catch {
    return null;
  }
}

function toDTO(record: InvoiceRecord, identityLocked: boolean, fallbackTerms: string, fallbackPayment: string): InvoiceDTO {
  const frozen = record.status === "DRAFT" ? null : parseDocument(record.issuedSnapshot);
  const document =
    frozen ??
    liveDocument(
      record,
      record.sellerNtn,
      record.sellerStrn,
      record.terms || fallbackTerms,
      record.paymentDetails || fallbackPayment || null
    );
  return {
    id: record.id,
    referenceNumber: record.referenceNumber,
    customerReference: record.party.customerReference,
    kind: record.kind as InvoiceKind,
    status: record.status as InvoiceStatus,
    buyerRegistered: record.buyerRegistered,
    applyFurtherTax: record.applyFurtherTax,
    salesTaxRate: num(record.salesTaxRate),
    furtherTaxRate: num(record.furtherTaxRate),
    subtotal: num(record.subtotal),
    discount: num(record.discount),
    taxableAmount: num(record.taxableAmount),
    salesTax: num(record.salesTax),
    furtherTax: num(record.furtherTax),
    shipping: num(record.shipping),
    total: num(record.total),
    poNumber: record.poNumber,
    notes: record.notes,
    terms: record.terms,
    paymentDetails: record.paymentDetails,
    sellerNtn: record.sellerNtn,
    sellerStrn: record.sellerStrn,
    orderId: record.orderId,
    orderNumber: record.order?.orderNumber ?? null,
    inquiryId: record.inquiryId,
    inquirySubject: record.inquiry?.subject ?? null,
    hiddenChargePercent: num(record.hiddenChargePercent),
    systemGenerated: record.systemGenerated,
    issuedAt: record.issuedAt?.toISOString() ?? null,
    voidedAt: record.voidedAt?.toISOString() ?? null,
    voidReason: record.voidReason,
    retainUntil: record.retainUntil.toISOString(),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    identityLocked,
    party: partyDTO(record.party),
    items: record.items.map((item) => ({
      id: item.id,
      description: item.description,
      sku: item.sku,
      hsCode: item.hsCode,
      unit: item.unit,
      quantity: numQty(item.quantity),
      unitPrice: num(item.unitPrice),
      lineTotal: num(item.lineTotal),
    })),
    events: record.events.map((event) => ({
      id: event.id,
      action: event.action,
      actorEmail: event.actorEmail,
      detail: event.detail,
      createdAt: event.createdAt.toISOString(),
    })),
    document,
  };
}

async function present(record: InvoiceRecord) {
  const settings = await getInvoiceSettings();
  return toDTO(record, record.status === "VOID", settings.defaultTerms, settings.paymentDetails);
}

async function load(id: string) {
  const record = await prisma.salesInvoice.findUnique({ where: { id }, include: detailInclude });
  if (!record) throw new InvoiceError("Invoice not found.", 404);
  return record;
}

function requireDraft(record: InvoiceRecord) {
  if (record.status === "ISSUED") {
    throw new InvoiceError(
      "This invoice is already issued. Save the corrections on the invoice instead of issuing it again.",
      409
    );
  }
  if (record.status === "VOID") {
    throw new InvoiceError("This invoice is void. Its reference stays reserved for this customer.", 409);
  }
}

function requireEditable(record: InvoiceRecord) {
  if (record.status === "VOID") {
    throw new InvoiceError("This invoice is void. Its reference stays reserved for this customer.", 409);
  }
}

function ratesFor(
  kind: InvoiceKind,
  requested: number | undefined,
  settingsRate: number,
  furtherRate: number,
  applyFurtherTax: boolean,
  buyerRegistered: boolean
) {
  if (kind === "COMMERCIAL") {
    return { salesTaxRate: 0, furtherTaxRate: 0, applyFurtherTax: false };
  }
  return {
    salesTaxRate: requested ?? settingsRate,
    furtherTaxRate: furtherRate,
    applyFurtherTax: applyFurtherTax && !buyerRegistered,
  };
}

function totalsFor(
  body: DraftBody,
  settings: { salesTaxRate: number; furtherTaxRate: number }
) {
  const rates = ratesFor(
    body.kind,
    body.salesTaxRate,
    settings.salesTaxRate,
    settings.furtherTaxRate,
    body.applyFurtherTax,
    body.buyerRegistered
  );
  const percent = body.hiddenChargePercent ?? 0;
  const totals = computeTotals({
    items: body.items.map((item) => ({
      ...item,
      unitPrice: upliftUnitPrice(item.unitPrice, percent),
    })),
    discount: body.discount,
    shipping: body.shipping,
    kind: body.kind,
    salesTaxRate: rates.salesTaxRate,
    furtherTaxRate: rates.furtherTaxRate,
    applyFurtherTax: rates.applyFurtherTax,
    buyerRegistered: body.buyerRegistered,
  });
  return { totals, rates };
}

async function findOrCreateParty(tx: Prisma.TransactionClient, customer: CustomerInput) {
  const ntn = normalizeTaxId(customer.ntn);
  const strn = normalizeTaxId(customer.strn);
  const key = identityKey({ ...customer, ntn });
  const existing = await tx.invoiceParty.findUnique({ where: { identityKey: key } });
  if (existing) return existing;
  if (ntn) {
    const byNtn = await tx.invoiceParty.findUnique({ where: { ntn } });
    if (byNtn) {
      throw new InvoiceError(
        `That NTN already belongs to ${byNtn.name} (${byNtn.customerReference}).`,
        409
      );
    }
  }
  const customerReference = formatCustomerReference(await nextNumber(tx, "customer"));
  try {
    return await tx.invoiceParty.create({
      data: {
        identityKey: key,
        customerReference,
        name: cleanText(customer.name, 120),
        company: emptyToNull(customer.company),
        email: emptyToNull(customer.email)?.toLowerCase() ?? null,
        phone: normalizePhone(customer.phone),
        address: cleanText(customer.address, 300),
        city: emptyToNull(customer.city),
        ntn,
        strn,
        registered: customer.registered,
      },
    });
  } catch (error) {
    if (isUnique(error)) {
      const again = await tx.invoiceParty.findUnique({ where: { identityKey: key } });
      if (again) return again;
      throw new InvoiceError("That NTN is already locked to another customer.", 409);
    }
    throw error;
  }
}

async function correctParty(tx: Prisma.TransactionClient, record: InvoiceRecord, customer: CustomerInput) {
  const party = record.party;
  const ntn = normalizeTaxId(customer.ntn);
  const strn = normalizeTaxId(customer.strn);
  const nextKey = identityKey({ ...customer, ntn });
  if (ntn && ntn !== party.ntn) {
    const other = await tx.invoiceParty.findUnique({ where: { ntn } });
    if (other && other.id !== party.id) {
      throw new InvoiceError(
        `That NTN already belongs to ${other.name} (${other.customerReference}).`,
        409
      );
    }
  }
  const updated = await tx.invoiceParty.update({
    where: { id: party.id },
    data: {
      identityKey: nextKey,
      name: cleanText(customer.name, 120),
      company: emptyToNull(customer.company),
      email: emptyToNull(customer.email)?.toLowerCase() ?? null,
      phone: normalizePhone(customer.phone),
      address: cleanText(customer.address, 300),
      city: emptyToNull(customer.city),
      ntn,
      strn,
      registered: customer.registered,
    },
  });
  await tx.invoiceReference.updateMany({
    where: { partyId: party.id, invoice: { status: { not: "VOID" } } },
    data: {
      lockedName: updated.name,
      lockedCompany: updated.company,
      lockedNtn: updated.ntn,
      lockedPhone: updated.phone,
      lockedEmail: updated.email,
    },
  });
  return updated;
}

function headerData(body: DraftBody, totals: ReturnType<typeof computeTotals>, rates: { salesTaxRate: number; furtherTaxRate: number; applyFurtherTax: boolean }) {
  return {
    kind: body.kind,
    buyerRegistered: body.buyerRegistered,
    applyFurtherTax: rates.applyFurtherTax,
    salesTaxRate: money(totals.salesTaxRate),
    furtherTaxRate: money(totals.furtherTaxRate),
    subtotal: money(totals.subtotal),
    discount: money(totals.discount),
    taxableAmount: money(totals.taxableAmount),
    salesTax: money(totals.salesTax),
    furtherTax: money(totals.furtherTax),
    shipping: money(totals.shipping),
    total: money(totals.total),
    poNumber: emptyToNull(body.poNumber),
    notes: emptyToNull(body.notes),
    terms: emptyToNull(body.terms),
    paymentDetails: emptyToNull(body.paymentDetails),
    hiddenChargePercent: money(body.hiddenChargePercent ?? 0),
    systemGenerated: Boolean(body.systemGenerated),
  };
}

export async function createDraft(
  input: DraftBody & { partyId?: string; orderId?: string; inquiryId?: string },
  actor: string,
  idempotencyKey?: string
) {
  await ensureInvoiceGuards();
  if (idempotencyKey) {
    const existing = await prisma.salesInvoice.findUnique({
      where: { idempotencyKey },
      include: detailInclude,
    });
    if (existing) return present(existing);
  }
  const settings = await getInvoiceSettings();
  const lines = input.items.map(cleanLine);
  const body: DraftBody = { ...input, items: lines };
  const { totals, rates } = totalsFor(body, settings);
  const now = new Date();

  try {
    const record = await prisma.$transaction(async (tx) => {
      const party = input.partyId
        ? await tx.invoiceParty.findUnique({ where: { id: input.partyId } })
        : await findOrCreateParty(tx, input.customer!);
      if (!party) throw new InvoiceError("Customer not found.", 404);
      const year = businessYear(now);
      const referenceNumber = formatInvoiceReference(year, await nextNumber(tx, `invoice-${year}`));
      const invoice = await tx.salesInvoice.create({
        data: {
          referenceNumber,
          partyId: party.id,
          status: "DRAFT",
          ...headerData({ ...body, buyerRegistered: input.buyerRegistered }, totals, rates),
          orderId: input.orderId ?? null,
          inquiryId: input.inquiryId ?? null,
          idempotencyKey: idempotencyKey ?? null,
          retainUntil: retentionDeadline(now),
          createdByEmail: actor,
          items: {
            create: lines.map((line, index) => ({
              description: line.description,
              sku: line.sku,
              hsCode: line.hsCode,
              unit: line.unit,
              quantity: quantity(line.quantity),
              unitPrice: money(line.unitPrice),
              lineTotal: money(totals.lines[index] ?? 0),
              sortOrder: index,
            })),
          },
        },
      });
      await tx.invoiceReference.create({
        data: {
          referenceNumber,
          partyId: party.id,
          invoiceId: invoice.id,
          lockedName: party.name,
          lockedCompany: party.company,
          lockedNtn: party.ntn,
          lockedPhone: party.phone,
          lockedEmail: party.email,
        },
      });
      await tx.invoiceEvent.create({
        data: {
          invoiceId: invoice.id,
          action: "CREATED",
          actorEmail: actor,
          detail:
            body.kind === "SALES_TAX"
              ? `Draft sales tax invoice at ${totals.salesTaxRate.toFixed(2)}%.`
              : "Draft invoice without sales tax.",
        },
      });
      return tx.salesInvoice.findUniqueOrThrow({ where: { id: invoice.id }, include: detailInclude });
    }, { timeout: 15000 });
    return present(record);
  } catch (error) {
    if (idempotencyKey && isUnique(error) && uniqueFields(error).some((field) => field.includes("idempotency"))) {
      const existing = await prisma.salesInvoice.findUnique({
        where: { idempotencyKey },
        include: detailInclude,
      });
      if (existing) return present(existing);
    }
    if (error instanceof InvoiceError) throw error;
    throw error;
  }
}

export async function updateDraft(id: string, input: DraftBody, actor: string, action: "UPDATED" | "TAX_MODE" = "UPDATED") {
  await ensureInvoiceGuards();
  const current = await load(id);
  requireEditable(current);
  const settings = await getInvoiceSettings();
  const lines = input.items.map(cleanLine);
  const body: DraftBody = { ...input, items: lines };
  const { totals, rates } = totalsFor(body, settings);

  const record = await prisma.$transaction(async (tx) => {
    if (input.customer) await correctParty(tx, current, input.customer);
    await tx.salesInvoiceItem.deleteMany({ where: { invoiceId: id } });
    await tx.salesInvoiceItem.createMany({
      data: lines.map((line, index) => ({
        invoiceId: id,
        description: line.description,
        sku: line.sku,
        hsCode: line.hsCode,
        unit: line.unit,
        quantity: quantity(line.quantity),
        unitPrice: money(line.unitPrice),
        lineTotal: money(totals.lines[index] ?? 0),
        sortOrder: index,
      })),
    });
    await tx.salesInvoice.update({
      where: { id },
      data: headerData(body, totals, rates),
    });
    if (current.status === "ISSUED") {
      const fresh = await tx.salesInvoice.findUniqueOrThrow({ where: { id }, include: detailInclude });
      const snapshot = liveDocument(
        fresh,
        fresh.sellerNtn,
        fresh.sellerStrn,
        fresh.terms || settings.defaultTerms,
        fresh.paymentDetails || settings.paymentDetails || null
      );
      await tx.salesInvoice.update({
        where: { id },
        data: { issuedSnapshot: JSON.stringify(snapshot) },
      });
    }
    await tx.invoiceEvent.create({
      data: {
        invoiceId: id,
        action,
        actorEmail: actor,
        detail:
          body.kind === "SALES_TAX"
            ? `Sales tax invoice at ${totals.salesTaxRate.toFixed(2)}%.`
            : "Invoice without sales tax.",
      },
    });
    return tx.salesInvoice.findUniqueOrThrow({ where: { id }, include: detailInclude });
  }, { timeout: 15000 });
  return present(record);
}

export async function setTaxMode(
  id: string,
  mode: InvoiceKind,
  actor: string,
  options?: { applyFurtherTax?: boolean; salesTaxRate?: number }
) {
  const current = await load(id);
  requireEditable(current);
  return updateDraft(
    id,
    {
      items: current.items.map((item) => ({
        description: item.description,
        sku: item.sku,
        hsCode: item.hsCode,
        unit: item.unit,
        quantity: numQty(item.quantity),
        unitPrice: num(item.unitPrice),
      })),
      discount: num(current.discount),
      shipping: num(current.shipping),
      kind: mode,
      applyFurtherTax: options?.applyFurtherTax ?? current.applyFurtherTax,
      salesTaxRate: options?.salesTaxRate,
      buyerRegistered: current.buyerRegistered,
      poNumber: current.poNumber,
      notes: current.notes,
      terms: current.terms,
      paymentDetails: current.paymentDetails,
      hiddenChargePercent: num(current.hiddenChargePercent),
      systemGenerated: current.systemGenerated,
    },
    actor,
    "TAX_MODE"
  );
}

export async function issueInvoice(id: string, actor: string) {
  await ensureInvoiceGuards();
  const current = await load(id);
  if (current.status === "ISSUED") return present(current);
  requireDraft(current);
  const settings = await getInvoiceSettings();
  if (num(current.total) <= 0) {
    throw new InvoiceError("Enter prices before issuing. The total has to be more than zero.", 400);
  }
  if (current.kind === "SALES_TAX" && current.buyerRegistered && !current.party.ntn) {
    throw new InvoiceError("A registered buyer needs an NTN on the sales tax invoice.", 400);
  }
  const issuedAt = new Date();
  const retainUntil =
    retentionDeadline(issuedAt) > current.retainUntil
      ? retentionDeadline(issuedAt)
      : current.retainUntil;
  const terms = current.terms || settings.defaultTerms;
  const paymentDetails = current.paymentDetails || settings.paymentDetails || null;
  const sellerNtn = current.kind === "SALES_TAX" ? settings.sellerNtn : settings.sellerNtn || null;
  const sellerStrn = current.kind === "SALES_TAX" ? settings.sellerStrn : settings.sellerStrn || null;

  const record = await prisma.$transaction(async (tx) => {
    const fresh = await tx.salesInvoice.findUniqueOrThrow({
      where: { id },
      include: detailInclude,
    });
    if (fresh.status === "ISSUED") return fresh;
    requireDraft(fresh);
    const snapshot = liveDocument(
      {
        ...fresh,
        status: "ISSUED",
        issuedAt,
        retainUntil,
        terms,
        paymentDetails,
        sellerNtn,
        sellerStrn,
      },
      sellerNtn,
      sellerStrn,
      terms,
      paymentDetails
    );
    await tx.salesInvoice.update({
      where: { id },
      data: {
        status: "ISSUED",
        issuedAt,
        retainUntil,
        terms,
        paymentDetails,
        sellerNtn,
        sellerStrn,
        issuedSnapshot: JSON.stringify(snapshot),
      },
    });
    await tx.invoiceEvent.create({
      data: {
        invoiceId: id,
        action: "ISSUED",
        actorEmail: actor,
        detail:
          fresh.kind === "SALES_TAX"
            ? `Issued as a sales tax invoice. Reference ${fresh.referenceNumber} stays with ${fresh.party.name}.`
            : `Issued without sales tax. Reference ${fresh.referenceNumber} stays with ${fresh.party.name}.`,
      },
    });
    return tx.salesInvoice.findUniqueOrThrow({ where: { id }, include: detailInclude });
  }, { timeout: 15000 });
  return present(record);
}

export async function voidInvoice(id: string, reason: string, actor: string) {
  await ensureInvoiceGuards();
  const current = await load(id);
  if (current.status === "VOID") {
    throw new InvoiceError("This invoice is already void.", 409);
  }
  const cleanReason = cleanText(reason, 500);
  await prisma.$transaction(async (tx) => {
    await tx.salesInvoice.update({
      where: { id },
      data: { status: "VOID", voidedAt: new Date(), voidReason: cleanReason },
    });
    await tx.invoiceEvent.create({
      data: {
        invoiceId: id,
        action: "VOIDED",
        actorEmail: actor,
        detail: cleanReason,
      },
    });
  });
  return present(await load(id));
}

export async function getInvoice(id: string) {
  return present(await load(id));
}

export async function invoicePdf(id: string) {
  const dto = await getInvoice(id);
  return { filename: `${dto.referenceNumber}.pdf`, document: dto.document };
}

function yearWhere(year?: number): Prisma.SalesInvoiceWhereInput {
  if (!year) return {};
  return { createdAt: businessYearRange(year) };
}

export async function listInvoices(query: {
  q?: string;
  kind?: InvoiceKind;
  status?: InvoiceStatus;
  year?: number;
  cursor?: string;
  take?: number;
}) {
  await ensureInvoiceGuards();
  const take = Math.min(Math.max(query.take ?? 40, 1), 100);
  const q = query.q?.trim();
  const where: Prisma.SalesInvoiceWhereInput = {
    ...yearWhere(query.year),
    ...(query.kind ? { kind: query.kind } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(q
      ? {
          // D1/SQLite: no Prisma `mode: "insensitive"`.
          OR: [
            { referenceNumber: { contains: q } },
            { poNumber: { contains: q } },
            { party: { name: { contains: q } } },
            { party: { company: { contains: q } } },
            { party: { customerReference: { contains: q } } },
            { party: { ntn: { contains: q.replace(/\D/g, "") || q } } },
            { party: { phone: { contains: q.replace(/\D/g, "") || q } } },
          ],
        }
      : {}),
  };
  const rows = await prisma.salesInvoice.findMany({
    where,
    include: detailInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, take);
  const partyIds = [...new Set(page.map((row) => row.partyId))];
  const [lockedRows, settings, summary, years] = await Promise.all([
    partyIds.length
      ? prisma.salesInvoice.findMany({
          where: { partyId: { in: partyIds }, status: { in: ["ISSUED", "VOID"] } },
          select: { partyId: true },
          distinct: ["partyId"],
        })
      : Promise.resolve([]),
    getInvoiceSettings(),
    summarize(query.year),
    listYears(),
  ]);
  const locked = new Set(lockedRows.map((row) => row.partyId));
  return {
    invoices: page.map((row) =>
      toDTO(row, locked.has(row.partyId), settings.defaultTerms, settings.paymentDetails)
    ),
    nextCursor: rows.length > take ? page[page.length - 1]?.id ?? null : null,
    summary,
    years,
  };
}

async function summarize(year?: number): Promise<InvoiceSummary> {
  const where = yearWhere(year);
  const [drafts, issued, voided, commercial, salesTax, tax, further] = await Promise.all([
    prisma.salesInvoice.count({ where: { ...where, status: "DRAFT" } }),
    prisma.salesInvoice.count({ where: { ...where, status: "ISSUED" } }),
    prisma.salesInvoice.count({ where: { ...where, status: "VOID" } }),
    prisma.salesInvoice.aggregate({
      where: { ...where, status: "ISSUED", kind: "COMMERCIAL" },
      _sum: { total: true },
    }),
    prisma.salesInvoice.aggregate({
      where: { ...where, status: "ISSUED", kind: "SALES_TAX" },
      _sum: { total: true },
    }),
    prisma.salesInvoice.aggregate({
      where: { ...where, status: "ISSUED", kind: "SALES_TAX" },
      _sum: { salesTax: true },
    }),
    prisma.salesInvoice.aggregate({
      where: { ...where, status: "ISSUED", kind: "SALES_TAX" },
      _sum: { furtherTax: true },
    }),
  ]);
  return {
    drafts,
    issued,
    voided,
    commercialTotal: num(commercial._sum.total),
    salesTaxInvoiceTotal: num(salesTax._sum.total),
    salesTaxCollected: num(tax._sum.salesTax) + num(further._sum.furtherTax),
  };
}

async function listYears() {
  const rows = usesSqliteBackend()
    ? await prisma.$queryRaw<Array<{ year: number | null }>>`
        SELECT DISTINCT CAST(strftime('%Y', datetime("createdAt", '+5 hours')) AS INTEGER) AS year
        FROM "SalesInvoice"
        ORDER BY year DESC
      `
    : await prisma.$queryRaw<Array<{ year: number | null }>>`
        SELECT DISTINCT EXTRACT(YEAR FROM ("createdAt" + interval '5 hours'))::int AS year
        FROM "SalesInvoice"
        ORDER BY year DESC
      `;
  const years = rows.map((row) => Number(row.year)).filter((year) => Number.isInteger(year));
  const current = businessYear();
  if (!years.includes(current)) years.unshift(current);
  return years;
}

export async function listRegister(query: { q?: string; year?: number }) {
  await ensureInvoiceGuards();
  const q = query.q?.trim();
  const rows = await prisma.invoiceReference.findMany({
    where: {
      ...(query.year ? { allocatedAt: businessYearRange(query.year) } : {}),
      ...(q
        ? {
            // D1/SQLite: no Prisma `mode: "insensitive"`.
            OR: [
              { referenceNumber: { contains: q } },
              { lockedName: { contains: q } },
              { lockedCompany: { contains: q } },
              { lockedNtn: { contains: q.replace(/\D/g, "") || q } },
              { lockedPhone: { contains: q.replace(/\D/g, "") || q } },
              { party: { customerReference: { contains: q } } },
            ],
          }
        : {}),
    },
    include: {
      party: { select: { customerReference: true } },
      invoice: { select: { id: true, kind: true, status: true, total: true, retainUntil: true } },
    },
    orderBy: { allocatedAt: "desc" },
    take: 200,
  });
  const register: ReferenceRegisterRow[] = rows.map((row) => ({
    referenceNumber: row.referenceNumber,
    customerReference: row.party.customerReference,
    lockedName: row.lockedName,
    lockedCompany: row.lockedCompany,
    lockedNtn: row.lockedNtn,
    lockedPhone: row.lockedPhone ? formatPhone(row.lockedPhone) : null,
    lockedEmail: row.lockedEmail,
    allocatedAt: row.allocatedAt.toISOString(),
    invoiceId: row.invoice.id,
    kind: row.invoice.kind as InvoiceKind,
    status: row.invoice.status as InvoiceStatus,
    total: num(row.invoice.total),
    retainUntil: row.invoice.retainUntil.toISOString(),
  }));
  return register;
}

function partySearchWhere(query: string) {
  const digits = query.replace(/\D/g, "");
  // D1/SQLite: no Prisma `mode: "insensitive"` — LIKE is case-insensitive for ASCII.
  return {
    OR: [
      { name: { contains: query } },
      { company: { contains: query } },
      { customerReference: { contains: query } },
      { email: { contains: query } },
      ...(digits.length >= 3
        ? [{ phone: { contains: digits } }, { ntn: { contains: digits } }]
        : []),
    ],
  };
}

export async function searchParties(q: string) {
  const query = q.trim();
  if (query.length < 2) return [];
  await ensureInvoiceGuards();
  const rows = await prisma.invoiceParty.findMany({
    where: partySearchWhere(query),
    orderBy: { name: "asc" },
    take: 8,
  });
  return rows.map((party) => ({
    id: party.id,
    customerReference: party.customerReference,
    name: party.name,
    company: party.company,
    email: party.email,
    phone: party.phone ? formatPhone(party.phone) : null,
    address: party.address,
    city: party.city,
    ntn: party.ntn,
    strn: party.strn,
    registered: party.registered,
  }));
}

export async function listBillingParties(query?: string) {
  await ensureInvoiceGuards();
  const q = query?.trim();
  const rows = await prisma.invoiceParty.findMany({
    where: q && q.length >= 1 ? partySearchWhere(q) : undefined,
    include: {
      _count: { select: { invoices: true, references: true } },
      invoices: {
        where: { status: { not: "VOID" } },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          referenceNumber: true,
          status: true,
          createdAt: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return rows.map((party) => ({
    id: party.id,
    customerReference: party.customerReference,
    name: party.name,
    company: party.company || "",
    email: party.email || "",
    phone: party.phone ? formatPhone(party.phone) : "",
    address: party.address,
    city: party.city || "",
    ntn: party.ntn || "",
    strn: party.strn || "",
    registered: party.registered,
    invoiceCount: party._count.invoices,
    referenceCount: party._count.references,
    latestInvoice: party.invoices[0]
      ? {
          id: party.invoices[0].id,
          referenceNumber: party.invoices[0].referenceNumber,
          status: party.invoices[0].status,
          createdAt: party.invoices[0].createdAt.toISOString(),
        }
      : null,
    updatedAt: party.updatedAt.toISOString(),
  }));
}

export async function getBillingParty(id: string) {
  await ensureInvoiceGuards();
  const party = await prisma.invoiceParty.findUnique({
    where: { id },
    include: {
      invoices: {
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          referenceNumber: true,
          kind: true,
          status: true,
          total: true,
          createdAt: true,
          issuedAt: true,
        },
      },
      references: {
        orderBy: { allocatedAt: "desc" },
        take: 40,
        select: {
          referenceNumber: true,
          lockedName: true,
          lockedNtn: true,
          allocatedAt: true,
          invoiceId: true,
        },
      },
    },
  });
  if (!party) return null;
  return {
    id: party.id,
    customerReference: party.customerReference,
    name: party.name,
    company: party.company || "",
    email: party.email || "",
    phone: party.phone ? formatPhone(party.phone) : "",
    address: party.address,
    city: party.city || "",
    ntn: party.ntn || "",
    strn: party.strn || "",
    registered: party.registered,
    createdAt: party.createdAt.toISOString(),
    updatedAt: party.updatedAt.toISOString(),
    invoices: party.invoices.map((invoice) => ({
      id: invoice.id,
      referenceNumber: invoice.referenceNumber,
      kind: invoice.kind,
      status: invoice.status,
      total: Number(invoice.total),
      createdAt: invoice.createdAt.toISOString(),
      issuedAt: invoice.issuedAt?.toISOString() ?? null,
    })),
    references: party.references.map((row) => ({
      referenceNumber: row.referenceNumber,
      lockedName: row.lockedName,
      lockedNtn: row.lockedNtn || "",
      allocatedAt: row.allocatedAt.toISOString(),
      invoiceId: row.invoiceId,
    })),
  };
}

export async function createFromOrder(orderId: string, actor: string) {
  await ensureInvoiceGuards();
  const existing = await prisma.salesInvoice.findFirst({
    where: { orderId, status: { not: "VOID" } },
    include: detailInclude,
  });
  if (existing) return present(existing);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) throw new InvoiceError("Order not found.", 404);
  if (!order.items.length) throw new InvoiceError("This order has no lines to invoice.", 400);
  return createDraft(
    {
      customer: {
        name: order.customerName,
        company: order.company || "",
        email: order.customerEmail,
        phone: order.customerPhone,
        address: order.shippingAddress,
        city: order.city || "",
        ntn: "",
        strn: "",
        registered: false,
      },
      items: order.items.map((item) => ({
        description: item.name,
        sku: item.sku,
        hsCode: "",
        unit: "Nos",
        quantity: item.quantity,
        unitPrice: item.price,
      })),
      discount: order.discount,
      shipping: order.shipping,
      kind: "COMMERCIAL",
      applyFurtherTax: false,
      buyerRegistered: false,
      notes: order.invoiceRemarks || order.notes || "",
      orderId: order.id,
    },
    actor
  );
}

export async function createFromInquiry(inquiryId: string, actor: string) {
  await ensureInvoiceGuards();
  const existing = await prisma.salesInvoice.findFirst({
    where: { inquiryId, status: { not: "VOID" } },
    include: detailInclude,
  });
  if (existing) return present(existing);
  const inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId } });
  if (!inquiry) throw new InvoiceError("Inquiry not found.", 404);
  const phone = (inquiry.phone || "").trim();
  if (phone.replace(/\D/g, "").length < 7) {
    throw new InvoiceError("Add a phone number on this inquiry before making the invoice.", 400);
  }
  const quantity = Number(String(inquiry.quantity || "").replace(/[^\d.]/g, ""));
  return createDraft(
    {
      customer: {
        name: inquiry.name,
        company: inquiry.company || "",
        email: inquiry.email,
        phone,
        address: "To be confirmed",
        city: "",
        ntn: "",
        strn: "",
        registered: false,
      },
      items: [
        {
          description: (inquiry.productInterest || inquiry.subject).slice(0, 200),
          sku: "",
          hsCode: "",
          unit: "Nos",
          quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
          unitPrice: 0,
        },
      ],
      discount: 0,
      shipping: 0,
      kind: "COMMERCIAL",
      applyFurtherTax: false,
      buyerRegistered: false,
      notes: inquiry.message.slice(0, 2000),
      inquiryId: inquiry.id,
    },
    actor
  );
}
