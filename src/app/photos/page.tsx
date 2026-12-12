"use client";
import { Camera, CheckSquare, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PhotoGrid } from "@/components/overlays";
import { Button, Chip, Empty, Loading, PageHeader, Select, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { deletePhoto, updatePhoto } from "@/lib/actions";
import { dayKey, fmtDay } from "@/lib/dates";
import { useFileUrl, useSettings, useTable } from "@/lib/hooks";
import type { Photo } from "@/lib/types";

export default function PhotosPage() {
  const ui = useUI();
  const settings = useSettings();
  const photos = useTable("photos");
  const projects = useTable("projects") ?? [];
  const [pid, setPid] = useState("");
  const [cat, setCat] = useState("");
  const [fav, setFav] = useState(false);
  const [select, setSelect] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());

  const list = useMemo(() => (photos ?? [])
    .filter((p) => (!pid || p.projectId === pid) && (!cat || p.category === cat) && (!fav || p.favorite))
    .sort((a, b) => (b.takenAt ?? b.uploadedAt).localeCompare(a.takenAt ?? a.uploadedAt)), [photos, pid, cat, fav]);
  const byDay = useMemo(() => {
    const g = new Map<string, Photo[]>();
    for (const p of list) { const k = dayKey(p.takenAt ?? p.uploadedAt); g.set(k, [...(g.get(k) ?? []), p]); }
    return [...g.entries()];
  }, [list]);

  if (!photos) return <Loading />;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const exitSelect = () => { setSelect(false); setSel(new Set()); };
  const batchCategory = async (c: string) => { for (const id of sel) await updatePhoto(id, { category: c }); ui.toast(`${sel.size} photos → ${c}`); exitSelect(); };
  const batchDelete = async () => { if (!confirm(`Delete ${sel.size} photos permanently?`)) return; for (const id of sel) await deletePhoto(id); exitSelect(); };

  return (
    <div>
      <PageHeader eyebrow={`${photos.length} photos`} title="Photos"
        actions={<>
          {!select && photos.length > 0 && <Button onClick={() => setSelect(true)}><CheckSquare size={18} /> Select</Button>}
          <Button variant="primary" onClick={() => ui.pickPhotos({ projectId: pid || undefined, camera: true })}><Camera size={18} /> Take photo</Button>
          <Button onClick={() => ui.pickPhotos({ projectId: pid || undefined })}><Plus size={18} /> Upload</Button>
        </>} />
      <div className="mb-3 flex flex-col gap-2 md:flex-row">
        <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! md:w-72" aria-label="Project">
          <option value="">All projects</option>
          {projects.sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip active={!cat && !fav} onClick={() => { setCat(""); setFav(false); }}>All</Chip>
        <Chip active={fav} onClick={() => setFav(!fav)}>♥ Favorites</Chip>
        {settings.photoCategories.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(cat === c ? "" : c)}>{c}</Chip>)}
      </div>

      {select && (
        <div className="sticky top-[76px] z-20 mb-4 flex flex-wrap items-center gap-2 rounded-full bg-card p-1.5 shadow-[0_6px_20px_rgba(11,11,12,.1)] md:top-20">
          <Button size="sm" variant="ghost" onClick={exitSelect}><X size={16} /> Cancel</Button>
          <span className="text-sm font-semibold">{sel.size} selected</span>
          <Select value="" disabled={!sel.size} onChange={(e) => e.target.value && batchCategory(e.target.value)} className="h-9 w-auto py-0 text-sm" aria-label="Set category">
            <option value="">Set category…</option>
            {settings.photoCategories.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Button size="sm" variant="danger" disabled={!sel.size} onClick={batchDelete}>Delete</Button>
        </div>
      )}

      {!list.length ? <Empty title="No photos" icon={<Camera size={28} />}>Take or upload photos from any job. They&apos;re kept in a chronological visual history.</Empty>
        : select ? (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
            {list.map((p) => <Selectable key={p.id} photo={p} on={sel.has(p.id)} onClick={() => toggle(p.id)} />)}
          </div>
        ) : byDay.map(([day, ps]) => (
          <section key={day} className="mb-5">
            <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{fmtDay(day)}</h2>
            <PhotoGrid photos={ps} />
          </section>
        ))}
    </div>
  );
}

function Selectable({ photo, on, onClick }: { photo: Photo; on: boolean; onClick: () => void }) {
  const url = useFileUrl(photo.thumbId);
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("relative aspect-square overflow-hidden rounded-2xl bg-fill ring-offset-2", on && "ring-2 ring-ink")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className={cn("h-full w-full object-cover", on && "opacity-80")} />}
      <span className={cn("absolute right-1.5 top-1.5 h-5 w-5 rounded-full border-2 border-white", on ? "bg-ink" : "bg-black/20")} />
      <span className="absolute bottom-1 left-1 rounded-md bg-ink/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">{photo.category}</span>
    </button>
  );
}
