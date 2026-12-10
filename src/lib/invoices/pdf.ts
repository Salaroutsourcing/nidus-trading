import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { COMPANY } from "@/lib/constants";
import type { InvoiceDocument } from "@/lib/invoices/types";

const navy = rgb(0.047, 0.137, 0.282);
const accent = rgb(0.54, 0.39, 0.125);
const muted = rgb(0.35, 0.4, 0.45);
const line = rgb(0.85, 0.88, 0.9);
const white = rgb(1, 1, 1);

function money(amount: number) {
  const whole = Math.abs(amount - Math.round(amount)) < 0.001;
  return `PKR ${amount.toLocaleString("en-PK", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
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

function drawWrapped(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
  maxWidth: number,
  lineHeight = 12
) {
  const lines = wrapText(text, font, size, maxWidth);
  let cursor = y;
  for (const row of lines.slice(0, 5)) {
    page.drawText(row, { x, y: cursor, size, font, color });
    cursor -= lineHeight;
  }
  return cursor;
}

export async function renderInvoicePdf(docData: InvoiceDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const title = docData.kind === "SALES_TAX" ? "SALES TAX INVOICE" : "INVOICE";
  const logoBytes = await readFile(path.join(process.cwd(), "public/brand/nidus-logo.png"));
  const logo = await doc.embedPng(logoBytes);

  let page = doc.addPage([595, 842]);
  let y = 800;

  const freshPage = () => {
    page = doc.addPage([595, 842]);
    y = 800;
    page.drawText(`${title}  ·  ${docData.referenceNumber}`, {
      x: 40,
      y: 810,
      size: 9,
      font: bold,
      color: navy,
    });
    y = 786;
  };

  const ensureSpace = (needed: number) => {
    if (y < needed) freshPage();
  };

  const logoW = 132;
  const logoH = (logo.height / logo.width) * logoW;
  page.drawImage(logo, { x: 40, y: y - logoH + 8, width: logoW, height: logoH });

  const issued = docData.issuedAt || docData.createdAt;
  const dateLabel = new Date(issued).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" });
  page.drawText(`Invoice #: ${docData.referenceNumber}`, { x: 340, y: 800, size: 11, font: bold, color: navy });
  page.drawText(`Date: ${dateLabel}`, { x: 340, y: 784, size: 10, font, color: muted });
  page.drawText(`Status: ${docData.status}`, { x: 340, y: 768, size: 10, font, color: muted });
  if (docData.kind === "COMMERCIAL") {
    page.drawText("No sales tax charged", { x: 340, y: 754, size: 9, font, color: muted });
  }

  y = 800 - logoH - 10;
  page.drawText(title, { x: 40, y, size: 11, font: bold, color: accent });
  y -= 14;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 1, color: line });
  y -= 28;

  page.drawText("Bill To", { x: 40, y, size: 10, font: bold, color: accent });
  page.drawText("Ship From", { x: 320, y, size: 10, font: bold, color: accent });
  y -= 16;
  page.drawText(docData.buyer.name.slice(0, 42), { x: 40, y, size: 10, font: bold, color: navy });
  page.drawText(COMPANY.name, { x: 320, y, size: 10, font: bold, color: navy });
  y -= 14;
  if (docData.buyer.company) {
    page.drawText(docData.buyer.company.slice(0, 42), { x: 40, y, size: 9, font, color: muted });
  }
  page.drawText(`Phone: ${COMPANY.phone}`, { x: 320, y, size: 9, font, color: muted });
  y -= 14;
  if (docData.buyer.email) {
    page.drawText(docData.buyer.email.slice(0, 42), { x: 40, y, size: 9, font, color: muted });
  }
  page.drawText(COMPANY.email, { x: 320, y, size: 9, font, color: muted });
  y -= 14;
  if (docData.buyer.phone) {
    page.drawText(docData.buyer.phone, { x: 40, y, size: 9, font, color: muted });
  }
  const sellerTax = [
    docData.seller.ntn ? `NTN ${docData.seller.ntn}` : "",
    docData.seller.strn ? `STRN ${docData.seller.strn}` : "",
  ].filter(Boolean).join("   ");
  if (sellerTax) page.drawText(sellerTax, { x: 320, y, size: 9, font, color: muted });
  y -= 14;
  const address = [docData.buyer.address, docData.buyer.city].filter(Boolean).join(", ");
  const buyerBottom = drawWrapped(page, address, 40, y, font, 9, muted, 250, 12);
  const sellerBottom = drawWrapped(page, COMPANY.address, 320, y, font, 9, muted, 220, 12);
  y = Math.min(buyerBottom, sellerBottom) - 18;

  const drawTableHead = () => {
    ensureSpace(80);
    page.drawRectangle({ x: 40, y: y - 4, width: 515, height: 22, color: navy });
    page.drawText("Item", { x: 48, y, size: 9, font: bold, color: white });
    page.drawText("SKU", { x: 270, y, size: 9, font: bold, color: white });
    page.drawText("Qty", { x: 360, y, size: 9, font: bold, color: white });
    page.drawText("Price", { x: 410, y, size: 9, font: bold, color: white });
    page.drawText("Total", { x: 490, y, size: 9, font: bold, color: white });
    y -= 24;
  };
  drawTableHead();

  for (const item of docData.items) {
    const nameLines = wrapText(item.description, font, 9, 210).slice(0, 2);
    ensureSpace(nameLines.length * 12 + 28);
    if (y < 90) {
      freshPage();
      drawTableHead();
    }
    nameLines.forEach((row, index) => {
      page.drawText(row, { x: 48, y: y - index * 11, size: 9, font, color: navy });
    });
    page.drawText((item.sku || "—").slice(0, 16), { x: 270, y, size: 8, font, color: muted });
    page.drawText(String(item.quantity), { x: 368, y, size: 9, font, color: navy });
    page.drawText(money(item.unitPrice), { x: 400, y, size: 8, font, color: navy });
    page.drawText(money(item.lineTotal), { x: 478, y, size: 8, font, color: navy });
    y -= Math.max(18, nameLines.length * 12 + 6);
    page.drawLine({ start: { x: 40, y: y + 8 }, end: { x: 555, y: y + 8 }, thickness: 0.4, color: line });
  }

  ensureSpace(170);
  y -= 8;
  const rows: Array<[string, string, boolean]> = [["Subtotal", money(docData.subtotal), false]];
  if (docData.discount > 0) rows.push(["Discount", money(docData.discount), false]);
  if (docData.kind === "SALES_TAX") {
    rows.push([`Sales tax ${docData.salesTaxRate.toFixed(0)}%`, money(docData.salesTax), false]);
    if (docData.furtherTax > 0) {
      rows.push([`Further tax ${docData.furtherTaxRate.toFixed(0)}%`, money(docData.furtherTax), false]);
    }
  }
  if (docData.shipping > 0) rows.push(["Shipping", money(docData.shipping), false]);
  rows.push(["Total", money(docData.total), true]);
  for (const [label, value, strong] of rows) {
    page.drawText(label, { x: 360, y, size: strong ? 11 : 9, font: strong ? bold : font, color: navy });
    page.drawText(value, { x: 470, y, size: strong ? 11 : 9, font: strong ? bold : font, color: strong ? accent : navy });
    y -= 16;
  }

  if (docData.notes) {
    y -= 8;
    ensureSpace(70);
    page.drawText("Notes", { x: 40, y, size: 10, font: bold, color: accent });
    y -= 14;
    y = drawWrapped(page, docData.notes, 40, y, font, 9, muted, 500, 12);
  }
  if (docData.voidReason) {
    y -= 10;
    y = drawWrapped(page, `Void: ${docData.voidReason}`, 40, y, font, 9, muted, 500, 12);
  }

  y -= 16;
  ensureSpace(90);
  if (docData.systemGenerated) {
    y = drawWrapped(
      page,
      "This invoice is system generated and paid. Stamp and signature are not required.",
      40,
      y,
      bold,
      9,
      navy,
      500,
      12
    );
    y -= 8;
  }
  page.drawText(
    `Reference ${docData.referenceNumber} stays with ${docData.buyer.name} and is not issued to anyone else.`,
    { x: 40, y: Math.max(y, 78), size: 8, font, color: muted }
  );
  page.drawText(`Phone: ${COMPANY.phone}  ·  ${COMPANY.email}`, {
    x: 40,
    y: Math.max(y - 16, 62),
    size: 8,
    font,
    color: muted,
  });
  page.drawText("Thank you for choosing Nidus Trading.", {
    x: 40,
    y: Math.max(y - 32, 46),
    size: 9,
    font: bold,
    color: navy,
  });

  doc.setTitle(`${title} ${docData.referenceNumber}`);
  doc.setAuthor("Nidus Trading");
  doc.setSubject(docData.customerReference);
  return doc.save();
}
