"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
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
import { ORDER_STATUSES } from "@/lib/constants";
import { formatPKR } from "@/lib/utils";

type Order = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  total: number;
  adminNotes?: string | null;
  items: Array<{ name: string; quantity: number }>;
  salesInvoices?: Array<{ id: string; referenceNumber: string; status: string }>;
};

export default function AdminOrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>(ORDER_STATUSES[0]);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setSearch(q);
  }, [searchParams]);

  async function load() {
    setLoading(true);
    try {
      const data = await adminFetch<Order[]>("/api/orders");
      const list = Array.isArray(data) ? data : [];
      setOrders(list);
      const n: Record<string, string> = {};
      const s: Record<string, string> = {};
      for (const o of list) {
        n[o.id] = o.adminNotes || "";
        s[o.id] = o.status;
      }
      setNotes(n);
      setStatuses(s);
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

  async function makeInvoice(orderId: string) {
    try {
      const invoice = await adminFetch<{ id: string }>("/api/invoices/ledger/from-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      router.push(`/admin/invoices/${invoice.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not make the invoice");
    }
  }

  async function save(id: string) {
    try {
      await adminFetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statuses[id],
          adminNotes: notes[id] || "",
        }),
      });
      toast.success("Order updated");
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (filter !== "ALL" && o.status !== filter) return false;
      return matchesQuery(
        `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.items.map((i) => i.name).join(" ")}`,
        search,
      );
    });
  }, [orders, filter, search]);

  const { slice, pageCount, page: safePage } = paginate(filtered, page, ADMIN_PAGE_SIZE);

  const chips = [
    { value: "ALL", label: "All" },
    ...ORDER_STATUSES.map((s) => ({ value: s, label: s })),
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
      ["orderNumber", "customerName", "customerEmail", "status", "total", "items"],
      filtered.map((order) => [
        order.orderNumber,
        order.customerName,
        order.customerEmail,
        order.status,
        order.total,
        order.items.map((item) => `${item.name} x${item.quantity}`).join("; "),
      ]),
    );
    downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }

  async function applyBulk() {
    const ids = [...selected];
    if (!ids.length) {
      toast.error("Select at least one order");
      return;
    }
    setBulkBusy(true);
    try {
      const result = await adminFetch<{ updated: number }>("/api/orders/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, status: bulkStatus }),
      });
      toast.success(`Updated ${result.updated} order${result.updated === 1 ? "" : "s"}`);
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
        title="Orders"
        description="Manage quote requests, update status in bulk, and open a kept sales invoice when ready."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
              Export CSV
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/invoices">Invoice ledger</Link>
            </Button>
          </div>
        }
      />

      <AdminListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search order #, customer, email, item…"
        chips={chips}
        chipValue={filter}
        onChipChange={setFilter}
        resultLabel={loading ? undefined : `${filtered.length} order${filtered.length === 1 ? "" : "s"}`}
      />

      <section className="admin-glass flex flex-wrap items-end gap-2 p-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Bulk status</span>
          <select
            className="admin-input"
            value={bulkStatus}
            onChange={(event) => setBulkStatus(event.target.value)}
          >
            {ORDER_STATUSES.map((status) => (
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
          No orders match this search or filter.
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
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((order) => {
                  const open = expanded === order.id;
                  return (
                    <Fragment key={order.id}>
                      <tr className="border-b border-[var(--border)]">
                        <td>
                          <input
                            type="checkbox"
                            checked={selected.has(order.id)}
                            onChange={() => toggle(order.id)}
                            aria-label={`Select ${order.orderNumber}`}
                          />
                        </td>
                        <td className="font-medium">{order.orderNumber}</td>
                        <td>
                          <div>{order.customerName}</div>
                          <div className="text-xs text-[var(--muted)]">{order.customerEmail}</div>
                        </td>
                        <td>
                          {order.total === 0 ? (
                            <span className="text-[var(--muted)]">RFQ</span>
                          ) : (
                            formatPKR(order.total)
                          )}
                        </td>
                        <td>
                          <Badge>{order.status}</Badge>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => setExpanded(open ? null : order.id)}>
                              {open ? "Hide" : "Manage"}
                            </Button>
                            <Button size="sm" onClick={() => void makeInvoice(order.id)}>
                              Invoice
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {open ? (
                        <tr className="border-b border-[var(--border)] bg-white/35">
                          <td colSpan={6} className="!py-3">
                            <p className="mb-2 text-xs text-[var(--muted)]">
                              {order.items.map((i) => `${i.name} × ${i.quantity}`).join(" · ") || "No line items"}
                            </p>
                            <div className="mb-2 flex flex-wrap gap-1.5">
                              {(order.salesInvoices || []).map((invoice) => (
                                <Link
                                  key={invoice.id}
                                  href={`/admin/invoices/${invoice.id}`}
                                  className="admin-chip admin-chip-dark"
                                >
                                  {invoice.referenceNumber}
                                </Link>
                              ))}
                            </div>
                            <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
                              <Textarea
                                value={notes[order.id] || ""}
                                onChange={(e) =>
                                  setNotes((n) => ({ ...n, [order.id]: e.target.value }))
                                }
                                placeholder="Admin notes"
                              />
                              <select
                                className="h-10 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                                value={statuses[order.id] || order.status}
                                onChange={(e) =>
                                  setStatuses((s) => ({ ...s, [order.id]: e.target.value }))
                                }
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                              <Button onClick={() => void save(order.id)}>Save</Button>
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
