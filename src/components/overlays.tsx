"use client";
import {
  Calendar, Camera, ClipboardList, Contact as ContactIcon, Download, FileText, Folder, Heart, ListChecks, Search, Share2, Trash2, User, X,
  ChevronLeft, ChevronRight, ImagePlus, PenLine, Undo2, Award,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { deletePhoto, updatePhoto } from "@/lib/actions";
import { store } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { logText, matches, projectMatches } from "@/lib/derive";
import { useFileUrl, useSettings, useTable } from "@/lib/hooks";
import type { Photo } from "@/lib/types";
import { Input, Select, Sheet, cn } from "./ui";
import { useUI } from "./ui-context";

export function SearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const projects = useTable("projects") ?? [];
  const customers = useTable("customers") ?? [];
  const tasks = useTable("tasks") ?? [];
  const logs = useTable("logs") ?? [];
  const events = useTable("events") ?? [];
  const contacts = useTable("contacts") ?? [];
  const docs = useTable("documents") ?? [];
  useEffect(() => { if (open) setQ(""); }, [open]);
  const pName = (id?: string) => projects.find((p) => p.id === id)?.name;

  const results = useMemo(() => {
    if (q.trim().length < 2) return [];
    const r: { key: string; href: string; icon: typeof Folder; title: string; sub?: string }[] = [];
    projects.filter((p) => projectMatches(q, p, customers)).slice(0, 8)
      .forEach((p) => r.push({ key: p.id, href: `/project?id=${p.id}`, icon: Folder, title: p.name, sub: p.address }));
    customers.filter((c) => matches(q, c.name, c.phone, c.email, c.address, c.notes, c.commNotes)).slice(0, 6)
      .forEach((c) => r.push({ key: c.id, href: `/customer?id=${c.id}`, icon: User, title: c.name, sub: c.address || c.phone }));
    tasks.filter((t) => matches(q, t.title, t.description, t.notes, t.contractor)).slice(0, 6)
      .forEach((t) => r.push({ key: t.id, href: t.projectId ? `/project?id=${t.projectId}&tab=tasks` : "/tasks", icon: ListChecks, title: t.title, sub: pName(t.projectId) }));
    logs.filter((l) => matches(q, logText(l))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
      .forEach((l) => r.push({ key: l.id, href: `/log?id=${l.id}`, icon: ClipboardList, title: logText(l).slice(0, 90), sub: `${pName(l.projectId) ?? ""} · ${fmtDateTime(l.at)}` }));
    events.filter((e) => matches(q, e.title, e.location, e.contractor, e.notes)).slice(0, 5)
      .forEach((e) => r.push({ key: e.id, href: "/schedule", icon: Calendar, title: e.title, sub: `${e.date}${e.time ? " " + e.time : ""}${pName(e.projectId) ? " · " + pName(e.projectId) : ""}` }));
    contacts.filter((c) => matches(q, c.name, c.company, c.trade, c.phone, c.email, c.notes)).slice(0, 5)
      .forEach((c) => r.push({ key: c.id, href: "/contacts", icon: ContactIcon, title: c.company || c.name, sub: [c.name, c.trade, c.phone].filter(Boolean).join(" · ") }));
    docs.filter((d) => matches(q, d.name, d.category, d.notes)).slice(0, 5)
      .forEach((d) => r.push({ key: d.id, href: d.projectId ? `/project?id=${d.projectId}&tab=documents` : "/documents", icon: FileText, title: d.name, sub: `${d.category}${pName(d.projectId) ? " · " + pName(d.projectId) : ""}` }));
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, projects, customers, tasks, logs, events, contacts, docs]);

  return (
    <Sheet open={open} onClose={onClose} title="Search">
      <div className="relative mb-3">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Jobs, addresses, customers, notes, tasks, documents…" className="pl-10" />
      </div>
      {q.trim().length >= 2 && !results.length && <p className="py-6 text-center text-sm text-muted">No matches for “{q}”.</p>}
      <ul>
        {results.map((r) => (
          <li key={r.key}>
            <Link href={r.href} onClick={onClose} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-hover">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-ink-2"><r.icon size={16} /></span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{r.title}</span>
                {r.sub && <span className="block truncate text-sm text-muted">{r.sub}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ui = useUI();
  const items = [
    { icon: ClipboardList, label: "Daily update", sub: "Under 30 seconds", run: () => ui.openQuickUpdate() },
    { icon: Camera, label: "Photo", sub: "Camera or library", run: () => ui.pickPhotos() },
    { icon: ListChecks, label: "Task", sub: "To-do, punch item", run: () => ui.openTaskForm() },
    { icon: Calendar, label: "Event", sub: "Inspection, delivery, visit", run: () => ui.openEventForm() },
    { icon: Folder, label: "Project", sub: "New job", run: () => ui.openProjectForm() },
    { icon: User, label: "Customer", sub: "Directory entry", run: () => ui.openCustomerForm() },
    { icon: ContactIcon, label: "Contact", sub: "Sub, supplier, inspector", run: () => ui.openContactForm() },
    { icon: FileText, label: "Document", sub: "Contract, permit, drawing", run: () => ui.openDocUpload() },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Quick add">
      <div className="grid grid-cols-2 gap-3">
        {items.map((it) => (
          <button key={it.label} type="button" onClick={() => { onClose(); it.run(); }}
            className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-card p-4 text-left hover:border-line-strong">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-hover"><it.icon size={20} /></span>
            <span><span className="block font-bold">{it.label}</span><span className="block text-sm text-muted">{it.sub}</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Full-screen viewer with favorite, category, download, share and delete. */
export function PhotoViewer({ photos, index, onClose, onIndex }: { photos: Photo[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const p = photos[index];
  const url = useFileUrl(p?.fileId);
  const settings = useSettings();
  const projects = useTable("projects") ?? [];
  const ui = useUI();
  const router = useRouter();
  const [annotating, setAnnotating] = useState(false);
  useEffect(() => setAnnotating(false), [index]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (annotating) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [index, photos.length, onClose, onIndex, annotating]);
  if (!p) return null;
  const proj = projects.find((x) => x.id === p.projectId);

  const download = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url; a.download = p.fileName || "photo.jpg"; a.click();
  };
  const share = async () => {
    const blob = await store.getFile(p.fileId);
    if (!blob) return;
    const file = new File([blob], p.fileName || "photo.jpg", { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: proj?.name }).catch(() => {});
    else { download(); ui.toast("Sharing isn't available here — downloaded instead"); }
  };
  const remove = async () => {
    if (!confirm("Delete this photo permanently?")) return;
    await deletePhoto(p.id);
    if (photos.length <= 1) onClose(); else onIndex(Math.max(0, index - 1));
  };
  const setCover = async () => {
    if (!proj) return;
    const { updateProject } = await import("@/lib/actions");
    await updateProject(proj.id, { coverPhotoId: p.id }, true);
    ui.toast("Cover photo set");
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 hover:bg-white/10"><X size={22} /></button>
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-semibold">{proj?.name}</p>
          <p className="truncate text-white/60">{fmtDateTime(p.takenAt ?? p.uploadedAt)} · {index + 1}/{photos.length}</p>
        </div>
        <button type="button" aria-label={annotating ? "Finish annotating" : "Annotate"} aria-pressed={annotating} onClick={() => setAnnotating(!annotating)} className={cn("rounded-xl p-2 hover:bg-white/10", annotating && "bg-white/20")}><PenLine size={20} /></button>
        <button type="button" aria-label={p.portfolio ? "Remove from portfolio" : "Add to portfolio"} aria-pressed={!!p.portfolio} onClick={() => updatePhoto(p.id, { portfolio: !p.portfolio })} className="rounded-xl p-2 hover:bg-white/10">
          <Award size={20} className={cn(p.portfolio && "text-amber-300")} />
        </button>
        <button type="button" aria-label="Favorite" onClick={() => updatePhoto(p.id, { favorite: !p.favorite })} className="rounded-xl p-2 hover:bg-white/10">
          <Heart size={20} className={cn(p.favorite && "fill-red-400 text-red-400")} />
        </button>
        <button type="button" aria-label="Share" onClick={share} className="rounded-xl p-2 hover:bg-white/10"><Share2 size={20} /></button>
        <button type="button" aria-label="Download" onClick={download} className="rounded-xl p-2 hover:bg-white/10"><Download size={20} /></button>
        <button type="button" aria-label="Delete" onClick={remove} className="rounded-xl p-2 hover:bg-white/10"><Trash2 size={20} /></button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {url && <AnnotatedImage key={p.id} photo={p} url={url} editing={annotating} />}
        {index > 0 && <button type="button" aria-label="Previous" onClick={() => onIndex(index - 1)} className="absolute left-2 rounded-full bg-white/10 p-2 hover:bg-white/20"><ChevronLeft size={26} /></button>}
        {index < photos.length - 1 && <button type="button" aria-label="Next" onClick={() => onIndex(index + 1)} className="absolute right-2 rounded-full bg-white/10 p-2 hover:bg-white/20"><ChevronRight size={26} /></button>}
      </div>
      <div className="pb-safe grid gap-2 bg-black/80 px-3 py-3 md:grid-cols-[180px_1fr_auto]">
        <Select value={p.category} onChange={(e) => updatePhoto(p.id, { category: e.target.value })} className="h-10 border-white/20 bg-white/10 text-white">
          {settings.photoCategories.map((c) => <option key={c} className="text-ink">{c}</option>)}
        </Select>
        <DescriptionInput key={p.id} initial={p.description} onSave={(d) => updatePhoto(p.id, { description: d })} />
        <div className="flex gap-2">
          <button type="button" onClick={setCover} className="h-10 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/20">Set as cover</button>
          {p.logId && <button type="button" onClick={() => router.push(`/log?id=${p.logId}`)} className="h-10 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/20">Open log</button>}
        </div>
      </div>
    </div>
  );
}

/** Image with an SVG overlay of freehand annotation strokes (stored as 0..1 coordinates). */
function AnnotatedImage({ photo, url, editing }: { photo: Photo; url: string; editing: boolean }) {
  const [strokes, setStrokes] = useState(photo.annotations ?? []);
  const [color, setColor] = useState("#ff3b30");
  const box = useRef<HTMLDivElement>(null);
  const drawing = useRef<[number, number][] | null>(null);
  const [, force] = useState(0);
  const pt = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const save = (next: typeof strokes) => { setStrokes(next); updatePhoto(photo.id, { annotations: next }); };
  const all = drawing.current ? [...strokes, { color, points: drawing.current }] : strokes;
  return (
    <div className="flex max-h-full max-w-full flex-col items-center justify-center gap-2">
      {editing && (
        <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5">
          {["#ff3b30", "#ffd60a", "#30d158", "#ffffff"].map((c) => (
            <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => setColor(c)} className={cn("h-6 w-6 rounded-full border-2", color === c ? "border-white" : "border-transparent")} style={{ backgroundColor: c }} />
          ))}
          <button type="button" aria-label="Undo" onClick={() => save(strokes.slice(0, -1))} disabled={!strokes.length} className="ml-1 rounded-full p-1 disabled:opacity-40"><Undo2 size={18} /></button>
          <button type="button" onClick={() => save([])} disabled={!strokes.length} className="rounded-full px-2 text-xs font-semibold disabled:opacity-40">Clear</button>
        </div>
      )}
      <div ref={box} className="relative inline-block max-h-full max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={photo.description || photo.category} className="block max-h-[calc(100dvh-230px)] max-w-full select-none object-contain" draggable={false} />
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className={cn("absolute inset-0 h-full w-full", editing ? "cursor-crosshair touch-none" : "pointer-events-none")}
          onPointerDown={(e) => { if (!editing) return; (e.target as Element).setPointerCapture(e.pointerId); drawing.current = [pt(e)]; force((x) => x + 1); }}
          onPointerMove={(e) => { if (drawing.current) { drawing.current.push(pt(e)); force((x) => x + 1); } }}
          onPointerUp={() => { if (drawing.current && drawing.current.length > 1) save([...strokes, { color, points: drawing.current }]); drawing.current = null; force((x) => x + 1); }}>
          {all.map((s, i) => (
            <polyline key={i} points={s.points.map(([x, y]) => `${x * 1000},${y * 1000}`).join(" ")} fill="none" stroke={s.color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 4 }} />
          ))}
        </svg>
      </div>
    </div>
  );
}

function DescriptionInput({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return <Input value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== initial && onSave(v)} placeholder="Add a description" className="h-10 border-white/20 bg-white/10 text-white placeholder:text-white/50" />;
}

export function PhotoGrid({ photos, empty, projectId }: { photos: Photo[]; empty?: string; projectId?: string }) {
  const [viewer, setViewer] = useState<number | null>(null);
  const ui = useUI();
  const sorted = useMemo(() => [...photos].sort((a, b) => (b.takenAt ?? b.uploadedAt).localeCompare(a.takenAt ?? a.uploadedAt)), [photos]);
  if (!sorted.length) {
    return (
      <button type="button" onClick={() => ui.pickPhotos({ projectId })} className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong px-6 py-10 text-muted hover:bg-hover">
        <ImagePlus size={26} /><span className="font-semibold text-ink">{empty ?? "No photos yet"}</span><span className="text-sm">Tap to take or upload photos</span>
      </button>
    );
  }
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
        {sorted.map((p, i) => <GridItem key={p.id} photo={p} onClick={() => setViewer(i)} />)}
      </div>
      {viewer !== null && <PhotoViewer photos={sorted} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />}
    </>
  );
}

function GridItem({ photo, onClick }: { photo: Photo; onClick: () => void }) {
  const url = useFileUrl(photo.thumbId);
  return (
    <button type="button" onClick={onClick} className="relative aspect-square overflow-hidden rounded-xl bg-hover">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt={photo.description || photo.category} className="h-full w-full object-cover" loading="lazy" />}
      <span className="absolute bottom-1 left-1 rounded-md bg-ink/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">{photo.category}</span>
      {photo.favorite && <Heart size={14} className="absolute right-1.5 top-1.5 fill-red-400 text-red-400" />}
    </button>
  );
}
