"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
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
      <AdminPageHeader
        title="Quotations"
        description="Customer-facing sell prices live here. Source, buy price, and expenses stay private."
        actions={
          <Button type="button" onClick={() => void createBlank()}>
            New quotation
          </Button>
        }
      />
      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading quotations…</p>
      ) : rows.length === 0 ? (
        <p className="admin-glass p-4 text-sm text-[var(--muted)]">
          No quotations yet. Open a customer inquiry and choose Make quotation.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => (
            <Link
              key={row.id}
              href={`/admin/quotations/${row.id}`}
              className="admin-glass block p-3.5 transition hover:border-[var(--accent)]"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{row.number}</p>
                <span className="admin-chip">{row.status}</span>
              </div>
              <p className="mt-1 truncate text-sm text-[var(--muted)]">
                {row.customerName}
                {row.company ? ` · ${row.company}` : ""}
              </p>
              <p className="mt-2 text-sm">Sell {formatInvoiceMoney(row.sellTotal)}</p>
              <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
                Margin {formatInvoiceMoney(row.margin)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
