"use client";
import { FilePlus2, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  addDocuments, blankContact, blankEvent, deleteContact, deleteEvent, saveContact, saveEvent,
} from "@/lib/actions";
import { store } from "@/lib/data";
import { findOverlaps } from "@/lib/derive";
import { useSettings, useRows, useTable } from "@/lib/hooks";
import type { Contact, DocFile, ID, ScheduleEvent } from "@/lib/types";
import { EVENT_TYPES } from "@/lib/types";
import { ProjectPicker } from "./forms";
import { Button, ErrorText, Field, Input, Select, Sheet, Textarea } from "./ui";
import { useUI } from "./ui-context";

export function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/* ---------------- Event ---------------- */

export function EventFormSheet({ initial, open, onClose }: { initial?: Partial<ScheduleEvent> & { id?: ID }; open: boolean; onClose: () => void }) {
  const projects = useTable("projects") ?? [];
  const phases = useTable("phases") ?? [];
  const contacts = useTable("contacts") ?? [];
  const events = useRows("events");
  const [e, setE] = useState<ScheduleEvent>(blankEvent());
  const [isNew, setIsNew] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    (async () => {
      const existing = initial?.id ? await store.get("events", initial.id) : undefined;
      setIsNew(!existing);
      setE(existing ?? blankEvent({ ...initial, id: initial?.id ?? blankEvent().id }));
    })();
  }, [open, initial]);

  const set = <K extends keyof ScheduleEvent>(k: K, v: ScheduleEvent[K]) => setE((x) => ({ ...x, [k]: v }));
  const conflicts = useMemo(() => {
    const others = events.filter((x) => x.id !== e.id);
    const ids = findOverlaps([...others, e]).get(e.id) ?? [];
    return others.filter((x) => ids.includes(x.id));
  }, [events, e]);
  const projPhases = phases.filter((p) => p.projectId === e.projectId).sort((a, b) => a.order - b.order);

  const pickProject = (pid?: ID) => {
    const p = projects.find((x) => x.id === pid);
    setE((x) => ({ ...x, projectId: pid, phaseId: undefined, location: x.location || p?.address || "" }));
  };
  const submit = async () => { try { await saveEvent(e); onClose(); } catch (er) { setErr((er as Error).message); } };
  const remove = async () => { if (confirm(`Delete "${e.title}"?`)) { await deleteEvent(e.id); onClose(); } };

  return (
    <Sheet open={open} onClose={onClose} title={isNew ? "Schedule event" : "Edit event"} wide
      footer={<>
        {!isNew && <Button variant="danger" onClick={remove} aria-label="Delete event"><Trash2 size={18} /></Button>}
        <Button className="flex-1" onClick={onClose}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={submit}>{isNew ? "Schedule" : "Save"}</Button>
      </>}>
      <form className="grid grid-cols-1 gap-4 md:grid-cols-2" onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
        <Field label="Title *" className="md:col-span-2"><Input value={e.title} onChange={(ev) => set("title", ev.target.value)} placeholder="e.g. Rough-in plumbing inspection" autoFocus={isNew} /></Field>
        <Field label="Type">
          <Select value={e.type} onChange={(ev) => set("type", ev.target.value as ScheduleEvent["type"])}>
            {EVENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </Select>
        </Field>
        <Field label="Project"><ProjectPicker allowNone value={e.projectId} onChange={pickProject} /></Field>
        <Field label="Date"><Input type="date" value={e.date} onChange={(ev) => set("date", ev.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Time (PT)"><Input type="time" value={e.time ?? ""} onChange={(ev) => set("time", ev.target.value || undefined)} /></Field>
          <Field label="Duration (min)"><Input type="number" min={0} step={15} value={e.durationMin} onChange={(ev) => set("durationMin", Number(ev.target.value) || 0)} /></Field>
        </div>
        {conflicts.length > 0 && (
          <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm font-semibold text-warn md:col-span-2">
            Overlaps with: {conflicts.map((c) => `${c.title} (${c.time})`).join(", ")}
          </p>
        )}
        <Field label="Location" className="md:col-span-2"><Input value={e.location} onChange={(ev) => set("location", ev.target.value)} placeholder="Defaults to the job address" /></Field>
        <Field label="Contact">
          <Select value={e.contactId ?? ""} onChange={(ev) => {
            const c = contacts.find((x) => x.id === ev.target.value);
            setE((x) => ({ ...x, contactId: c?.id, contractor: c ? (c.company || c.name) : x.contractor }));
          }}>
            <option value="">No contact</option>
            {[...contacts].sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name)).map((c) => <option key={c.id} value={c.id}>{[c.company, c.name].filter(Boolean).join(" – ")}</option>)}
          </Select>
        </Field>
        <Field label="Contractor (optional)"><Input value={e.contractor} onChange={(ev) => set("contractor", ev.target.value)} /></Field>
        {projPhases.length > 0 && (
          <Field label="Phase">
            <Select value={e.phaseId ?? ""} onChange={(ev) => set("phaseId", ev.target.value || undefined)}>
              <option value="">No phase</option>
              {projPhases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
        )}
        <label className="flex items-center gap-2 self-end pb-3 text-[15px] font-semibold">
          <input type="checkbox" checked={e.remind} onChange={(ev) => set("remind", ev.target.checked)} className="h-5 w-5 accent-[#3f7d5c]" /> Remind me
        </label>
        {!isNew && (
          <label className="flex items-center gap-2 self-end pb-3 text-[15px] font-semibold">
            <input type="checkbox" checked={e.done} onChange={(ev) => set("done", ev.target.checked)} className="h-5 w-5 accent-[#3f7d5c]" /> Done
          </label>
        )}
        <Field label="Notes" className="md:col-span-2"><Textarea value={e.notes} onChange={(ev) => set("notes", ev.target.value)} /></Field>
        <div className="md:col-span-2"><ErrorText>{err}</ErrorText></div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/* ---------------- Contact ---------------- */

export function ContactFormSheet({ id, open, onClose, onSaved }: { id?: ID; open: boolean; onClose: () => void; onSaved?: (id: ID) => void }) {
  const settings = useSettings();
  const [c, setC] = useState<Contact>(blankContact());
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setErr("");
    if (id) store.get("contacts", id).then((x) => x && setC(x)); else setC(blankContact());
  }, [open, id]);
  const set = <K extends keyof Contact>(k: K, v: Contact[K]) => setC((x) => ({ ...x, [k]: v }));
  const submit = async () => { try { await saveContact(c); onSaved?.(c.id); onClose(); } catch (e) { setErr((e as Error).message); } };
  const remove = async () => { if (confirm(`Delete ${c.name || c.company}?`)) { await deleteContact(c.id); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} title={id ? "Edit contact" : "New contact"}
      footer={<>
        {id && <Button variant="danger" onClick={remove} aria-label="Delete contact"><Trash2 size={18} /></Button>}
        <Button className="flex-1" onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={submit}>Save</Button>
      </>}>
      <form className="grid grid-cols-1 gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Name"><Input value={c.name} onChange={(e) => set("name", e.target.value)} autoFocus /></Field>
        <Field label="Company"><Input value={c.company} onChange={(e) => set("company", e.target.value)} /></Field>
        <Field label="Trade">
          <Input list="trades" value={c.trade} onChange={(e) => set("trade", e.target.value)} placeholder="Plumbing, Supplier…" />
          <datalist id="trades">{settings.contactTrades.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field label="Phone"><Input type="tel" value={c.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Email"><Input type="email" value={c.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Notes"><Textarea value={c.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/* ---------------- Documents ---------------- */

export function DocUploadSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Partial<DocFile> & { files?: File[] } }) {
  const settings = useSettings();
  const ui = useUI();
  const customers = useTable("customers") ?? [];
  const phases = useTable("phases") ?? [];
  const tasks = useTable("tasks") ?? [];
  const [files, setFiles] = useState<File[]>([]);
  const [meta, setMeta] = useState<Partial<DocFile>>({});
  const [category, setCategory] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const { files: f, ...rest } = initial ?? {};
    setFiles(f ?? []); setMeta(rest); setCategory(rest.category ?? settings.docCategories[0] ?? "Other"); setErr("");
  }, [open, initial, settings.docCategories]);

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      if (!files.length) throw new Error("Choose at least one file");
      const big = files.find((f) => f.size > 50 * 1024 * 1024);
      if (big) throw new Error(`${big.name} is over 50 MB`);
      await addDocuments(files, { ...meta, category });
      ui.toast(`${files.length} document${files.length > 1 ? "s" : ""} saved`);
      onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const projPhases = phases.filter((p) => p.projectId === meta.projectId).sort((a, b) => a.order - b.order);
  const projTasks = tasks.filter((t) => t.projectId === meta.projectId && t.status !== "done");

  return (
    <Sheet open={open} onClose={onClose} title="Add documents"
      footer={<Button variant="primary" className="flex-1" onClick={submit} disabled={busy || !files.length}>{busy ? "Saving…" : "Save"}</Button>}>
      <div className="grid grid-cols-1 gap-4">
        <div>
          <ul className="mb-2 space-y-1">
            {files.map((f, i) => (
              <li key={i} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{f.name}</span><span className="text-muted">{fmtSize(f.size)}</span>
                <button type="button" aria-label="Remove" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={16} /></button>
              </li>
            ))}
          </ul>
          <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-card font-semibold text-ink-2 hover:bg-hover">
            <FilePlus2 size={18} /> Choose files (PDF, images, spreadsheets…)
            <input type="file" multiple hidden onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])])} />
          </label>
        </div>
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {settings.docCategories.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Project"><ProjectPicker allowNone value={meta.projectId} onChange={(v) => setMeta({ ...meta, projectId: v, phaseId: undefined, taskId: undefined })} /></Field>
        {projPhases.length > 0 && (
          <Field label="Phase (optional)">
            <Select value={meta.phaseId ?? ""} onChange={(e) => setMeta({ ...meta, phaseId: e.target.value || undefined })}>
              <option value="">—</option>{projPhases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
        )}
        {projTasks.length > 0 && (
          <Field label="Task (optional)">
            <Select value={meta.taskId ?? ""} onChange={(e) => setMeta({ ...meta, taskId: e.target.value || undefined })}>
              <option value="">—</option>{projTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Customer (optional)">
          <Select value={meta.customerId ?? ""} onChange={(e) => setMeta({ ...meta, customerId: e.target.value || undefined })}>
            <option value="">—</option>{[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <ErrorText>{err}</ErrorText>
      </div>
    </Sheet>
  );
}
