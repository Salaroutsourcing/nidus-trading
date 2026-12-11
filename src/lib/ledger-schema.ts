import { prisma, usesSqliteBackend } from "@/lib/prisma";

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "InvoiceSequence" (
    id text PRIMARY KEY,
    "lastNumber" integer NOT NULL,
    "updatedAt" timestamp(3) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "InvoiceParty" (
    id text PRIMARY KEY,
    "identityKey" text NOT NULL,
    "customerReference" text NOT NULL,
    name text NOT NULL,
    company text,
    email text,
    phone text,
    address text NOT NULL,
    city text,
    ntn text,
    strn text,
    registered boolean NOT NULL DEFAULT false,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp(3) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "SalesInvoice" (
    id text PRIMARY KEY,
    "referenceNumber" text NOT NULL,
    "partyId" text NOT NULL,
    kind text NOT NULL,
    status text NOT NULL DEFAULT 'DRAFT',
    "buyerRegistered" boolean NOT NULL DEFAULT false,
    "applyFurtherTax" boolean NOT NULL DEFAULT false,
    "salesTaxRate" numeric(5,2) NOT NULL DEFAULT 0,
    "furtherTaxRate" numeric(5,2) NOT NULL DEFAULT 0,
    subtotal numeric(14,2) NOT NULL,
    discount numeric(14,2) NOT NULL DEFAULT 0,
    "taxableAmount" numeric(14,2) NOT NULL,
    "salesTax" numeric(14,2) NOT NULL DEFAULT 0,
    "furtherTax" numeric(14,2) NOT NULL DEFAULT 0,
    shipping numeric(14,2) NOT NULL DEFAULT 0,
    total numeric(14,2) NOT NULL,
    "poNumber" text,
    notes text,
    terms text,
    "paymentDetails" text,
    "sellerNtn" text,
    "sellerStrn" text,
    "issuedSnapshot" text,
    "orderId" text,
    "inquiryId" text,
    "hiddenChargePercent" numeric(5,2) NOT NULL DEFAULT 0,
    "systemGenerated" boolean NOT NULL DEFAULT false,
    "idempotencyKey" text,
    "issuedAt" timestamp(3),
    "voidedAt" timestamp(3),
    "voidReason" text,
    "retainUntil" timestamp(3) NOT NULL,
    "createdByEmail" text,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp(3) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "InvoiceReference" (
    "referenceNumber" text PRIMARY KEY,
    "partyId" text NOT NULL,
    "invoiceId" text NOT NULL,
    "lockedName" text NOT NULL,
    "lockedCompany" text,
    "lockedNtn" text,
    "lockedPhone" text,
    "lockedEmail" text,
    "allocatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "SalesInvoiceItem" (
    id text PRIMARY KEY,
    "invoiceId" text NOT NULL,
    description text NOT NULL,
    sku text,
    "hsCode" text,
    unit text NOT NULL DEFAULT 'Nos',
    quantity numeric(12,3) NOT NULL,
    "unitPrice" numeric(14,2) NOT NULL,
    "lineTotal" numeric(14,2) NOT NULL,
    "sortOrder" integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS "InvoiceEvent" (
    id text PRIMARY KEY,
    "invoiceId" text NOT NULL,
    action text NOT NULL,
    "actorEmail" text,
    detail text,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "Quotation" (
    id text PRIMARY KEY,
    number text NOT NULL,
    "publicToken" text NOT NULL,
    "inquiryId" text,
    status text NOT NULL DEFAULT 'DRAFT',
    "customerName" text NOT NULL,
    company text,
    email text,
    phone text NOT NULL DEFAULT '',
    address text,
    city text,
    ntn text,
    "validUntil" timestamp(3),
    incoterm text,
    "leadTime" text,
    "paymentTerms" text,
    "deliveryTerms" text,
    warranty text,
    notes text,
    "internalNotes" text,
    discount double precision NOT NULL DEFAULT 0,
    shipping double precision NOT NULL DEFAULT 0,
    "chargeSalesTax" boolean NOT NULL DEFAULT false,
    "salesTaxRate" double precision NOT NULL DEFAULT 18,
    "salesInvoiceId" text,
    "createdByEmail" text,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp(3) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "QuotationItem" (
    id text PRIMARY KEY,
    "quotationId" text NOT NULL,
    description text NOT NULL,
    sku text,
    unit text NOT NULL DEFAULT 'Nos',
    quantity double precision NOT NULL,
    "sellPrice" double precision NOT NULL DEFAULT 0,
    "sourceName" text,
    "sourceRef" text,
    "buyPrice" double precision NOT NULL DEFAULT 0,
    "lineExpense" double precision NOT NULL DEFAULT 0,
    "sortOrder" integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS "QuotationExpense" (
    id text PRIMARY KEY,
    "quotationId" text NOT NULL,
    label text NOT NULL,
    amount double precision NOT NULL DEFAULT 0,
    note text,
    "sortOrder" integer NOT NULL DEFAULT 0
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_customerReference_key" ON "InvoiceParty" ("customerReference")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_identityKey_key" ON "InvoiceParty" ("identityKey")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_ntn_key" ON "InvoiceParty" (ntn)`,
  `CREATE INDEX IF NOT EXISTS "InvoiceParty_email_idx" ON "InvoiceParty" (email)`,
  `CREATE INDEX IF NOT EXISTS "InvoiceParty_name_idx" ON "InvoiceParty" (name)`,
  `CREATE INDEX IF NOT EXISTS "InvoiceParty_phone_idx" ON "InvoiceParty" (phone)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "SalesInvoice_referenceNumber_key" ON "SalesInvoice" ("referenceNumber")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "SalesInvoice_idempotencyKey_key" ON "SalesInvoice" ("idempotencyKey")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_partyId_idx" ON "SalesInvoice" ("partyId")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_kind_idx" ON "SalesInvoice" (kind)`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_status_idx" ON "SalesInvoice" (status)`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_issuedAt_idx" ON "SalesInvoice" ("issuedAt")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_orderId_idx" ON "SalesInvoice" ("orderId")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_createdAt_idx" ON "SalesInvoice" ("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_retainUntil_idx" ON "SalesInvoice" ("retainUntil")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceReference_invoiceId_key" ON "InvoiceReference" ("invoiceId")`,
  `CREATE INDEX IF NOT EXISTS "InvoiceReference_partyId_idx" ON "InvoiceReference" ("partyId")`,
  `CREATE INDEX IF NOT EXISTS "InvoiceReference_lockedNtn_idx" ON "InvoiceReference" ("lockedNtn")`,
  `CREATE INDEX IF NOT EXISTS "InvoiceReference_allocatedAt_idx" ON "InvoiceReference" ("allocatedAt")`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoiceItem_invoiceId_idx" ON "SalesInvoiceItem" ("invoiceId")`,
  `CREATE INDEX IF NOT EXISTS "InvoiceEvent_invoiceId_idx" ON "InvoiceEvent" ("invoiceId")`,
  `CREATE INDEX IF NOT EXISTS "InvoiceEvent_createdAt_idx" ON "InvoiceEvent" ("createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Quotation_number_key" ON "Quotation" (number)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Quotation_publicToken_key" ON "Quotation" ("publicToken")`,
  `CREATE INDEX IF NOT EXISTS "Quotation_status_idx" ON "Quotation" (status)`,
  `CREATE INDEX IF NOT EXISTS "Quotation_inquiryId_idx" ON "Quotation" ("inquiryId")`,
  `CREATE INDEX IF NOT EXISTS "Quotation_createdAt_idx" ON "Quotation" ("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "QuotationItem_quotationId_idx" ON "QuotationItem" ("quotationId")`,
  `CREATE INDEX IF NOT EXISTS "QuotationExpense_quotationId_idx" ON "QuotationExpense" ("quotationId")`,
  `DO $$ BEGIN
    ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "InvoiceParty"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"(id) ON UPDATE CASCADE ON DELETE SET NULL;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "InvoiceReference" ADD CONSTRAINT "InvoiceReference_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "InvoiceParty"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "InvoiceReference" ADD CONSTRAINT "InvoiceReference_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "SalesInvoiceItem" ADD CONSTRAINT "SalesInvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "InvoiceEvent" ADD CONSTRAINT "InvoiceEvent_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"(id) ON UPDATE CASCADE ON DELETE SET NULL;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"(id) ON UPDATE CASCADE ON DELETE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    ALTER TABLE "QuotationExpense" ADD CONSTRAINT "QuotationExpense_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"(id) ON UPDATE CASCADE ON DELETE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
];

let ready: Promise<void> | null = null;

const INVOICE_EXTRA_STATEMENTS = [
  `ALTER TABLE "SalesInvoice" ADD COLUMN IF NOT EXISTS "inquiryId" text`,
  `ALTER TABLE "SalesInvoice" ADD COLUMN IF NOT EXISTS "hiddenChargePercent" numeric(5,2) NOT NULL DEFAULT 0`,
  `ALTER TABLE "SalesInvoice" ADD COLUMN IF NOT EXISTS "systemGenerated" boolean NOT NULL DEFAULT false`,
  `CREATE INDEX IF NOT EXISTS "SalesInvoice_inquiryId_idx" ON "SalesInvoice" ("inquiryId")`,
  `DO $$ BEGIN
    ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_inquiryId_fkey"
      FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"(id) ON UPDATE CASCADE ON DELETE SET NULL;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
];

const CUSTOMER_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "ShopCustomer" (
    id text PRIMARY KEY,
    "matchKey" text NOT NULL,
    name text NOT NULL,
    company text,
    phone text,
    email text,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp(3) NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "ShopCustomer_matchKey_key" ON "ShopCustomer" ("matchKey")`,
  `CREATE INDEX IF NOT EXISTS "ShopCustomer_phone_idx" ON "ShopCustomer" (phone)`,
  `CREATE INDEX IF NOT EXISTS "ShopCustomer_company_idx" ON "ShopCustomer" (company)`,
  `ALTER TABLE "Inquiry" ADD COLUMN IF NOT EXISTS "customerId" text`,
  `CREATE INDEX IF NOT EXISTS "Inquiry_customerId_idx" ON "Inquiry" ("customerId")`,
  `DO $$ BEGIN
    ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_customerId_fkey"
      FOREIGN KEY ("customerId") REFERENCES "ShopCustomer"(id) ON UPDATE CASCADE ON DELETE SET NULL;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
];

async function install() {
  // D1 / local SQLite: schema comes from wrangler D1 migrations (migrations/*.sql)
  // or `prisma db push`. Skip Postgres-only bootstrap DDL.
  if (usesSqliteBackend()) return;

  const existing = await prisma.$queryRaw<Array<{ ready: string | null }>>`
    SELECT to_regclass('public."Quotation"')::text AS ready
  `;
  if (!existing[0]?.ready) {
    for (const statement of STATEMENTS) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
  const customers = await prisma.$queryRaw<Array<{ ready: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'Inquiry'
        AND column_name = 'customerId'
    ) AS ready
  `;
  if (!customers[0]?.ready) {
    for (const statement of CUSTOMER_STATEMENTS) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
  const extras = await prisma.$queryRaw<Array<{ ready: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'SalesInvoice'
        AND column_name = 'hiddenChargePercent'
    ) AS ready
  `;
  if (!extras[0]?.ready) {
    for (const statement of INVOICE_EXTRA_STATEMENTS) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
}

export function ensureLedgerSchema() {
  if (!ready) {
    ready = install().catch((error: unknown) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}
