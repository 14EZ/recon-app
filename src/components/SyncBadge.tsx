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

/** Small cloud indicator in the header; links to Data & Backup. */
export function SyncBadge() {
  const s = useSyncStatus();
  if (!s) return null;
  const { icon: Icon, text, cls } =
    s.state === "syncing" ? { icon: RefreshCw, text: "Syncing", cls: "text-muted [&>svg]:animate-spin" }
    : s.state === "offline" ? { icon: CloudOff, text: s.pending ? `Offline · ${s.pending} waiting` : "Offline", cls: "text-warn" }
    : s.state === "error" ? { icon: CloudAlert, text: "Sync problem", cls: "text-danger" }
    : s.pending ? { icon: RefreshCw, text: `${s.pending} waiting`, cls: "text-muted" }
    : { icon: Cloud, text: "Synced", cls: "text-muted" };
  return (
    <Link href="/settings/data" title={s.error ?? text} className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold hover:bg-hover", cls)}>
      <Icon size={16} /><span className="hidden sm:inline md:inline">{text}</span>
    </Link>
  );
}
