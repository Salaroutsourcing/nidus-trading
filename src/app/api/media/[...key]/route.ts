import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Serves product images from the R2 `IMAGES` binding when a public R2 URL
 * is not configured yet (fallback used by admin uploads).
 */
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ key: string[] }> }
) {
  const { key: parts } = await ctx.params;
  const key = parts.map(decodeURIComponent).join("/");
  if (!key || key.includes("..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { env } = (await import("cloudflare:workers")) as {
      env: { IMAGES?: R2Bucket };
    };
    if (!env?.IMAGES) {
      return NextResponse.json(
        { error: "Image storage is not configured." },
        { status: 503 }
      );
    }

    const obj = await env.IMAGES.get(key);
    if (!obj) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      obj.httpMetadata?.contentType || "application/octet-stream"
    );
    headers.set(
      "Cache-Control",
      obj.httpMetadata?.cacheControl || "public, max-age=31536000, immutable"
    );
    if (obj.etag) headers.set("ETag", obj.etag);

    return new NextResponse(obj.body, { status: 200, headers });
  } catch {
    return NextResponse.json(
      { error: "Image storage is not available in this runtime." },
      { status: 503 }
    );
  }
}
