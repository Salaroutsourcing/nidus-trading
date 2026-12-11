"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin-fetch";
import { formatInvoiceMoney } from "@/lib/invoices/format";
import type { InvoicePartyDTO } from "@/lib/invoices/types";
import type { QuoteAdmin } from "@/lib/quotations/types";

type Line = QuoteAdmin["items"][number];

const emptyLine = (): Line => ({
  description: "",
  sku: "",
  unit: "Nos",
  quantity: 1,
  sellPrice: 0,
  amount: 0,
  sourceName: "",
  sourceRef: "",
  buyPrice: 0,
  lineExpense: 0,
  lineCost: 0,
});

export function QuotationEditor({ quotationId }: { quotationId: string }) {
  const router = useRouter();
  const [quote, setQuote] = useState<QuoteAdmin | null>(null);
  const [saving, setSaving] = useState(false);
  const [matches, setMatches] = useState<InvoicePartyDTO[]>([]);

  useEffect(() => {
    void adminFetch<QuoteAdmin>(`/api/quotations/${quotationId}`)
      .then(setQuote)
      .catch((error) => toast.error(error instanceof Error ? error.message : "Could not open quotation"));
  }, [quotationId]);

  useEffect(() => {
    if (!quote || !quote.editable || quote.customerName.trim().length < 2) {
      setMatches([]);
      return;
    }
    const handle = setTimeout(() => {
      void adminFetch<InvoicePartyDTO[]>(
        `/api/invoices/ledger/parties?suggest=1&q=${encodeURIComponent(quote.customerName.trim())}`,
      )
        .then(setMatches)
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(handle);
  }, [quote?.customerName, quote?.editable]);

  if (!quote) return <p className="text-xs text-[var(--muted)]">Opening quotation…</p>;

  function patch(partial: Partial<QuoteAdmin>) {
    setQuote((current) => (current ? { ...current, ...partial } : current));
  }

  function patchLine(index: number, partial: Partial<Line>) {
    setQuote((current) => {
      if (!current) return current;
      const items = current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...partial } : item
      );
      return { ...current, items };
    });
  }

  async function save() {
    if (!quote) return;
    setSaving(true);
    try {
      const saved = await adminFetch<QuoteAdmin>(`/api/quotations/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: quote.customerName,
          company: quote.company,
          email: quote.email,
          phone: quote.phone,
          address: quote.address,
          city: quote.city,
          ntn: quote.ntn,
          validUntil: quote.validUntil ? quote.validUntil.slice(0, 10) : "",
          incoterm: quote.incoterm,
          leadTime: quote.leadTime,
          paymentTerms: quote.paymentTerms,
          deliveryTerms: quote.deliveryTerms,
          warranty: quote.warranty,
          notes: quote.notes,
          internalNotes: quote.internalNotes,
          discount: Number(quote.discount) || 0,
          shipping: Number(quote.shipping) || 0,
          chargeSalesTax: quote.chargeSalesTax,
          salesTaxRate: Number(quote.salesTaxRate) || 0,
          items: quote.items.map((item) => ({
            description: item.description,
            sku: item.sku,
            unit: item.unit || "Nos",
            quantity: Number(item.quantity) || 1,
            sellPrice: Number(item.sellPrice) || 0,
            sourceName: item.sourceName,
            sourceRef: item.sourceRef,
            buyPrice: Number(item.buyPrice) || 0,
            lineExpense: Number(item.lineExpense) || 0,
          })),
          expenses: quote.expenses
            .filter((expense) => expense.label.trim())
            .map((expense) => ({
              label: expense.label,
              amount: Number(expense.amount) || 0,
              note: expense.note,
            })),
        }),
      });
      setQuote(saved);
      toast.success("Quotation saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(status: string) {
    try {
      const saved = await adminFetch<QuoteAdmin>(`/api/quotations/${quote!.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setQuote(saved);
      toast.success(status === "SENT" ? "Marked ready to send" : `Marked ${status.toLowerCase()}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status");
    }
  }

  async function makeInvoice() {
    try {
      const result = await adminFetch<{ invoiceId: string }>(`/api/quotations/${quote!.id}/invoice`, {
        method: "POST",
      });
      toast.success("Invoice draft created from selling prices");
      router.push(`/admin/invoices/${result.invoiceId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the invoice");
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/quote/${quote!.publicToken}`;
    await navigator.clipboard.writeText(url);
    toast.success("Customer link copied");
  }

  const locked = !quote.editable;

  return (
    <div className="invoice-desk">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--muted)]">
            <Link href="/admin/quotations" className="font-medium transition hover:text-[var(--accent)]">
              Quotations
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--foreground)]">{quote.number}</span>
          </nav>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            {quote.status}
          </p>
          <h1 className="display-font text-xl font-semibold sm:text-2xl">{quote.number}</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="admin-chip" onClick={() => void copyLink()}>
            Copy customer link
          </button>
          <a className="admin-chip" href={`/api/quotations/${quote.id}/pdf`} target="_blank" rel="noreferrer">
            Customer PDF
          </a>
          <a className="admin-chip" href={`/quote/${quote.publicToken}`} target="_blank" rel="noreferrer">
            Customer view
          </a>
          {quote.editable && (
            <button type="button" className="admin-chip" onClick={() => void setStatus("SENT")}>
              Mark sent
            </button>
          )}
          {quote.status === "SENT" && (
            <button type="button" className="admin-chip" onClick={() => void setStatus("ACCEPTED")}>
              Accepted
            </button>
          )}
          {quote.status !== "INVOICED" && (
            <button type="button" className="admin-chip admin-chip-dark" onClick={() => void makeInvoice()}>
              Make invoice
            </button>
          )}
          {quote.salesInvoiceId && (
            <Link className="admin-chip" href={`/admin/invoices/${quote.salesInvoiceId}`}>
              Open invoice
            </Link>
          )}
          <button type="button" className="admin-chip admin-chip-accent" disabled={saving || locked} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      <section className="admin-glass space-y-2 p-3">
        <h2 className="text-sm font-semibold">Customer</h2>
        {!locked && matches.length > 0 ? (
          <ul className="overflow-hidden rounded-md border border-[var(--border)]">
            {matches.map((party) => (
              <li key={party.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-black/[0.03]"
                  onClick={() => {
                    setMatches([]);
                    patch({
                      customerName: party.name,
                      company: party.company || "",
                      email: party.email || "",
                      phone: party.phone || "",
                      address: party.address || "",
                      city: party.city || "",
                      ntn: party.ntn || "",
                    });
                  }}
                >
                  <span>
                    <span className="font-medium">{party.name}</span>
                    <span className="block text-xs text-[var(--muted)]">
                      {party.customerReference}
                      {party.ntn ? ` · NTN ${party.ntn}` : ""}
                      {party.phone ? ` · ${party.phone}` : ""}
                    </span>
                  </span>
                  <span className="text-xs text-[var(--accent)]">Use billing party</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="grid gap-1.5 sm:grid-cols-4">
        <Field label="Customer" value={quote.customerName} disabled={locked} onChange={(value) => patch({ customerName: value })} />
        <Field label="Company" value={quote.company} disabled={locked} onChange={(value) => patch({ company: value })} />
        <Field label="Phone" value={quote.phone} disabled={locked} onChange={(value) => patch({ phone: value })} />
        <Field label="Email" value={quote.email} disabled={locked} onChange={(value) => patch({ email: value })} />
        <Field label="Address" value={quote.address} disabled={locked} onChange={(value) => patch({ address: value })} />
        <Field label="City" value={quote.city} disabled={locked} onChange={(value) => patch({ city: value })} />
        <Field label="Customer NTN" value={quote.ntn} disabled={locked} onChange={(value) => patch({ ntn: value })} />
        <Field
          label="Valid until"
          type="date"
          value={quote.validUntil ? quote.validUntil.slice(0, 10) : ""}
          disabled={locked}
          onChange={(value) => patch({ validUntil: value })}
        />
        <Field label="Supply basis" value={quote.incoterm} disabled={locked} onChange={(value) => patch({ incoterm: value })} />
        <Field label="Lead time" value={quote.leadTime} disabled={locked} onChange={(value) => patch({ leadTime: value })} />
        <Field label="Payment" value={quote.paymentTerms} disabled={locked} onChange={(value) => patch({ paymentTerms: value })} />
        <Field label="Warranty" value={quote.warranty} disabled={locked} onChange={(value) => patch({ warranty: value })} />
        <Field label="Delivery" value={quote.deliveryTerms} disabled={locked} onChange={(value) => patch({ deliveryTerms: value })} />
        <Field label="Discount" type="number" value={String(quote.discount)} disabled={locked} onChange={(value) => patch({ discount: Number(value) })} />
        <Field label="Freight to customer" type="number" value={String(quote.shipping)} disabled={locked} onChange={(value) => patch({ shipping: Number(value) })} />
        <label className="flex items-end gap-2 pb-1 text-[11px]">
          <input
            type="checkbox"
            checked={quote.chargeSalesTax}
            disabled={locked}
            onChange={(event) => patch({ chargeSalesTax: event.target.checked })}
          />
          Show sales tax on the customer copy
        </label>
        </div>
      </section>

      <section className="admin-glass overflow-x-auto p-2">
        <div className="mb-1 flex items-center justify-between px-1">
          <p className="text-[11px] font-semibold">Lines the customer sees</p>
          {!locked && (
            <button type="button" className="admin-chip" onClick={() => patch({ items: [...quote.items, emptyLine()] })}>
              Add line
            </button>
          )}
        </div>
        <table className="w-full min-w-[720px] text-left text-[11px]">
          <thead className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
            <tr>
              <th className="px-1 py-1 font-medium">Description</th>
              <th className="px-1 py-1 font-medium">Qty</th>
              <th className="px-1 py-1 font-medium">Unit</th>
              <th className="px-1 py-1 font-medium">Sell price</th>
              <th className="px-1 py-1 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((item, index) => (
              <tr key={index} className="border-t border-[var(--border)]">
                <td className="px-1 py-1">
                  <input className="admin-input" value={item.description} disabled={locked} onChange={(event) => patchLine(index, { description: event.target.value })} />
                </td>
                <td className="w-16 px-1 py-1">
                  <input className="admin-input" type="number" value={item.quantity} disabled={locked} onChange={(event) => patchLine(index, { quantity: Number(event.target.value) })} />
                </td>
                <td className="w-16 px-1 py-1">
                  <input className="admin-input" value={item.unit} disabled={locked} onChange={(event) => patchLine(index, { unit: event.target.value })} />
                </td>
                <td className="w-28 px-1 py-1">
                  <input className="admin-input" type="number" value={item.sellPrice} disabled={locked} onChange={(event) => patchLine(index, { sellPrice: Number(event.target.value) })} />
                </td>
                <td className="px-1 py-1 font-semibold">{formatInvoiceMoney((Number(item.quantity) || 0) * (Number(item.sellPrice) || 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="admin-private">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold">Sources, buy price, and expenses</p>
            <p className="text-[10px] text-[var(--muted)]">Only an admin sees this box. It is left off the customer link and the PDF.</p>
          </div>
        </div>
        <div className="space-y-1.5">
          {quote.items.map((item, index) => (
            <div key={index} className="grid gap-1 rounded-lg bg-white/40 p-2 sm:grid-cols-[1.4fr_1fr_0.7fr_0.7fr] dark:bg-white/5">
              <p className="truncate text-[11px] font-medium sm:col-span-4">{item.description || `Line ${index + 1}`}</p>
              <input className="admin-input" placeholder="Source / supplier" value={item.sourceName} disabled={locked} onChange={(event) => patchLine(index, { sourceName: event.target.value })} />
              <input className="admin-input" placeholder="Their reference" value={item.sourceRef} disabled={locked} onChange={(event) => patchLine(index, { sourceRef: event.target.value })} />
              <input className="admin-input" type="number" placeholder="Buy price" value={item.buyPrice} disabled={locked} onChange={(event) => patchLine(index, { buyPrice: Number(event.target.value) })} />
              <input className="admin-input" type="number" placeholder="Line expense" value={item.lineExpense} disabled={locked} onChange={(event) => patchLine(index, { lineExpense: Number(event.target.value) })} />
            </div>
          ))}
        </div>
        <div className="mt-2">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-[11px] font-semibold">Extra expenses</p>
            {!locked && (
              <button
                type="button"
                className="admin-chip"
                onClick={() => patch({ expenses: [...quote.expenses, { label: "", amount: 0, note: "" }] })}
              >
                Add expense
              </button>
            )}
          </div>
          <div className="grid gap-1">
            {quote.expenses.map((expense, index) => (
              <div key={index} className="grid gap-1 sm:grid-cols-[1fr_0.6fr_1fr]">
                <input
                  className="admin-input"
                  placeholder="Customs, bank, transport…"
                  value={expense.label}
                  disabled={locked}
                  onChange={(event) =>
                    patch({
                      expenses: quote.expenses.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, label: event.target.value } : row
                      ),
                    })
                  }
                />
                <input
                  className="admin-input"
                  type="number"
                  value={expense.amount}
                  disabled={locked}
                  onChange={(event) =>
                    patch({
                      expenses: quote.expenses.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, amount: Number(event.target.value) } : row
                      ),
                    })
                  }
                />
                <input
                  className="admin-input"
                  placeholder="Note"
                  value={expense.note}
                  disabled={locked}
                  onChange={(event) =>
                    patch({
                      expenses: quote.expenses.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, note: event.target.value } : row
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
          <Stat label="Cost" value={formatInvoiceMoney(liveCost(quote))} />
          <Stat label="Expenses" value={formatInvoiceMoney(liveExpenses(quote))} />
          <Stat label="Margin" value={formatInvoiceMoney(liveMargin(quote))} />
          <Stat label="Sell total" value={formatInvoiceMoney(liveSell(quote))} />
        </div>
        <label className="mt-2 block text-[10px] text-[var(--muted)]">
          Internal note
          <textarea
            className="admin-input mt-1 min-h-14"
            value={quote.internalNotes}
            disabled={locked}
            onChange={(event) => patch({ internalNotes: event.target.value })}
          />
        </label>
      </section>

      <label className="admin-glass block p-2 text-[10px] text-[var(--muted)]">
        Note on the customer copy
        <textarea
          className="admin-input mt-1 min-h-14"
          value={quote.notes}
          disabled={locked}
          onChange={(event) => patch({ notes: event.target.value })}
        />
      </label>
    </div>
  );
}

function liveSell(quote: QuoteAdmin) {
  const subtotal = quote.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.sellPrice) || 0), 0);
  const tax = quote.chargeSalesTax ? ((subtotal - (Number(quote.discount) || 0)) * (Number(quote.salesTaxRate) || 0)) / 100 : 0;
  return subtotal - (Number(quote.discount) || 0) + (Number(quote.shipping) || 0) + tax;
}

function liveCost(quote: QuoteAdmin) {
  return quote.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * ((Number(item.buyPrice) || 0) + (Number(item.lineExpense) || 0)),
    0
  );
}

function liveExpenses(quote: QuoteAdmin) {
  return quote.expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
}

function liveMargin(quote: QuoteAdmin) {
  const subtotal = quote.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.sellPrice) || 0), 0);
  return subtotal - (Number(quote.discount) || 0) + (Number(quote.shipping) || 0) - liveCost(quote) - liveExpenses(quote);
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <label className="text-[10px] text-[var(--muted)]">
      {label}
      <input className="admin-input mt-0.5" type={type} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/50 px-2 py-1.5 dark:bg-black/20">
      <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</p>
      <p className="text-xs font-semibold">{value}</p>
    </div>
  );
}
