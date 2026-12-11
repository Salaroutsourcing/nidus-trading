-- Invoice / quotation / shop-customer tables for D1 (Prisma-aligned)
-- Also adds Inquiry.customerId when upgrading older D1 cores (run ALTER separately if needed):
--   ALTER TABLE Inquiry ADD COLUMN customerId TEXT;
--   CREATE INDEX IF NOT EXISTS Inquiry_customerId_idx ON Inquiry(customerId);

PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS "ShopCustomer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS "InvoiceSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lastNumber" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS "InvoiceParty" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "identityKey" TEXT NOT NULL,
    "customerReference" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT NOT NULL,
    "city" TEXT,
    "ntn" TEXT,
    "strn" TEXT,
    "registered" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS "InvoiceReference" (
    "referenceNumber" TEXT NOT NULL PRIMARY KEY,
    "partyId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "lockedName" TEXT NOT NULL,
    "lockedCompany" TEXT,
    "lockedNtn" TEXT,
    "lockedPhone" TEXT,
    "lockedEmail" TEXT,
    "allocatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvoiceReference_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "InvoiceParty" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "InvoiceReference_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "SalesInvoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "referenceNumber" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "buyerRegistered" BOOLEAN NOT NULL DEFAULT false,
    "applyFurtherTax" BOOLEAN NOT NULL DEFAULT false,
    "salesTaxRate" REAL NOT NULL DEFAULT 0,
    "furtherTaxRate" REAL NOT NULL DEFAULT 0,
    "subtotal" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "taxableAmount" REAL NOT NULL,
    "salesTax" REAL NOT NULL DEFAULT 0,
    "furtherTax" REAL NOT NULL DEFAULT 0,
    "shipping" REAL NOT NULL DEFAULT 0,
    "total" REAL NOT NULL,
    "poNumber" TEXT,
    "notes" TEXT,
    "terms" TEXT,
    "paymentDetails" TEXT,
    "sellerNtn" TEXT,
    "sellerStrn" TEXT,
    "issuedSnapshot" TEXT,
    "orderId" TEXT,
    "inquiryId" TEXT,
    "hiddenChargePercent" REAL NOT NULL DEFAULT 0,
    "systemGenerated" BOOLEAN NOT NULL DEFAULT false,
    "idempotencyKey" TEXT,
    "issuedAt" DATETIME,
    "voidedAt" DATETIME,
    "voidReason" TEXT,
    "retainUntil" DATETIME NOT NULL,
    "createdByEmail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SalesInvoice_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "InvoiceParty" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesInvoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesInvoice_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "SalesInvoiceItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sku" TEXT,
    "hsCode" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'Nos',
    "quantity" REAL NOT NULL,
    "unitPrice" REAL NOT NULL,
    "lineTotal" REAL NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SalesInvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "Quotation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "publicToken" TEXT NOT NULL,
    "inquiryId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "customerName" TEXT NOT NULL,
    "company" TEXT,
    "email" TEXT,
    "phone" TEXT NOT NULL DEFAULT '',
    "address" TEXT,
    "city" TEXT,
    "ntn" TEXT,
    "validUntil" DATETIME,
    "incoterm" TEXT,
    "leadTime" TEXT,
    "paymentTerms" TEXT,
    "deliveryTerms" TEXT,
    "warranty" TEXT,
    "notes" TEXT,
    "internalNotes" TEXT,
    "discount" REAL NOT NULL DEFAULT 0,
    "shipping" REAL NOT NULL DEFAULT 0,
    "chargeSalesTax" BOOLEAN NOT NULL DEFAULT false,
    "salesTaxRate" REAL NOT NULL DEFAULT 18,
    "salesInvoiceId" TEXT,
    "createdByEmail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "QuotationItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quotationId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sku" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'Nos',
    "quantity" REAL NOT NULL,
    "sellPrice" REAL NOT NULL DEFAULT 0,
    "sourceName" TEXT,
    "sourceRef" TEXT,
    "buyPrice" REAL NOT NULL DEFAULT 0,
    "lineExpense" REAL NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "QuotationExpense" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quotationId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "note" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "QuotationExpense_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "InvoiceEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorEmail" TEXT,
    "detail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvoiceEvent_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ShopCustomer_matchKey_key" ON "ShopCustomer"("matchKey");
CREATE INDEX IF NOT EXISTS "ShopCustomer_phone_idx" ON "ShopCustomer"("phone");
CREATE INDEX IF NOT EXISTS "ShopCustomer_company_idx" ON "ShopCustomer"("company");
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_identityKey_key" ON "InvoiceParty"("identityKey");
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_customerReference_key" ON "InvoiceParty"("customerReference");
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceParty_ntn_key" ON "InvoiceParty"("ntn");
CREATE INDEX IF NOT EXISTS "InvoiceParty_name_idx" ON "InvoiceParty"("name");
CREATE INDEX IF NOT EXISTS "InvoiceParty_phone_idx" ON "InvoiceParty"("phone");
CREATE INDEX IF NOT EXISTS "InvoiceParty_email_idx" ON "InvoiceParty"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceReference_invoiceId_key" ON "InvoiceReference"("invoiceId");
CREATE INDEX IF NOT EXISTS "InvoiceReference_partyId_idx" ON "InvoiceReference"("partyId");
CREATE INDEX IF NOT EXISTS "InvoiceReference_lockedNtn_idx" ON "InvoiceReference"("lockedNtn");
CREATE INDEX IF NOT EXISTS "InvoiceReference_allocatedAt_idx" ON "InvoiceReference"("allocatedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "SalesInvoice_referenceNumber_key" ON "SalesInvoice"("referenceNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "SalesInvoice_idempotencyKey_key" ON "SalesInvoice"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "SalesInvoice_partyId_idx" ON "SalesInvoice"("partyId");
CREATE INDEX IF NOT EXISTS "SalesInvoice_kind_idx" ON "SalesInvoice"("kind");
CREATE INDEX IF NOT EXISTS "SalesInvoice_status_idx" ON "SalesInvoice"("status");
CREATE INDEX IF NOT EXISTS "SalesInvoice_issuedAt_idx" ON "SalesInvoice"("issuedAt");
CREATE INDEX IF NOT EXISTS "SalesInvoice_orderId_idx" ON "SalesInvoice"("orderId");
CREATE INDEX IF NOT EXISTS "SalesInvoice_inquiryId_idx" ON "SalesInvoice"("inquiryId");
CREATE INDEX IF NOT EXISTS "SalesInvoice_createdAt_idx" ON "SalesInvoice"("createdAt");
CREATE INDEX IF NOT EXISTS "SalesInvoice_retainUntil_idx" ON "SalesInvoice"("retainUntil");
CREATE INDEX IF NOT EXISTS "SalesInvoiceItem_invoiceId_idx" ON "SalesInvoiceItem"("invoiceId");
CREATE UNIQUE INDEX IF NOT EXISTS "Quotation_number_key" ON "Quotation"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "Quotation_publicToken_key" ON "Quotation"("publicToken");
CREATE INDEX IF NOT EXISTS "Quotation_status_idx" ON "Quotation"("status");
CREATE INDEX IF NOT EXISTS "Quotation_inquiryId_idx" ON "Quotation"("inquiryId");
CREATE INDEX IF NOT EXISTS "Quotation_createdAt_idx" ON "Quotation"("createdAt");
CREATE INDEX IF NOT EXISTS "QuotationItem_quotationId_idx" ON "QuotationItem"("quotationId");
CREATE INDEX IF NOT EXISTS "QuotationExpense_quotationId_idx" ON "QuotationExpense"("quotationId");
CREATE INDEX IF NOT EXISTS "InvoiceEvent_invoiceId_idx" ON "InvoiceEvent"("invoiceId");
CREATE INDEX IF NOT EXISTS "InvoiceEvent_createdAt_idx" ON "InvoiceEvent"("createdAt");

-- Ensure Inquiry.customerId exists on older D1 cores
