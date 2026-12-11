"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SingleImageDrop } from "@/components/admin/single-image-drop";
import { adminFetch } from "@/lib/admin-fetch";
import { parseJsonArray } from "@/lib/utils";

type Post = {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  tags: string;
  coverImage?: string | null;
  published: boolean;
  metaTitle?: string | null;
  metaDesc?: string | null;
};

const empty = {
  title: "",
  excerpt: "",
  content: "",
  tags: "",
  coverImage: "",
  metaTitle: "",
  metaDesc: "",
  published: true,
};

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await adminFetch<Post[]>("/api/blog");
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function suggestMeta() {
    const keyword = form.tags.split(",")[0]?.trim() || "industrial supplies";
    const base = form.excerpt || form.title;
    const suggestion = `${base}`.slice(0, 140);
    setForm((f) => ({
      ...f,
      metaTitle: f.metaTitle || `${f.title} | Nidus Trading`,
      metaDesc: f.metaDesc || `${suggestion} Explore ${keyword} with Nidus Trading.`,
    }));
    toast.message("Suggested SEO meta fields filled — review before publish");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      coverImage: form.coverImage || null,
    };
    try {
      await adminFetch(editingId ? `/api/blog/${editingId}` : "/api/blog", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      toast.success(editingId ? "Post updated" : "Post created");
      setForm(empty);
      setEditingId(null);
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <div className="invoice-desk">
      <AdminPageHeader
        title="Blog"
        description="Create and publish SEO-optimized articles for the storefront."
      />

      <form
        onSubmit={onSubmit}
        className="admin-glass space-y-3 p-4"
      >
        <Input
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <Input
          placeholder="Excerpt"
          value={form.excerpt}
          onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
          required
        />
        <Textarea
          className="admin-tall"
          placeholder="Content"
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          required
        />
        <SingleImageDrop
          label="Cover image"
          folder="blog"
          value={form.coverImage}
          onChange={(coverImage) => setForm({ ...form, coverImage })}
        />
        <Input
          placeholder="Tags (comma separated keywords)"
          value={form.tags}
          onChange={(e) => setForm({ ...form, tags: e.target.value })}
        />
        <Input
          placeholder="Meta title"
          value={form.metaTitle}
          onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
        />
        <Input
          placeholder="Meta description"
          value={form.metaDesc}
          onChange={(e) => setForm({ ...form, metaDesc: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => setForm({ ...form, published: e.target.checked })}
          />
          Published
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={suggestMeta}>
            Suggest SEO meta
          </Button>
          <Button type="submit">{editingId ? "Update post" : "Create post"}</Button>
          {editingId && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditingId(null);
                setForm(empty);
              }}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>

      <div className="grid gap-1.5">
        {loading ? (
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        ) : posts.length === 0 ? (
          <p className="admin-glass p-3 text-center text-xs text-[var(--muted)]">
            No blog posts yet.
          </p>
        ) : (
          posts.map((post) => (
            <div
              key={post.id}
              className="admin-glass flex flex-wrap items-center justify-between gap-2 p-2"
            >
              <div>
                <p className="font-semibold">{post.title}</p>
                <Badge tone={post.published ? "success" : "warning"}>
                  {post.published ? "Published" : "Draft"}
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingId(post.id);
                    setForm({
                      title: post.title,
                      excerpt: post.excerpt,
                      content: post.content,
                      tags: parseJsonArray(post.tags).join(", "),
                      coverImage: post.coverImage || "",
                      metaTitle: post.metaTitle || "",
                      metaDesc: post.metaDesc || "",
                      published: post.published,
                    });
                  }}
                >
                  Edit
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDeleteId(post.id)}>
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete blog post?"
        description="This removes the post from the storefront. You can recreate it later if needed."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (!deleteId) return;
          setDeleting(true);
          void adminFetch(`/api/blog/${deleteId}`, { method: "DELETE" })
            .then(() => {
              toast.success("Post deleted");
              if (editingId === deleteId) {
                setEditingId(null);
                setForm(empty);
              }
              setDeleteId(null);
              void load();
            })
            .catch((err) => {
              toast.error(err instanceof Error ? err.message : "Delete failed");
            })
            .finally(() => setDeleting(false));
        }}
      />
    </div>
  );
}
