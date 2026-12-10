import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import type { InvoiceDocument } from "@/lib/invoices/types";

const navy = rgb(0.075, 0.098, 0.129);
const accent = rgb(0.9, 0.494, 0.133);
const muted = rgb(0.33, 0.39, 0.45);
const ink = rgb(0.08, 0.1, 0.13);
const line = rgb(0.86, 0.89, 0.92);
const paper = rgb(1, 1, 1);
const white = rgb(1, 1, 1);
const soft = rgb(0.965, 0.973, 0.98);
const noticeBg = rgb(0.97, 0.95, 0.91);

const PAGE_W = 595.28;
const PAGE_H = 841.89;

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

export async function renderInvoicePdf(docData: InvoiceDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages: PDFPage[] = [];
  const title = docData.kind === "SALES_TAX" ? "SALES TAX INVOICE" : "INVOICE";

  let page = doc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = 800;

  const rightText = (text: string, right: number, at: number, size: number, used: PDFFont, color: ReturnType<typeof rgb>) => {
    page.drawText(text, { x: right - used.widthOfTextAtSize(text, size), y: at, size, font: used, color });
  };

  const watermark = () => {
    const label = docData.status === "VOID" ? "VOID" : docData.status === "DRAFT" ? "DRAFT" : "";
    if (!label) return;
    page.drawText(label, {
      x: 140,
      y: 380,
      size: 72,
      font: bold,
      color: docData.status === "VOID" ? rgb(0.7, 0.15, 0.15) : accent,
      opacity: 0.1,
      rotate: degrees(32),
    });
  };

  const drawFooter = () => {
    page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 32, color: navy });
    page.drawText("Nidus Trading  ·  This reference stays with this customer  ·  Kept for 10 years", {
      x: 36,
      y: 13,
      size: 7.5,
      font,
      color: white,
    });
  };

  const newPage = () => {
    drawFooter();
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    watermark();
    page.drawRectangle({ x: 0, y: PAGE_H - 36, width: PAGE_W, height: 36, color: navy });
    page.drawText("NIDUS TRADING", { x: 36, y: PAGE_H - 23, size: 10, font: bold, color: white });
    page.drawText(`${title}  ·  ${docData.referenceNumber}`, {
      x: 280,
      y: PAGE_H - 23,
      size: 9,
      font: bold,
      color: accent,
    });
    y = PAGE_H - 56;
  };

  const ensure = (needed: number) => {
    if (y < needed) newPage();
  };

  watermark();
  page.drawRectangle({ x: 0, y: 760, width: PAGE_W, height: 82, color: navy });
  page.drawRectangle({ x: 0, y: 756, width: PAGE_W, height: 4, color: accent });
  page.drawText("NIDUS TRADING", { x: 36, y: 812, size: 16, font: bold, color: white });
  page.drawText(docData.seller.address, { x: 36, y: 796, size: 8, font, color: rgb(0.82, 0.86, 0.9) });
  page.drawText(`${docData.seller.phone}    ${docData.seller.email}`, {
    x: 36,
    y: 784,
    size: 8,
    font,
    color: rgb(0.82, 0.86, 0.9),
  });
  const taxLine =
    docData.seller.ntn || docData.seller.strn
      ? `NTN ${docData.seller.ntn || "—"}     STRN ${docData.seller.strn || "—"}`
      : "Commercial invoice";
  page.drawText(taxLine, { x: 36, y: 770, size: 8, font, color: rgb(0.82, 0.86, 0.9) });
  rightText(title, 560, 812, 11, bold, accent);
  rightText(docData.referenceNumber, 560, 796, 11, bold, white);
  rightText(docData.kind === "SALES_TAX" ? "Sales tax applied" : "No sales tax charged", 560, 782, 8, font, rgb(0.82, 0.86, 0.9));
  rightText(docData.status, 560, 770, 8, bold, white);

  y = 736;
  const meta = [
    ["Invoice date", formatInvoiceDate(docData.issuedAt || docData.createdAt)],
    ["Customer ref", docData.customerReference],
    ["PO / reference", docData.poNumber || "—"],
    ["Keep until", formatInvoiceDate(docData.retainUntil)],
  ];
  meta.forEach((entry, index) => {
    const x = 36 + index * 138;
    page.drawText(entry[0].toUpperCase(), { x, y, size: 7, font, color: muted });
    page.drawText(entry[1], { x, y: y - 12, size: 9, font: bold, color: ink });
  });
  y -= 34;

  const partyLines = (rows: string[]) => {
    const out: string[] = [];
    for (const row of rows) {
      if (!row) continue;
      out.push(...wrap(row, font, 9, 250).slice(0, 3));
    }
    return out.slice(0, 7);
  };
  const buyer = partyLines([
    docData.buyer.name,
    docData.buyer.company || "",
    [docData.buyer.address, docData.buyer.city].filter(Boolean).join(", "),
    [docData.buyer.phone, docData.buyer.email].filter(Boolean).join("   "),
    docData.buyer.ntn ? `NTN ${docData.buyer.ntn}` : "",
    docData.buyer.strn ? `STRN ${docData.buyer.strn}` : "",
  ]);
  const seller = partyLines([
    docData.seller.name,
    docData.seller.address,
    docData.seller.phone,
    docData.seller.email,
    docData.seller.ntn ? `NTN ${docData.seller.ntn}` : "",
    docData.seller.strn ? `STRN ${docData.seller.strn}` : "",
  ]);
  const boxH = Math.max(buyer.length, seller.length) * 12 + 28;
  page.drawRectangle({ x: 32, y: y - boxH + 16, width: 260, height: boxH, color: soft, borderColor: line, borderWidth: 0.6 });
  page.drawRectangle({ x: 304, y: y - boxH + 16, width: 260, height: boxH, color: soft, borderColor: line, borderWidth: 0.6 });
  page.drawText("BILL TO", { x: 42, y, size: 8, font: bold, color: accent });
  page.drawText("ISSUED BY", { x: 314, y, size: 8, font: bold, color: accent });
  buyer.forEach((row, index) => {
    page.drawText(row, { x: 42, y: y - 16 - index * 12, size: 9, font: index === 0 ? bold : font, color: index === 0 ? ink : muted });
  });
  seller.forEach((row, index) => {
    page.drawText(row, { x: 314, y: y - 16 - index * 12, size: 9, font: index === 0 ? bold : font, color: index === 0 ? ink : muted });
  });
  y -= boxH + 8;

  const drawHead = () => {
    page.drawRectangle({ x: 32, y: y - 6, width: 531, height: 18, color: navy });
    page.drawText("Description", { x: 40, y, size: 8, font: bold, color: white });
    page.drawText("Qty", { x: 330, y, size: 8, font: bold, color: white });
    rightText("Unit price", 470, y, 8, bold, white);
    rightText("Amount", 556, y, 8, bold, white);
    y -= 20;
  };
  ensure(160);
  drawHead();

  docData.items.forEach((item, index) => {
    const description = wrap(item.description, bold, 8.5, 270);
    const extra = [item.sku ? `SKU ${item.sku}` : "", item.hsCode ? `HS ${item.hsCode}` : "", item.unit].filter(Boolean).join("  ·  ");
    const block = extra ? [...description, extra] : description;
    const height = block.length * 11 + 8;
    ensure(height + 24);
    if (y < 70) {
      newPage();
      drawHead();
    }
    if (index % 2 === 0) {
      page.drawRectangle({ x: 32, y: y - height + 10, width: 531, height, color: soft });
    }
    const rowY = y;
    block.forEach((row, rowIndex) => {
      page.drawText(row, { x: 40, y, size: 8.5, font: rowIndex === 0 ? bold : font, color: rowIndex === 0 ? ink : muted });
      y -= 11;
    });
    page.drawText(String(item.quantity), { x: 330, y: rowY, size: 8.5, font, color: ink });
    rightText(formatInvoiceMoney(item.unitPrice), 470, rowY, 8, font, ink);
    rightText(formatInvoiceMoney(item.lineTotal), 556, rowY, 8.5, bold, ink);
    y -= 6;
  });

  ensure(150);
  y -= 8;
  const totals: Array<[string, string, boolean]> = [
    ["Subtotal", formatInvoiceMoney(docData.subtotal), false],
    ["Discount", formatInvoiceMoney(docData.discount), false],
    ["Taxable value", formatInvoiceMoney(docData.taxableAmount), false],
  ];
  if (docData.kind === "SALES_TAX") {
    totals.push([`Sales tax ${docData.salesTaxRate.toFixed(2)}%`, formatInvoiceMoney(docData.salesTax), false]);
    if (docData.furtherTax > 0) {
      totals.push([`Further tax ${docData.furtherTaxRate.toFixed(2)}%`, formatInvoiceMoney(docData.furtherTax), false]);
    }
  } else {
    totals.push(["Sales tax", "Not charged", false]);
  }
  if (docData.shipping > 0) totals.push(["Shipping", formatInvoiceMoney(docData.shipping), false]);
  totals.push(["Total due", formatInvoiceMoney(docData.total), true]);
  for (const [label, value, strong] of totals) {
    if (strong) page.drawRectangle({ x: 330, y: y - 6, width: 233, height: 20, color: navy });
    page.drawText(label, { x: 340, y, size: strong ? 10 : 8, font: strong ? bold : font, color: strong ? white : muted });
    rightText(value, 554, y, strong ? 10 : 8, bold, strong ? accent : ink);
    y -= strong ? 26 : 14;
  }

  const notes: Array<[string, string | null]> = [
    ["Payment", docData.paymentDetails],
    ["Notes", docData.notes],
    ["Terms", docData.terms],
    ["Void reason", docData.voidReason],
  ];
  for (const [label, value] of notes) {
    if (!value) continue;
    const rows = wrap(value, font, 8, 520).slice(0, 6);
    ensure(rows.length * 11 + 28);
    page.drawText(label.toUpperCase(), { x: 36, y, size: 7.5, font: bold, color: accent });
    y -= 12;
    for (const row of rows) {
      page.drawText(row, { x: 36, y, size: 8, font, color: muted });
      y -= 11;
    }
    y -= 4;
  }

  ensure(78);
  if (docData.systemGenerated) {
    const notice = "This invoice is system generated and paid. Stamp and signature are not required.";
    const rows = wrap(notice, bold, 9, 500);
    const height = rows.length * 12 + 16;
    page.drawRectangle({ x: 32, y: y - height + 12, width: 531, height, color: noticeBg, borderColor: accent, borderWidth: 1 });
    rows.forEach((row, index) => {
      page.drawText(row, { x: 42, y: y - index * 12, size: 9, font: bold, color: ink });
    });
    y -= height + 8;
  } else {
    page.drawText("Authorized signature", { x: 36, y, size: 8, font, color: muted });
    page.drawText("Stamp", { x: 250, y, size: 8, font, color: muted });
    page.drawLine({ start: { x: 36, y: y - 28 }, end: { x: 200, y: y - 28 }, thickness: 0.6, color: line });
    page.drawRectangle({ x: 250, y: y - 36, width: 52, height: 36, borderColor: line, borderWidth: 0.6, color: paper });
    y -= 48;
  }

  ensure(36);
  page.drawText(
    `Reference ${docData.referenceNumber} is locked to ${docData.buyer.name} and will not be issued to any other customer.`,
    { x: 36, y: Math.max(y, 44), size: 7.5, font, color: muted }
  );

  drawFooter();
  pages.forEach((printed, index) => {
    printed.drawText(`${index + 1} / ${pages.length}`, {
      x: 540,
      y: 13,
      size: 7.5,
      font,
      color: white,
    });
  });

  doc.setTitle(`${title} ${docData.referenceNumber}`);
  doc.setAuthor("Nidus Trading");
  doc.setSubject(docData.customerReference);
  return doc.save();
}
