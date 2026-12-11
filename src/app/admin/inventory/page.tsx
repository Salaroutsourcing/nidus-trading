"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  AdminListToolbar,
  AdminPagination,
  paginate,
} from "@/components/admin/list-toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminFetch } from "@/lib/admin-fetch";
import { downloadCsv, toCsv } from "@/lib/admin-csv";
import { ADMIN_PAGE_SIZE, matchesQuery } from "@/lib/admin-list";

type ProductRow = {
  id: string;
  name: string;
  sku: string;
  stock: number;
  active: boolean;
  category?: { name: string } | null;
};

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [threshold, setThreshold] = useState(5);
  const [onlyLow, setOnlyLow] = useState(true);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"adjust" | "set">("adjust");
  const [value, setValue] = useState("1");
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await adminFetch<ProductRow[]>("/api/products");
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load inventory");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setPage(0);
  }, [search, onlyLow, threshold]);

  const filtered = useMemo(() => {
    return products.filter((product) => {
      if (onlyLow && product.stock > threshold) return false;
      return matchesQuery(
        `${product.name} ${product.sku} ${product.category?.name || ""}`,
        search,
      );
    });
  }, [products, onlyLow, threshold, search]);

  const { slice, pageCount, page: safePage } = paginate(filtered, page, ADMIN_PAGE_SIZE);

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

  async function applyBulk() {
    const ids = [...selected];
    if (ids.length === 0) {
      toast.error("Select at least one SKU");
      return;
    }
    const amount = Number(value);
    if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
      toast.error("Enter a whole number");
      return;
    }
    setBusy(true);
    try {
      const result = await adminFetch<{ updated: number }>("/api/products/bulk-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, mode, value: amount }),
      });
      toast.success(`Updated stock on ${result.updated} SKU${result.updated === 1 ? "" : "s"}`);
      setSelected(new Set());
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk adjust failed");
    } finally {
      setBusy(false);
    }
  }

  const lowCount = products.filter((product) => product.stock <= threshold).length;

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Inventory"
        description="Low-stock queue and bulk stock adjustments for the catalog desk."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={filtered.length === 0}
              onClick={() => {
                const csv = toCsv(
                  ["name", "sku", "category", "stock", "active"],
                  filtered.map((row) => [
                    row.name,
                    row.sku,
                    row.category?.name || "",
                    row.stock,
                    row.active,
                  ]),
                );
                downloadCsv(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, csv);
              }}
            >
              Export CSV
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/products">Open products</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="admin-glass p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">SKUs</p>
          <p className="mt-1 text-2xl font-semibold">{products.length}</p>
        </div>
        <div className="admin-glass p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            At or below threshold
          </p>
          <p className="mt-1 text-2xl font-semibold">{lowCount}</p>
        </div>
        <div className="admin-glass p-3">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Low-stock threshold
          </label>
          <Input
            className="mt-1"
            type="number"
            min={0}
            value={threshold}
            onChange={(event) => setThreshold(Math.max(0, Number(event.target.value) || 0))}
          />
        </div>
      </div>

      <AdminListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, SKU, category…"
        resultLabel={loading ? undefined : `${filtered.length} shown`}
        chips={[
          { value: "low", label: "Low stock only" },
          { value: "all", label: "All stock levels" },
        ]}
        chipValue={onlyLow ? "low" : "all"}
        onChipChange={(value) => setOnlyLow(value === "low")}
      />

      <section className="admin-glass flex flex-wrap items-end gap-2 p-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Action</span>
          <select
            className="admin-input"
            value={mode}
            onChange={(event) => setMode(event.target.value as "adjust" | "set")}
          >
            <option value="adjust">Adjust by</option>
            <option value="set">Set to</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">
            {mode === "adjust" ? "Delta (+/−)" : "New stock"}
          </span>
          <Input value={value} onChange={(event) => setValue(event.target.value)} />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={filtered.length === 0}
          onClick={() => setSelected(new Set(filtered.map((row) => row.id)))}
        >
          Select all {filtered.length} shown
        </Button>
        <Button type="button" variant="outline" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
          Clear
        </Button>
        <Button disabled={busy || selected.size === 0} onClick={() => void applyBulk()}>
          {busy ? "Updating…" : `Apply to ${selected.size} selected`}
        </Button>
      </section>

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading inventory…</p>
      ) : filtered.length === 0 ? (
        <div className="admin-glass p-6 text-center text-sm text-[var(--muted)]">
          {onlyLow ? "No SKUs at or below the threshold." : "No products match."}
        </div>
      ) : (
        <>
          <div className="admin-glass overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={slice.length > 0 && slice.every((row) => selected.has(row.id))}
                      onChange={togglePage}
                      aria-label="Select page"
                    />
                  </th>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Stock</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--border)]">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selected.has(row.id)}
                        onChange={() => toggle(row.id)}
                        aria-label={`Select ${row.sku}`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{row.name}</div>
                      {!row.active ? (
                        <span className="text-xs text-[var(--muted)]">Inactive</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 font-medium">{row.sku}</td>
                    <td className="px-3 py-2">{row.category?.name || "—"}</td>
                    <td className={`px-3 py-2 font-semibold ${row.stock <= threshold ? "text-[var(--danger,#b42318)]" : ""}`}>
                      {row.stock}
                    </td>
                  </tr>
                ))}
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
