"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SingleImageDrop } from "@/components/admin/single-image-drop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminFetch } from "@/lib/admin-fetch";

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  icon: string | null;
  featured: boolean;
  sortOrder: number;
  _count: { products: number };
};

const empty = {
  name: "",
  description: "",
  image: "",
  icon: "",
  featured: false,
};

export default function AdminCategoriesPage() {
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await adminFetch<CategoryRow[]>("/api/categories");
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load categories");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function startEdit(row: CategoryRow) {
    setEditingId(row.id);
    setForm({
      name: row.name,
      description: row.description || "",
      image: row.image || "",
      icon: row.icon || "",
      featured: row.featured,
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(empty);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || null,
        image: form.image || null,
        icon: form.icon || null,
        featured: form.featured,
      };
      await adminFetch(editingId ? `/api/categories/${editingId}` : "/api/categories", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      toast.success(editingId ? "Category updated" : "Category created");
      resetForm();
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= rows.length) return;
    const ordered = [...rows];
    const [item] = ordered.splice(index, 1);
    ordered.splice(nextIndex, 0, item);
    setRows(ordered);
    try {
      const saved = await adminFetch<CategoryRow[]>("/api/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: ordered.map((row) => row.id) }),
      });
      setRows(Array.isArray(saved) ? saved : ordered);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reorder");
      void load();
    }
  }

  async function toggleFeatured(row: CategoryRow) {
    try {
      const next = !row.featured;
      const saved = await adminFetch<CategoryRow>(`/api/categories/${row.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ featured: next }),
      });
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, ...saved } : item)));
      toast.success(next ? `${row.name} featured on home` : `${row.name} unfeatured`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update featured");
    }
  }

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/categories/${deleteId}`, { method: "DELETE" });
      toast.success("Category deleted");
      if (editingId === deleteId) resetForm();
      setDeleteId(null);
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Categories"
        description="Merchandising folders for the storefront — sort order and featured flags drive the home grid."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form onSubmit={onSubmit} className="admin-glass space-y-3 p-4">
          <h2 className="font-semibold">{editingId ? "Edit category" : "New category"}</h2>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Name</span>
            <Input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Description</span>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </label>
          <SingleImageDrop
            label="Category image"
            folder="categories"
            value={form.image}
            onChange={(image) => setForm({ ...form, image })}
          />
          <SingleImageDrop
            label="Icon (optional)"
            folder="categories"
            value={form.icon}
            onChange={(icon) => setForm({ ...form, icon })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(event) => setForm({ ...form, featured: event.target.checked })}
            />
            Featured on home
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : editingId ? "Update" : "Create"}
            </Button>
            {editingId ? (
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>

        <div className="admin-glass overflow-x-auto">
          {loading ? (
            <p className="p-4 text-sm text-[var(--muted)]">Loading categories…</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">No categories yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2">Order</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Products</th>
                  <th className="px-3 py-2">Flags</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id} className="border-b border-[var(--border)]">
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className="admin-chip"
                          aria-label="Move up"
                          disabled={index === 0}
                          onClick={() => void move(index, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="admin-chip"
                          aria-label="Move down"
                          disabled={index === rows.length - 1}
                          onClick={() => void move(index, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{row.name}</div>
                      <div className="text-xs text-[var(--muted)]">/{row.slug}</div>
                    </td>
                    <td className="px-3 py-2">{row._count.products}</td>
                    <td className="px-3 py-2">
                      {row.featured ? <Badge>Featured</Badge> : <span className="text-[var(--muted)]">—</span>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => startEdit(row)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => void toggleFeatured(row)}>
                          {row.featured ? "Unfeature" : "Feature"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setDeleteId(row.id)}>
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
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete category?"
        description="Only empty categories can be removed. Products must be moved first."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
