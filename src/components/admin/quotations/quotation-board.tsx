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
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="display-font text-2xl font-semibold">Quotations</h1>
          <p className="text-xs text-[var(--muted)]">
            Selling prices go to the customer. Source, buy price, and expenses stay here.
          </p>
        </div>
        <button type="button" onClick={() => void createBlank()} className="admin-chip admin-chip-accent">
          New quotation
        </button>
      </div>
      <div className="admin-glass overflow-hidden">
        {loading ? (
          <p className="p-4 text-xs text-[var(--muted)]">Loading quotations…</p>
        ) : rows.length === 0 ? (
          <p className="p-4 text-xs text-[var(--muted)]">No quotations yet. Open an inquiry and choose Make quotation.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">Number</th>
                <th className="px-3 py-2 font-medium">Customer</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Sell</th>
                <th className="px-3 py-2 text-right font-medium">Margin</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--border)]">
                  <td className="px-3 py-2">
                    <Link href={`/admin/quotations/${row.id}`} className="font-semibold">
                      {row.number}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    {row.customerName}
                    {row.company && <span className="text-[var(--muted)]"> · {row.company}</span>}
                  </td>
                  <td className="px-3 py-2">{row.status}</td>
                  <td className="px-3 py-2 text-right">{formatInvoiceMoney(row.sellTotal)}</td>
                  <td className="px-3 py-2 text-right">{formatInvoiceMoney(row.margin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
