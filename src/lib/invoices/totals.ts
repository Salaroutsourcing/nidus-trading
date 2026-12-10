import { InvoiceError } from "@/lib/invoices/errors";

export type InvoiceKind = "COMMERCIAL" | "SALES_TAX";

export type TotalsItemInput = {
  quantity: number;
  unitPrice: number;
};

export type TotalsInput = {
  items: TotalsItemInput[];
  discount: number;
  shipping: number;
  kind: InvoiceKind;
  salesTaxRate: number;
  furtherTaxRate: number;
  applyFurtherTax: boolean;
  buyerRegistered: boolean;
};

export type Totals = {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  salesTax: number;
  furtherTax: number;
  shipping: number;
  total: number;
  salesTaxRate: number;
  furtherTaxRate: number;
  applyFurtherTax: boolean;
  lines: number[];
};

const MAX_PAISA = 99_999_999_999_999;

function assertMoney(amount: number, label: string) {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new InvoiceError(`${label} must be zero or more.`, 400);
  }
  if (Math.abs(Number(amount.toFixed(2)) - amount) > 1e-6) {
    throw new InvoiceError(`${label} can use up to 2 decimal places.`, 400);
  }
  if (amount > MAX_PAISA / 100) {
    throw new InvoiceError(`${label} is too large.`, 400);
  }
}

function assertRate(rate: number, label: string) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new InvoiceError(`${label} must be between 0 and 100.`, 400);
  }
  if (Math.abs(Number(rate.toFixed(2)) - rate) > 1e-6) {
    throw new InvoiceError(`${label} can use up to 2 decimal places.`, 400);
  }
}

export function toPaisa(amount: number) {
  const fixed = amount.toFixed(2);
  const negative = fixed.startsWith("-");
  const [whole, fraction] = fixed.replace("-", "").split(".");
  const paisa = Number(whole) * 100 + Number(fraction);
  return negative ? -paisa : paisa;
}

export function fromPaisa(paisa: number) {
  return paisa / 100;
}

function percentPaisa(basePaisa: number, rate: number) {
  const rateHundredths = Math.round(Number(rate.toFixed(2)) * 100);
  return Math.round((basePaisa * rateHundredths) / 10_000);
}

export function upliftUnitPrice(unitPrice: number, percent: number) {
  assertMoney(unitPrice, "Unit price");
  assertRate(percent, "Hidden charge");
  if (percent === 0) return unitPrice;
  const base = toPaisa(unitPrice);
  return fromPaisa(base + percentPaisa(base, percent));
}

export function lineGrossPaisa(quantity: number, unitPrice: number) {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) {
    throw new InvoiceError("Quantity must be greater than zero.", 400);
  }
  if (Math.abs(Number(quantity.toFixed(3)) - quantity) > 1e-6) {
    throw new InvoiceError("Quantity can use up to 3 decimal places.", 400);
  }
  assertMoney(unitPrice, "Unit price");
  const qtyMilli = Math.round(Number(quantity.toFixed(3)) * 1000);
  const pricePaisa = toPaisa(unitPrice);
  return Math.round((qtyMilli * pricePaisa) / 1000);
}

export function computeTotals(input: TotalsInput): Totals {
  if (!input.items.length) {
    throw new InvoiceError("Add at least one line.", 400);
  }
  if (input.items.length > 100) {
    throw new InvoiceError("An invoice can have at most 100 lines.", 400);
  }
  assertMoney(input.discount, "Discount");
  assertMoney(input.shipping, "Shipping");

  const salesTax = input.kind === "SALES_TAX";
  const salesTaxRate = salesTax ? input.salesTaxRate : 0;
  const wantsFurther = salesTax && input.applyFurtherTax && !input.buyerRegistered;
  const furtherTaxRate = wantsFurther ? input.furtherTaxRate : 0;
  if (salesTax) {
    assertRate(salesTaxRate, "Sales tax rate");
    if (salesTaxRate <= 0) {
      throw new InvoiceError("A sales tax invoice needs a sales tax rate above zero.", 400);
    }
  }
  if (wantsFurther) assertRate(furtherTaxRate, "Further tax rate");

  const lines = input.items.map((item) => lineGrossPaisa(item.quantity, item.unitPrice));
  const subtotal = lines.reduce((sum, line) => sum + line, 0);
  const discount = toPaisa(input.discount);
  if (discount > subtotal) {
    throw new InvoiceError("Discount cannot be more than the item total.", 400);
  }
  const taxableAmount = subtotal - discount;
  const salesTaxPaisa = salesTax ? percentPaisa(taxableAmount, salesTaxRate) : 0;
  const furtherTaxPaisa = wantsFurther ? percentPaisa(taxableAmount, furtherTaxRate) : 0;
  const shipping = toPaisa(input.shipping);
  const total = taxableAmount + salesTaxPaisa + furtherTaxPaisa + shipping;
  if (total > MAX_PAISA) {
    throw new InvoiceError("Invoice total is too large.", 400);
  }

  return {
    subtotal: fromPaisa(subtotal),
    discount: fromPaisa(discount),
    taxableAmount: fromPaisa(taxableAmount),
    salesTax: fromPaisa(salesTaxPaisa),
    furtherTax: fromPaisa(furtherTaxPaisa),
    shipping: fromPaisa(shipping),
    total: fromPaisa(total),
    salesTaxRate: salesTax ? Number(salesTaxRate.toFixed(2)) : 0,
    furtherTaxRate: wantsFurther ? Number(furtherTaxRate.toFixed(2)) : 0,
    applyFurtherTax: wantsFurther,
    lines: lines.map(fromPaisa),
  };
}
