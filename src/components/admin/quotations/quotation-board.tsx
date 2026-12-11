"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin-fetch";
import { formatInvoiceMoney } from "@/lib/invoices/format";
import type { QuoteListItem } from "@/lib/quotations/types";

const blank = {
  customerName: "New customer",
  company: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  ntn: "",
  validUntil: "",
  incoterm: "",
  leadTime: "",
  paymentTerms: "",
  deliveryTerms: "",
  warranty: "",
  notes: "",
  internalNotes: "",
  discount: 0,
  shipping: 0,
  chargeSalesTax: false,
  salesTaxRate: 18,
  items: [
    {
      description: "Item",
      sku: "",
      unit: "Nos",
      quantity: 1,
      sellPrice: 0,
      sourceName: "",
      sourceRef: "",
      buyPrice: 0,
      lineExpense: 0,
    },
  ],
  expenses: [],
};

export function QuotationBoard() {
  const [rows, setRows] = useState<QuoteListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void adminFetch<QuoteListItem[]>("/api/quotations")
      .then(setRows)
      .catch((error) => toast.error(error instanceof Error ? error.message : "Could not load quotations"))
      .finally(() => setLoading(false));
  }, []);

  async function createBlank() {
    try {
      const created = await adminFetch<{ id: string }>("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blank),
      });
      window.location.href = `/admin/quotations/${created.id}`;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start a quotation");
    }
  }

  return (
    <div className="invoice-desk">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="display-font text-lg font-semibold leading-tight">Quotations</h1>
          <p className="text-xs text-[var(--muted)]">
            Selling prices go to the customer. Source, buy price, and expenses stay here.
          </p>
        </div>
        <button type="button" onClick={() => void createBlank()} className="admin-chip admin-chip-accent">
          New quotation
        </button>
      </div>
      {loading ? (
        <p className="text-xs text-[var(--muted)]">Loading quotations…</p>
      ) : rows.length === 0 ? (
        <p className="admin-glass p-3 text-xs text-[var(--muted)]">
          No quotations yet. Open a customer inquiry and choose Make quotation.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => (
            <Link key={row.id} href={`/admin/quotations/${row.id}`} className="admin-glass block p-2 hover:border-[var(--accent)]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{row.number}</p>
                <span className="admin-chip">{row.status}</span>
              </div>
              <p className="truncate text-[11px] text-[var(--muted)]">
                {row.customerName}
                {row.company ? ` · ${row.company}` : ""}
              </p>
              <p className="mt-1 text-[11px]">Sell {formatInvoiceMoney(row.sellTotal)}</p>
              <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
                Margin {formatInvoiceMoney(row.margin)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
