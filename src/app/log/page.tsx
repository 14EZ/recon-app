"use client";
import { ArrowLeft, Camera, Check, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { DictateButton, appendText } from "@/components/Dictate";
import { ProjectPicker } from "@/components/forms";
import { PhotoGrid } from "@/components/overlays";
import { Badge, Button, Card, ErrorText, Field, Input, Loading, Textarea } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { blankLog, deleteLog, saveLog } from "@/lib/actions";
import { store } from "@/lib/data";
import { fromLocalInput, relative, toLocalInput } from "@/lib/dates";
import { useDebouncedEffect, useTable } from "@/lib/hooks";
import type { DailyLog } from "@/lib/types";

const SECTIONS: { key: keyof DailyLog; label: string; placeholder?: string; rows?: number }[] = [
  { key: "workCompleted", label: "Work completed", placeholder: "What got done today?", rows: 3 },
  { key: "workInProgress", label: "Work in progress" },
  { key: "workers", label: "Workers / contractors on site", placeholder: "e.g. Mike (plumbing), Dan", rows: 1 },
  { key: "materials", label: "Materials used or delivered" },
  { key: "problems", label: "Problems" },
  { key: "delays", label: "Delays" },
  { key: "inspections", label: "Inspection results" },
  { key: "customerRequests", label: "Customer requests" },
  { key: "additionalWork", label: "Additional work notes" },
  { key: "tomorrowPlan", label: "Tomorrow's plan" },
  { key: "notes", label: "General notes" },
];

function LogEditor() {
  const sp = useSearchParams();
  const router = useRouter();
  const ui = useUI();
  const photos = useTable("photos") ?? [];
  const [log, setLog] = useState<DailyLog | null>(null);
  const [wasPublished, setWasPublished] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string>();
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    const id = sp.get("id");
    (async () => {
      if (id) {
        const l = await store.get("logs", id);
        if (!l) { setMissing(true); return; }
        setLog(l); setWasPublished(!l.draft);
      } else {
        setLog(blankLog(sp.get("project") ?? ""));
      }
      loaded.current = true;
    })();
  }, [sp]);

  const set = <K extends keyof DailyLog>(k: K, v: DailyLog[K]) => { setLog((l) => l && ({ ...l, [k]: v })); setDirty(true); };

  // Autosave drafts (works offline — data is stored on this device).
  useDebouncedEffect(() => {
    if (!log || !dirty || !log.projectId || wasPublished) return;
    saveLog({ ...log, draft: true }).then(() => { setDirty(false); setSavedAt(new Date().toISOString()); });
  }, [log, dirty], 800);

  if (missing) return <p className="text-muted">Log not found. <Link href="/logs" className="font-semibold underline">Back to logs</Link></p>;
  if (!log) return <Loading />;

  const publish = async () => {
    setErr("");
    try {
      await saveLog({ ...log, draft: false });
      ui.toast(wasPublished ? "Log updated" : "Daily log saved");
      router.push(`/project?id=${log.projectId}&tab=logs`);
    } catch (e) { setErr((e as Error).message); }
  };
  const remove = async () => {
    if (!confirm("Delete this daily log?")) return;
    await deleteLog(log.id);
    router.back();
  };
  const addPhotos = async () => {
    if (!log.projectId) { setErr("Choose a job first"); return; }
    await saveLog({ ...log, draft: wasPublished ? false : true }, { silent: true });
    ui.pickPhotos({ projectId: log.projectId, logId: log.id });
  };
  const logPhotos = photos.filter((p) => p.logId === log.id || log.photoIds.includes(p.id));

  return (
    <div className="mx-auto max-w-3xl">
      <button type="button" onClick={() => router.back()} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} /> Back</button>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="flex-1 text-2xl font-bold">{wasPublished ? "Edit daily log" : "Daily log"}</h1>
        {!wasPublished && <Badge color="#b5803a">Draft</Badge>}
        {savedAt && !wasPublished && <span className="text-xs text-muted">Autosaved {relative(savedAt)}</span>}
      </div>

      <Card className="mb-4 grid grid-cols-1 gap-4 p-4 md:grid-cols-[minmax(0,1fr)_220px_120px]">
        <Field label="Job"><ProjectPicker value={log.projectId || undefined} onChange={(v) => set("projectId", v ?? "")} /></Field>
        <Field label="Date & time (PT)"><Input type="datetime-local" value={toLocalInput(log.at)} onChange={(e) => e.target.value && set("at", fromLocalInput(e.target.value))} /></Field>
        <Field label="Hours"><Input type="number" inputMode="decimal" min={0} step={0.5} value={log.hours ?? ""} onChange={(e) => set("hours", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
      </Card>

      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <div key={s.key}>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor={`f-${s.key}`} className="text-sm font-semibold text-ink-2">{s.label}</label>
              <DictateButton onText={(t) => set(s.key, appendText(String(log[s.key] ?? ""), t) as never)} />
            </div>
            <Textarea id={`f-${s.key}`} rows={s.rows ?? 2} className={s.rows === 1 ? "min-h-0" : "min-h-[64px]"} value={String(log[s.key] ?? "")} placeholder={s.placeholder} onChange={(e) => set(s.key, e.target.value as never)} />
          </div>
        ))}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink-2">Photos & videos</span>
            <Button size="sm" onClick={addPhotos}><Camera size={16} /> Add photos</Button>
          </div>
          {logPhotos.length > 0 ? <PhotoGrid photos={logPhotos} /> : <p className="text-sm text-muted">No photos attached.</p>}
        </div>
        <ErrorText>{err}</ErrorText>
      </div>

      <div className="sticky bottom-28 z-20 mt-6 flex gap-2 rounded-full bg-card/95 p-1.5 shadow-[0_10px_30px_rgba(11,11,12,.15)] backdrop-blur md:bottom-4">
        {sp.get("id") && <Button variant="danger" onClick={remove} aria-label="Delete log"><Trash2 size={18} /></Button>}
        {!wasPublished && <Button className="flex-1" onClick={async () => { if (log.projectId) await saveLog({ ...log, draft: true }); router.back(); }}>Keep as draft</Button>}
        <Button variant="primary" className="flex-1" onClick={publish} disabled={!log.projectId}><Check size={18} /> {wasPublished ? "Save changes" : "Save log"}</Button>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Loading />}><LogEditor /></Suspense>;
}
