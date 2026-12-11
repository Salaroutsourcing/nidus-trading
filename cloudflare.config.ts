import { bindings, defineConfig, defineWorker } from "cf/config";

/**
 * Cloudflare Workers config for nidus-trading.
 * D1: nidus-trading (uuid c306a07f-6ae5-4c6f-9b89-1a0d7f47a113)
 * R2: nidus-product-images (public pub-b579f6fcb8b54148b60230f501517e64.r2.dev)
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
      IMAGES: bindings.r2({ name: "nidus-product-images" }),
      // Public r2.dev base for product images (dev/rate-limited; swap for media.nidustrading.com later).
      R2_PUBLIC_BASE_URL: bindings.text(
        "https://pub-b579f6fcb8b54148b60230f501517e64.r2.dev"
      ),
    },
  }),
});
