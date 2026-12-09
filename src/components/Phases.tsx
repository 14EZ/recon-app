"use client";
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { blankPhase, deletePhase, movePhase, savePhase } from "@/lib/actions";
import { fmtDay } from "@/lib/dates";
import { useSettings } from "@/lib/hooks";
import type { Phase, PhaseStatus, Project, Task } from "@/lib/types";
import { Badge, Button, Field, Input, Select, Sheet, Textarea, cn, ErrorText } from "./ui";

const PS: { key: PhaseStatus; label: string; color: string }[] = [
  { key: "not_started", label: "Not started", color: "#8a8478" },
  { key: "in_progress", label: "In progress", color: "#5b7fa6" },
  { key: "done", label: "Done", color: "#3f7d5c" },
];

export function PhaseList({ project, phases, tasks }: { project: Project; phases: Phase[]; tasks: Task[] }) {
  const settings = useSettings();
  const [edit, setEdit] = useState<Phase | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const sorted = [...phases].sort((a, b) => a.order - b.order);
  const unused = settings.phaseLibrary.filter((n) => !phases.some((p) => p.name === n));

  const add = async (name: string) => {
    if (!name.trim()) return;
    await savePhase(blankPhase(project.id, name.trim(), sorted.length));
    setNewName(""); setAdding(false);
  };
  const cycle = (ph: Phase) => {
    const next: PhaseStatus = ph.status === "not_started" ? "in_progress" : ph.status === "in_progress" ? "done" : "not_started";
    savePhase({ ...ph, status: next, progress: next === "done" ? 100 : next === "not_started" ? 0 : Math.max(ph.progress, 10) });
  };

  return (
    <div>
      {!sorted.length && <p className="mb-3 text-sm text-muted">No phases. Add only the ones this job needs.</p>}
      <ol className="space-y-1.5">
        {sorted.map((ph, i) => {
          const st = PS.find((s) => s.key === ph.status)!;
          const ts = tasks.filter((t) => t.phaseId === ph.id);
          const blockedBy = ph.dependsOn.map((d) => phases.find((p) => p.id === d)).filter((d) => d && d.status !== "done");
          return (
            <li key={ph.id} className="flex items-center gap-2 rounded-xl border border-line bg-card px-2 py-2">
              <button type="button" onClick={() => cycle(ph)} aria-label={`${ph.name}: ${st.label}. Tap to change`}
                className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                  ph.status === "done" ? "border-accent bg-accent text-white" : ph.status === "in_progress" ? "border-info text-info" : "border-line-strong text-muted")}>
                {ph.status === "done" ? <Check size={15} /> : i + 1}
              </button>
              <button type="button" onClick={() => setEdit(ph)} className="min-w-0 flex-1 text-left">
                <p className={cn("truncate font-semibold", ph.status === "done" && "text-muted")}>{ph.name}</p>
                <p className="truncate text-xs text-muted">
                  {ph.status === "in_progress" ? `${ph.progress}%` : st.label}
                  {ph.contractor && ` · ${ph.contractor}`}
                  {ph.startDate && ` · ${fmtDay(ph.startDate)}`}
                  {ts.length > 0 && ` · ${ts.filter((t) => t.status === "done").length}/${ts.length} tasks`}
                  {blockedBy.length > 0 && ` · waiting on ${blockedBy.map((b) => b!.name).join(", ")}`}
                </p>
              </button>
              <div className="flex shrink-0">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => movePhase(ph.id, -1)} className="rounded-lg p-1.5 text-muted hover:bg-hover disabled:opacity-30"><ArrowUp size={16} /></button>
                <button type="button" aria-label="Move down" disabled={i === sorted.length - 1} onClick={() => movePhase(ph.id, 1)} className="rounded-lg p-1.5 text-muted hover:bg-hover disabled:opacity-30"><ArrowDown size={16} /></button>
              </div>
            </li>
          );
        })}
      </ol>
      {adding ? (
        <div className="mt-3 space-y-2 rounded-xl border border-line bg-card p-3">
          {unused.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {unused.map((n) => <button key={n} type="button" onClick={() => add(n)} className="rounded-full border border-line px-3 py-1 text-sm font-semibold hover:bg-hover">+ {n}</button>)}
            </div>
          )}
          <div className="flex gap-2">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Custom phase name" onKeyDown={(e) => e.key === "Enter" && add(newName)} />
            <Button variant="primary" onClick={() => add(newName)}>Add</Button>
            <Button onClick={() => setAdding(false)}>Done</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" className="mt-3" onClick={() => setAdding(true)}><Plus size={16} /> Add phase</Button>
      )}
      <PhaseSheet phase={edit} phases={sorted} onClose={() => setEdit(null)} />
    </div>
  );
}

function PhaseSheet({ phase, phases, onClose }: { phase: Phase | null; phases: Phase[]; onClose: () => void }) {
  const [p, setP] = useState<Phase | null>(phase);
  const [err, setErr] = useState("");
  useEffect(() => { setP(phase); setErr(""); }, [phase]);
  if (!p) return null;
  const set = <K extends keyof Phase>(k: K, v: Phase[K]) => setP((x) => x && ({ ...x, [k]: v }));
  const save = async () => { try { await savePhase(p); onClose(); } catch (e) { setErr((e as Error).message); } };
  const remove = async () => { if (confirm(`Remove phase "${p.name}"?`)) { await deletePhase(p.id); onClose(); } };
  return (
    <Sheet open onClose={onClose} title="Edit phase"
      footer={<><Button variant="danger" onClick={remove} aria-label="Delete phase"><Trash2 size={18} /></Button><Button className="flex-1" onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={save}>Save</Button></>}>
      <div className="grid grid-cols-1 gap-4">
        <Field label="Name"><Input value={p.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select value={p.status} onChange={(e) => { const s = e.target.value as PhaseStatus; setP({ ...p, status: s, progress: s === "done" ? 100 : s === "not_started" ? 0 : p.progress }); }}>
              {PS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Weight" hint="Relative size for weighted progress"><Input type="number" min={1} max={20} value={p.weight} onChange={(e) => set("weight", Math.max(1, Number(e.target.value) || 1))} /></Field>
        </div>
        <Field label={`Progress: ${p.progress}%`}><input type="range" min={0} max={100} step={5} value={p.progress} onChange={(e) => set("progress", Number(e.target.value))} className="h-11 w-full accent-[#26241f]" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start"><Input type="date" value={p.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} /></Field>
          <Field label="End"><Input type="date" value={p.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || undefined)} /></Field>
        </div>
        <Field label="Contractor (optional)"><Input value={p.contractor} onChange={(e) => set("contractor", e.target.value)} /></Field>
        <Field label="Depends on" hint="Hold Ctrl/⌘ to pick several">
          <Select multiple value={p.dependsOn} onChange={(e) => set("dependsOn", Array.from(e.target.selectedOptions).map((o) => o.value))} className="h-28">
            {phases.filter((x) => x.id !== p.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
        </Field>
        <Field label="Notes"><Textarea value={p.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
      </div>
    </Sheet>
  );
}

export function PhaseBadge({ phase }: { phase?: Phase }) {
  if (!phase) return null;
  return <Badge>{phase.name}</Badge>;
}
