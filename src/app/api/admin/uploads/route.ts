import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;

function sniffImage(bytes: Uint8Array): "jpg" | "png" | "webp" | "gif" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "gif";
  }
  return null;
}

function contentTypeFor(ext: string) {
  switch (ext) {
    case "jpg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    default:
      return "application/octet-stream";
  }
}

const ALLOWED_FOLDERS = new Set(["products", "blog", "categories"]);

async function uploadToR2(bytes: Uint8Array, ext: string, folder: string) {
  try {
    const { env } = (await import("cloudflare:workers")) as {
      env: {
        IMAGES?: R2Bucket;
        R2_PUBLIC_BASE_URL?: string;
      };
    };
    if (!env?.IMAGES) return null;

    const prefix = ALLOWED_FOLDERS.has(folder) ? folder : "products";
    const key = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    await env.IMAGES.put(key, bytes, {
      httpMetadata: {
        contentType: contentTypeFor(ext),
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    const base = (env.R2_PUBLIC_BASE_URL || "").replace(/\/$/, "");
    const url = base ? `${base}/${key}` : `/api/media/${key}`;
    return { url, key };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  const folderRaw = form.get("folder");
  const folder =
    typeof folderRaw === "string" && folderRaw.trim() ? folderRaw.trim() : "products";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a photo to upload." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Each photo must be 5 MB or smaller." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffImage(bytes);
  if (!ext) {
    return NextResponse.json(
      { error: "Use a JPG, PNG, WEBP, or GIF photo." },
      { status: 400 }
    );
  }

  const hosted = await uploadToR2(bytes, ext, folder);
  if (hosted) {
    return NextResponse.json(hosted);
  }

  return NextResponse.json(
    {
      error:
        "R2 image storage is not available yet. Enable R2 in the Cloudflare dashboard and bind the nidus-product-images bucket.",
    },
    { status: 503 }
  );
}
