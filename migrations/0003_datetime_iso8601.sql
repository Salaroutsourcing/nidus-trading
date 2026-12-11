-- Prisma D1 expects DateTime columns as ISO-8601 text, not epoch milliseconds.
-- Run against remote D1 if legacy seed/import wrote integer timestamps:
--   npx cf d1 query <database-id> --sql "$(cat migrations/0003_datetime_iso8601.sql)"
-- Only updates rows where typeof(column) = 'integer'.

UPDATE "BlogPost" SET "publishedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("publishedAt" AS INTEGER)/1000, 'unixepoch') WHERE "publishedAt" IS NOT NULL AND typeof("publishedAt") = 'integer';
UPDATE "BlogPost" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "BlogPost" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Category" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "Category" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Inquiry" SET "repliedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("repliedAt" AS INTEGER)/1000, 'unixepoch') WHERE "repliedAt" IS NOT NULL AND typeof("repliedAt") = 'integer';
UPDATE "Inquiry" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "Inquiry" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "InvoiceEvent" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "InvoiceParty" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "InvoiceParty" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "InvoiceReference" SET "allocatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("allocatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "allocatedAt" IS NOT NULL AND typeof("allocatedAt") = 'integer';
UPDATE "InvoiceSequence" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Order" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "Order" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Product" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "Product" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Quotation" SET "validUntil" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("validUntil" AS INTEGER)/1000, 'unixepoch') WHERE "validUntil" IS NOT NULL AND typeof("validUntil") = 'integer';
UPDATE "Quotation" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "Quotation" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "SalesInvoice" SET "issuedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("issuedAt" AS INTEGER)/1000, 'unixepoch') WHERE "issuedAt" IS NOT NULL AND typeof("issuedAt") = 'integer';
UPDATE "SalesInvoice" SET "voidedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("voidedAt" AS INTEGER)/1000, 'unixepoch') WHERE "voidedAt" IS NOT NULL AND typeof("voidedAt") = 'integer';
UPDATE "SalesInvoice" SET "retainUntil" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("retainUntil" AS INTEGER)/1000, 'unixepoch') WHERE "retainUntil" IS NOT NULL AND typeof("retainUntil") = 'integer';
UPDATE "SalesInvoice" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "SalesInvoice" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "Session" SET "expires" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("expires" AS INTEGER)/1000, 'unixepoch') WHERE "expires" IS NOT NULL AND typeof("expires") = 'integer';
UPDATE "ShopCustomer" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "ShopCustomer" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "User" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("createdAt" AS INTEGER)/1000, 'unixepoch') WHERE "createdAt" IS NOT NULL AND typeof("createdAt") = 'integer';
UPDATE "User" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("updatedAt" AS INTEGER)/1000, 'unixepoch') WHERE "updatedAt" IS NOT NULL AND typeof("updatedAt") = 'integer';
UPDATE "VerificationToken" SET "expires" = strftime('%Y-%m-%dT%H:%M:%SZ', CAST("expires" AS INTEGER)/1000, 'unixepoch') WHERE "expires" IS NOT NULL AND typeof("expires") = 'integer';
