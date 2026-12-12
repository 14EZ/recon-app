"use client";
import {
  Bell, Calendar, Camera, CircleCheck, ClipboardList, Columns2, Folder, HardDriveDownload, Image as ImageIcon, LayoutGrid, ListChecks,
  LogOut, Map as MapIcon, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, SquareUser, Target, User, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { migrateStatusColors, seedIfNeeded } from "@/lib/data/seed";
import { cloud } from "@/lib/data";
import { SetNewPassword, SignIn, SyncError, signOut } from "./Auth";
import { SyncBadge } from "./SyncBadge";
import type { DocFile, ID, ScheduleEvent, Task } from "@/lib/types";
import { ContactFormSheet, DocUploadSheet, EventFormSheet } from "./forms2";
import { CustomerFormSheet, PhotoUploadSheet, ProjectFormSheet, QuickUpdateSheet, TaskFormSheet } from "./forms";
import { QuickAddSheet, SearchSheet } from "./overlays";
import { ReminderEngine } from "./ReminderEngine";
import { Button, RoundButton, cn, roundLink } from "./ui";
import { useRows, useSettings } from "@/lib/hooks";
import { today } from "@/lib/dates";
import { isDueToday, isOverdue, missingUpdates } from "@/lib/derive";
import { UICtx, type UIActions } from "./ui-context";

type NavItem = { href: string; label: string; icon: typeof LayoutGrid };
// Mirrors the navigation mockup. Sign Out appears below the list when cloud sync (and login) is configured.
const NAV: { section: string; items: NavItem[] }[] = [
  { section: "Home", items: [{ href: "/", label: "Dashboard", icon: LayoutGrid }, { href: "/my-stuff", label: "My Stuff", icon: CircleCheck }] },
  { section: "Work", items: [
    { href: "/projects", label: "Projects", icon: MapPin },
    { href: "/logs", label: "Daily Logs", icon: ClipboardList },
    { href: "/tasks", label: "Tasks", icon: ListChecks },
    { href: "/photos", label: "Photos", icon: ImageIcon },
    { href: "/schedule", label: "Schedule", icon: Calendar },
    { href: "/map", label: "Map", icon: MapIcon },
  ] },
  { section: "Business", items: [
    { href: "/customers", label: "Customers", icon: User },
    { href: "/contacts", label: "Contacts", icon: SquareUser },
    { href: "/documents", label: "Documents", icon: Folder },
  ] },
  { section: "Marketing", items: [
    { href: "/portfolio", label: "Portfolio", icon: ImageIcon },
    { href: "/before-after", label: "Before & After", icon: Columns2 },
  ] },
  { section: "Settings", items: [
    { href: "/settings/company", label: "Company Settings", icon: Target },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/settings/data", label: "Data & Backup", icon: HardDriveDownload },
    { href: "/settings", label: "Settings", icon: Settings },
  ] },
];

/** Desktop follows the web design: one "Settings" entry at the bottom (its page links to company settings, notifications, data). */
const NAV_DESKTOP = NAV.filter((g) => g.section !== "Settings");
const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings };

const isActiveHref = (path: string, href: string) => {
  if (href === "/") return path === "/";
  if (href === "/projects") return path.startsWith("/project");
  if (href === "/logs") return path.startsWith("/log");
  if (href === "/customers") return path.startsWith("/customer");
  if (href === "/settings") return path.startsWith("/settings") || path.startsWith("/notifications");
  return path === href;
};

/** Badge counts shown next to menu items. */
function useNavCounts() {
  const settings = useSettings();
  const tasks = useRows("tasks"), projects = useRows("projects"), logs = useRows("logs"), events = useRows("events");
  return useMemo(() => {
    const t = today();
    return {
      "/my-stuff": tasks.filter((x) => isOverdue(x) || isDueToday(x)).length,
      "/logs": missingUpdates(projects, logs, settings).length,
      "/schedule": events.filter((e) => e.date === t && !e.done).length,
    } as Record<string, number>;
  }, [tasks, projects, logs, events, settings]);
}

function Sidebar({ collapsed, onNavigate, onToggle, dark }: { collapsed: boolean; onNavigate?: () => void; onToggle?: () => void; dark?: boolean }) {
  const path = usePathname();
  const counts = useNavCounts();
  const item = (active: boolean) => cn(
    "flex items-center gap-3.5 rounded-2xl px-3.5 text-[15px] font-medium transition",
    dark ? "h-11" : "h-10",
    collapsed && "justify-center px-0",
    dark ? (active ? "bg-signal text-ink font-semibold" : "text-bg/90 hover:bg-white/10")
      : (active ? "bg-ink text-bg font-semibold" : "text-ink hover:bg-fill"),
  );
  const link = (it: NavItem) => {
    const active = dark && it.href === "/settings" ? path === "/settings" : isActiveHref(path, it.href);
    const n = counts[it.href] ?? 0;
    return (
      <Link key={it.href} href={it.href} onClick={onNavigate} title={collapsed ? it.label : undefined} aria-label={it.label}
        aria-current={active ? "page" : undefined} aria-describedby={n ? `nav-count-${it.href.slice(1)}` : undefined} className={cn(item(active), "relative")}>
        <it.icon size={19} strokeWidth={1.8} className="shrink-0" />
        {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
        {!collapsed && n > 0 && (
          <span id={`nav-count-${it.href.slice(1)}`} aria-label={`${n} need attention`} className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
            it.href === "/logs" ? (active && dark ? "bg-ink text-bg" : "bg-signal text-ink")
              : dark ? (active ? "bg-ink text-bg" : "bg-bg text-ink") : (active ? "bg-bg text-ink" : "text-signal"))}>{n}</span>
        )}
        {collapsed && n > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-signal" />}
      </Link>
    );
  };
  return (
    <nav className="flex h-full min-h-0 flex-col" aria-label="Main">
      <div className={cn("flex items-center gap-2", collapsed ? "flex-col justify-center px-2 py-5" : dark ? "px-5 pb-4 pt-6" : "px-6 pb-4 pt-6")}>
        <Link href="/" onClick={onNavigate} aria-label="recon — Dashboard" className="min-w-0 flex-1">
          {collapsed
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src="/brand/symbol.svg" alt="recon" width={27} height={30} className="mx-auto h-[30px] w-auto" />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={dark ? "/brand/wordmark-bone.svg" : "/brand/wordmark.svg"} alt="recon" width={122} height={28} className={dark ? "h-7 w-auto" : "h-[30px] w-auto"} />}
        </Link>
        {dark && <button type="button" aria-label="Close menu" onClick={onNavigate} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-bg"><X size={20} /></button>}
        {onToggle && (
          <button type="button" onClick={onToggle} aria-label={collapsed ? "Expand menu" : "Collapse menu"} title={collapsed ? "Expand menu" : "Collapse menu"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted/60 hover:bg-fill hover:text-ink">
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {(dark ? NAV : NAV_DESKTOP).map((g) => (
          <div key={g.section} className="mb-2">
            {g.section !== "Home" && (collapsed
              ? <div className={cn("mx-3 my-3 border-t", dark ? "border-white/10" : "border-line")} />
              : <p className={cn("px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em]", dark ? "pt-3 text-bg/50" : "pt-2.5 text-muted")}>{g.section}</p>)}
            {g.items.map((it) => link(it))}
          </div>
        ))}
      </div>
      {(!dark || cloud) && (
        <div className="px-3 pb-4">
          <div className={cn("mb-2 border-t", dark ? "border-white/10" : "mx-3.5 border-line")} />
          {!dark && link(SETTINGS_ITEM)}
          {cloud && (
            <button type="button" onClick={() => signOut()} title={collapsed ? "Sign out" : undefined} className={cn(item(false), "w-full")}>
              <LogOut size={19} strokeWidth={1.8} className="shrink-0" />{!collapsed && "Sign out"}
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

/** Full-screen loading: the raised half-o drops into the wordmark. Logo only (no text), on every screen size. */
export function LoadingScreen({ label = "Loading recon" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="fixed inset-0 z-[100] flex items-center justify-center bg-ink">
      <svg viewBox="0 -18 508 118" className="w-[min(62vw,340px)] overflow-visible" aria-hidden>
        <g fill="#F5F3EE">
          <path d="M0,0H26V6.97A52,52 0 0 1 52,0H64V26H52A26,26 0 0 0 26,52V100H0Z" />
          <path d="M178,50A50,50 0 1 0 163.36,85.36L144.97,66.97A24,24 0 1 1 152,50Z" />
          <path d="M100,41H177.2A50,50 0 0 1 177.2,59H100Z" />
          <path d="M280.3,17.86A50,50 0 1 0 280.3,82.14L260.39,65.43A24,24 0 1 1 260.39,34.57Z" />
          <path d="M341,0A50,50 0 0 0 341,100V76A24,24 0 0 1 341,24Z" />
          <path d="M408,0H434V6.14A50,50 0 0 1 508,50V100H482V50A24,24 0 0 0 434,50V100H408Z" />
        </g>
        <path className="recon-drop" fill="#FF5A1F" d="M347,-18A50,50 0 0 1 347,82V56A24,24 0 0 0 347,8Z" />
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);
  const [qu, setQu] = useState<{ open: boolean; projectId?: ID }>({ open: false });
  const [photo, setPhoto] = useState<{ open: boolean; init?: { projectId?: ID; files?: File[]; logId?: ID; taskId?: ID } }>({ open: false });
  const [proj, setProj] = useState<{ open: boolean; id?: ID }>({ open: false });
  const [task, setTask] = useState<{ open: boolean; init?: Partial<Task> & { id?: ID } }>({ open: false });
  const [cust, setCust] = useState<{ open: boolean; id?: ID; onSaved?: (id: ID) => void }>({ open: false });
  const [evt, setEvt] = useState<{ open: boolean; init?: Partial<ScheduleEvent> & { id?: ID } }>({ open: false });
  const [contact, setContact] = useState<{ open: boolean; id?: ID; onSaved?: (id: ID) => void }>({ open: false });
  const [doc, setDoc] = useState<{ open: boolean; init?: Partial<DocFile> & { files?: File[] } }>({ open: false });
  const [toastMsg, setToastMsg] = useState("");
  const [ready, setReady] = useState(false);
  const [auth, setAuth] = useState<"checking" | "out" | "recovery" | "in">(cloud ? "checking" : "in");
  const [bootErr, setBootErr] = useState("");
  const [bootKey, setBootKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickCtx = useRef<{ projectId?: ID; logId?: ID; taskId?: ID }>({});
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("sidebar-collapsed") === "1"); } catch {}
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to evict local data
    // iOS Safari ignores user-scalable=no; block pinch-zoom gestures so pages feel like an app.
    const noZoom = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", noZoom, { passive: false });
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (!cloud) return;
    cloud.sb.auth.getSession().then(({ data }) => setAuth((a) => (a === "recovery" ? a : data.session ? "in" : "out")));
    const { data: sub } = cloud.sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setAuth("recovery");
      else if (event === "SIGNED_OUT") { cloud!.sync.stop(); setReady(false); setAuth("out"); }
      else if (session) setAuth((a) => (a === "recovery" ? a : "in"));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Once signed in (or immediately for the local-only build): first sync, then seed samples if empty.
  useEffect(() => {
    if (auth !== "in") return;
    let alive = true;
    setBootErr("");
    (async () => {
      try {
        if (cloud) await cloud.sync.start();
        await seedIfNeeded();
        await migrateStatusColors().catch(() => {});
        if (alive) setReady(true);
      } catch (e) {
        if (alive) setBootErr((e as Error).message);
      }
    })();
    return () => { alive = false; };
  }, [auth, bootKey]);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey))) && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const navCountsForDot = useRows("events");
  const navDot = navCountsForDot.some((e) => e.remind && !e.done && e.date === today());
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem("sidebar-collapsed", c ? "0" : "1"); } catch {} return !c; });
  const toast = useCallback((m: string) => { setToastMsg(m); setTimeout(() => setToastMsg(""), 2500); }, []);

  const ui: UIActions = useMemo(() => ({
    openSearch: () => setSearch(true),
    openQuickAdd: () => setQuickAdd(true),
    openQuickUpdate: (projectId) => setQu({ open: true, projectId }),
    openPhotoUpload: (init) => setPhoto({ open: true, init }),
    pickPhotos: (opts) => {
      pickCtx.current = { projectId: opts?.projectId, logId: opts?.logId, taskId: opts?.taskId };
      const el = fileRef.current!;
      if (opts?.camera) el.setAttribute("capture", "environment"); else el.removeAttribute("capture");
      el.value = "";
      el.click();
    },
    openProjectForm: (id) => setProj({ open: true, id }),
    openTaskForm: (init) => setTask({ open: true, init }),
    openCustomerForm: (id, onSaved) => setCust({ open: true, id, onSaved }),
    openEventForm: (init) => setEvt({ open: true, init }),
    openContactForm: (id, onSaved) => setContact({ open: true, id, onSaved }),
    openDocUpload: (init) => setDoc({ open: true, init }),
    toast,
  }), [toast]);

  if (auth === "checking") return <LoadingScreen />;
  if (auth === "out") return <SignIn />;
  if (auth === "recovery") return <SetNewPassword onDone={() => setAuth("in")} />;
  if (bootErr) return <SyncError message={bootErr} onRetry={() => { cloud?.sync.stop(); setBootKey((k) => k + 1); }} onSignOut={() => signOut()} />;
  if (!ready) return <LoadingScreen label={cloud ? "Syncing your data" : "Loading recon"} />;

  return (
    <UICtx.Provider value={ui}>
      <div className="min-h-dvh md:flex md:gap-6 md:p-4">
        <aside className={cn("sticky top-4 hidden max-h-[calc(100dvh-2rem)] shrink-0 self-start overflow-hidden rounded-[28px] bg-sidebar transition-[width] md:flex md:flex-col", collapsed ? "w-[76px]" : "w-[264px]")}>
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </aside>

        {drawer && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-full max-w-[400px] bg-ink pt-[env(safe-area-inset-top)] shadow-2xl">
              <Sidebar collapsed={false} dark onNavigate={() => setDrawer(false)} />
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 bg-bg/85 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur md:hidden">
            <RoundButton label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></RoundButton>
            <Link href="/" aria-label="recon — Dashboard" className="flex-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/wordmark.svg" alt="recon" width={96} height={22} className="h-[22px] w-auto" />
            </Link>
            <SyncBadge />
          </header>
          <header className="sticky top-4 z-30 mb-2 hidden items-center gap-3 md:flex">
            <button type="button" onClick={() => setSearch(true)} className="flex h-12 w-full max-w-[520px] items-center gap-2.5 rounded-full bg-card px-4 text-[14px] text-muted hover:text-ink">
              <Search size={17} /> Search projects, customers, contacts <kbd className="ml-auto rounded-md bg-fill px-1.5 py-0.5 text-[11px] font-semibold text-ink-2">⌘K</kbd>
            </button>
            <div className="ml-auto flex items-center gap-2">
              <SyncBadge />
              <Link href="/notifications" aria-label="Notifications" className={cn(roundLink("card"), "relative")}>
                <Bell size={18} />{navDot && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-signal ring-2 ring-card" />}
              </Link>
              <Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={17} /> New project</Button>
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1640px] px-4 pb-36 pt-3 md:px-1 md:pb-12 md:pt-8">
            {children}
          </main>
        </div>
      </div>

      {/* Floating dock: Search · Camera (the one Signal action) · Add */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-30 flex justify-center md:hidden">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-ink p-1.5 shadow-[0_10px_30px_rgba(11,11,12,.25)]">
          <button type="button" onClick={() => setSearch(true)} aria-label="Search" className="flex h-14 w-[68px] flex-col items-center justify-center gap-[3px] rounded-full text-[11px] font-medium text-bg"><Search size={21} strokeWidth={1.8} />Search</button>
          <button type="button" onClick={() => ui.pickPhotos({ camera: true })} aria-label="Camera" className="flex h-14 w-[76px] items-center justify-center rounded-full bg-signal text-ink active:scale-95"><Camera size={23} strokeWidth={1.9} /></button>
          <button type="button" onClick={() => setQuickAdd(true)} aria-label="Quick add" className="flex h-14 w-[68px] flex-col items-center justify-center gap-[3px] rounded-full text-[11px] font-medium text-bg"><Plus size={21} strokeWidth={1.8} />Add</button>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { const files = Array.from(e.target.files ?? []); if (files.length) setPhoto({ open: true, init: { ...pickCtx.current, files } }); }} />

      <ReminderEngine />
      <SearchSheet open={search} onClose={() => setSearch(false)} />
      <QuickAddSheet open={quickAdd} onClose={() => setQuickAdd(false)} />
      <QuickUpdateSheet open={qu.open} projectId={qu.projectId} onClose={() => setQu({ open: false })} />
      <PhotoUploadSheet open={photo.open} initial={photo.init} onClose={() => setPhoto({ open: false })} />
      <ProjectFormSheet open={proj.open} id={proj.id} onClose={() => setProj({ open: false })}
        onSaved={(id) => { if (!proj.id) router.push(`/project?id=${id}`); }} />
      <TaskFormSheet open={task.open} initial={task.init} onClose={() => setTask({ open: false })} />
      <CustomerFormSheet open={cust.open} id={cust.id} onSaved={cust.onSaved} onClose={() => setCust({ open: false })} />
      <EventFormSheet open={evt.open} initial={evt.init} onClose={() => setEvt({ open: false })} />
      <ContactFormSheet open={contact.open} id={contact.id} onSaved={contact.onSaved} onClose={() => setContact({ open: false })} />
      <DocUploadSheet open={doc.open} initial={doc.init} onClose={() => setDoc({ open: false })} />

      {toastMsg && (
        <div role="status" className="fixed inset-x-0 bottom-28 z-[70] flex justify-center md:bottom-8">
          <div className="rounded-full bg-ink px-5 py-3 text-[14px] font-semibold text-bg shadow-lg">{toastMsg}</div>
        </div>
      )}
    </UICtx.Provider>
  );
}
