"use client";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  addPhotos, blankCustomer, blankProject, blankTask, createProject, quickUpdate, saveCustomer,
  saveTask, updateProject,
} from "@/lib/actions";
import { store, uid } from "@/lib/data";
import { useSettings, useTable } from "@/lib/hooks";
import type { Customer, ID, Project, Task } from "@/lib/types";
import { PRIORITIES, TASK_STATUSES } from "@/lib/types";
import { DictateButton, appendText } from "./Dictate";
import { Button, ErrorText, Field, Input, Select, Sheet, Textarea, cn } from "./ui";
import { useUI } from "./ui-context";

const activeFirst = (ps: Project[]) =>
  ps.filter((p) => !p.archived).sort((a, b) => Number(b.starred) - Number(a.starred) || a.name.localeCompare(b.name));

export function ProjectPicker({ value, onChange, allowNone }: { value?: ID; onChange: (id?: ID) => void; allowNone?: boolean }) {
  const projects = useTable("projects") ?? [];
  return (
    <Select value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} required={!allowNone}>
      <option value="">{allowNone ? "No project" : "Select a job…"}</option>
      {activeFirst(projects).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </Select>
  );
}

/* ---------------- Project form ---------------- */

export function ProjectFormSheet({ id, open, onClose, onSaved }: { id?: ID; open: boolean; onClose: () => void; onSaved?: (id: ID) => void }) {
  const settings = useSettings();
  const customers = useTable("customers") ?? [];
  const ui = useUI();
  const [p, setP] = useState<Project>(blankProject());
  const [template, setTemplate] = useState(settings.templates[0]?.name ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (id) store.get("projects", id).then((x) => x && setP(x));
    else setP(blankProject());
  }, [open, id]);

  const set = <K extends keyof Project>(k: K, v: Project[K]) => setP((x) => ({ ...x, [k]: v }));
  const pickCustomer = (cid?: ID) => {
    const c = customers.find((x) => x.id === cid);
    setP((x) => ({
      ...x, customerId: cid,
      contactName: c?.name ?? x.contactName, contactPhone: c?.phone ?? x.contactPhone, contactEmail: c?.email ?? x.contactEmail,
      address: x.address || c?.address || "",
    }));
  };

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      if (id) {
        await updateProject(id, p);
        onSaved?.(id);
      } else {
        const phases = settings.templates.find((t) => t.name === template)?.phases ?? [];
        const created = await createProject(p, phases);
        onSaved?.(created.id);
      }
      onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title={id ? "Edit project" : "New project"} wide
      footer={<><Button className="flex-1" onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={submit} disabled={busy}>{id ? "Save" : "Create project"}</Button></>}>
      <form className="grid grid-cols-1 gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Project name *" className="md:col-span-2"><Input value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Smith bathroom remodel" autoFocus /></Field>
        <Field label="Property address" className="md:col-span-2"><Input value={p.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, City, State ZIP" autoComplete="street-address" /></Field>
        <div className="flex items-end gap-2">
          <Field label="Customer" className="min-w-0 flex-1">
            <Select value={p.customerId ?? ""} onChange={(e) => pickCustomer(e.target.value || undefined)}>
              <option value="">No customer linked</option>
              {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Button aria-label="New customer" title="New customer" onClick={() => ui.openCustomerForm(undefined, (cid) => store.get("customers", cid).then((c) => c && setP((x) => ({ ...x, customerId: c.id, contactName: c.name, contactPhone: c.phone, contactEmail: c.email, address: x.address || c.address }))))}><Plus size={18} /></Button>
        </div>
        <Field label="Contact name"><Input value={p.contactName} onChange={(e) => set("contactName", e.target.value)} /></Field>
        <Field label="Contact phone"><Input type="tel" value={p.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} /></Field>
        <Field label="Contact email"><Input type="email" value={p.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></Field>
        <Field label="Status">
          <Select value={p.status} onChange={(e) => set("status", e.target.value)}>
            {settings.statuses.map((s) => <option key={s.name}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Priority">
          <Select value={p.priority} onChange={(e) => set("priority", e.target.value as Project["priority"])}>
            {PRIORITIES.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}
          </Select>
        </Field>
        {!id && (
          <Field label="Template (phases)" hint="Phases can be added, removed or reordered later.">
            <Select value={template} onChange={(e) => setTemplate(e.target.value)}>
              {settings.templates.map((t) => <option key={t.name}>{t.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Progress tracking">
          <Select value={p.progressMode} onChange={(e) => set("progressMode", e.target.value as Project["progressMode"])}>
            <option value="manual">Manual %</option>
            <option value="phases">From phases (weighted)</option>
            <option value="tasks">From tasks completed</option>
          </Select>
        </Field>
        {p.progressMode === "manual" && (
          <Field label={`Progress: ${p.progress}%`}><input type="range" min={0} max={100} step={5} value={p.progress} onChange={(e) => set("progress", Number(e.target.value))} className="h-11 w-full accent-[#26241f]" /></Field>
        )}
        <Field label="Start date"><Input type="date" value={p.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} /></Field>
        <Field label="Estimated completion"><Input type="date" value={p.estCompletion ?? ""} onChange={(e) => set("estCompletion", e.target.value || undefined)} /></Field>
        <Field label="Actual completion"><Input type="date" value={p.actualCompletion ?? ""} onChange={(e) => set("actualCompletion", e.target.value || undefined)} /></Field>
        <Field label="Next scheduled action"><Input value={p.nextAction} onChange={(e) => set("nextAction", e.target.value)} placeholder="e.g. Framing inspection" /></Field>
        <Field label="Next action date"><Input type="date" value={p.nextActionDate ?? ""} onChange={(e) => set("nextActionDate", e.target.value || undefined)} /></Field>
        <Field label="Description" className="md:col-span-2"><Textarea value={p.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Scope of work" className="md:col-span-2"><Textarea value={p.scope} onChange={(e) => set("scope", e.target.value)} /></Field>
        <Field label="Internal notes" className="md:col-span-2"><Textarea value={p.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="md:col-span-2"><ErrorText>{err}</ErrorText></div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/* ---------------- Task form ---------------- */

export function TaskFormSheet({ initial, open, onClose }: { initial?: Partial<Task> & { id?: ID }; open: boolean; onClose: () => void }) {
  const phases = useTable("phases") ?? [];
  const tasks = useTable("tasks") ?? [];
  const [t, setT] = useState<Task>(blankTask());
  const [isNew, setIsNew] = useState(true);
  const [err, setErr] = useState("");
  const [item, setItem] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr(""); setItem("");
    (async () => {
      const existing = initial?.id ? await store.get("tasks", initial.id) : undefined;
      setIsNew(!existing);
      setT(existing ?? { ...blankTask(), ...initial, id: initial?.id ?? uid() } as Task);
    })();
  }, [open, initial]);

  const set = <K extends keyof Task>(k: K, v: Task[K]) => setT((x) => ({ ...x, [k]: v }));
  const projPhases = phases.filter((p) => p.projectId === t.projectId).sort((a, b) => a.order - b.order);
  const submit = async () => {
    try { await saveTask(t); onClose(); } catch (e) { setErr((e as Error).message); }
  };
  const remove = async () => {
    if (!confirm(`Delete task "${t.title}"?`)) return;
    const { deleteTask } = await import("@/lib/actions");
    await deleteTask(t.id); onClose();
  };
  const addItem = () => {
    if (!item.trim()) return;
    set("checklist", [...t.checklist, { id: uid(), text: item.trim(), done: false }]);
    setItem("");
  };

  return (
    <Sheet open={open} onClose={onClose} title={isNew ? "New task" : "Edit task"} wide
      footer={<>
        {!isNew && <Button variant="danger" onClick={remove} aria-label="Delete task"><Trash2 size={18} /></Button>}
        <Button className="flex-1" onClick={onClose}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit}>{isNew ? "Add task" : "Save"}</Button>
      </>}>
      <form className="grid grid-cols-1 gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Title *" className="md:col-span-2"><Input value={t.title} onChange={(e) => set("title", e.target.value)} autoFocus={isNew} /></Field>
        <Field label="Project"><ProjectPicker allowNone value={t.projectId} onChange={(v) => setT((x) => ({ ...x, projectId: v, phaseId: undefined }))} /></Field>
        <Field label="Phase">
          <Select value={t.phaseId ?? ""} onChange={(e) => set("phaseId", e.target.value || undefined)} disabled={!projPhases.length}>
            <option value="">{projPhases.length ? "No phase" : "—"}</option>
            {projPhases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={t.status} onChange={(e) => set("status", e.target.value as Task["status"])}>
            {TASK_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="Priority">
          <Select value={t.priority} onChange={(e) => set("priority", e.target.value as Task["priority"])}>
            {PRIORITIES.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}
          </Select>
        </Field>
        <Field label="Start date"><Input type="date" value={t.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} /></Field>
        <Field label="Due date"><Input type="date" value={t.dueDate ?? ""} onChange={(e) => set("dueDate", e.target.value || undefined)} /></Field>
        <Field label="Contractor (optional)"><Input value={t.contractor} onChange={(e) => set("contractor", e.target.value)} /></Field>
        <Field label="Repeat">
          <Select value={t.recurrence} onChange={(e) => set("recurrence", e.target.value as Task["recurrence"])}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </Select>
        </Field>
        <Field label="Depends on" className="md:col-span-2" hint="This task is waiting on the selected tasks.">
          <Select multiple value={t.dependsOn} onChange={(e) => set("dependsOn", Array.from(e.target.selectedOptions).map((o) => o.value))} className="h-24">
            {tasks.filter((x) => x.id !== t.id && x.projectId === t.projectId && x.status !== "done").map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </Select>
        </Field>
        <Field label="Description" className="md:col-span-2"><Textarea value={t.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <div className="md:col-span-2">
          <span className="mb-1.5 block text-sm font-semibold text-ink-2">Checklist</span>
          <ul className="mb-2 space-y-1">
            {t.checklist.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
                <input type="checkbox" className="h-5 w-5 accent-[#3f7d5c]" checked={c.done} onChange={() => set("checklist", t.checklist.map((x) => x.id === c.id ? { ...x, done: !x.done } : x))} />
                <span className={cn("flex-1", c.done && "text-muted line-through")}>{c.text}</span>
                <button type="button" aria-label="Remove item" onClick={() => set("checklist", t.checklist.filter((x) => x.id !== c.id))}><X size={16} /></button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Input value={item} onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }} placeholder="Add checklist item" />
            <Button onClick={addItem} aria-label="Add checklist item"><Plus size={18} /></Button>
          </div>
        </div>
        <Field label="Notes" className="md:col-span-2"><Textarea value={t.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="md:col-span-2"><ErrorText>{err}</ErrorText></div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/* ---------------- Customer form ---------------- */

export function CustomerFormSheet({ id, open, onClose, onSaved }: { id?: ID; open: boolean; onClose: () => void; onSaved?: (id: ID) => void }) {
  const [c, setC] = useState<Customer>(blankCustomer());
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setErr("");
    if (id) store.get("customers", id).then((x) => x && setC(x)); else setC(blankCustomer());
  }, [open, id]);
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => setC((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    try { await saveCustomer(c); onSaved?.(c.id); onClose(); } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={id ? "Edit customer" : "New customer"}
      footer={<><Button className="flex-1" onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={submit}>Save</Button></>}>
      <form className="grid grid-cols-1 gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Full name *"><Input value={c.name} onChange={(e) => set("name", e.target.value)} autoFocus /></Field>
        <Field label="Phone"><Input type="tel" value={c.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Email"><Input type="email" value={c.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Property address"><Input value={c.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label="Communication notes"><Textarea value={c.commNotes} onChange={(e) => set("commNotes", e.target.value)} placeholder="Prefers texts after 5pm…" /></Field>
        <Field label="General notes"><Textarea value={c.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/* ---------------- Quick Update ---------------- */

export function QuickUpdateSheet({ projectId, open, onClose }: { projectId?: ID; open: boolean; onClose: () => void }) {
  const settings = useSettings();
  const projects = useTable("projects") ?? [];
  const ui = useUI();
  const [pid, setPid] = useState<ID | undefined>(projectId);
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | undefined>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const proj = projects.find((p) => p.id === pid);

  useEffect(() => {
    if (!open) return;
    setPid(projectId); setNote(""); setFiles([]); setStatus(""); setProgress(undefined); setErr("");
  }, [open, projectId]);

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      await quickUpdate({ projectId: pid!, note, files, status: status || undefined, progress });
      ui.toast("Update saved");
      onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Quick update"
      footer={<Button variant="primary" className="flex-1" onClick={submit} disabled={busy || !pid}>{busy ? "Saving…" : "Save update"}</Button>}>
      <div className="grid grid-cols-1 gap-4">
        <Field label="Job"><ProjectPicker value={pid} onChange={setPid} /></Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink-2">What happened?</span>
            <DictateButton onText={(t) => setNote((n) => appendText(n, t))} />
          </div>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tile set in shower, grout tomorrow…" autoFocus />
        </div>
        <div>
          <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-card font-semibold text-ink-2 hover:bg-hover">
            <ImagePlus size={18} /> {files.length ? `${files.length} photo${files.length > 1 ? "s" : ""} attached` : "Add photos"}
            <input type="file" accept="image/*" multiple hidden onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])])} />
          </label>
        </div>
        {proj && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Keep: {proj.status}</option>
                {settings.statuses.filter((s) => s.name !== proj.status).map((s) => <option key={s.name}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label={`Progress: ${progress ?? proj.progress}%`}>
              <input type="range" min={0} max={100} step={5} value={progress ?? proj.progress} onChange={(e) => setProgress(Number(e.target.value))} className="h-11 w-full accent-[#26241f]" disabled={proj.progressMode !== "manual"} title={proj.progressMode !== "manual" ? "Progress is calculated automatically for this job" : undefined} />
            </Field>
          </div>
        )}
        <ErrorText>{err}</ErrorText>
      </div>
    </Sheet>
  );
}

/* ---------------- Photo upload ---------------- */

export function PhotoUploadSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: { projectId?: ID; files?: File[]; logId?: ID; taskId?: ID } }) {
  const settings = useSettings();
  const ui = useUI();
  const [pid, setPid] = useState<ID | undefined>();
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState("During");
  const [description, setDescription] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const [tagLocation, setTagLocation] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPid(initial?.projectId); setFiles(initial?.files ?? []); setDescription(""); setErr("");
  }, [open, initial]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      if (!files.length) throw new Error("Choose at least one photo");
      let ll: { lat?: number; lng?: number } = {};
      if (tagLocation) {
        const { getPosition } = await import("@/lib/geo");
        ll = await getPosition().catch(() => { ui.toast("Location unavailable — saved without it"); return {}; });
      }
      const added = await addPhotos(pid!, files, { category, description, logId: initial?.logId, taskId: initial?.taskId, ...ll });
      if (initial?.taskId) {
        const t = await store.get("tasks", initial.taskId);
        if (t) await store.put("tasks", { ...t, photoIds: [...t.photoIds, ...added.map((p) => p.id)] });
      }
      ui.toast(`${added.length} photo${added.length > 1 ? "s" : ""} saved`);
      onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Add photos"
      footer={<Button variant="primary" className="flex-1" onClick={submit} disabled={busy || !pid || !files.length}>{busy ? "Saving…" : `Save ${files.length || ""} photo${files.length === 1 ? "" : "s"}`}</Button>}>
      <div className="grid grid-cols-1 gap-4">
        <Field label="Job"><ProjectPicker value={pid} onChange={setPid} /></Field>
        <div className="grid grid-cols-4 gap-2">
          {previews.map((u, i) => (
            <div key={u} className="relative aspect-square overflow-hidden rounded-xl bg-hover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button type="button" aria-label="Remove" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-ink/70 p-1 text-white"><X size={12} /></button>
            </div>
          ))}
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong bg-card text-xs font-semibold text-ink-2 hover:bg-hover">
            <ImagePlus size={20} /> Add
            <input type="file" accept="image/*" multiple hidden onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])])} />
          </label>
        </div>
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {settings.photoCategories.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Description (optional)"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" checked={tagLocation} onChange={(e) => setTagLocation(e.target.checked)} className="h-5 w-5 accent-[#3f7d5c]" />
          Tag with my current location <span className="text-sm text-muted">(asks permission)</span>
        </label>
        <ErrorText>{err}</ErrorText>
      </div>
    </Sheet>
  );
}
