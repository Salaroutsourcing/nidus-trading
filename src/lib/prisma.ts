// Use the WASM client so Cloudflare Workers can run Prisma + D1
// (Node query engine uses `new Function`, which Workers disallow).
import { PrismaClient } from "@prisma/client/wasm";
import { PrismaD1 } from "@prisma/adapter-d1";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaD1?: PrismaClient;
};

function createLocalClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

/** Prisma over Cloudflare D1 (Workers / vinext). */
export function getPrisma(db: D1Database): PrismaClient {
  if (globalForPrisma.prismaD1) return globalForPrisma.prismaD1;
  const adapter = new PrismaD1(db);
  const client = new PrismaClient({ adapter });
  globalForPrisma.prismaD1 = client;
  return client;
}

function localPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createLocalClient();
  }
  return globalForPrisma.prisma;
}

/**
 * Resolve Prisma: D1 binding when present (Workers), else local DATABASE_URL client.
 * Call once at the top of Server Components / route handlers on Workers so the
 * shared `prisma` Proxy uses D1 for the rest of the request.
 */
export async function resolvePrisma(): Promise<PrismaClient> {
  if (globalForPrisma.prismaD1) return globalForPrisma.prismaD1;
  try {
    const { env } = (await import("cloudflare:workers")) as {
      env: { DB?: D1Database };
    };
    if (env?.DB) return getPrisma(env.DB);
  } catch {
    // Not running inside workerd — fall back to local client.
  }
  return localPrisma();
}

function resolveClientSync(): PrismaClient {
  if (globalForPrisma.prismaD1) return globalForPrisma.prismaD1;
  return localPrisma();
}

/**
 * Drop-in Prisma client. On Cloudflare Workers, call `await resolvePrisma()` first
 * (e.g. in the shop layout) so this Proxy hits D1 instead of a missing local URL.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = resolveClientSync();
    const value = Reflect.get(client as object, prop, receiver);
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(client) : value;
  },
});

/**
 * True when the active Prisma client is D1 or a local `file:` SQLite URL.
 * Postgres-only DDL (plpgsql triggers, to_regclass, DO $$ blocks) must not run.
 */
export function usesSqliteBackend(): boolean {
  if (globalForPrisma.prismaD1) return true;
  const url = process.env.DATABASE_URL || "";
  return url.startsWith("file:") || url.includes("mode=memory");
}