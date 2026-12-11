import { toLocalInput } from "./dates";
import { isDueToday, isOverdue, missingUpdates } from "./derive";
import type { DailyLog, Project, ScheduleEvent, Settings, Task } from "./types";
import { EVENT_TYPES } from "./types";

export interface Reminder { key: string; title: string; body: string; href: string }

const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const MORNING = "07:00";

/** Reminders that are due at `now` (Pacific wall time) and haven't fired yet. Pure — easy to test. */
export function dueReminders(
  now: Date,
  d: { events: ScheduleEvent[]; tasks: Task[]; projects: Project[]; logs: DailyLog[] },
  s: Settings,
  fired: Set<string>,
): Reminder[] {
  const local = toLocalInput(now.toISOString()); // YYYY-MM-DDTHH:MM in PT
  const day = local.slice(0, 10);
  const nowMin = minutes(local.slice(11));
  const out: Reminder[] = [];
  const pName = (id?: string) => d.projects.find((p) => p.id === id)?.name;

  for (const e of d.events) {
    if (!e.remind || e.done || e.date !== day) continue;
    const at = e.time ? minutes(e.time) - s.eventLeadMinutes : minutes(MORNING);
    const start = e.time ? minutes(e.time) : 24 * 60;
    if (nowMin < at || nowMin >= start) continue;
    const key = `event:${e.id}:${e.date}T${e.time ?? ""}`;
    if (fired.has(key)) continue;
    const type = EVENT_TYPES.find((t) => t.key === e.type)?.label ?? "Event";
    out.push({ key, title: `${e.time ? `${e.time} · ` : "Today · "}${e.title}`, body: [type, pName(e.projectId), e.location].filter(Boolean).join(" · "), href: "/schedule" });
  }

  if (s.remindTasksDue && nowMin >= minutes(MORNING)) {
    const key = `tasks:${day}`;
    const due = d.tasks.filter((t) => isDueToday(t, day)).length;
    const late = d.tasks.filter((t) => isOverdue(t, day)).length;
    if ((due || late) && !fired.has(key)) {
      out.push({ key, title: "Today's tasks", body: [due && `${due} due today`, late && `${late} overdue`].filter(Boolean).join(" · "), href: "/my-stuff" });
    }
  }

  if (s.remindMissingUpdates && nowMin >= minutes(s.missingUpdateTime)) {
    const key = `missing:${day}`;
    const missing = missingUpdates(d.projects, d.logs, s, day);
    if (missing.length && !fired.has(key)) {
      out.push({ key, title: `${missing.length} job${missing.length > 1 ? "s" : ""} missing today's update`, body: missing.slice(0, 3).map((p) => p.name).join(", "), href: "/logs" });
    }
  }
  return out;
}
