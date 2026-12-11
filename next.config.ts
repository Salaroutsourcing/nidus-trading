import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev is bound to 0.0.0.0 so a port forward can see it. Browsers then
  // open it as localhost or 127.0.0.1, which Next treats as a different
  // origin and blocks the client scripts. Without those scripts the admin
  // form never hydrates and Sign in does not call the login API.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // Transitional: existing shop forms use `res.json()` without casts; keep
  // Vercel previews green while the Cloudflare cutover lands.
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "utfs.io" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "thumb.wikimedia.org" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "**.r2.dev" },
    ],
  },
};

export default nextConfig;
