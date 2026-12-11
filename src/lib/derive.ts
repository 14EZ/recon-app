import { dayKey, today } from "./dates";
import type { Customer, DailyLog, Phase, Project, ScheduleEvent, Settings, Task } from "./types";

export function statusDef(settings: Settings, name: string) {
  return settings.statuses.find((s) => s.name === name) ?? { name, color: "#8a8478", active: false };
}

export function isActive(p: Project, settings: Settings) {
  return !p.archived && statusDef(settings, p.status).active;
}

export function isCompleted(p: Project) {
  return p.status === "Completed" || !!p.actualCompletion;
}

/** Active jobs with no published daily update dated today (Pacific). */
export function missingUpdates(projects: Project[], logs: DailyLog[], settings: Settings, day = today()) {
  const updated = new Set(
    logs.filter((l) => !l.draft && dayOf(l.at) === day).map((l) => l.projectId),
  );
  return projects.filter((p) => isActive(p, settings) && !updated.has(p.id));
}

const dayOf = (iso: string) => dayKey(iso);

export const isOpenTask = (t: Task) => t.status !== "done";
export const isOverdue = (t: Task, day = today()) => isOpenTask(t) && !!t.dueDate && t.dueDate < day;
export const isDueToday = (t: Task, day = today()) =>
  isOpenTask(t) && (t.dueDate === day || (t.startDate === day && !t.dueDate));

export function phaseProgress(phases: Phase[]) {
  const total = phases.reduce((s, p) => s + (p.weight || 1), 0);
  if (!total) return 0;
  const done = phases.reduce((s, p) => {
    const pct = p.status === "done" ? 100 : p.progress;
    return s + (p.weight || 1) * pct;
  }, 0);
  return Math.round(done / total);
}

export function taskProgress(tasks: Task[]) {
  if (!tasks.length) return 0;
  return Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100);
}

export function needsAttention(p: Project, tasks: Task[], settings: Settings, day = today()) {
  const reasons: string[] = [];
  if (p.archived || isCompleted(p)) return reasons;
  if (p.priority === "urgent") reasons.push("Urgent priority");
  if (p.status === "On Hold") reasons.push("On hold");
  const blocked = tasks.filter((t) => t.projectId === p.id && t.status === "blocked").length;
  if (blocked) reasons.push(`${blocked} blocked task${blocked > 1 ? "s" : ""}`);
  const overdue = tasks.filter((t) => t.projectId === p.id && isOverdue(t, day)).length;
  if (overdue) reasons.push(`${overdue} overdue task${overdue > 1 ? "s" : ""}`);
  if (p.estCompletion && p.estCompletion < day && isActive(p, settings)) reasons.push("Past est. completion");
  return reasons;
}

const norm = (s: string) => s.toLowerCase();
export function matches(q: string, ...fields: (string | undefined)[]) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hay = norm(fields.filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}

export function projectMatches(q: string, p: Project, customers: Customer[]) {
  const c = customers.find((x) => x.id === p.customerId);
  return matches(q, p.name, p.nickname, p.address, p.salesman, p.contactName, p.description, p.scope, p.notes, p.status, c?.name, c?.phone, c?.email);
}

export function logText(l: DailyLog) {
  return [l.workCompleted, l.workInProgress, l.workers, l.materials, l.problems, l.delays, l.inspections,
    l.customerRequests, l.additionalWork, l.tomorrowPlan, l.notes].filter(Boolean).join(" · ");
}

/* ---------------- Schedule ---------------- */

const toMin = (t?: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);
/** [start, end) in minutes since the event's date midnight. All-day events span the whole day. */
export function eventSpan(e: ScheduleEvent): [number, number] {
  if (!e.time) return [0, 24 * 60];
  const s = toMin(e.time);
  return [s, s + Math.max(e.durationMin, 1)];
}

/** Map of event id → ids of other events overlapping it (same date, overlapping time). */
export function findOverlaps(events: ScheduleEvent[]) {
  const out = new Map<string, string[]>();
  const byDay = new Map<string, ScheduleEvent[]>();
  for (const e of events) if (!e.done) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  for (const list of byDay.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a0, a1] = eventSpan(list[i]);
        const [b0, b1] = eventSpan(list[j]);
        // All-day items (milestones, reminders) don't block timed work.
        if (!list[i].time || !list[j].time) continue;
        if (a0 < b1 && b0 < a1) {
          out.set(list[i].id, [...(out.get(list[i].id) ?? []), list[j].id]);
          out.set(list[j].id, [...(out.get(list[j].id) ?? []), list[i].id]);
        }
      }
    }
  }
  return out;
}

export const sortEvents = (a: ScheduleEvent, b: ScheduleEvent) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");

/* ---------------- Map ---------------- */

export function distanceMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
