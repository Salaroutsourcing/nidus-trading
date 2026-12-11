"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin-fetch";

type MediaItem = {
  key: string;
  size: number;
  uploaded: string | null;
  url: string;
  folder: string;
};

type FolderFilter = "all" | "products" | "blog" | "categories";

export default function AdminMediaPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folder, setFolder] = useState<FolderFilter>("all");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [deleteKey, setDeleteKey] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function load(reset = true) {
    setLoading(true);
    try {
      const prefix = folder === "all" ? "all" : `${folder}/`;
      const qs = new URLSearchParams({ prefix });
      if (!reset && cursor) qs.set("cursor", cursor);
      const data = await adminFetch<{
        items: MediaItem[];
        truncated: boolean;
        cursor: string | null;
      }>(`/api/admin/media?${qs.toString()}`);
      setItems((current) => (reset ? data.items : [...current, ...data.items]));
      setCursor(data.cursor);
      setHasMore(Boolean(data.truncated));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load media");
      if (reset) setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setCursor(null);
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folder]);

  async function onUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    const targetFolder = folder === "all" ? "products" : folder;
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append("file", file);
        body.append("folder", targetFolder);
        await adminFetch("/api/admin/uploads", { method: "POST", body });
      }
      toast.success(`Uploaded ${files.length} file${files.length === 1 ? "" : "s"}`);
      setCursor(null);
      void load(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function confirmDelete() {
    if (!deleteKey) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/media?key=${encodeURIComponent(deleteKey)}`, {
        method: "DELETE",
      });
      toast.success("Deleted from R2");
      setItems((current) => current.filter((item) => item.key !== deleteKey));
      setDeleteKey(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copied");
    } catch {
      toast.message(url);
    }
  }

  const chips: Array<{ value: FolderFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "products", label: "Products" },
    { value: "blog", label: "Blog" },
    { value: "categories", label: "Categories" },
  ];

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Media library"
        description="Browse and upload images in R2 for products, blog covers, and category art."
        actions={
          <label className="admin-chip cursor-pointer">
            {uploading ? "Uploading…" : "Upload"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              disabled={uploading}
              onChange={(event) => {
                void onUpload(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
        }
      />

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Media folder">
        {chips.map((chip) => (
          <button
            key={chip.value}
            type="button"
            role="tab"
            aria-selected={folder === chip.value}
            className={`admin-chip ${folder === chip.value ? "admin-chip-dark" : ""}`}
            onClick={() => setFolder(chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {loading && items.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Loading media…</p>
      ) : items.length === 0 ? (
        <div className="admin-glass p-6 text-center text-sm text-[var(--muted)]">
          No images in this folder yet. Upload from here or from product/blog editors.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <article key={item.key} className="admin-glass overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt="" className="aspect-[4/3] w-full object-cover" />
                <div className="space-y-2 p-2.5">
                  <p className="truncate text-xs text-[var(--muted)]" title={item.key}>
                    {item.key}
                  </p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {(item.size / 1024).toFixed(1)} KB
                    {item.uploaded
                      ? ` · ${new Date(item.uploaded).toLocaleDateString("en-PK")}`
                      : ""}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => void copyUrl(item.url)}>
                      Copy URL
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDeleteKey(item.key)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {hasMore ? (
            <Button
              variant="outline"
              disabled={loading}
              onClick={() => void load(false)}
            >
              {loading ? "Loading…" : "Load more"}
            </Button>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteKey)}
        title="Delete image from R2?"
        description="Product or blog records that still point at this URL will show a broken image until you update them."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteKey(null)}
      />
    </div>
  );
}
