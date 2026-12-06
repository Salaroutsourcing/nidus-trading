export const RETENTION_YEARS = 10;
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function formatInvoiceMoney(amount: number) {
  return `PKR ${amount.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInvoiceDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function formatInvoiceDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/** Calendar year in Pakistan (UTC+5, no daylight saving). */
export function businessYear(date = new Date()) {
  return new Date(date.getTime() + PKT_OFFSET_MS).getUTCFullYear();
}

export function businessYearRange(year: number) {
  const start = new Date(Date.UTC(year, 0, 1) - PKT_OFFSET_MS);
  const end = new Date(Date.UTC(year + 1, 0, 1) - PKT_OFFSET_MS);
  return { gte: start, lt: end };
}

export function retentionDeadline(from: Date) {
  const pkt = new Date(from.getTime() + PKT_OFFSET_MS);
  const kept = new Date(
    Date.UTC(
      pkt.getUTCFullYear() + RETENTION_YEARS,
      pkt.getUTCMonth(),
      pkt.getUTCDate(),
      pkt.getUTCHours(),
      pkt.getUTCMinutes(),
      pkt.getUTCSeconds()
    )
  );
  return new Date(kept.getTime() - PKT_OFFSET_MS);
}

export function formatInvoiceReference(year: number, sequence: number) {
  return `NT-${year}-${String(sequence).padStart(6, "0")}`;
}

export function formatCustomerReference(sequence: number) {
  return `NT-C-${String(sequence).padStart(6, "0")}`;
}

export function cleanText(value: string, max: number) {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function emptyToNull(value: string | null | undefined) {
  const cleaned = value ? cleanText(value, 300) : "";
  return cleaned ? cleaned : null;
}
