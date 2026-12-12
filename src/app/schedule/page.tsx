"use client";
import { ChevronLeft, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EventChip, fmtHM, projectColor, typeColor, useDrop } from "@/components/schedule";
import { Button, Card, Chip, Empty, Loading, PageHeader, Select, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, fmtDay, today } from "@/lib/dates";
import { findOverlaps, isCompleted, sortEvents } from "@/lib/derive";
import { useTable } from "@/lib/hooks";
import type { Phase, Project, ScheduleEvent } from "@/lib/types";
import { EVENT_TYPES } from "@/lib/types";

type View = "day" | "week" | "month" | "timeline";
const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const startOfWeek = (d: string) => addDays(d, -dow(d));
const label = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

export default function SchedulePage() {
  const ui = useUI();
  const events = useTable("events");
  const projects = useTable("projects") ?? [];
  const phases = useTable("phases") ?? [];
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(today());
  const [pid, setPid] = useState("");
  const [types, setTypes] = useState<Set<string>>(new Set());

  const list = useMemo(() => (events ?? [])
    .filter((e) => (!pid || e.projectId === pid) && (!types.size || types.has(e.type))).sort(sortEvents), [events, pid, types]);
  const overlaps = useMemo(() => findOverlaps(events ?? []), [events]);
  const drop = useDrop(list);

  if (!events) return <Loading />;
  const t = today();
  const step = view === "day" ? 1 : view === "week" ? 7 : view === "timeline" ? 28 : 0;
  const shift = (n: number) => {
    if (view === "month") {
      const [y, m] = cursor.split("-").map(Number);
      setCursor(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10));
    } else setCursor(addDays(cursor, n * step));
  };
  const title = view === "day" ? label(cursor, { weekday: "long", month: "long", day: "numeric" })
    : view === "week" ? `Week of ${label(startOfWeek(cursor), { month: "short", day: "numeric" })}`
    : view === "month" ? label(cursor, { month: "long", year: "numeric" })
    : `From ${label(startOfWeek(cursor), { month: "short", day: "numeric" })}`;
  const conflictCount = [...overlaps.keys()].filter((id) => list.some((e) => e.id === id && e.date >= t)).length;
  const newAt = (date: string, time?: string) => ui.openEventForm({ date, time: time ?? "08:00", projectId: pid || undefined });

  return (
    <div>
      <PageHeader eyebrow="Work, visits, deliveries, inspections" title="Schedule"
        subtitle={conflictCount ? <span className="inline-flex items-center gap-1 font-semibold text-warn"><TriangleAlert size={15} /> {conflictCount} overlapping events coming up</span> : undefined}
        actions={<Button variant="primary" onClick={() => newAt(view === "day" ? cursor : t)}><Plus size={18} /> New event</Button>} />

      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex rounded-full bg-track p-1">
          {(["day", "week", "month", "timeline"] as View[]).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={cn("h-[38px] flex-1 rounded-full px-3.5 text-[13px] capitalize", view === v ? "bg-card font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)]" : "text-ink-2 hover:text-ink")}>{v === "timeline" ? "Timeline" : v}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => shift(-1)} aria-label="Previous"><ChevronLeft size={16} /></Button>
          <p className="min-w-44 text-center font-bold">{title}</p>
          <Button size="sm" onClick={() => shift(1)} aria-label="Next"><ChevronRight size={16} /></Button>
          <Button size="sm" variant="ghost" onClick={() => setCursor(t)}>Today</Button>
        </div>
        <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! lg:ml-auto lg:w-64" aria-label="Project">
          <option value="">All projects</option>
          {projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
      {view !== "timeline" && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {EVENT_TYPES.map((x) => (
            <Chip key={x.key} active={types.has(x.key)} onClick={() => setTypes((s) => { const n = new Set(s); if (n.has(x.key)) n.delete(x.key); else n.add(x.key); return n; })}>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: x.color }} />{x.label}
            </Chip>
          ))}
        </div>
      )}

      {view === "day" && <DayView day={cursor} events={list} projects={projects} overlaps={overlaps} drop={drop} onNew={newAt} />}
      {view === "week" && <WeekView start={startOfWeek(cursor)} events={list} projects={projects} overlaps={overlaps} drop={drop} onNew={newAt} />}
      {view === "month" && <MonthView month={cursor.slice(0, 7)} events={list} projects={projects} overlaps={overlaps} drop={drop} onNew={newAt} onDay={(d) => { setCursor(d); setView("day"); }} />}
      {view === "timeline" && <Timeline start={startOfWeek(cursor)} events={list} projects={pid ? projects.filter((p) => p.id === pid) : projects} phases={phases} />}
      <p className="mt-3 hidden text-xs text-muted md:block">Tip: drag an event onto another day or hour to reschedule it.</p>
    </div>
  );
}

type ViewProps = {
  events: ScheduleEvent[]; projects: Project[]; overlaps: Map<string, string[]>;
  drop: ReturnType<typeof useDrop>; onNew: (date: string, time?: string) => void;
};
const dropCls = "data-[over]:bg-signal-soft data-[over]:ring-2 data-[over]:ring-signal";

function DayView({ day, events, projects, overlaps, drop, onNew }: ViewProps & { day: string }) {
  const items = events.filter((e) => e.date === day);
  const allDay = items.filter((e) => !e.time);
  const hours = Array.from({ length: 15 }, (_, i) => i + 6);
  return (
    <Card className="overflow-hidden">
      <div {...drop(day, undefined)} className={cn("border-b border-line p-3", dropCls)}>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">All day</p>
        <div className="space-y-1.5">{allDay.length ? allDay.map((e) => <EventChip key={e.id} e={e} projects={projects} />) : <p className="text-sm text-muted">—</p>}</div>
      </div>
      {hours.map((h) => {
        const hh = String(h).padStart(2, "0");
        const slot = items.filter((e) => e.time && Number(e.time.slice(0, 2)) === h);
        return (
          <div key={h} {...drop(day, `${hh}:00`)} className={cn("flex min-h-14 gap-3 border-b border-line px-3 py-1.5 last:border-0", dropCls)}>
            <button type="button" onClick={() => onNew(day, `${hh}:00`)} className="w-14 shrink-0 pt-1 text-right text-xs font-semibold text-muted hover:text-ink">{fmtHM(`${hh}:00`)}</button>
            <div className="min-w-0 flex-1 space-y-1.5">{slot.map((e) => <EventChip key={e.id} e={e} projects={projects} conflict={overlaps.has(e.id)} />)}</div>
          </div>
        );
      })}
      {items.some((e) => e.time && (Number(e.time.slice(0, 2)) < 6 || Number(e.time.slice(0, 2)) > 20)) && (
        <div className="border-t border-line p-3 text-sm text-muted">Also: {items.filter((e) => e.time && (Number(e.time.slice(0, 2)) < 6 || Number(e.time.slice(0, 2)) > 20)).map((e) => `${fmtHM(e.time)} ${e.title}`).join(", ")}</div>
      )}
    </Card>
  );
}

function WeekView({ start, events, projects, overlaps, drop, onNew }: ViewProps & { start: string }) {
  const t = today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
      {days.map((d) => {
        const items = events.filter((e) => e.date === d);
        return (
          <div key={d} {...drop(d)} className={cn("rounded-2xl border bg-card p-2 md:min-h-64", !items.length && "py-1 md:py-2", d === t ? "border-ink" : "border-line", dropCls)}>
            <div className={cn("flex items-center justify-between", items.length > 0 && "mb-2")}>
              <p className={cn("text-sm font-bold", d === t && "text-signal")}>{label(d, { weekday: "short" })} <span className="font-semibold text-muted">{label(d, { month: "numeric", day: "numeric" })}</span></p>
              <button type="button" onClick={() => onNew(d)} aria-label={`Add event on ${fmtDay(d)}`} className="rounded-full p-1 text-muted hover:bg-hover hover:text-ink"><Plus size={15} /></button>
            </div>
            <div className="space-y-1.5">{items.map((e) => <EventChip key={e.id} e={e} projects={projects} conflict={overlaps.has(e.id)} />)}</div>
          </div>
        );
      })}
    </div>
  );
}

function MonthView({ month, events, projects, overlaps, drop, onDay }: ViewProps & { month: string; onDay: (d: string) => void }) {
  const t = today();
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = dow(first);
  const cells = Array.from({ length: Math.ceil((lead + daysIn) / 7) * 7 }, (_, i) => addDays(first, i - lead));
  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-[22px] bg-line" style={{ gap: 1 }}>
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-card! py-1.5 text-center text-xs font-bold text-muted">{d}</div>)}
      {cells.map((d) => {
        const items = events.filter((e) => e.date === d);
        return (
          <div key={d} {...drop(d)} className={cn("min-h-20 bg-card p-1 md:min-h-28", !d.startsWith(month) && "opacity-40", dropCls)}>
            <button type="button" onClick={() => onDay(d)} className={cn("mb-1 block w-full text-right text-xs font-semibold hover:underline", d === t && "text-signal")}>{Number(d.slice(8))}</button>
            <div className="space-y-0.5">{items.slice(0, 3).map((e) => <EventChip key={e.id} e={e} projects={projects} conflict={overlaps.has(e.id)} compact />)}</div>
            {items.length > 3 && <button type="button" onClick={() => onDay(d)} className="text-[10px] font-semibold text-muted">+{items.length - 3} more</button>}
          </div>
        );
      })}
    </div>
  );
}

/** Gantt-style project timeline: project span, phase bars and event markers over 8 weeks. */
function Timeline({ start, events, projects, phases }: { start: string; events: ScheduleEvent[]; projects: Project[]; phases: Phase[] }) {
  const DAYS = 56, W = 22;
  const end = addDays(start, DAYS - 1);
  const t = today();
  const idx = (d: string) => Math.round((Date.parse(d + "T12:00:00Z") - Date.parse(start + "T12:00:00Z")) / 86400000);
  const bar = (a?: string, b?: string) => {
    if (!a && !b) return null;
    const s = Math.max(0, idx(a ?? b!)), e = Math.min(DAYS - 1, idx(b ?? a!));
    if (e < 0 || s > DAYS - 1 || e < s) return null;
    return { left: s * W, width: (e - s + 1) * W };
  };
  const rows = projects.filter((p) => !p.archived && !isCompleted(p)).sort((a, b) => (a.startDate ?? "9").localeCompare(b.startDate ?? "9"));
  if (!rows.length) return <Empty title="No active projects">Add start and estimated completion dates to see jobs on the timeline.</Empty>;
  const weeks = Array.from({ length: DAYS / 7 }, (_, i) => addDays(start, i * 7));
  return (
    <Card className="overflow-x-auto">
      <div style={{ width: 240 + DAYS * W }} className="relative">
        <div className="sticky top-0 z-10 flex border-b border-line bg-card">
          <div className="sticky left-0 z-10 w-60 shrink-0 bg-card px-3 py-2 text-xs font-bold uppercase text-muted">Project / phase</div>
          {weeks.map((w) => <div key={w} style={{ width: 7 * W }} className="shrink-0 border-l border-line px-2 py-2 text-xs font-semibold text-muted">{label(w, { month: "short", day: "numeric" })}</div>)}
        </div>
        {t >= start && t <= end && <div className="pointer-events-none absolute bottom-0 top-0 z-0 w-0.5 bg-danger/50" style={{ left: 240 + idx(t) * W + W / 2 }} />}
        {rows.map((p) => {
          const pb = bar(p.startDate, p.estCompletion);
          const ph = phases.filter((x) => x.projectId === p.id && (x.startDate || x.endDate)).sort((a, b) => a.order - b.order);
          const ev = events.filter((e) => e.projectId === p.id && e.date >= start && e.date <= end);
          const color = projectColor(p.id);
          return (
            <div key={p.id} className="border-b border-line last:border-0">
              <div className="flex items-center">
                <Link href={`/project?id=${p.id}`} className="sticky left-0 z-10 w-60 shrink-0 truncate bg-card px-3 py-2.5 text-sm font-bold hover:underline">{p.name}</Link>
                <div className="relative h-10 flex-1">
                  {pb && <div className="absolute top-3 h-4 rounded-full opacity-25" style={{ ...pb, backgroundColor: color }} />}
                  {pb && <div className="absolute top-3 h-4 rounded-full" style={{ left: pb.left, width: pb.width * (p.progress / 100), backgroundColor: color }} />}
                  {ev.map((e) => (
                    <span key={e.id} title={`${e.title} · ${fmtDay(e.date)}`} className="absolute top-2.5 h-5 w-5 rotate-45 rounded-sm border-2 border-white" style={{ left: idx(e.date) * W + 1, backgroundColor: typeColor(e.type) }} />
                  ))}
                  {!pb && !ev.length && <span className="absolute left-2 top-2.5 text-xs text-muted">No dates set</span>}
                </div>
              </div>
              {ph.map((x) => {
                const b = bar(x.startDate, x.endDate);
                return (
                  <div key={x.id} className="flex items-center">
                    <span className="sticky left-0 z-10 w-60 shrink-0 truncate bg-card py-1 pl-7 pr-3 text-xs text-ink-2">{x.name}</span>
                    <div className="relative h-6 flex-1">
                      {b && <div className={cn("absolute top-1.5 h-3 rounded", x.status === "done" ? "opacity-40" : "")} style={{ ...b, backgroundColor: color }} />}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
