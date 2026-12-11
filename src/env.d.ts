/// <reference types="@cloudflare/workers-types" />

/**
 * Cloudflare Worker bindings for nidus-trading (see cloudflare.config.ts).
 * Regenerate with: npx cf workers types
 */
interface CloudflareEnv {
  DB: D1Database;
  IMAGES: R2Bucket;
  ASSETS: Fetcher;
  R2_PUBLIC_BASE_URL?: string;
  AUTH_SECRET?: string;
  AUTH_URL?: string;
  NEXTAUTH_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  RESEND_API_KEY?: string;
  SALES_EMAIL?: string;
}

declare module "cloudflare:workers" {
  export const env: CloudflareEnv;
}
