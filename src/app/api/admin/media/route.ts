import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

const ALLOWED_PREFIXES = ["products/", "blog/", "categories/"] as const;
type MediaPrefix = (typeof ALLOWED_PREFIXES)[number];

function publicUrl(key: string, base?: string) {
  const trimmed = (base || "").replace(/\/$/, "");
  return trimmed ? `${trimmed}/${key}` : `/api/media/${key}`;
}

function normalizePrefix(raw: string | null): MediaPrefix | "" {
  if (!raw || raw === "all") return "";
  const withSlash = raw.endsWith("/") ? raw : `${raw}/`;
  return (ALLOWED_PREFIXES as readonly string[]).includes(withSlash)
    ? (withSlash as MediaPrefix)
    : "products/";
}

async function getImagesBucket() {
  try {
    const { env } = (await import("cloudflare:workers")) as {
      env: { IMAGES?: R2Bucket; R2_PUBLIC_BASE_URL?: string };
    };
    return env;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const env = await getImagesBucket();
  if (!env?.IMAGES) {
    return NextResponse.json(
      { error: "R2 image storage is not available in this runtime.", items: [] },
      { status: 503 },
    );
  }

  const url = new URL(req.url);
  const prefix = normalizePrefix(url.searchParams.get("prefix"));
  const cursor = url.searchParams.get("cursor") || undefined;
  const listed = await env.IMAGES.list({
    prefix: prefix || undefined,
    limit: 100,
    cursor,
  });

  const items = listed.objects.map((obj) => ({
    key: obj.key,
    size: obj.size,
    uploaded: obj.uploaded?.toISOString?.() ?? null,
    url: publicUrl(obj.key, env.R2_PUBLIC_BASE_URL),
    folder: obj.key.split("/")[0] || "other",
  }));

  return NextResponse.json({
    items,
    truncated: listed.truncated,
    cursor: listed.truncated ? listed.cursor : null,
  });
}

export async function DELETE(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const env = await getImagesBucket();
  if (!env?.IMAGES) {
    return NextResponse.json({ error: "R2 image storage is not available." }, { status: 503 });
  }

  const key = new URL(req.url).searchParams.get("key")?.trim() || "";
  if (!key || key.includes("..") || !ALLOWED_PREFIXES.some((p) => key.startsWith(p))) {
    return NextResponse.json({ error: "Invalid media key." }, { status: 400 });
  }

  await env.IMAGES.delete(key);
  return NextResponse.json({ ok: true });
}
