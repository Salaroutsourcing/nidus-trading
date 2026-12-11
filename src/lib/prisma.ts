import { PrismaClient } from "@prisma/client";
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
 * Prefer this in new async call sites; `prisma` Proxy also resolves the same way.
 */
export async function resolvePrisma(): Promise<PrismaClient> {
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
  // Best-effort sync path for existing `prisma.*` call sites under vinext.
  try {
    // Vite / Workers virtual module — unavailable under plain `next dev`.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("cloudflare:workers") as { env?: { DB?: D1Database } };
    if (mod?.env?.DB) return getPrisma(mod.env.DB);
  } catch {
    // local Next / Node
  }
  return localPrisma();
}

/**
 * Drop-in Prisma client. On Cloudflare Workers this prefers the D1 binding;
 * locally it uses DATABASE_URL (sqlite file).
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = resolveClientSync();
    const value = Reflect.get(client as object, prop, receiver);
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(client) : value;
  },
});
