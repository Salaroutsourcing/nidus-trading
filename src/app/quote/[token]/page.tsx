import Link from "next/link";
import { notFound } from "next/navigation";
import { COMPANY } from "@/lib/constants";
import { formatInvoiceDate, formatInvoiceMoney } from "@/lib/invoices/format";
import { publicQuotation } from "@/lib/quotations/service";

export const dynamic = "force-dynamic";

export default async function CustomerQuotationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const quote = await publicQuotation(token);
  if (!quote) notFound();

  const rows = [
    ["Supply", quote.incoterm],
    ["Lead time", quote.leadTime],
    ["Payment", quote.paymentTerms],
    ["Delivery", quote.deliveryTerms],
    ["Warranty", quote.warranty],
  ].filter((row) => row[1]);

  return (
    <main className="min-h-screen bg-[#eef2f6] px-3 py-6 text-[#14202b] sm:px-6">
      <article className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_18px_50px_rgba(15,23,32,0.12)]">
        <header className="flex flex-wrap items-end justify-between gap-3 bg-[#131921] px-5 py-4 text-white">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#f0a04b]">Quotation</p>
            <h1 className="display-font text-2xl font-semibold">{COMPANY.name}</h1>
            <p className="mt-1 max-w-md text-[11px] leading-4 text-white/70">{COMPANY.address}</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-semibold text-[#f0a04b]">{quote.number}</p>
            <p className="text-white/70">{formatInvoiceDate(quote.issuedOn)}</p>
            <p className="text-white/70">Valid {formatInvoiceDate(quote.validUntil)}</p>
          </div>
        </header>

        <div className="grid gap-3 px-5 py-4 sm:grid-cols-2">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#5c6b7a]">Prepared for</p>
            <p className="text-sm font-semibold">{quote.customerName}</p>
            <p className="text-xs leading-5 text-[#5c6b7a]">
              {[quote.company, quote.phone, quote.email, quote.address, quote.city, quote.ntn && `NTN ${quote.ntn}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="text-xs leading-5 text-[#5c6b7a] sm:text-right">
            <p>{COMPANY.phone}</p>
            <p>{COMPANY.email}</p>
            {quote.expired && <p className="font-semibold text-[#c2410c]">This quotation is past its validity date.</p>}
            {quote.status === "DECLINED" && <p className="font-semibold text-[#c2410c]">This quotation was declined.</p>}
          </div>
        </div>

        <div className="px-5 pb-4">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-[#e6ebf0] text-[10px] uppercase tracking-wider text-[#5c6b7a]">
              <tr>
                <th className="py-2 font-medium">Description</th>
                <th className="py-2 font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Price</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {quote.items.map((item) => (
                <tr key={`${item.description}-${item.sku}`} className="border-b border-[#eef2f6]">
                  <td className="py-2 pr-3">
                    <p className="font-medium">{item.description}</p>
                    {item.sku && <p className="text-[10px] text-[#5c6b7a]">{item.sku}</p>}
                  </td>
                  <td className="py-2">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2 text-right">{formatInvoiceMoney(item.sellPrice)}</td>
                  <td className="py-2 text-right font-semibold">{formatInvoiceMoney(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-3 w-full max-w-xs space-y-1 text-xs">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatInvoiceMoney(quote.sellSubtotal)}</dd>
            </div>
            {quote.discount > 0 && (
              <div className="flex justify-between">
                <dt>Discount</dt>
                <dd>{formatInvoiceMoney(quote.discount)}</dd>
              </div>
            )}
            {quote.shipping > 0 && (
              <div className="flex justify-between">
                <dt>Freight</dt>
                <dd>{formatInvoiceMoney(quote.shipping)}</dd>
              </div>
            )}
            {quote.chargeSalesTax && (
              <div className="flex justify-between">
                <dt>Sales tax {quote.salesTaxRate}%</dt>
                <dd>{formatInvoiceMoney(quote.salesTax)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[#e6ebf0] pt-1 text-sm font-semibold">
              <dt>Total</dt>
              <dd className="text-[#c56a12]">{formatInvoiceMoney(quote.sellTotal)}</dd>
            </div>
          </dl>
          {!quote.chargeSalesTax && (
            <p className="mt-2 text-[11px] text-[#5c6b7a]">Prices are exclusive of sales tax unless agreed in writing.</p>
          )}
        </div>

        {rows.length > 0 && (
          <div className="grid gap-2 border-t border-[#e6ebf0] px-5 py-3 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <p key={label} className="text-[11px] leading-4 text-[#5c6b7a]">
                <span className="font-semibold text-[#14202b]">{label}. </span>
                {value}
              </p>
            ))}
          </div>
        )}
        {quote.notes && <p className="px-5 pb-4 text-[11px] leading-4 text-[#5c6b7a]">{quote.notes}</p>}

        <footer className="flex items-center justify-between gap-3 bg-[#f7f8fa] px-5 py-3">
          <p className="text-[10px] text-[#5c6b7a]">This copy shows selling prices only.</p>
          <Link
            href={`/quote/${token}/pdf`}
            className="rounded-full bg-[#131921] px-3 py-1.5 text-[11px] font-semibold text-white"
          >
            Download PDF
          </Link>
        </footer>
      </article>
    </main>
  );
}
