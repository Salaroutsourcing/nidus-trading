import { bindings, defineConfig, defineWorker } from "cf/config";

/**
 * Cloudflare Workers config for nidus-trading.
 * D1: nidus-trading (uuid c306a07f-6ae5-4c6f-9b89-1a0d7f47a113)
 * R2: nidus-product-images (create after enabling R2 in the dashboard)
 */
export default defineConfig({
  worker: defineWorker({
    name: "nidus-trading",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-11",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "c306a07f-6ae5-4c6f-9b89-1a0d7f47a113",
        name: "nidus-trading",
      }),
      // Created after you enable R2 in the Cloudflare dashboard.
      IMAGES: bindings.r2({ name: "nidus-product-images" }),
      // Public base URL for R2 objects (set after public bucket / custom domain).
      R2_PUBLIC_BASE_URL: bindings.text(
        "https://pub-nidus-product-images.r2.dev"
      ),
    },
  }),
});
