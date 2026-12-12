import type { NextConfig } from "next";

// Product photography is WebP with alpha and goes through the image optimizer.
// No SVG is passed to next/image any more (the OG images and the logo are
// served as plain static files), so `dangerouslyAllowSVG` is no longer needed.
const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  // Do not advertise the framework in every response.
  poweredByHeader: false,
  // Development only: lets the dev server be opened as admin.localhost when
  // trying the admin section on a host of its own (ADMIN_DOMAIN).
  allowedDevOrigins: ["admin.localhost"],
  // Pin both roots to this project. Without it Next walks up to the nearest
  // lockfile, and a stray one in a parent folder changes where the standalone
  // server.js lands.
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() },
  experimental: {
    // The product editor sends the photo with the form; the default is 1 MB.
    // The photo itself is capped at 5 MB in lib/media.ts.
    serverActions: { bodySizeLimit: "7mb" },
  },
};

export default nextConfig;
