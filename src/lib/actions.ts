/**
 * Domain operations. Built only on the DataStore interface, so they work
 * unchanged when the store is swapped for Supabase.
 */
import { store, uid } from "./data";
import { addDays, today } from "./dates";
import { phaseProgress, taskProgress } from "./derive";
import { makeThumbnail } from "./images";
import { exifCaptureTime } from "./exif";
import { fromLocalInput } from "./dates";
import type {
  Activity, Contact, Customer, DailyLog, DocFile, ID, Phase, Photo, Project, ScheduleEvent, Task,
} from "./types";
import { EVENT_TYPES } from "./types";

const now = () => new Date().toISOString();

export async function logActivity(a: Omit<Activity, "id" | "at">) {
  await store.put("activity", { id: uid(), at: now(), ...a });
}

/* ---------------- Projects ---------------- */

export function blankProject(): Project {
  const t = now();
  return {
    id: uid(), name: "", contactName: "", contactPhone: "", contactEmail: "", address: "",
    description: "", scope: "", progress: 0, progressMode: "manual", priority: "normal",
    status: "Estimating", notes: "", nextAction: "", starred: false, archived: false,
    createdAt: t, updatedAt: t,
  };
}

export function blankPhase(projectId: ID, name: string, order: number): Phase {
  return {
    id: uid(), projectId, name, order, status: "not_started", progress: 0, weight: 1,
    contractor: "", notes: "", dependsOn: [],
  };
}

export async function createProject(p: Project, templatePhases: string[] = []) {
  if (!p.name.trim()) throw new Error("Project name is required");
  const t = now();
  const project = { ...p, createdAt: t, updatedAt: t };
  await store.put("projects", project);
  for (const [i, name] of templatePhases.entries()) {
    await store.put("phases", { ...blankPhase(project.id, name, i), sample: p.sample });
  }
  await logActivity({ kind: "project", action: "created", projectId: project.id, refId: project.id, text: `Created project ${project.name}`, sample: p.sample });
  return project;
}

export async function updateProject(id: ID, patch: Partial<Project>, quiet = false) {
  const prev = await store.get("projects", id);
  if (!prev) throw new Error("Project not found");
  const next: Project = { ...prev, ...patch, updatedAt: now() };
  if (patch.address !== undefined && patch.address.trim() !== prev.address.trim()) next.pinManual = false; // re-place pin from the new address
  if (patch.name !== undefined && !next.name.trim()) throw new Error("Project name is required");
  next.progress = Math.max(0, Math.min(100, Math.round(next.progress || 0)));
  await store.put("projects", next);
  if (quiet) return next;
  if (patch.status && patch.status !== prev.status) {
    await logActivity({ kind: "project", action: "status", projectId: id, refId: id, text: `Status: ${prev.status} → ${next.status}` });
  }
  if (patch.progress !== undefined && next.progress !== prev.progress) {
    await logActivity({ kind: "project", action: "progress", projectId: id, refId: id, text: `Progress: ${prev.progress}% → ${next.progress}%` });
  }
  const other = Object.keys(patch).filter((k) => !["status", "progress", "starred", "updatedAt", "lastUpdateAt", "coverPhotoId"].includes(k));
  if (other.length) await logActivity({ kind: "project", action: "updated", projectId: id, refId: id, text: `Edited project details` });
  return next;
}

export async function duplicateProject(id: ID) {
  const src = await store.get("projects", id);
  if (!src) return;
  const copy: Project = {
    ...src, id: uid(), name: `${src.name} (copy)`, progress: 0, starred: false, archived: false,
    lastUpdateAt: undefined, actualCompletion: undefined, coverPhotoId: undefined, sample: undefined,
  };
  const phases = (await store.list("phases")).filter((p) => p.projectId === id).sort((a, b) => a.order - b.order);
  const created = await createProject(copy);
  for (const ph of phases) {
    await store.put("phases", { ...ph, id: uid(), projectId: created.id, status: "not_started", progress: 0, dependsOn: [], sample: undefined });
  }
  return created;
}

export async function deleteProject(id: ID) {
  for (const d of (await store.list("documents")).filter((d) => d.projectId === id)) await deleteDocument(d.id, true);
  for (const t of ["phases", "logs", "tasks", "events"] as const) {
    for (const r of (await store.list(t)).filter((r) => r.projectId === id)) await store.remove(t, r.id);
  }
  for (const ph of (await store.list("photos")).filter((p) => p.projectId === id)) await deletePhoto(ph.id, true);
  await store.remove("projects", id);
  for (const a of (await store.list("activity")).filter((a) => a.projectId === id)) await store.remove("activity", a.id);
}

/** Recompute progress for projects that derive it from tasks or phases. */
export async function recalcProgress(projectId?: ID) {
  if (!projectId) return;
  const p = await store.get("projects", projectId);
  if (!p || p.progressMode === "manual") return;
  const value = p.progressMode === "tasks"
    ? taskProgress((await store.list("tasks")).filter((t) => t.projectId === projectId))
    : phaseProgress((await store.list("phases")).filter((x) => x.projectId === projectId));
  if (value !== p.progress) await updateProject(projectId, { progress: value });
}

/* ---------------- Phases ---------------- */

export async function savePhase(ph: Phase) {
  if (!ph.name.trim()) throw new Error("Phase name is required");
  const prev = await store.get("phases", ph.id);
  await store.put("phases", ph);
  if (!prev) await logActivity({ kind: "phase", action: "created", projectId: ph.projectId, refId: ph.id, text: `Added phase ${ph.name}` });
  else if (prev.status !== ph.status) await logActivity({ kind: "phase", action: "status", projectId: ph.projectId, refId: ph.id, text: `${ph.name}: ${ph.status.replace("_", " ")}` });
  await recalcProgress(ph.projectId);
}

export async function deletePhase(id: ID) {
  const ph = await store.get("phases", id);
  if (!ph) return;
  await store.remove("phases", id);
  for (const t of (await store.list("tasks")).filter((t) => t.phaseId === id)) await store.put("tasks", { ...t, phaseId: undefined });
  await logActivity({ kind: "phase", action: "deleted", projectId: ph.projectId, text: `Removed phase ${ph.name}` });
  await recalcProgress(ph.projectId);
}

export async function movePhase(id: ID, dir: -1 | 1) {
  const ph = await store.get("phases", id);
  if (!ph) return;
  const list = (await store.list("phases")).filter((p) => p.projectId === ph.projectId).sort((a, b) => a.order - b.order);
  const i = list.findIndex((p) => p.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  for (const [k, p] of list.entries()) if (p.order !== k) await store.put("phases", { ...p, order: k });
}

/* ---------------- Daily logs ---------------- */

export function blankLog(projectId: ID): DailyLog {
  const t = now();
  return {
    id: uid(), projectId, at: t, workCompleted: "", workInProgress: "", workers: "", materials: "",
    problems: "", delays: "", inspections: "", customerRequests: "", additionalWork: "",
    tomorrowPlan: "", notes: "", photoIds: [], draft: true, quick: false, createdAt: t, updatedAt: t,
  };
}

/** Save a log. Publishing (draft=false) stamps the project's last update. */
export async function saveLog(log: DailyLog, opts: { silent?: boolean } = {}) {
  if (!log.projectId) throw new Error("Choose a project");
  const prev = await store.get("logs", log.id);
  const next = { ...log, updatedAt: now() };
  await store.put("logs", next);
  if (!next.draft) {
    const p = await store.get("projects", next.projectId);
    if (p && (!p.lastUpdateAt || p.lastUpdateAt < next.at)) await updateProject(p.id, { lastUpdateAt: next.at }, true);
    if (!opts.silent) {
      const first = !prev || prev.draft;
      const summary = (next.workCompleted || next.notes || next.workInProgress || "Daily update").slice(0, 140);
      await logActivity({
        kind: "log", action: first ? "created" : "updated", projectId: next.projectId, refId: next.id,
        text: first ? summary : `Edited daily log: ${summary}`, sample: log.sample,
      });
    }
  }
  return next;
}

export async function deleteLog(id: ID) {
  const l = await store.get("logs", id);
  if (!l) return;
  await store.remove("logs", id);
  for (const ph of (await store.list("photos")).filter((p) => p.logId === id)) await store.put("photos", { ...ph, logId: undefined });
  if (!l.draft) await logActivity({ kind: "log", action: "deleted", projectId: l.projectId, text: "Deleted a daily log" });
}

export async function quickUpdate(input: {
  projectId: ID; note: string; files: File[]; status?: string; progress?: number;
}) {
  if (!input.projectId) throw new Error("Choose a project");
  if (!input.note.trim() && !input.files.length && input.status === undefined && input.progress === undefined) {
    throw new Error("Add a note, a photo, or a status/progress change");
  }
  const log: DailyLog = { ...blankLog(input.projectId), notes: input.note.trim(), draft: false, quick: true };
  const photos = input.files.length ? await addPhotos(input.projectId, input.files, { category: "During", logId: log.id }) : [];
  log.photoIds = photos.map((p) => p.id);
  if (!log.notes && photos.length) log.notes = `Added ${photos.length} photo${photos.length > 1 ? "s" : ""}`;
  if (!log.notes) log.notes = "Status update";
  const patch: Partial<Project> = {};
  if (input.status !== undefined) patch.status = input.status;
  if (input.progress !== undefined) patch.progress = input.progress;
  if (Object.keys(patch).length) await updateProject(input.projectId, patch);
  await saveLog(log);
  return log;
}

/* ---------------- Tasks ---------------- */

export function blankTask(projectId?: ID): Task {
  const t = now();
  return {
    id: uid(), title: "", description: "", projectId, contractor: "", priority: "normal",
    status: "todo", checklist: [], notes: "", recurrence: "none", dependsOn: [], photoIds: [],
    createdAt: t, updatedAt: t,
  };
}

const nextDate = (d: string | undefined, r: Task["recurrence"]) => {
  if (!d) return undefined;
  if (r === "daily") return addDays(d, 1);
  if (r === "weekly") return addDays(d, 7);
  if (r === "monthly") {
    const [y, m, day] = d.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m, Math.min(day, 28)));
    return dt.toISOString().slice(0, 10);
  }
  return d;
};

export async function saveTask(task: Task) {
  if (!task.title.trim()) throw new Error("Task title is required");
  const prev = await store.get("tasks", task.id);
  const next: Task = { ...task, updatedAt: now() };
  if (next.status === "done" && !next.completedAt) next.completedAt = now();
  if (next.status !== "done") next.completedAt = undefined;
  await store.put("tasks", next);

  if (!prev) {
    await logActivity({ kind: "task", action: "created", projectId: next.projectId, refId: next.id, text: `New task: ${next.title}`, sample: task.sample });
  } else if (prev.status !== next.status) {
    await logActivity({ kind: "task", action: "status", projectId: next.projectId, refId: next.id, text: `${next.title}: ${next.status === "done" ? "completed" : next.status.replace("_", " ")}` });
  }
  // Recurring: completing spawns the next occurrence.
  if (prev && prev.status !== "done" && next.status === "done" && next.recurrence !== "none") {
    const base = next.dueDate ?? today();
    await saveTask({
      ...next, id: uid(), status: "todo", completedAt: undefined,
      checklist: next.checklist.map((c) => ({ ...c, done: false })),
      startDate: nextDate(next.startDate, next.recurrence), dueDate: nextDate(base, next.recurrence),
      createdAt: now(), photoIds: [],
    });
  }
  await recalcProgress(next.projectId);
  if (prev?.projectId && prev.projectId !== next.projectId) await recalcProgress(prev.projectId);
  return next;
}

export async function deleteTask(id: ID) {
  const t = await store.get("tasks", id);
  if (!t) return;
  await store.remove("tasks", id);
  await logActivity({ kind: "task", action: "deleted", projectId: t.projectId, text: `Deleted task ${t.title}` });
  await recalcProgress(t.projectId);
}

/* ---------------- Photos ---------------- */

export async function addPhotos(
  projectId: ID, files: File[],
  meta: { category?: string; description?: string; logId?: ID; taskId?: ID; phaseId?: ID; sample?: boolean } = {},
) {
  if (!projectId) throw new Error("Choose a project");
  const out: Photo[] = [];
  for (const f of files) {
    const fileId = await store.putFile(f);
    const thumb = await makeThumbnail(f);
    const thumbId = thumb === f ? fileId : await store.putFile(thumb);
    const exif = await exifCaptureTime(f);
    const photo: Photo = {
      id: uid(), projectId, fileId, thumbId, fileName: f.name || "photo.jpg", mime: f.type,
      description: meta.description ?? "", category: meta.category ?? "During",
      takenAt: exif ? fromLocalInput(exif) : f.lastModified ? new Date(f.lastModified).toISOString() : undefined,
      uploadedAt: now(), favorite: false, logId: meta.logId, taskId: meta.taskId, phaseId: meta.phaseId,
      sample: meta.sample,
    };
    await store.put("photos", photo);
    out.push(photo);
  }
  if (out.length) {
    const p = await store.get("projects", projectId);
    if (p && !p.coverPhotoId) await updateProject(projectId, { coverPhotoId: out[0].id }, true);
    await logActivity({ kind: "photo", action: "created", projectId, refId: out[0].id, text: `Added ${out.length} photo${out.length > 1 ? "s" : ""}`, sample: meta.sample });
  }
  return out;
}

export async function updatePhoto(id: ID, patch: Partial<Photo>) {
  const p = await store.get("photos", id);
  if (p) await store.put("photos", { ...p, ...patch });
}

export async function deletePhoto(id: ID, quiet = false) {
  const p = await store.get("photos", id);
  if (!p) return;
  await store.remove("photos", id);
  await store.removeFile(p.fileId);
  if (p.thumbId !== p.fileId) await store.removeFile(p.thumbId);
  for (const l of (await store.list("logs")).filter((l) => l.photoIds.includes(id))) {
    await store.put("logs", { ...l, photoIds: l.photoIds.filter((x) => x !== id) });
  }
  const proj = await store.get("projects", p.projectId);
  if (proj?.coverPhotoId === id) await updateProject(proj.id, { coverPhotoId: undefined }, true);
  if (!quiet) await logActivity({ kind: "photo", action: "deleted", projectId: p.projectId, text: "Deleted a photo" });
}

/* ---------------- Customers ---------------- */

export function blankCustomer(): Customer {
  const t = now();
  return { id: uid(), name: "", phone: "", email: "", address: "", commNotes: "", notes: "", createdAt: t, updatedAt: t };
}

export async function saveCustomer(c: Customer) {
  if (!c.name.trim()) throw new Error("Customer name is required");
  const prev = await store.get("customers", c.id);
  await store.put("customers", { ...c, updatedAt: now() });
  if (!prev) await logActivity({ kind: "customer", action: "created", refId: c.id, text: `Added customer ${c.name}`, sample: c.sample });
  return c;
}

export async function deleteCustomer(id: ID) {
  await store.remove("customers", id);
  for (const p of (await store.list("projects")).filter((p) => p.customerId === id)) {
    await store.put("projects", { ...p, customerId: undefined });
  }
}

/* ---------------- Sample data ---------------- */

export async function removeSampleData() {
  for (const p of (await store.list("projects")).filter((p) => p.sample)) await deleteProject(p.id);
  for (const d of (await store.list("documents")).filter((d) => d.sample)) await deleteDocument(d.id, true);
  for (const t of ["customers", "tasks", "logs", "phases", "activity", "events", "contacts"] as const) {
    for (const r of (await store.list(t)).filter((r) => r.sample)) await store.remove(t, r.id);
  }
}

/* ---------------- Schedule ---------------- */

export function blankEvent(init: Partial<ScheduleEvent> = {}): ScheduleEvent {
  const t = now();
  return {
    id: uid(), title: "", type: "work", date: today(), time: "08:00", durationMin: 60, location: "",
    contractor: "", notes: "", done: false, remind: true, createdAt: t, updatedAt: t, ...init,
  };
}

export async function saveEvent(e: ScheduleEvent) {
  if (!e.title.trim()) throw new Error("Event title is required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) throw new Error("Choose a date");
  if (e.durationMin < 0) throw new Error("Duration can't be negative");
  const prev = await store.get("events", e.id);
  await store.put("events", { ...e, updatedAt: now() });
  const label = EVENT_TYPES.find((x) => x.key === e.type)?.label ?? "Event";
  if (!prev) {
    await logActivity({ kind: "event", action: "created", projectId: e.projectId, refId: e.id, text: `Scheduled ${label.toLowerCase()}: ${e.title} (${e.date}${e.time ? " " + e.time : ""})`, sample: e.sample });
  } else if (prev.date !== e.date || prev.time !== e.time) {
    await logActivity({ kind: "event", action: "rescheduled", projectId: e.projectId, refId: e.id, text: `Rescheduled ${e.title}: ${prev.date}${prev.time ? " " + prev.time : ""} → ${e.date}${e.time ? " " + e.time : ""}` });
  }
  return e;
}

export async function deleteEvent(id: ID) {
  const e = await store.get("events", id);
  if (!e) return;
  await store.remove("events", id);
  await logActivity({ kind: "event", action: "deleted", projectId: e.projectId, text: `Removed event ${e.title}` });
}

/* ---------------- Contacts ---------------- */

export function blankContact(): Contact {
  const t = now();
  return { id: uid(), name: "", company: "", trade: "", phone: "", email: "", notes: "", createdAt: t, updatedAt: t };
}

export async function saveContact(c: Contact) {
  if (!c.name.trim() && !c.company.trim()) throw new Error("Enter a name or company");
  const prev = await store.get("contacts", c.id);
  await store.put("contacts", { ...c, updatedAt: now() });
  if (!prev) await logActivity({ kind: "contact", action: "created", refId: c.id, text: `Added contact ${c.name || c.company}`, sample: c.sample });
  return c;
}

export async function deleteContact(id: ID) {
  await store.remove("contacts", id);
  for (const e of (await store.list("events")).filter((e) => e.contactId === id)) await store.put("events", { ...e, contactId: undefined });
  for (const p of (await store.list("projects")).filter((p) => p.contactIds?.includes(id))) {
    await store.put("projects", { ...p, contactIds: p.contactIds!.filter((x) => x !== id) });
  }
}

/* ---------------- Documents ---------------- */

export async function addDocuments(files: File[], meta: Partial<DocFile> & { category: string }) {
  const out: DocFile[] = [];
  for (const f of files) {
    const fileId = await store.putFile(f);
    const d: DocFile = {
      id: uid(), fileId, name: f.name || "document", mime: f.type || "application/octet-stream", size: f.size,
      notes: "", uploadedAt: now(), ...meta,
    };
    await store.put("documents", d);
    out.push(d);
  }
  if (out.length) await logActivity({ kind: "document", action: "created", projectId: meta.projectId, refId: out[0].id, text: `Added ${out.length === 1 ? `document ${out[0].name}` : `${out.length} documents`}`, sample: meta.sample });
  return out;
}

export async function updateDocument(id: ID, patch: Partial<DocFile>) {
  const d = await store.get("documents", id);
  if (d) await store.put("documents", { ...d, ...patch });
}

export async function deleteDocument(id: ID, quiet = false) {
  const d = await store.get("documents", id);
  if (!d) return;
  await store.remove("documents", id);
  await store.removeFile(d.fileId);
  if (!quiet) await logActivity({ kind: "document", action: "deleted", projectId: d.projectId, text: `Deleted document ${d.name}` });
}
