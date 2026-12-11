"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "@/components/admin/page-header";
import { adminFetch } from "@/lib/admin-fetch";
import { INQUIRY_STATUSES } from "@/lib/constants";

type Inquiry = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  status: string;
  reply?: string | null;
  productInterest?: string | null;
  quotations?: { id: string; number: string; status: string }[];
  salesInvoices?: { id: string; referenceNumber: string; status: string; kind: string }[];
};

export default function AdminInquiriesPage() {
  const router = useRouter();
  const [items, setItems] = useState<Inquiry[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await adminFetch<Inquiry[]>("/api/inquiries");
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function makeInvoice(inquiryId: string) {
    try {
      const invoice = await adminFetch<{ id: string; referenceNumber: string }>("/api/invoices/ledger/from-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId }),
      });
      router.push(`/admin/invoices/${invoice.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not make the invoice");
    }
  }

  async function makeQuotation(inquiryId: string) {
    try {
      const quote = await adminFetch<{ id: string }>("/api/quotations/from-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId }),
      });
      router.push(`/admin/quotations/${quote.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not make the quotation");
    }
  }

  async function update(id: string, status: string, reply?: string) {
    try {
      await adminFetch(`/api/inquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reply }),
      });
      toast.success("Inquiry updated");
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  const filtered =
    filter === "ALL" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Inquiries"
        description="Turn a lead into a quotation or kept invoice. Linked records stay attached here."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/quotations">Quotations</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {["ALL", ...INQUIRY_STATUSES].map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filter === s}
            onClick={() => setFilter(s)}
            className={`admin-chip ${filter === s ? "admin-chip-dark" : ""}`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-[var(--muted)]">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="admin-glass p-3 text-center text-xs text-[var(--muted)]">
          No inquiries in this filter.
        </div>
      ) : (
        <div className="grid gap-1.5">
          {filtered.map((item) => (
            <div key={item.id} className="admin-glass p-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{item.subject}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {item.name} · {item.email}
                  </p>
                  {item.productInterest && (
                    <p className="mt-1 text-xs text-[var(--accent)]">
                      Interest: {item.productInterest}
                    </p>
                  )}
                </div>
                <Badge>{item.status}</Badge>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-xs">{item.message}</p>
              <Textarea
                className="mt-1.5"
                placeholder="Reply message"
                value={replies[item.id] ?? item.reply ?? ""}
                onChange={(e) =>
                  setReplies((r) => ({ ...r, [item.id]: e.target.value }))
                }
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => void makeQuotation(item.id)}>
                  Make quotation
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void makeInvoice(item.id)}>
                  Make invoice
                </Button>
                {(item.quotations || []).map((quote) => (
                  <Link key={quote.id} href={`/admin/quotations/${quote.id}`} className="admin-chip">
                    {quote.number}
                  </Link>
                ))}
                {(item.salesInvoices || []).map((invoice) => (
                  <Link key={invoice.id} href={`/admin/invoices/${invoice.id}`} className="admin-chip admin-chip-dark">
                    {invoice.referenceNumber}
                  </Link>
                ))}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    update(
                      item.id,
                      "REPLIED",
                      replies[item.id] || item.reply || ""
                    )
                  }
                >
                  Save reply
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => update(item.id, "CONVERTED")}
                >
                  Mark converted
                </Button>
                <select
                  className="h-10 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                  value={item.status}
                  onChange={(e) => update(item.id, e.target.value)}
                >
                  {INQUIRY_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
