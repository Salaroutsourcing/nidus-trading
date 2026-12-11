import { NextResponse } from "next/server";
import { resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Temporary diagnostics for Cloudflare D1 binding — remove after cutover. */
export async function GET() {
  const info: Record<string, unknown> = { ok: false };

  info.authEnv = {
    hasAuthSecret: Boolean(process.env.AUTH_SECRET),
    authSecretLen: process.env.AUTH_SECRET?.length ?? 0,
    authUrl: process.env.AUTH_URL ?? null,
    nextAuthUrl: process.env.NEXTAUTH_URL ?? null,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? null,
    authTrustHost: process.env.AUTH_TRUST_HOST ?? null,
  };

  try {
    const mod = (await import("cloudflare:workers")) as {
      env?: { DB?: D1Database; IMAGES?: R2Bucket; R2_PUBLIC_BASE_URL?: string };
    };
    info.importWorkers = "ok";
    info.hasDb = Boolean(mod.env?.DB);
    info.hasImages = Boolean(mod.env?.IMAGES);
    info.r2Base = mod.env?.R2_PUBLIC_BASE_URL ?? null;
  } catch (e) {
    info.importWorkers = e instanceof Error ? e.message : String(e);
  }

  try {
    const db = await resolvePrisma();
    info.productCount = await db.product.count();
    info.categoryCount = await db.category.count();
    info.blogCount = await db.blogPost.count({ where: { published: true } });
    info.adminCount = await db.user.count({ where: { role: "ADMIN" } });
    info.blogs = await db.blogPost.findMany({
      where: { published: true },
      select: { id: true, slug: true, title: true },
      take: 3,
    });
    info.categories = await db.category.findMany({
      select: { id: true, slug: true, name: true },
      take: 3,
    });
    info.ok = true;
  } catch (e) {
    info.error = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    info.stack = e instanceof Error ? e.stack?.split("\n").slice(0, 6) : null;
  }

  return NextResponse.json(info);
}
