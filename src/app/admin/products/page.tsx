"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ProductBulkDrop } from "@/components/admin/product-bulk-drop";
import {
  DarazProductForm,
  type AdminProduct,
  type CategoryOption,
} from "@/components/admin/daraz-product-form";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import {
  AdminListToolbar,
  AdminPagination,
  paginate,
} from "@/components/admin/list-toolbar";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin-fetch";
import { downloadCsv, toCsv } from "@/lib/admin-csv";
import { ADMIN_PAGE_SIZE, matchesQuery } from "@/lib/admin-list";
import { formatPKR } from "@/lib/utils";

type StockFilter = "ALL" | "ACTIVE" | "INACTIVE" | "FEATURED" | "LOW_STOCK";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [booting, setBooting] = useState(true);
  const [q, setQ] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("ALL");
  const [page, setPage] = useState(0);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setBooting(true);
    try {
      const [productRows, categoryRows] = await Promise.all([
        adminFetch<AdminProduct[]>("/api/products"),
        adminFetch<CategoryOption[]>("/api/categories"),
      ]);
      setProducts(Array.isArray(productRows) ? productRows : []);
      setCategories(Array.isArray(categoryRows) ? categoryRows : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setBooting(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [productRows, categoryRows] = await Promise.all([
          adminFetch<AdminProduct[]>("/api/products"),
          adminFetch<CategoryOption[]>("/api/categories"),
        ]);
        if (cancelled) return;
        setProducts(Array.isArray(productRows) ? productRows : []);
        setCategories(Array.isArray(categoryRows) ? categoryRows : []);
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "Failed to load");
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPage(0);
  }, [q, stockFilter]);

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/products/${deleteId}`, { method: "DELETE" });
      toast.success("Product deleted");
      if (editing?.id === deleteId) {
        setEditing(null);
        setFormKey((value) => value + 1);
      }
      setDeleteId(null);
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    return products.filter((product) => {
      const active = product.active !== false;
      if (stockFilter === "ACTIVE" && !active) return false;
      if (stockFilter === "INACTIVE" && active) return false;
      if (stockFilter === "FEATURED" && !product.featured) return false;
      if (stockFilter === "LOW_STOCK" && product.stock > 5) return false;
      return matchesQuery(`${product.name} ${product.sku}`, q);
    });
  }, [products, q, stockFilter]);

  const { slice, pageCount, page: safePage } = paginate(filtered, page, ADMIN_PAGE_SIZE);

  const chips = [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active" },
    { value: "INACTIVE", label: "Inactive" },
    { value: "FEATURED", label: "Featured" },
    { value: "LOW_STOCK", label: "Low stock" },
  ];

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Products"
        description="Build catalog listings, manage stock and pricing, then bulk-import when you need speed."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={filtered.length === 0}
              onClick={() => {
                const csv = toCsv(
                  ["name", "sku", "price", "discountPrice", "stock", "active", "featured", "bestSeller"],
                  filtered.map((product) => [
                    product.name,
                    product.sku,
                    product.price,
                    product.discountPrice ?? "",
                    product.stock,
                    product.active !== false,
                    Boolean(product.featured),
                    Boolean(product.bestSeller),
                  ]),
                );
                downloadCsv(`products-${new Date().toISOString().slice(0, 10)}.csv`, csv);
              }}
            >
              Export CSV
            </Button>
            {editing ? (
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setFormKey((value) => value + 1);
                }}
              >
                New product
              </Button>
            ) : null}
          </div>
        }
      />

      <DarazProductForm
        key={`${formKey}-${editing?.id || "new"}`}
        categories={categories}
        editing={editing}
        hidePageTitle
        onSaved={() => {
          setEditing(null);
          setFormKey((value) => value + 1);
          void load();
        }}
        onCancel={() => {
          setEditing(null);
          setFormKey((value) => value + 1);
        }}
      />

      <ProductBulkDrop onDone={() => void load()} />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Catalog list</h2>
        <AdminListToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter by name or SKU…"
          chips={chips}
          chipValue={stockFilter}
          onChipChange={(value) => setStockFilter(value as StockFilter)}
          resultLabel={booting ? undefined : `${filtered.length} product${filtered.length === 1 ? "" : "s"}`}
        />
        <div className="admin-glass overflow-x-auto">
          {booting ? (
            <p className="p-6 text-sm text-[var(--muted)]">Loading products…</p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">No products found.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th>Name</th>
                  <th>SKU</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Flags</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((product) => (
                  <tr key={product.id} className="border-b border-[var(--border)]">
                    <td className="font-medium">{product.name}</td>
                    <td>{product.sku}</td>
                    <td>{formatPKR(product.discountPrice || product.price)}</td>
                    <td>
                      <span className={product.stock <= 5 ? "font-semibold text-rose-600" : undefined}>
                        {product.stock}
                      </span>
                    </td>
                    <td className="text-xs text-[var(--muted)]">
                      {product.active === false ? "Inactive" : "Active"}
                      {product.featured ? " · Featured" : ""}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditing(product);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteId(product.id)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <AdminPagination
          page={safePage}
          pageCount={pageCount}
          onPageChange={setPage}
          total={filtered.length}
          pageSize={ADMIN_PAGE_SIZE}
        />
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete product?"
        description="This removes the catalog listing. Existing orders that referenced it are not changed."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onCancel={() => {
          if (!deleting) setDeleteId(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
