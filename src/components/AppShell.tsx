"use client";
import {
  Bell, Calendar, Camera, CircleCheck, ClipboardList, Columns2, Folder, HardDriveDownload, Image as ImageIcon, LayoutGrid, ListChecks,
  LogOut, Map as MapIcon, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, SquareUser, Target, User, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { seedIfNeeded } from "@/lib/data/seed";
import { cloud } from "@/lib/data";
import { SetNewPassword, SignIn, Splash, SyncError, signOut } from "./Auth";
import { SyncBadge } from "./SyncBadge";
import type { DocFile, ID, ScheduleEvent, Task } from "@/lib/types";
import { ContactFormSheet, DocUploadSheet, EventFormSheet } from "./forms2";
import { CustomerFormSheet, PhotoUploadSheet, ProjectFormSheet, QuickUpdateSheet, TaskFormSheet } from "./forms";
import { QuickAddSheet, SearchSheet } from "./overlays";
import { ReminderEngine } from "./ReminderEngine";
import { cn } from "./ui";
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

const isActiveHref = (path: string, href: string) => {
  if (href === "/") return path === "/";
  if (href === "/projects") return path.startsWith("/project");
  if (href === "/logs") return path.startsWith("/log");
  if (href === "/customers") return path.startsWith("/customer");
  return path === href;
};

function Sidebar({ collapsed, onNavigate, onToggle, mobile }: { collapsed: boolean; onNavigate?: () => void; onToggle?: () => void; mobile?: boolean }) {
  const path = usePathname();
  return (
    <nav className="flex h-full flex-col" aria-label="Main">
      <div className={cn("flex items-center gap-3 border-b border-line", collapsed ? "justify-center px-2 py-5" : "px-6 py-6")}>
        <Link href="/" onClick={onNavigate} aria-label="recon — Dashboard" className="min-w-0 flex-1">
          {collapsed
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src="/brand/symbol.svg" alt="recon" width={27} height={30} className="mx-auto h-[30px] w-auto" />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src="/brand/wordmark.svg" alt="recon" width={130} height={30} className="h-[30px] w-auto" />}
        </Link>
        {mobile && <button type="button" aria-label="Close menu" onClick={onNavigate} className="rounded-xl p-2 hover:bg-hover"><X size={20} /></button>}
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto px-3 py-3">
        {NAV.map((g) => (
          <div key={g.section} className="mb-3">
            {!collapsed && <p className="px-3 pb-1 pt-2 text-[13px] font-semibold text-muted">{g.section}</p>}
            {collapsed && <div className="mx-3 my-2 border-t border-line" />}
            {g.items.map((it) => {
              const active = isActiveHref(path, it.href);
              return (
                <Link key={it.href} href={it.href} onClick={onNavigate} title={collapsed ? it.label : undefined}
                  className={cn("flex h-11 items-center gap-3 rounded-xl px-3 text-[16px] font-semibold transition",
                    collapsed && "justify-center px-0", active ? "bg-hover text-ink" : "text-ink-2 hover:bg-hover/60")}>
                  <it.icon size={21} strokeWidth={1.8} className="shrink-0" />
                  {!collapsed && <span className="truncate">{it.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
      {cloud && (
        <div className="px-3 pb-2">
          <button type="button" onClick={() => signOut()} title={collapsed ? "Sign Out" : undefined}
            className={cn("flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[16px] font-semibold text-ink-2 hover:bg-hover/60", collapsed && "justify-center px-0")}>
            <LogOut size={21} strokeWidth={1.8} className="shrink-0" />{!collapsed && "Sign Out"}
          </button>
        </div>
      )}
      {onToggle && (
        <div className="border-t border-line p-3">
          <button type="button" onClick={onToggle} className={cn("flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-hover", collapsed && "justify-center px-0")} aria-label={collapsed ? "Expand menu" : "Collapse menu"}>
            {collapsed ? <PanelLeftOpen size={19} /> : <><PanelLeftClose size={19} /> Collapse</>}
          </button>
        </div>
      )}
    </nav>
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

  if (auth === "checking") return <Splash />;
  if (auth === "out") return <SignIn />;
  if (auth === "recovery") return <SetNewPassword onDone={() => setAuth("in")} />;
  if (bootErr) return <SyncError message={bootErr} onRetry={() => { cloud?.sync.stop(); setBootKey((k) => k + 1); }} onSignOut={() => signOut()} />;
  if (!ready) return <Splash text={cloud ? "Syncing your data…" : "Loading…"} />;

  return (
    <UICtx.Provider value={ui}>
      <div className="min-h-dvh md:flex">
        <aside className={cn("sticky top-0 hidden h-dvh shrink-0 border-r border-line bg-sidebar transition-[width] md:block", collapsed ? "w-[76px]" : "w-[272px]")}>
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </aside>

        {drawer && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-[86%] max-w-[320px] rounded-r-3xl bg-sidebar shadow-xl">
              <Sidebar collapsed={false} mobile onNavigate={() => setDrawer(false)} />
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg/90 px-2 backdrop-blur md:hidden">
            <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="rounded-xl p-2.5 hover:bg-hover"><Menu size={22} /></button>
            <Link href="/" aria-label="recon — Dashboard" className="flex-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/wordmark.svg" alt="recon" width={95} height={22} className="h-[22px] w-auto" />
            </Link>
            <SyncBadge />
          </header>
          <header className="sticky top-0 z-30 hidden h-16 items-center justify-end gap-2 border-b border-line bg-bg/90 px-6 backdrop-blur md:flex">
            <SyncBadge />
            <button type="button" onClick={() => setSearch(true)} className="flex h-10 w-72 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm text-muted hover:border-line-strong">
              <Search size={16} /> Search jobs, customers, notes… <kbd className="ml-auto rounded border border-line px-1.5 text-xs">/</kbd>
            </button>
            <button type="button" onClick={() => ui.openQuickUpdate()} className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:bg-hover"><ClipboardList size={16} /> Update</button>
            <button type="button" onClick={() => ui.pickPhotos()} className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:bg-hover"><Camera size={16} /> Photo</button>
            <button type="button" onClick={() => setQuickAdd(true)} className="flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-2"><Plus size={16} /> Quick add</button>
          </header>
          <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 md:px-8 md:pb-12 md:pt-7">
            {children}
          </main>
        </div>
      </div>

      {/* Floating mobile action bar */}
      <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center md:hidden">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-card/95 p-1.5 shadow-lg backdrop-blur">
          <button type="button" onClick={() => setSearch(true)} aria-label="Search" className="flex h-12 w-14 flex-col items-center justify-center rounded-full text-ink-2 hover:bg-hover"><Search size={21} /><span className="text-[10px] font-semibold">Search</span></button>
          <button type="button" onClick={() => ui.pickPhotos({ camera: true })} aria-label="Camera" className="mx-1 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white shadow-md active:scale-95"><Camera size={24} /></button>
          <button type="button" onClick={() => setQuickAdd(true)} aria-label="Quick add" className="flex h-12 w-14 flex-col items-center justify-center rounded-full text-ink-2 hover:bg-hover"><Plus size={21} /><span className="text-[10px] font-semibold">Add</span></button>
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
        <div role="status" className="fixed inset-x-0 bottom-24 z-[70] flex justify-center md:bottom-8">
          <div className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg">{toastMsg}</div>
        </div>
      )}
    </UICtx.Provider>
  );
}
