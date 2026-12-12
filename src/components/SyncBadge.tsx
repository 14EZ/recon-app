"use client";
import { Cloud, CloudAlert, CloudOff, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cloud } from "@/lib/data";
import type { SyncStatus } from "@/lib/data/synced";
import { cn } from "./ui";

export function useSyncStatus(): SyncStatus | null {
  const [s, setS] = useState<SyncStatus | null>(cloud ? cloud.sync.getStatus() : null);
  useEffect(() => (cloud ? cloud.sync.onStatus(setS) : undefined), []);
  return s;
}

/** Round cloud button in the header (links to Data & Backup). A Signal dot means changes are waiting or need attention. */
export function SyncBadge() {
  const s = useSyncStatus();
  if (!s) return null;
  const { icon: Icon, text, dot } =
    s.state === "syncing" ? { icon: RefreshCw, text: "Syncing…", dot: false }
    : s.state === "offline" ? { icon: CloudOff, text: s.pending ? `Offline · ${s.pending} waiting to upload` : "Offline", dot: s.pending > 0 }
    : s.state === "error" ? { icon: CloudAlert, text: `Sync problem${s.error ? ": " + s.error : ""}`, dot: true }
    : s.pending ? { icon: RefreshCw, text: `${s.pending} waiting to upload`, dot: true }
    : { icon: Cloud, text: "All changes synced", dot: false };
  return (
    <Link href="/settings/data" aria-label={text} title={text}
      className={cn("relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card text-ink transition hover:brightness-95", s.state === "syncing" && "[&>svg]:animate-spin", s.state === "error" && "text-danger")}>
      <Icon size={18} strokeWidth={1.8} />
      {dot && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-signal ring-2 ring-card" />}
    </Link>
  );
}
