"use client";

import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminFetch } from "@/lib/admin-fetch";

type Props = {
  value: string;
  onChange: (url: string) => void;
  folder?: "products" | "blog" | "categories";
  label?: string;
};

/** One-image upload/paste for blog covers, category art, etc. */
export function SingleImageDrop({
  value,
  onChange,
  folder = "blog",
  label = "Image",
}: Props) {
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [link, setLink] = useState("");

  async function upload(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("folder", folder);
      const result = await adminFetch<{ url: string }>("/api/admin/uploads", {
        method: "POST",
        body,
      });
      onChange(result.url);
      toast.success("Photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      {value ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt=""
            className="h-28 w-40 rounded-lg object-cover shadow-[inset_0_0_0_1px_rgba(15,30,48,0.08)]"
          />
          <button
            type="button"
            className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow"
            aria-label="Remove image"
            onClick={() => onChange("")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-4 text-center text-sm transition ${
          over ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--border)] bg-white/40"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void upload(file);
        }}
      >
        <ImagePlus className="h-5 w-5 text-[var(--muted)]" />
        <p className="text-[var(--muted)]">
          {uploading ? "Uploading…" : "Drop a photo, or choose a file"}
        </p>
        <label className="admin-chip cursor-pointer">
          Choose file
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <div className="flex gap-2">
        <Input
          placeholder="Or paste an image URL"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (!link.trim()) return;
            onChange(link.trim());
            setLink("");
          }}
        >
          Use URL
        </Button>
      </div>
    </div>
  );
}
