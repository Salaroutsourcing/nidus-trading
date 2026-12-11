"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
  const [orders, setOrders] = useState<Order[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Orders"
        description="Open a kept invoice from an order. The reference stays locked to that customer."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/invoices">Invoice ledger</Link>
          </Button>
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
                          <td colSpan={5} className="!py-3">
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
