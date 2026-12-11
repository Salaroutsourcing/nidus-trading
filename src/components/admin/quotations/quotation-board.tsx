"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  AdminListToolbar,
  AdminPagination,
  paginate,
} from "@/components/admin/list-toolbar";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin-fetch";
import { ADMIN_PAGE_SIZE, matchesQuery } from "@/lib/admin-list";
import { formatInvoiceMoney } from "@/lib/invoices/format";
import type { QuoteListItem, QuoteStatus } from "@/lib/quotations/types";

const QUOTE_STATUSES: Array<QuoteStatus | "ALL"> = [
  "ALL",
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED",
  "INVOICED",
];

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
  const router = useRouter();
  const [rows, setRows] = useState<QuoteListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof QUOTE_STATUSES)[number]>("ALL");
  const [page, setPage] = useState(0);

  useEffect(() => {
    void adminFetch<QuoteListItem[]>("/api/quotations")
      .then(setRows)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Could not load quotations"),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setPage(0);
  }, [search, status]);

  async function createBlank() {
    try {
      const created = await adminFetch<{ id: string }>("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blank),
      });
      router.push(`/admin/quotations/${created.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start a quotation");
    }
  }

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (status !== "ALL" && row.status !== status) return false;
      return matchesQuery(
        `${row.number} ${row.customerName} ${row.company || ""} ${row.status}`,
        search,
      );
    });
  }, [rows, search, status]);

  const { slice, pageCount, page: safePage } = paginate(filtered, page, ADMIN_PAGE_SIZE);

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

      <AdminListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search quote #, customer, company…"
        chips={QUOTE_STATUSES.map((s) => ({
          value: s,
          label: s === "ALL" ? "All" : s,
        }))}
        chipValue={status}
        onChipChange={(value) => setStatus(value as (typeof QUOTE_STATUSES)[number])}
        resultLabel={loading ? undefined : `${filtered.length} quotation${filtered.length === 1 ? "" : "s"}`}
      />

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading quotations…</p>
      ) : filtered.length === 0 ? (
        <p className="admin-glass p-4 text-sm text-[var(--muted)]">
          {rows.length === 0
            ? "No quotations yet. Open a customer inquiry and choose Make quotation."
            : "No quotations match this search or status."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {slice.map((row) => (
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
          <AdminPagination
            page={safePage}
            pageCount={pageCount}
            onPageChange={setPage}
            total={filtered.length}
            pageSize={ADMIN_PAGE_SIZE}
          />
        </>
      )}
    </div>
  );
}
