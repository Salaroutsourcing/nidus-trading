"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  AdminListToolbar,
  AdminPagination,
  paginate,
} from "@/components/admin/list-toolbar";
import { adminFetch } from "@/lib/admin-fetch";
import { ADMIN_PAGE_SIZE, matchesQuery } from "@/lib/admin-list";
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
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

  useEffect(() => {
    setPage(0);
  }, [filter, search]);

  async function makeInvoice(inquiryId: string) {
    try {
      const invoice = await adminFetch<{ id: string; referenceNumber: string }>(
        "/api/invoices/ledger/from-inquiry",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inquiryId }),
        },
      );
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

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter !== "ALL" && item.status !== filter) return false;
      return matchesQuery(
        `${item.subject} ${item.name} ${item.email} ${item.phone || ""} ${item.productInterest || ""} ${item.message}`,
        search,
      );
    });
  }, [items, filter, search]);

  const { slice, pageCount, page: safePage } = paginate(filtered, page, ADMIN_PAGE_SIZE);

  const chips = [
    { value: "ALL", label: "All" },
    ...INQUIRY_STATUSES.map((s) => ({ value: s, label: s })),
  ];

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

      <AdminListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search subject, name, email, interest…"
        chips={chips}
        chipValue={filter}
        onChipChange={setFilter}
        resultLabel={loading ? undefined : `${filtered.length} inquir${filtered.length === 1 ? "y" : "ies"}`}
      />

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="admin-glass p-6 text-center text-sm text-[var(--muted)]">
          No inquiries match this search or filter.
        </div>
      ) : (
        <>
          <div className="admin-glass overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th>Subject</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((item) => {
                  const open = expanded === item.id;
                  return (
                    <Fragment key={item.id}>
                      <tr className="border-b border-[var(--border)]">
                        <td>
                          <div className="font-medium">{item.subject}</div>
                          {item.productInterest ? (
                            <div className="text-xs text-[var(--accent)]">{item.productInterest}</div>
                          ) : null}
                        </td>
                        <td>
                          <div>{item.name}</div>
                          <div className="text-xs text-[var(--muted)]">{item.email}</div>
                        </td>
                        <td>
                          <Badge>{item.status}</Badge>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setExpanded(open ? null : item.id)}
                            >
                              {open ? "Hide" : "Open"}
                            </Button>
                            <Button size="sm" onClick={() => void makeQuotation(item.id)}>
                              Quote
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {open ? (
                        <tr className="border-b border-[var(--border)] bg-white/35">
                          <td colSpan={4} className="!py-3">
                            <p className="whitespace-pre-wrap text-sm">{item.message}</p>
                            <Textarea
                              className="mt-2"
                              placeholder="Reply message"
                              value={replies[item.id] ?? item.reply ?? ""}
                              onChange={(e) =>
                                setReplies((r) => ({ ...r, [item.id]: e.target.value }))
                              }
                            />
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <Button size="sm" variant="secondary" onClick={() => void makeInvoice(item.id)}>
                                Make invoice
                              </Button>
                              {(item.quotations || []).map((quote) => (
                                <Link
                                  key={quote.id}
                                  href={`/admin/quotations/${quote.id}`}
                                  className="admin-chip"
                                >
                                  {quote.number}
                                </Link>
                              ))}
                              {(item.salesInvoices || []).map((invoice) => (
                                <Link
                                  key={invoice.id}
                                  href={`/admin/invoices/${invoice.id}`}
                                  className="admin-chip admin-chip-dark"
                                >
                                  {invoice.referenceNumber}
                                </Link>
                              ))}
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  void update(
                                    item.id,
                                    "REPLIED",
                                    replies[item.id] || item.reply || "",
                                  )
                                }
                              >
                                Save reply
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => void update(item.id, "CONVERTED")}
                              >
                                Mark converted
                              </Button>
                              <select
                                className="h-10 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                                value={item.status}
                                onChange={(e) => void update(item.id, e.target.value)}
                              >
                                {INQUIRY_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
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
