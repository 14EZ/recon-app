import type { Metadata, Viewport } from "next";
import { Lato } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const lato = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-lato" });

export const metadata: Metadata = {
  title: "Reconstruction",
  description: "Project management for reconstruction and remodeling jobs",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Reconstruction", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#f4f2ee", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={lato.variable}>
      <body style={{ fontFamily: "var(--font-lato), system-ui, sans-serif" }}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
