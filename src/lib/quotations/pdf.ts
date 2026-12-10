import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { COMPANY } from "@/lib/constants";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import type { QuotePublic } from "@/lib/quotations/types";

const navy = rgb(0.075, 0.098, 0.129);
const accent = rgb(0.9, 0.494, 0.133);
const muted = rgb(0.33, 0.39, 0.45);
const line = rgb(0.84, 0.87, 0.9);
const white = rgb(1, 1, 1);
const soft = rgb(0.96, 0.97, 0.98);

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export async function renderQuotationPdf(quote: QuotePublic): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([595.28, 841.89]);
  let y = 800;

  const footer = () => {
    page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 32, color: navy });
    page.drawText(`${COMPANY.name}  ·  ${COMPANY.phone}  ·  ${COMPANY.email}`, {
      x: 36,
      y: 13,
      size: 8,
      font,
      color: white,
    });
  };

  page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: navy });
  page.drawText("NIDUS TRADING", { x: 36, y: 808, size: 16, font: bold, color: white });
  page.drawText("QUOTATION", { x: 430, y: 808, size: 16, font: bold, color: accent });
  page.drawText(quote.number, { x: 430, y: 790, size: 10, font, color: white });
  const addressLines = wrap(COMPANY.address, font, 8, 280);
  addressLines.forEach((row, index) => {
    page.drawText(row, { x: 36, y: 788 - index * 11, size: 8, font, color: rgb(0.85, 0.89, 0.93) });
  });

  y = 736;
  const meta = [
    ["Date", formatInvoiceDate(quote.issuedOn)],
    ["Valid until", formatInvoiceDate(quote.validUntil)],
    ["Prepared for", quote.company || quote.customerName],
  ];
  meta.forEach((row, index) => {
    const x = 36 + index * 175;
    page.drawText(row[0], { x, y, size: 7, font, color: muted });
    page.drawText(row[1], { x, y: y - 12, size: 9, font: bold, color: navy });
  });
  y -= 36;

  page.drawText(quote.customerName, { x: 36, y, size: 11, font: bold, color: navy });
  y -= 13;
  const buyer = [quote.company, quote.phone, quote.email, quote.address, quote.city, quote.ntn ? `NTN ${quote.ntn}` : ""]
    .filter(Boolean)
    .join("   ·   ");
  wrap(buyer, font, 8, 520).forEach((row) => {
    page.drawText(row, { x: 36, y, size: 8, font, color: muted });
    y -= 11;
  });
  y -= 8;

  const cols = [36, 250, 330, 390, 460];
  page.drawRectangle({ x: 32, y: y - 6, width: 531, height: 18, color: soft });
  ["Description", "Qty", "Unit", "Price", "Amount"].forEach((label, index) => {
    page.drawText(label, { x: cols[index], y, size: 8, font: bold, color: navy });
  });
  y -= 20;

  const drawRow = (item: QuotePublic["items"][number]) => {
    const desc = wrap(`${item.description}${item.sku ? `  (${item.sku})` : ""}`, font, 8, 200);
    const height = Math.max(16, desc.length * 11 + 4);
    if (y - height < 80) {
      footer();
      page = doc.addPage([595.28, 841.89]);
      y = 800;
    }
    desc.forEach((row, index) => {
      page.drawText(row, { x: cols[0], y: y - index * 11, size: 8, font, color: navy });
    });
    page.drawText(String(item.quantity), { x: cols[1], y, size: 8, font, color: navy });
    page.drawText(item.unit, { x: cols[2], y, size: 8, font, color: navy });
    page.drawText(formatInvoiceMoney(item.sellPrice), { x: cols[3], y, size: 8, font, color: navy });
    page.drawText(formatInvoiceMoney(item.amount), { x: cols[4], y, size: 8, font: bold, color: navy });
    y -= height;
    page.drawLine({ start: { x: 36, y }, end: { x: 559, y }, thickness: 0.4, color: line });
    y -= 8;
  };
  quote.items.forEach(drawRow);

  const totals: Array<[string, string]> = [
    ["Subtotal", formatInvoiceMoney(quote.sellSubtotal)],
  ];
  if (quote.discount) totals.push(["Discount", formatInvoiceMoney(quote.discount)]);
  if (quote.shipping) totals.push(["Freight", formatInvoiceMoney(quote.shipping)]);
  if (quote.chargeSalesTax) {
    totals.push([`Sales tax ${quote.salesTaxRate}%`, formatInvoiceMoney(quote.salesTax)]);
  }
  totals.push(["Total", formatInvoiceMoney(quote.sellTotal)]);
  totals.forEach(([label, value], index) => {
    const last = index === totals.length - 1;
    page.drawText(label, { x: 380, y, size: last ? 10 : 8, font: last ? bold : font, color: navy });
    page.drawText(value, { x: 470, y, size: last ? 10 : 8, font: bold, color: last ? accent : navy });
    y -= last ? 18 : 13;
  });
  if (!quote.chargeSalesTax) {
    page.drawText("Prices are exclusive of sales tax unless agreed in writing.", {
      x: 36,
      y,
      size: 8,
      font,
      color: muted,
    });
    y -= 16;
  }

  const terms = [
    quote.incoterm && `Supply: ${quote.incoterm}`,
    quote.leadTime && `Lead time: ${quote.leadTime}`,
    quote.paymentTerms && `Payment: ${quote.paymentTerms}`,
    quote.deliveryTerms && `Delivery: ${quote.deliveryTerms}`,
    quote.warranty && `Warranty: ${quote.warranty}`,
    quote.notes && quote.notes,
  ].filter(Boolean) as string[];
  terms.forEach((term) => {
    wrap(term, font, 8, 520).forEach((row) => {
      if (y < 56) {
        footer();
        page = doc.addPage([595.28, 841.89]);
        y = 800;
      }
      page.drawText(row, { x: 36, y, size: 8, font, color: muted });
      y -= 11;
    });
  });

  footer();
  doc.setTitle(`${quote.number} quotation`);
  doc.setAuthor(COMPANY.name);
  return doc.save();
}
