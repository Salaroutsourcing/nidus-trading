import assert from "node:assert/strict";
import { businessYear, formatCustomerReference, formatInvoiceReference, retentionDeadline } from "@/lib/invoices/format";
import { identityKey, normalizePhone, normalizeTaxId } from "@/lib/invoices/identity";
import { computeTotals } from "@/lib/invoices/totals";

const standard = computeTotals({
  items: [{ quantity: 1, unitPrice: 1000 }],
  discount: 0,
  shipping: 0,
  kind: "SALES_TAX",
  salesTaxRate: 18,
  furtherTaxRate: 4,
  applyFurtherTax: false,
  buyerRegistered: true,
});
assert.equal(standard.salesTax, 180);
assert.equal(standard.furtherTax, 0);
assert.equal(standard.total, 1180);

const further = computeTotals({
  items: [{ quantity: 2, unitPrice: 500 }],
  discount: 0,
  shipping: 0,
  kind: "SALES_TAX",
  salesTaxRate: 18,
  furtherTaxRate: 4,
  applyFurtherTax: true,
  buyerRegistered: false,
});
assert.equal(further.subtotal, 1000);
assert.equal(further.salesTax, 180);
assert.equal(further.furtherTax, 40);
assert.equal(further.total, 1220);

const registeredIgnoresFurther = computeTotals({
  items: [{ quantity: 1, unitPrice: 1000 }],
  discount: 0,
  shipping: 0,
  kind: "SALES_TAX",
  salesTaxRate: 18,
  furtherTaxRate: 4,
  applyFurtherTax: true,
  buyerRegistered: true,
});
assert.equal(registeredIgnoresFurther.furtherTax, 0);
assert.equal(registeredIgnoresFurther.applyFurtherTax, false);

const plain = computeTotals({
  items: [{ quantity: 1, unitPrice: 1000 }],
  discount: 50,
  shipping: 25,
  kind: "COMMERCIAL",
  salesTaxRate: 18,
  furtherTaxRate: 4,
  applyFurtherTax: true,
  buyerRegistered: false,
});
assert.equal(plain.salesTax, 0);
assert.equal(plain.furtherTax, 0);
assert.equal(plain.salesTaxRate, 0);
assert.equal(plain.total, 975);

const rounded = computeTotals({
  items: [{ quantity: 1, unitPrice: 10.01 }],
  discount: 0,
  shipping: 0,
  kind: "SALES_TAX",
  salesTaxRate: 18,
  furtherTaxRate: 0,
  applyFurtherTax: false,
  buyerRegistered: true,
});
assert.equal(rounded.salesTax, 1.8);
assert.equal(rounded.total, 11.81);

assert.throws(
  () =>
    computeTotals({
      items: [{ quantity: 1, unitPrice: 100 }],
      discount: 150,
      shipping: 0,
      kind: "COMMERCIAL",
      salesTaxRate: 0,
      furtherTaxRate: 0,
      applyFurtherTax: false,
      buyerRegistered: false,
    }),
  /Discount cannot be more/
);

const personA = identityKey({
  name: "Ali  Khan",
  phone: "+92 349 0307920",
  email: "Ali@Nidus.co",
  ntn: "",
});
const personAAgain = identityKey({
  name: "ali khan",
  phone: "0349-0307920",
  email: "ali@nidus.co",
});
assert.equal(personA, personAAgain);
assert.equal(normalizePhone("00923490307920"), "03490307920");
assert.notEqual(
  personA,
  identityKey({ name: "Sara Khan", phone: "0349-0307920", email: "ali@nidus.co" })
);
assert.equal(normalizeTaxId("1234567-8"), "12345678");
assert.equal(
  identityKey({ name: "Anyone", phone: "03001234567", ntn: "1234567-8" }),
  "ntn:12345678"
);

assert.equal(formatInvoiceReference(2026, 1), "NT-2026-000001");
assert.equal(formatCustomerReference(14), "NT-C-000014");

const issued = new Date("2026-06-15T12:00:00.000Z");
const keep = retentionDeadline(issued);
assert.equal(keep.getUTCFullYear() - issued.getUTCFullYear(), 10);
assert.equal(businessYear(new Date("2026-01-01T00:30:00.000Z")), 2026);

console.log("invoice self-check ok");
