import type { NextConfig } from "next";

// Static export: the whole app is client-side and deploys to any static host
// (Vercel, Netlify, Cloudflare Pages). Data lives in the browser until Supabase is connected.
const nextConfig: NextConfig = {
  output: "export",
  // Tests build into a separate folder so they never break a running `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
