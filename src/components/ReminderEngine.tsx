"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { store } from "@/lib/data";
import { dueReminders } from "@/lib/reminders";
import { useUI } from "./ui-context";

const KEY = "recon-fired-reminders";
function loadFired(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { return new Set(); }
}
function saveFired(s: Set<string>) {
  try { localStorage.setItem(KEY, JSON.stringify([...s].slice(-300))); } catch { /* storage unavailable */ }
}

export async function notify(title: string, body: string, href: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, { body, icon: "/icon-192.png", data: { href }, tag: title }); return true; }
    const n = new Notification(title, { body, icon: "/icon-192.png" });
    n.onclick = () => { window.focus(); location.href = href; };
    return true;
  } catch { return false; }
}

/** Checks for due reminders every minute while the app is open. */
export function ReminderEngine() {
  const ui = useUI();
  const router = useRouter();
  const busy = useRef(false);
  useEffect(() => {
    const check = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const [s, events, tasks, projects, logs] = await Promise.all([
          store.getSettings(), store.list("events"), store.list("tasks"), store.list("projects"), store.list("logs"),
        ]);
        const fired = loadFired();
        const due = dueReminders(new Date(), { events, tasks, projects, logs }, s, fired);
        for (const r of due) {
          fired.add(r.key);
          const sent = s.notificationsEnabled && (await notify(r.title, r.body, r.href));
          if (!sent && document.visibilityState === "visible") ui.toast(`🔔 ${r.title}`);
        }
        if (due.length) saveFired(fired);
      } finally { busy.current = false; }
    };
    const first = setTimeout(check, 3000);
    const iv = setInterval(check, 60_000);
    const vis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", vis);
    const onMsg = (e: MessageEvent) => { if (e.data?.type === "navigate") router.push(e.data.href); };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => { clearTimeout(first); clearInterval(iv); document.removeEventListener("visibilitychange", vis); navigator.serviceWorker?.removeEventListener("message", onMsg); };
  }, [ui, router]);
  return null;
}
