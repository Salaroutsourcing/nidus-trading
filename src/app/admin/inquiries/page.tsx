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
import { downloadCsv, toCsv } from "@/lib/admin-csv";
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>(INQUIRY_STATUSES[0]);
  const [bulkBusy, setBulkBusy] = useState(false);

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

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    const ids = slice.map((row) => row.id);
    const allSelected = ids.every((id) => selected.has(id));
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function exportCsv() {
    const csv = toCsv(
      ["subject", "name", "email", "phone", "status", "productInterest", "quotes", "invoices"],
      filtered.map((item) => [
        item.subject,
        item.name,
        item.email,
        item.phone || "",
        item.status,
        item.productInterest || "",
        (item.quotations || []).map((quote) => quote.number).join("; "),
        (item.salesInvoices || []).map((invoice) => invoice.referenceNumber).join("; "),
      ]),
    );
    downloadCsv(`inquiries-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }

  async function applyBulk() {
    const ids = [...selected];
    if (!ids.length) {
      toast.error("Select at least one inquiry");
      return;
    }
    setBulkBusy(true);
    try {
      const result = await adminFetch<{ updated: number }>("/api/inquiries/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, status: bulkStatus }),
      });
      toast.success(`Updated ${result.updated} inquir${result.updated === 1 ? "y" : "ies"}`);
      setSelected(new Set());
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk update failed");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Inquiries"
        description="Turn a lead into a quotation or kept invoice. Linked records stay attached here."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
              Export CSV
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/quotations">Quotations</Link>
            </Button>
          </div>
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

      <section className="admin-glass flex flex-wrap items-end gap-2 p-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Bulk status</span>
          <select
            className="admin-input"
            value={bulkStatus}
            onChange={(event) => setBulkStatus(event.target.value)}
          >
            {INQUIRY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={bulkBusy || selected.size === 0} onClick={() => void applyBulk()}>
          {bulkBusy ? "Updating…" : `Apply to ${selected.size} selected`}
        </Button>
      </section>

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
                  <th>
                    <input
                      type="checkbox"
                      checked={slice.length > 0 && slice.every((row) => selected.has(row.id))}
                      onChange={togglePage}
                      aria-label="Select page"
                    />
                  </th>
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
                          <input
                            type="checkbox"
                            checked={selected.has(item.id)}
                            onChange={() => toggle(item.id)}
                            aria-label={`Select ${item.subject}`}
                          />
                        </td>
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
                          <td colSpan={5} className="!py-3">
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
