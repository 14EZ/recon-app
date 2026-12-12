import type { Metadata, Viewport } from "next";
import { Lato } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const lato = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-lato" });

export const metadata: Metadata = {
  title: "recon",
  description: "Project management for reconstruction and remodeling jobs",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "recon", statusBarStyle: "default" },
  icons: { icon: [{ url: "/favicon.ico", sizes: "32x32" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
};
// App-like: no pinch/double-tap zoom, content fits the screen width.
export const viewport: Viewport = {
  themeColor: "#f4f2ee", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={lato.variable}>
      <body style={{ fontFamily: "var(--font-lato), system-ui, sans-serif" }}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
