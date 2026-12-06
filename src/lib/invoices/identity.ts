import { InvoiceError } from "@/lib/invoices/errors";
import { cleanText } from "@/lib/invoices/format";

export function normalizeTaxId(value: string | null | undefined) {
  if (!value) return null;
  const compact = value.replace(/[\s-]/g, "");
  if (!compact) return null;
  if (!/^\d{7,13}$/.test(compact)) {
    throw new InvoiceError("NTN and STRN must be 7 to 13 digits.", 400);
  }
  return compact;
}

export function normalizePhone(value: string | null | undefined) {
  let digits = (value || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = `0${digits.slice(4)}`;
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  return digits;
}

export function formatPhone(value: string | null | undefined) {
  const digits = normalizePhone(value);
  if (digits.length === 11 && digits.startsWith("0")) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return digits || "";
}

export function normalizeName(value: string) {
  return cleanText(value, 120).toLowerCase();
}

export function identityKey(input: {
  name: string;
  phone?: string | null;
  email?: string | null;
  ntn?: string | null;
}) {
  const ntn = input.ntn ? normalizeTaxId(input.ntn) : null;
  if (ntn) return `ntn:${ntn}`;
  const phone = normalizePhone(input.phone);
  const email = (input.email || "").trim().toLowerCase();
  const name = normalizeName(input.name);
  if (!phone && !email) {
    throw new InvoiceError(
      "Add a phone number or email so this customer can keep their own reference numbers.",
      400
    );
  }
  if (!name) {
    throw new InvoiceError("Enter the customer name.", 400);
  }
  return `person:${phone}|${email}|${name}`;
}
