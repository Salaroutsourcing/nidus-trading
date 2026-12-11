import { prisma, usesSqliteBackend } from "@/lib/prisma";
import { InvoiceError } from "@/lib/invoices/errors";
import { ensureLedgerSchema } from "@/lib/ledger-schema";

const REFERENCE_FUNCTION = `
CREATE OR REPLACE FUNCTION invoice_reference_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
  parent_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'invoice reference % cannot be deleted', OLD."referenceNumber";
  END IF;
  IF NEW."partyId" IS DISTINCT FROM OLD."partyId"
     OR NEW."referenceNumber" IS DISTINCT FROM OLD."referenceNumber"
     OR NEW."invoiceId" IS DISTINCT FROM OLD."invoiceId" THEN
    RAISE EXCEPTION 'invoice reference % stays with its original customer', OLD."referenceNumber";
  END IF;
  IF NEW."lockedName" IS DISTINCT FROM OLD."lockedName"
     OR NEW."lockedCompany" IS DISTINCT FROM OLD."lockedCompany"
     OR NEW."lockedNtn" IS DISTINCT FROM OLD."lockedNtn"
     OR NEW."lockedPhone" IS DISTINCT FROM OLD."lockedPhone"
     OR NEW."lockedEmail" IS DISTINCT FROM OLD."lockedEmail" THEN
    SELECT status INTO parent_status FROM "SalesInvoice" WHERE id = OLD."invoiceId";
    IF parent_status = 'VOID' THEN
      RAISE EXCEPTION 'invoice reference % is final once the invoice is void', OLD."referenceNumber";
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;
`;

const INVOICE_FUNCTION = `
CREATE OR REPLACE FUNCTION sales_invoice_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'invoices are retained and cannot be deleted';
  END IF;
  IF NEW."referenceNumber" IS DISTINCT FROM OLD."referenceNumber"
     OR NEW."partyId" IS DISTINCT FROM OLD."partyId" THEN
    RAISE EXCEPTION 'invoice reference and customer cannot be reassigned';
  END IF;
  IF NEW."retainUntil" < OLD."retainUntil" THEN
    RAISE EXCEPTION 'invoice retention cannot be shortened';
  END IF;
  IF OLD.status = 'VOID' THEN
    RAISE EXCEPTION 'void invoices are final';
  END IF;
  IF OLD.status = 'ISSUED' AND NEW.status = 'VOID' THEN
    IF NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW."salesTax" IS DISTINCT FROM OLD."salesTax"
       OR NEW."issuedSnapshot" IS DISTINCT FROM OLD."issuedSnapshot"
       OR NEW."issuedAt" IS DISTINCT FROM OLD."issuedAt" THEN
      RAISE EXCEPTION 'voiding keeps the issued invoice exactly as it was';
    END IF;
  END IF;
  IF OLD.status = 'DRAFT' AND NEW.status = 'ISSUED' THEN
    IF NEW."issuedSnapshot" IS NULL OR NEW."issuedAt" IS NULL THEN
      RAISE EXCEPTION 'issued invoices must keep a frozen copy';
    END IF;
  END IF;
  IF NEW.status NOT IN ('DRAFT', 'ISSUED', 'VOID') THEN
    RAISE EXCEPTION 'invalid invoice status';
  END IF;
  RETURN NEW;
END;
$fn$;
`;

const ITEM_FUNCTION = `
CREATE OR REPLACE FUNCTION sales_invoice_item_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
  parent_status text;
  parent_id text;
BEGIN
  parent_id := COALESCE(NEW."invoiceId", OLD."invoiceId");
  SELECT status INTO parent_status FROM "SalesInvoice" WHERE id = parent_id;
  IF parent_status = 'VOID' THEN
    RAISE EXCEPTION 'lines on a void invoice cannot be changed';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$fn$;
`;

const PARTY_FUNCTION = `
CREATE OR REPLACE FUNCTION invoice_party_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'customers with invoice references cannot be deleted';
  END IF;
  IF NEW."customerReference" IS DISTINCT FROM OLD."customerReference" THEN
    RAISE EXCEPTION 'a customer reference cannot move to another person';
  END IF;
  RETURN NEW;
END;
$fn$;
`;

let ready: Promise<void> | null = null;

async function install() {
  await ensureLedgerSchema();
  // D1 / SQLite has no plpgsql. Application-layer guards in service.ts enforce
  // the same retention / immutability rules when issuing and voiding.
  if (usesSqliteBackend()) return;

  const statements = [
    REFERENCE_FUNCTION,
    INVOICE_FUNCTION,
    ITEM_FUNCTION,
    PARTY_FUNCTION,
    `DROP TRIGGER IF EXISTS invoice_reference_guard ON "InvoiceReference"`,
    `CREATE TRIGGER invoice_reference_guard
      BEFORE UPDATE OR DELETE ON "InvoiceReference"
      FOR EACH ROW EXECUTE FUNCTION invoice_reference_guard()`,
    `DROP TRIGGER IF EXISTS sales_invoice_guard ON "SalesInvoice"`,
    `CREATE TRIGGER sales_invoice_guard
      BEFORE UPDATE OR DELETE ON "SalesInvoice"
      FOR EACH ROW EXECUTE FUNCTION sales_invoice_guard()`,
    `DROP TRIGGER IF EXISTS sales_invoice_item_guard ON "SalesInvoiceItem"`,
    `CREATE TRIGGER sales_invoice_item_guard
      BEFORE INSERT OR UPDATE OR DELETE ON "SalesInvoiceItem"
      FOR EACH ROW EXECUTE FUNCTION sales_invoice_item_guard()`,
    `DROP TRIGGER IF EXISTS invoice_party_guard ON "InvoiceParty"`,
    `CREATE TRIGGER invoice_party_guard
      BEFORE UPDATE OR DELETE ON "InvoiceParty"
      FOR EACH ROW EXECUTE FUNCTION invoice_party_guard()`,
  ];
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }
}

export function ensureInvoiceGuards() {
  if (!ready) {
    ready = install().catch((error: unknown) => {
      ready = null;
      const message = error instanceof Error ? error.message : "";
      if (message.includes("does not exist") || message.includes("42P01")) {
        throw new InvoiceError(
          "Invoice ledger is not ready yet. Apply the database schema, then try again.",
          503
        );
      }
      throw error;
    });
  }
  return ready;
}
