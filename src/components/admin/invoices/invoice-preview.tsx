import { COMPANY } from "@/lib/constants";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import type { InvoiceKind } from "@/lib/invoices/totals";

export type PreviewItem = {
  description: string;
  hsCode: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type InvoicePreviewProps = {
  referenceNumber: string | null;
  customerReference: string | null;
  kind: InvoiceKind;
  status: "NEW" | "DRAFT" | "ISSUED" | "VOID";
  sellerNtn: string;
  sellerStrn: string;
  buyerName: string;
  buyerCompany: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerAddress: string;
  buyerCity: string;
  buyerNtn: string;
  buyerStrn: string;
  buyerRegistered: boolean;
  items: PreviewItem[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  salesTax: number;
  furtherTax: number;
  shipping: number;
  total: number;
  salesTaxRate: number;
  furtherTaxRate: number;
  poNumber: string;
  notes: string;
  error: string | null;
  retainUntil: string | null;
  systemGenerated?: boolean;
};

export function InvoicePreview(props: InvoicePreviewProps) {
  const title = props.kind === "SALES_TAX" ? "Sales tax invoice" : "Invoice";
  const stamp =
    props.status === "VOID" ? "Void" : props.status === "ISSUED" ? "Issued" : "Draft";

  return (
    <article className="overflow-hidden rounded-md border border-[#d7dee6] bg-white text-[#131921] shadow-[0_16px_40px_rgba(19,25,33,0.12)]">
      <header className="bg-[#131921] px-5 py-4 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f0a04b]">
              Nidus Trading
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold">
              {title}
            </h2>
            <p className="mt-1 max-w-[220px] text-[11px] leading-4 text-white/70">
              {COMPANY.addressShort}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-semibold text-[#f0a04b]">
              {props.referenceNumber || "Assigned on save"}
            </p>
            <p className="mt-1 text-[11px] uppercase tracking-wider text-white/70">{stamp}</p>
          </div>
        </div>
      </header>
      <div className="h-1 bg-[#e67e22]" />
      <div className="space-y-4 px-5 py-4 text-sm">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="font-semibold uppercase tracking-wider text-[#e67e22]">Bill to</p>
            <p className="mt-1 font-semibold">{props.buyerName || "Customer name"}</p>
            {props.buyerCompany && <p>{props.buyerCompany}</p>}
            <p className="text-[#5c6b7a]">
              {[props.buyerAddress, props.buyerCity].filter(Boolean).join(", ") || "Address"}
            </p>
            <p className="text-[#5c6b7a]">{props.buyerPhone || "Phone"}</p>
            {props.buyerNtn && <p>NTN {props.buyerNtn}</p>}
            {props.buyerStrn && <p>STRN {props.buyerStrn}</p>}
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-[#e67e22]">From</p>
            <p className="mt-1 font-semibold">{COMPANY.name}</p>
            <p className="text-[#5c6b7a]">{COMPANY.phone}</p>
            <p className="text-[#5c6b7a]">
              {props.sellerNtn ? `NTN ${props.sellerNtn}` : "NTN not set"}
            </p>
            <p className="text-[#5c6b7a]">
              {props.sellerStrn ? `STRN ${props.sellerStrn}` : "STRN not set"}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <dt className="text-[#5c6b7a]">Customer reference</dt>
            <dd className="font-mono font-semibold">{props.customerReference || "On save"}</dd>
          </div>
          <div>
            <dt className="text-[#5c6b7a]">Keep until</dt>
            <dd className="font-semibold">{props.retainUntil ? formatInvoiceDate(props.retainUntil) : "10 years"}</dd>
          </div>
        </dl>

        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#d7dee6] text-[#5c6b7a]">
            <tr>
              <th className="py-1 font-medium">Item</th>
              <th className="py-1 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {props.items.length === 0 ? (
              <tr>
                <td className="py-2 text-[#5c6b7a]" colSpan={2}>
                  Add a line to preview the invoice.
                </td>
              </tr>
            ) : (
              props.items.map((item, index) => (
                <tr key={`${item.description}-${index}`} className="border-b border-[#eef2f5]">
                  <td className="py-1.5 pr-2">
                    <p className="font-medium">{item.description || "Untitled line"}</p>
                    <p className="text-[#5c6b7a]">
                      {item.quantity} {item.unit} × {formatInvoiceMoney(item.unitPrice)}
                      {item.hsCode ? ` · HS ${item.hsCode}` : ""}
                    </p>
                  </td>
                  <td className="py-1.5 text-right font-medium">{formatInvoiceMoney(item.lineTotal)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {props.error ? (
          <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{props.error}</p>
        ) : (
          <dl className="space-y-1 text-xs">
            <Row label="Subtotal" value={formatInvoiceMoney(props.subtotal)} />
            <Row label="Discount" value={formatInvoiceMoney(props.discount)} />
            <Row label="Taxable value" value={formatInvoiceMoney(props.taxableAmount)} />
            {props.kind === "SALES_TAX" ? (
              <>
                <Row
                  label={`Sales tax ${props.salesTaxRate.toFixed(2)}%`}
                  value={formatInvoiceMoney(props.salesTax)}
                />
                {props.furtherTax > 0 && (
                  <Row
                    label={`Further tax ${props.furtherTaxRate.toFixed(2)}%`}
                    value={formatInvoiceMoney(props.furtherTax)}
                  />
                )}
              </>
            ) : (
              <Row label="Sales tax" value="Not charged" />
            )}
            {props.shipping > 0 && <Row label="Shipping" value={formatInvoiceMoney(props.shipping)} />}
            <div className="flex items-center justify-between border-t border-[#131921] pt-2 text-sm font-bold">
              <dt>Total due</dt>
              <dd>{formatInvoiceMoney(props.total)}</dd>
            </div>
          </dl>
        )}

        {props.systemGenerated && (
          <p className="rounded-md border border-[#e67e22] bg-[#fbf6ef] px-2 py-1.5 text-[11px] font-semibold leading-4 text-[#131921]">
            This invoice is system generated and paid. Stamp and signature are not required.
          </p>
        )}
        {props.poNumber && <p className="text-xs text-[#5c6b7a]">PO {props.poNumber}</p>}
        {props.notes && <p className="text-xs text-[#5c6b7a]">{props.notes}</p>}
        <p className="text-[11px] leading-4 text-[#5c6b7a]">
          {props.referenceNumber
            ? `${props.referenceNumber} stays with ${props.buyerName || "this customer"} and is never issued again.`
            : "Saving assigns a reference that stays with this customer for at least 10 years."}
          {props.buyerRegistered ? "" : props.kind === "SALES_TAX" ? " Buyer is not sales-tax registered." : ""}
        </p>
      </div>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[#5c6b7a]">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
