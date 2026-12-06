import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import type { InvoiceDocument } from "@/lib/invoices/types";

const navy = rgb(0.075, 0.098, 0.129);
const accent = rgb(0.9, 0.494, 0.133);
const muted = rgb(0.33, 0.39, 0.45);
const line = rgb(0.84, 0.87, 0.9);
const paper = rgb(1, 1, 1);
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

export async function renderInvoicePdf(docData: InvoiceDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages: PDFPage[] = [];

  const title = docData.kind === "SALES_TAX" ? "SALES TAX INVOICE" : "INVOICE";
  let page = doc.addPage([595.28, 841.89]);
  pages.push(page);
  let y = 800;

  const watermark = () => {
    const label = docData.status === "VOID" ? "VOID" : docData.status === "DRAFT" ? "DRAFT" : "";
    if (!label) return;
    page.drawText(label, {
      x: 130,
      y: 360,
      size: 78,
      font: bold,
      color: docData.status === "VOID" ? rgb(0.7, 0.15, 0.15) : accent,
      opacity: 0.12,
      rotate: degrees(32),
    });
  };

  const drawFooterSpace = () => {
    page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 36, color: navy });
    page.drawText("Nidus Trading  ·  Reference permanently assigned to this customer  ·  Retained 10 years", {
      x: 36,
      y: 16,
      size: 7.5,
      font,
      color: white,
    });
  };

  const newPage = (continued: boolean) => {
    drawFooterSpace();
    page = doc.addPage([595.28, 841.89]);
    pages.push(page);
    watermark();
    page.drawRectangle({ x: 0, y: 800, width: 595.28, height: 42, color: navy });
    page.drawText("NIDUS TRADING", { x: 36, y: 816, size: 11, font: bold, color: white });
    page.drawText(continued ? `${title}  ·  ${docData.referenceNumber}` : title, {
      x: 250,
      y: 816,
      size: 10,
      font: bold,
      color: accent,
    });
    y = 776;
  };

  const ensure = (needed: number) => {
    if (y < needed) newPage(true);
  };

  watermark();
  page.drawRectangle({ x: 0, y: 748, width: 595.28, height: 94, color: navy });
  page.drawRectangle({ x: 0, y: 744, width: 595.28, height: 4, color: accent });
  page.drawText("NIDUS TRADING", { x: 36, y: 804, size: 18, font: bold, color: white });
  page.drawText(docData.seller.address, { x: 36, y: 786, size: 8, font, color: rgb(0.82, 0.86, 0.9) });
  page.drawText(`${docData.seller.phone}   ·   ${docData.seller.email}`, {
    x: 36,
    y: 772,
    size: 8,
    font,
    color: rgb(0.82, 0.86, 0.9),
  });
  const taxLine =
    docData.seller.ntn || docData.seller.strn
      ? `NTN ${docData.seller.ntn || "—"}    STRN ${docData.seller.strn || "—"}`
      : "Commercial invoice";
  page.drawText(taxLine, { x: 36, y: 758, size: 8, font, color: rgb(0.82, 0.86, 0.9) });

  page.drawText(title, { x: 340, y: 808, size: 12, font: bold, color: accent });
  page.drawText(docData.referenceNumber, { x: 340, y: 790, size: 12, font: bold, color: white });
  page.drawText(
    docData.kind === "SALES_TAX" ? "Sales tax applied" : "No sales tax charged",
    { x: 340, y: 774, size: 8, font, color: rgb(0.82, 0.86, 0.9) }
  );
  page.drawText(docData.status, { x: 340, y: 760, size: 8, font: bold, color: white });

  y = 724;
  const meta = [
    ["Invoice date", formatInvoiceDate(docData.issuedAt || docData.createdAt)],
    ["Customer ref", docData.customerReference],
    ["PO / reference", docData.poNumber || "—"],
    ["Keep until", formatInvoiceDate(docData.retainUntil)],
  ];
  meta.forEach((entry, index) => {
    const x = 36 + index * 140;
    page.drawText(entry[0], { x, y, size: 7, font, color: muted });
    page.drawText(entry[1], { x, y: y - 12, size: 9, font: bold, color: navy });
  });
  y -= 36;

  const drawParty = (label: string, x: number, lines: string[]) => {
    page.drawText(label, { x, y, size: 8, font: bold, color: accent });
    let cursor = y - 14;
    for (const row of lines) {
      if (!row) continue;
      for (const part of wrap(row, row === lines[0] ? bold : font, 9, 240).slice(0, 4)) {
        page.drawText(part, {
          x,
          y: cursor,
          size: 9,
          font: row === lines[0] ? bold : font,
          color: row === lines[0] ? navy : muted,
        });
        cursor -= 12;
      }
    }
    return cursor;
  };

  const buyerLines = [
    docData.buyer.name,
    docData.buyer.company || "",
    [docData.buyer.address, docData.buyer.city].filter(Boolean).join(", "),
    docData.buyer.phone || "",
    docData.buyer.email || "",
    docData.buyer.ntn ? `NTN ${docData.buyer.ntn}` : docData.buyer.registered ? "" : "Unregistered buyer",
    docData.buyer.strn ? `STRN ${docData.buyer.strn}` : "",
  ];
  const sellerLines = [
    docData.seller.name,
    docData.seller.address,
    docData.seller.phone,
    docData.seller.email,
    docData.seller.ntn ? `NTN ${docData.seller.ntn}` : "",
    docData.seller.strn ? `STRN ${docData.seller.strn}` : "",
  ];
  const leftBottom = drawParty("BILL TO", 36, buyerLines);
  const rightBottom = drawParty("ISSUED BY", 320, sellerLines);
  y = Math.min(leftBottom, rightBottom) - 16;

  ensure(150);
  const columns = [36, 230, 300, 360, 430, 500];
  const headers = ["Description", "HS", "Qty", "Price", "Amount"];
  const drawTableHead = () => {
    page.drawRectangle({ x: 32, y: y - 6, width: 531, height: 20, color: navy });
    const labels = [
      [columns[0], headers[0]],
      [columns[1], headers[1]],
      [columns[2], headers[2]],
      [columns[3], headers[3]],
      [columns[4], "Amount"],
    ] as const;
    for (const [x, label] of labels) {
      page.drawText(label, { x, y, size: 8, font: bold, color: white });
    }
    y -= 22;
  };
  drawTableHead();

  docData.items.forEach((item, index) => {
    const description = wrap(item.description, font, 8.5, 180);
    const extra = [item.sku ? `SKU ${item.sku}` : "", item.unit].filter(Boolean).join(" · ");
    const block = extra ? [...description, extra] : description;
    ensure(block.length * 11 + 28);
    if (index % 2 === 0) {
      page.drawRectangle({
        x: 32,
        y: y - block.length * 11 - 2,
        width: 531,
        height: block.length * 11 + 8,
        color: soft,
      });
    }
    block.forEach((row, rowIndex) => {
      page.drawText(row, {
        x: columns[0],
        y,
        size: 8.5,
        font: rowIndex === 0 ? bold : font,
        color: rowIndex === 0 ? navy : muted,
      });
      y -= 11;
    });
    const rowY = y + block.length * 11;
    page.drawText((item.hsCode || "—").slice(0, 12), { x: columns[1], y: rowY, size: 8, font, color: muted });
    page.drawText(String(item.quantity), { x: columns[2], y: rowY, size: 8.5, font, color: navy });
    page.drawText(formatInvoiceMoney(item.unitPrice), { x: columns[3], y: rowY, size: 8, font, color: navy });
    page.drawText(formatInvoiceMoney(item.lineTotal), { x: columns[4], y: rowY, size: 8.5, font: bold, color: navy });
    y -= 8;
  });

  ensure(160);
  y -= 8;
  const totals: Array<[string, string, boolean]> = [
    ["Subtotal", formatInvoiceMoney(docData.subtotal), false],
    ["Discount", formatInvoiceMoney(docData.discount), false],
    ["Taxable value", formatInvoiceMoney(docData.taxableAmount), false],
  ];
  if (docData.kind === "SALES_TAX") {
    totals.push([
      `Sales tax ${docData.salesTaxRate.toFixed(2)}%`,
      formatInvoiceMoney(docData.salesTax),
      false,
    ]);
    if (docData.furtherTax > 0) {
      totals.push([
        `Further tax ${docData.furtherTaxRate.toFixed(2)}%`,
        formatInvoiceMoney(docData.furtherTax),
        false,
      ]);
    }
  } else {
    totals.push(["Sales tax", "Not charged", false]);
  }
  if (docData.shipping > 0) totals.push(["Shipping", formatInvoiceMoney(docData.shipping), false]);
  totals.push(["Total due", formatInvoiceMoney(docData.total), true]);

  for (const [label, value, strong] of totals) {
    if (strong) {
      page.drawRectangle({ x: 330, y: y - 6, width: 233, height: 22, color: navy });
    }
    page.drawText(label, {
      x: 340,
      y,
      size: strong ? 10 : 8.5,
      font: strong ? bold : font,
      color: strong ? white : muted,
    });
    page.drawText(value, {
      x: 460,
      y,
      size: strong ? 10 : 8.5,
      font: bold,
      color: strong ? accent : navy,
    });
    y -= strong ? 28 : 14;
  }

  const noteBlocks: Array<[string, string | null]> = [
    ["Payment", docData.paymentDetails],
    ["Notes", docData.notes],
    ["Terms", docData.terms],
    ["Void reason", docData.voidReason],
  ];
  for (const [label, value] of noteBlocks) {
    if (!value) continue;
    const rows = wrap(value, font, 8, 520).slice(0, 8);
    ensure(rows.length * 11 + 36);
    page.drawText(label, { x: 36, y, size: 8, font: bold, color: accent });
    y -= 12;
    for (const row of rows) {
      page.drawText(row, { x: 36, y, size: 8, font, color: muted });
      y -= 11;
    }
    y -= 6;
  }

  ensure(48);
  page.drawText(
    `This reference ${docData.referenceNumber} is locked to ${docData.buyer.name} and will not be issued to any other customer.`,
    { x: 36, y: Math.max(y, 52), size: 7.5, font, color: muted }
  );

  drawFooterSpace();
  pages.forEach((printed, index) => {
    printed.drawText(`Page ${index + 1} of ${pages.length}`, {
      x: 500,
      y: 16,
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
