import type { NextConfig } from "next";

// Static export: the whole app is client-side and deploys to any static host
// (Vercel, Netlify, Cloudflare Pages). Data lives in the browser until Supabase is connected.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
