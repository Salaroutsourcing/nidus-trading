import { prisma } from "@/lib/prisma";
import { InvoiceError } from "@/lib/invoices/errors";
import { cleanText } from "@/lib/invoices/format";
import { normalizeTaxId } from "@/lib/invoices/identity";
import type { InvoiceSettingsDTO } from "@/lib/invoices/types";

const KEY = "invoice.ledger";

export const DEFAULT_INVOICE_SETTINGS: InvoiceSettingsDTO = {
  sellerNtn: "",
  sellerStrn: "",
  salesTaxRate: 18,
  furtherTaxRate: 4,
  paymentDetails: "",
  defaultTerms:
    "Payment is due on the date of this invoice unless a written credit term is agreed. Title in the goods stays with Nidus Trading until payment is received in full. This invoice and its reference number are retained for at least 10 years. The reference is permanently assigned to the customer named on this document and is never issued to anyone else.",
};

function asSettings(value: unknown): InvoiceSettingsDTO {
  const raw = value && typeof value === "object" ? (value as Partial<InvoiceSettingsDTO>) : {};
  const salesTaxRate = Number(raw.salesTaxRate ?? DEFAULT_INVOICE_SETTINGS.salesTaxRate);
  const furtherTaxRate = Number(raw.furtherTaxRate ?? DEFAULT_INVOICE_SETTINGS.furtherTaxRate);
  return {
    sellerNtn: typeof raw.sellerNtn === "string" ? raw.sellerNtn : "",
    sellerStrn: typeof raw.sellerStrn === "string" ? raw.sellerStrn : "",
    salesTaxRate: Number.isFinite(salesTaxRate) ? salesTaxRate : DEFAULT_INVOICE_SETTINGS.salesTaxRate,
    furtherTaxRate: Number.isFinite(furtherTaxRate)
      ? furtherTaxRate
      : DEFAULT_INVOICE_SETTINGS.furtherTaxRate,
    paymentDetails: typeof raw.paymentDetails === "string" ? raw.paymentDetails : "",
    defaultTerms:
      typeof raw.defaultTerms === "string" && raw.defaultTerms.trim()
        ? raw.defaultTerms
        : DEFAULT_INVOICE_SETTINGS.defaultTerms,
  };
}

export async function getInvoiceSettings(): Promise<InvoiceSettingsDTO> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
  if (!row) return { ...DEFAULT_INVOICE_SETTINGS };
  try {
    return asSettings(JSON.parse(row.value));
  } catch {
    return { ...DEFAULT_INVOICE_SETTINGS };
  }
}

export function normalizeInvoiceSettings(input: InvoiceSettingsDTO): InvoiceSettingsDTO {
  const salesTaxRate = Number(input.salesTaxRate);
  const furtherTaxRate = Number(input.furtherTaxRate);
  if (!Number.isFinite(salesTaxRate) || salesTaxRate <= 0 || salesTaxRate > 100) {
    throw new InvoiceError("Sales tax rate must be above 0 and at most 100.", 400);
  }
  if (!Number.isFinite(furtherTaxRate) || furtherTaxRate < 0 || furtherTaxRate > 100) {
    throw new InvoiceError("Further tax rate must be between 0 and 100.", 400);
  }
  const sellerNtn = input.sellerNtn.trim() ? normalizeTaxId(input.sellerNtn) || "" : "";
  const sellerStrn = input.sellerStrn.trim() ? normalizeTaxId(input.sellerStrn) || "" : "";
  return {
    sellerNtn,
    sellerStrn,
    salesTaxRate: Number(salesTaxRate.toFixed(2)),
    furtherTaxRate: Number(furtherTaxRate.toFixed(2)),
    paymentDetails: cleanText(input.paymentDetails || "", 1000),
    defaultTerms: cleanText(input.defaultTerms || "", 2000) || DEFAULT_INVOICE_SETTINGS.defaultTerms,
  };
}

export async function saveInvoiceSettings(input: InvoiceSettingsDTO) {
  const settings = normalizeInvoiceSettings(input);
  await prisma.siteSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: JSON.stringify(settings) },
    update: { value: JSON.stringify(settings) },
  });
  return settings;
}
