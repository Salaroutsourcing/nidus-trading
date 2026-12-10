import assert from "node:assert/strict";
import zlib from "node:zlib";
import { prisma } from "../src/lib/prisma";
import { renderInvoicePdf } from "../src/lib/invoices/pdf";
import { saveInvoiceSettings } from "../src/lib/invoices/settings";
import {
  createDraft,
  getInvoice,
  issueInvoice,
  listRegister,
  setTaxMode,
  voidInvoice,
} from "../src/lib/invoices/service";

function pdfText(pdf: Buffer) {
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < pdf.length) {
    const start = pdf.indexOf("stream", cursor);
    if (start < 0) break;
    let dataStart = start + "stream".length;
    if (pdf[dataStart] === 0x0d) dataStart += 1;
    if (pdf[dataStart] === 0x0a) dataStart += 1;
    const end = pdf.indexOf("endstream", dataStart);
    if (end < 0) break;
    let dataEnd = end;
    if (pdf[dataEnd - 1] === 0x0a) dataEnd -= 1;
    if (pdf[dataEnd - 1] === 0x0d) dataEnd -= 1;
    const slice = pdf.subarray(dataStart, dataEnd);
    try {
      chunks.push(zlib.inflateSync(slice).toString("latin1"));
    } catch {
      chunks.push(slice.toString("latin1"));
    }
    cursor = end + "endstream".length;
  }
  return chunks
    .join("\n")
    .replace(/<([0-9A-Fa-f\s]+)>/g, (_match, hex: string) => {
      const compact = hex.replace(/\s+/g, "");
      let decoded = "";
      for (let index = 0; index + 1 < compact.length; index += 2) {
        decoded += String.fromCharCode(parseInt(compact.slice(index, index + 2), 16));
      }
      return decoded;
    });
}

const stamp = Date.now().toString().slice(-8);

function customer(name: string, phone: string, ntn = "") {
  return {
    name,
    company: `${name} Co`,
    email: `${name.toLowerCase().replace(/\s+/g, ".")}.${stamp}@example.com`,
    phone,
    address: "Office 10, Committee Chowk",
    city: "Rawalpindi",
    ntn,
    strn: "",
    registered: Boolean(ntn),
  };
}

async function main() {
  await prisma.siteSetting.deleteMany({ where: { key: "invoice.ledger" } });
  const first = await createDraft(
    {
      customer: customer("Ayesha Malik", `0300${stamp.slice(0, 7)}`),
      items: [{ description: "Managed PoE switch", sku: "SW-1", hsCode: "8517.62", unit: "Nos", quantity: 1, unitPrice: 1000 }],
      discount: 0,
      shipping: 0,
      kind: "COMMERCIAL",
      applyFurtherTax: false,
      buyerRegistered: false,
    },
    "ledger-check@nidustrading.com"
  );
  assert.match(first.referenceNumber, /^NT-\d{4}-\d{6}$/);
  assert.match(first.customerReference, /^NT-C-\d{6}$/);
  assert.equal(first.salesTax, 0);
  assert.equal(first.kind, "COMMERCIAL");

  const samePerson = await createDraft(
    {
      customer: customer("Ayesha Malik", `0300${stamp.slice(0, 7)}`),
      items: [{ description: "Patch lead", quantity: 2, unitPrice: 50, unit: "Nos" }],
      discount: 0,
      shipping: 0,
      kind: "COMMERCIAL",
      applyFurtherTax: false,
      buyerRegistered: false,
    },
    "ledger-check@nidustrading.com"
  );
  assert.equal(samePerson.customerReference, first.customerReference);
  assert.notEqual(samePerson.referenceNumber, first.referenceNumber);
  assert.equal(samePerson.party.id, first.party.id);

  const other = await createDraft(
    {
      customer: customer("Bilal Raza", `0311${stamp.slice(0, 7)}`, "1234567"),
      items: [{ description: "Server PSU", quantity: 1, unitPrice: 1000, unit: "Nos" }],
      discount: 0,
      shipping: 0,
      kind: "SALES_TAX",
      applyFurtherTax: true,
      buyerRegistered: false,
      salesTaxRate: 18,
    },
    "ledger-check@nidustrading.com"
  );
  assert.notEqual(other.customerReference, first.customerReference);
  assert.notEqual(other.party.id, first.party.id);
  assert.equal(other.salesTax, 180);
  assert.equal(other.furtherTax, 40);
  assert.equal(other.total, 1220);

  await assert.rejects(
    () =>
      prisma.invoiceReference.update({
        where: { referenceNumber: first.referenceNumber },
        data: { partyId: other.party.id },
      }),
    /original customer|stays with/
  );
  await assert.rejects(
    () =>
      prisma.salesInvoice.update({
        where: { id: first.id },
        data: { partyId: other.party.id },
      }),
    /cannot be reassigned|customer/
  );
  await assert.rejects(() => prisma.salesInvoice.delete({ where: { id: first.id } }), /cannot be deleted/);

  const switched = await setTaxMode(first.id, "SALES_TAX", "ledger-check@nidustrading.com");
  assert.equal(switched.kind, "SALES_TAX");
  assert.equal(switched.referenceNumber, first.referenceNumber);
  assert.equal(switched.party.id, first.party.id);
  assert.equal(switched.salesTax, 180);

  await assert.rejects(
    () => issueInvoice(switched.id, "ledger-check@nidustrading.com"),
    /NTN and STRN/
  );

  await saveInvoiceSettings({
    sellerNtn: "7654321",
    sellerStrn: "7654321000012",
    salesTaxRate: 18,
    furtherTaxRate: 4,
    paymentDetails: "Bank Alfalah · Nidus Trading · PK00TEST",
    defaultTerms: "Payable on receipt. Reference stays with this customer for 10 years.",
  });

  const issuedTax = await issueInvoice(switched.id, "ledger-check@nidustrading.com");
  assert.equal(issuedTax.status, "ISSUED");
  assert.equal(issuedTax.document.seller.ntn, "7654321");
  assert.equal(issuedTax.salesTax, 180);
  const taxPdf = Buffer.from(await renderInvoicePdf(issuedTax.document));
  const taxText = pdfText(taxPdf);
  assert.equal(taxPdf.subarray(0, 4).toString(), "%PDF");
  assert.ok(taxText.includes(issuedTax.referenceNumber));
  assert.ok(taxText.includes("SALES TAX INVOICE"));

  const corrected = await setTaxMode(issuedTax.id, "COMMERCIAL", "ledger-check@nidustrading.com");
  assert.equal(corrected.status, "ISSUED");
  assert.equal(corrected.kind, "COMMERCIAL");
  assert.equal(corrected.referenceNumber, issuedTax.referenceNumber);
  const restored = await setTaxMode(corrected.id, "SALES_TAX", "ledger-check@nidustrading.com");
  assert.equal(restored.kind, "SALES_TAX");
  assert.equal(restored.salesTax, 180);

  const plain = await setTaxMode(samePerson.id, "COMMERCIAL", "ledger-check@nidustrading.com");
  const issuedPlain = await issueInvoice(plain.id, "ledger-check@nidustrading.com");
  assert.equal(issuedPlain.kind, "COMMERCIAL");
  assert.equal(issuedPlain.salesTax, 0);
  const plainPdf = Buffer.from(await renderInvoicePdf(issuedPlain.document));
  const plainText = pdfText(plainPdf);
  assert.ok(plainText.includes("No sales tax charged"));
  assert.equal(plainText.includes("SALES TAX INVOICE"), false);

  const voided = await voidInvoice(other.id, "Wrong buyer details entered on the draft.", "ledger-check@nidustrading.com");
  assert.equal(voided.status, "VOID");
  assert.equal(voided.referenceNumber, other.referenceNumber);
  const register = await listRegister({ q: other.referenceNumber });
  assert.equal(register.length, 1);
  assert.equal(register[0]?.lockedName, "Bilal Raza");
  assert.equal(register[0]?.referenceNumber, other.referenceNumber);

  const again = await getInvoice(issuedTax.id);
  assert.equal(again.party.id, first.party.id);
  assert.notEqual(again.party.id, other.party.id);

  console.log("invoice database check ok", {
    salesTax: issuedTax.referenceNumber,
    plain: issuedPlain.referenceNumber,
    voided: voided.referenceNumber,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
