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
import { Button, ErrorText, Field, FloatInput, FloatSelect, FloatTextarea, Input, Select, Sheet, Textarea, cn } from "./ui";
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

const NEW_CUSTOMER = "__new__";
const ADD_SALESMAN = "__add__";

/** Display name rule: nickname if given, otherwise the job address. */
export const jobName = (nickname: string, address: string) => nickname.trim() || address.trim();

/**
 * Minimal job form: nickname (optional), address, customer (existing or name + phone), salesman, notes.
 * Editing an existing job also offers the rest of the details behind "More details".
 */
export function ProjectFormSheet({ id, open, onClose, onSaved }: { id?: ID; open: boolean; onClose: () => void; onSaved?: (id: ID) => void }) {
  const settings = useSettings();
  const customers = useTable("customers") ?? [];
  const [p, setP] = useState<Project>(blankProject());
  const [nickname, setNickname] = useState("");
  const [customerSel, setCustomerSel] = useState<string>("");
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [addingSalesman, setAddingSalesman] = useState(false);
  const [newSalesman, setNewSalesman] = useState("");
  const [more, setMore] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr(""); setCustName(""); setCustPhone(""); setAddingSalesman(false); setNewSalesman(""); setMore(false);
    if (id) {
      store.get("projects", id).then((x) => {
        if (!x) return;
        setP(x);
        // Older jobs have a free-form name: keep it as the nickname unless it's just the address.
        setNickname(x.nickname ?? (x.name.trim() !== x.address.trim() ? x.name : ""));
        setCustomerSel(x.customerId ?? (x.contactName ? NEW_CUSTOMER : ""));
        if (!x.customerId) { setCustName(x.contactName); setCustPhone(x.contactPhone); }
      });
    } else {
      setP(blankProject()); setNickname(""); setCustomerSel("");
    }
  }, [open, id]);

  const set = <K extends keyof Project>(k: K, v: Project[K]) => setP((x) => ({ ...x, [k]: v }));
  const salesmen = [...new Set([...settings.salesmen, ...(p.salesman ? [p.salesman] : [])])];

  const pickSalesman = (v: string) => {
    if (v === ADD_SALESMAN) { setAddingSalesman(true); return; }
    set("salesman", v || undefined);
  };
  const saveSalesman = async () => {
    const name = newSalesman.trim();
    if (!name) { setAddingSalesman(false); return; }
    if (!settings.salesmen.includes(name)) await store.saveSettings({ ...settings, salesmen: [...settings.salesmen, name] });
    set("salesman", name); setAddingSalesman(false); setNewSalesman("");
  };

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const name = jobName(nickname, p.address);
      if (!p.address.trim()) throw new Error("Enter the job address");
      let next: Project = { ...p, name, nickname: nickname.trim() || undefined, address: p.address.trim() };
      if (customerSel === NEW_CUSTOMER) {
        if (custName.trim()) {
          const c = { ...blankCustomer(), name: custName.trim(), phone: custPhone.trim(), address: next.address };
          await saveCustomer(c);
          next = { ...next, customerId: c.id, contactName: c.name, contactPhone: c.phone, contactEmail: "" };
        } else if (custPhone.trim()) throw new Error("Add the customer's name");
        else next = { ...next, customerId: undefined, contactName: "", contactPhone: "" };
      } else if (customerSel) {
        const c = customers.find((x) => x.id === customerSel);
        next = { ...next, customerId: c?.id, contactName: c?.name ?? "", contactPhone: c?.phone ?? "", contactEmail: c?.email ?? "" };
      } else next = { ...next, customerId: undefined, contactName: "", contactPhone: "", contactEmail: "" };

      if (id) { await updateProject(id, next); onSaved?.(id); }
      else { const created = await createProject(next); onSaved?.(created.id); }
      onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} title={id ? "Edit job" : "New job"}
      footer={<><Button className="h-12 flex-1 rounded-2xl" onClick={onClose}>Cancel</Button><Button variant="primary" className="h-12 flex-1 rounded-2xl" onClick={submit} disabled={busy}>{id ? "Save" : "Add job"}</Button></>}>
      <form className="grid grid-cols-1 gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <FloatInput label="Job address" value={p.address} onChange={(e) => set("address", e.target.value)} autoComplete="street-address" autoFocus={!id} />
        <FloatInput label="Nickname (optional)" value={nickname} onChange={(e) => setNickname(e.target.value)} />

        <FloatSelect label="Customer" value={customerSel} onChange={(e) => setCustomerSel(e.target.value)}>
          <option value="">None</option>
          {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value={NEW_CUSTOMER}>+ New customer…</option>
        </FloatSelect>
        {customerSel === NEW_CUSTOMER && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line p-3">
            <FloatInput label="Customer name" value={custName} onChange={(e) => setCustName(e.target.value)} autoComplete="name" />
            <FloatInput label="Phone (optional)" type="tel" inputMode="tel" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} autoComplete="tel" />
          </div>
        )}

        {addingSalesman ? (
          <div className="flex gap-2">
            <FloatInput label="New salesman" value={newSalesman} onChange={(e) => setNewSalesman(e.target.value)} className="flex-1" autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveSalesman(); } }} />
            <Button className="h-14 rounded-2xl" onClick={saveSalesman}>Add</Button>
          </div>
        ) : (
          <FloatSelect label="Salesman" value={p.salesman ?? ""} onChange={(e) => pickSalesman(e.target.value)}>
            <option value="">None</option>
            {salesmen.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value={ADD_SALESMAN}>+ Add salesman…</option>
          </FloatSelect>
        )}

        <FloatTextarea label="Notes (optional)" value={p.notes} onChange={(e) => set("notes", e.target.value)} />

        {id && (
          <div className="mt-1">
            <button type="button" onClick={() => setMore(!more)} className="text-sm font-semibold text-muted hover:text-ink">{more ? "Hide details" : "More details"}</button>
            {more && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FloatSelect label="Status" value={p.status} onChange={(e) => set("status", e.target.value)}>
                  {settings.statuses.map((s) => <option key={s.name}>{s.name}</option>)}
                </FloatSelect>
                <FloatSelect label="Priority" value={p.priority} onChange={(e) => set("priority", e.target.value as Project["priority"])}>
                  {PRIORITIES.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}
                </FloatSelect>
                <FloatSelect label="Progress tracking" value={p.progressMode} onChange={(e) => set("progressMode", e.target.value as Project["progressMode"])}>
                  <option value="manual">Manual %</option><option value="phases">From phases</option><option value="tasks">From tasks</option>
                </FloatSelect>
                <FloatInput label="Next action" value={p.nextAction} onChange={(e) => set("nextAction", e.target.value)} />
                <FloatInput label="Next action date" type="date" value={p.nextActionDate ?? ""} onChange={(e) => set("nextActionDate", e.target.value || undefined)} />
                <FloatInput label="Start date" type="date" value={p.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || undefined)} />
                <FloatInput label="Estimated completion" type="date" value={p.estCompletion ?? ""} onChange={(e) => set("estCompletion", e.target.value || undefined)} />
                <FloatInput label="Actual completion" type="date" value={p.actualCompletion ?? ""} onChange={(e) => set("actualCompletion", e.target.value || undefined)} />
                <FloatTextarea label="Description" value={p.description} onChange={(e) => set("description", e.target.value)} className="sm:col-span-2" />
                <FloatTextarea label="Scope of work" value={p.scope} onChange={(e) => set("scope", e.target.value)} className="sm:col-span-2" />
              </div>
            )}
          </div>
        )}
        <ErrorText>{err}</ErrorText>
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
      const added = await addPhotos(pid!, files, { category, description, logId: initial?.logId, taskId: initial?.taskId });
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
        <ErrorText>{err}</ErrorText>
      </div>
    </Sheet>
  );
}
