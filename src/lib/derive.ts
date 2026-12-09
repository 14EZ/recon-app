import { dayKey, today } from "./dates";
import type { Customer, DailyLog, Phase, Project, Settings, Task } from "./types";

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
  return matches(q, p.name, p.address, p.contactName, p.description, p.scope, p.notes, p.status, c?.name, c?.phone, c?.email);
}

export function logText(l: DailyLog) {
  return [l.workCompleted, l.workInProgress, l.workers, l.materials, l.problems, l.delays, l.inspections,
    l.customerRequests, l.additionalWork, l.tomorrowPlan, l.notes].filter(Boolean).join(" · ");
}
