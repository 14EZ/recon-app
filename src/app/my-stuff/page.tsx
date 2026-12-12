"use client";
import { Bell, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { TaskRow } from "@/components/bits";
import { EventChip, typeLabel } from "@/components/schedule";
import { MiniStat, Panel, PanelLabel, PanelRule, Split, TimeBlock, WeekStrip, weekDays, weekRange } from "@/components/desk";
import { Button, Card, Count, Loading, PageHeader, SectionTitle, Segmented, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, fmtDay, today } from "@/lib/dates";
import { findOverlaps, isDueToday, isOverdue, missingUpdates, sortEvents } from "@/lib/derive";
import { useRows, useSettings, useTable } from "@/lib/hooks";
import type { ScheduleEvent } from "@/lib/types";

type View = "all" | "tasks" | "reminders";
const shortDay = (d?: string) => fmtDay(d).replace(/, \d{4}$/, "");

export default function MyStuff() {
  const ui = useUI();
  const settings = useSettings();
  const tasks = useTable("tasks");
  const projects = useRows("projects");
  const logs = useRows("logs");
  const events = useRows("events");
  const [view, setView] = useState<View>("all");
  if (!tasks) return <Loading />;
  const t = today();
  const overdue = tasks.filter((x) => isOverdue(x));
  const todays = tasks.filter((x) => isDueToday(x));
  const upcoming = tasks.filter((x) => x.status !== "done" && x.dueDate && x.dueDate > t && x.dueDate <= addDays(t, 14));
  const nextActions = projects.filter((p) => !p.archived && p.nextAction && p.nextActionDate && p.nextActionDate >= t && p.nextActionDate <= addDays(t, 14))
    .sort((a, b) => a.nextActionDate!.localeCompare(b.nextActionDate!));
  const missing = settings.remindMissingUpdates ? missingUpdates(projects, logs, settings) : [];
  const overlaps = findOverlaps(events);
  const todayEvents = events.filter((e) => e.date === t && !e.done).sort(sortEvents);
  const soonEvents = events.filter((e) => !e.done && e.date > t && e.date <= addDays(t, 14) && ["inspection", "delivery", "reminder", "meeting"].includes(e.type)).sort(sortEvents);
  const week = weekDays(t);
  const marked = new Set([...events.filter((e) => !e.done).map((e) => e.date), ...tasks.filter((x) => x.status !== "done" && x.dueDate).map((x) => x.dueDate!)]);
  const doneThisWeek = tasks.filter((x) => x.status === "done" && x.completedAt && x.completedAt.slice(0, 10) >= week[0]).length;
  const nextOnSite = events.filter((e) => !e.done && (e.date > t || e.date === t) && e.projectId).sort(sortEvents)[0];
  const pName = (id?: string) => projects.find((p) => p.id === id)?.name;
  const side = (
    <Panel>
      <div className="mb-4 flex items-baseline justify-between"><h2 className="font-display text-[22px] font-medium">This week</h2><span className="text-[14px] text-muted">{weekRange(week)}</span></div>
      <WeekStrip marked={marked} />
      <div className="mt-4 grid grid-cols-3 gap-2">
        <MiniStat n={overdue.length} label="Overdue" tone="danger" />
        <MiniStat n={todays.length + todayEvents.length} label="Due today" />
        <MiniStat n={doneThisWeek} label="Done" />
      </div>
      <PanelRule />
      <PanelLabel>Next on site</PanelLabel>
      {nextOnSite ? (
        <button type="button" onClick={() => ui.openEventForm(nextOnSite)} className="flex w-full items-stretch gap-3 rounded-[18px] bg-fill p-2.5 text-left">
          {nextOnSite.date === t ? <TimeBlock e={nextOnSite} /> : <TimeBlock date={nextOnSite.date} />}
          <div className="flex min-w-0 flex-col justify-center"><p className="truncate font-semibold">{nextOnSite.title}</p>
            <p className="truncate text-[13px] text-muted">{typeLabel(nextOnSite.type)}{pName(nextOnSite.projectId) ? ` · ${pName(nextOnSite.projectId)}` : ""}</p></div>
        </button>
      ) : <p className="text-[14px] text-muted">Nothing scheduled.</p>}
    </Panel>
  );
  const showTasks = view !== "reminders";
  const showEvents = view !== "tasks";

  const eventRow = (e: ScheduleEvent, withDay = false) => (
    <div key={e.id} className="flex items-center gap-3 py-1.5">
      {withDay && <span className="w-14 shrink-0 text-[13px] font-semibold text-muted">{shortDay(e.date)}</span>}
      <div className="min-w-0 flex-1"><EventChip e={e} projects={projects} conflict={overlaps.has(e.id)} /></div>
    </div>
  );

  return (
    <div>
      <PageHeader eyebrow="Everything on your plate" title="My Stuff"
        actions={<>
          <Button variant="primary" onClick={() => ui.openTaskForm()}><Plus size={18} /> Task</Button>
          <Button variant="surface" onClick={() => ui.openEventForm({ type: "reminder", time: "09:00" })}><Plus size={18} /> Reminder</Button>
        </>} />

      <Split side={side}>
      <div className="space-y-2.5 md:space-y-4">
        {missing.length > 0 && (
          <Card className="p-3 md:max-w-[820px] md:p-4">
            <div className={cn("flex items-center gap-3", missing.length > 1 && "mb-3")}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-signal text-ink md:h-11 md:w-11"><Bell size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold">Daily update{missing.length > 1 ? "s" : ""} missing</p>
                <p className="truncate text-[13px] text-muted md:text-[14px]">{missing.length > 1 ? `${missing.length} active jobs have no log today` : `${missing[0].name} · no log today`}</p>
              </div>
              {missing.length === 1 && <Button variant="primary" size="sm" onClick={() => ui.openQuickUpdate(missing[0].id)}>Update</Button>}
            </div>
            {missing.length > 1 && (
              <div className="flex flex-col gap-2">
                {missing.map((p) => (
                  <button key={p.id} type="button" onClick={() => ui.openQuickUpdate(p.id)} className="flex items-center gap-3 rounded-2xl bg-fill px-3.5 py-2.5 text-left">
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span><span className="hidden text-[13px] font-semibold md:inline">Update</span><ChevronRight size={18} className="shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}

        <Segmented className="md:w-fit" value={view} onChange={setView} options={[{ key: "all", label: "All" }, { key: "tasks", label: "Tasks" }, { key: "reminders", label: "Reminders" }]} />

        {showTasks && (
          <Card className="p-4 md:p-6">
            <SectionTitle><span className="inline-flex items-center gap-2">Overdue <Count n={overdue.length} /></span></SectionTitle>
            {overdue.length ? overdue.map((x) => <TaskRow key={x.id} task={x} projects={projects} />) : <p className="py-1 text-[14px] text-muted">Nothing overdue.</p>}
          </Card>
        )}

        <Card className="p-4 md:p-6">
          <SectionTitle><span className="inline-flex items-center gap-2">Today <Count n={(showTasks ? todays.length : 0) + (showEvents ? todayEvents.length : 0)} tone="neutral" /></span></SectionTitle>
          {showEvents && todayEvents.map((e) => eventRow(e))}
          {showTasks && todays.map((x) => <TaskRow key={x.id} task={x} projects={projects} />)}
          {!(showTasks && todays.length) && !(showEvents && todayEvents.length) && <p className="py-1 text-[14px] text-muted">Nothing due today.</p>}
        </Card>

        {showEvents && (
          <Card className="p-4 md:p-6">
            <SectionTitle>Inspections, deliveries & reminders</SectionTitle>
            {soonEvents.length || nextActions.length ? (
              <>
                {soonEvents.map((e) => eventRow(e, true))}
                {nextActions.map((p) => (
                  <Link key={p.id} href={`/project?id=${p.id}`} className="flex gap-3 border-t border-line py-2.5 first:border-0">
                    <span className="w-14 shrink-0 text-[13px] font-semibold text-muted">{shortDay(p.nextActionDate)}</span>
                    <span className="min-w-0"><span className="block font-medium">{p.nextAction}</span><span className="block truncate text-[13px] text-muted">{p.name}</span></span>
                  </Link>
                ))}
              </>
            ) : <p className="py-1 text-[14px] text-muted">Nothing in the next 14 days.</p>}
          </Card>
        )}

        {showTasks && (
          <Card className="p-4 md:p-6">
            <SectionTitle><span className="inline-flex items-center gap-2">Upcoming <Count n={upcoming.length} tone="neutral" /><span className="text-[14px] font-normal text-muted">· 14 days</span></span></SectionTitle>
            {upcoming.length ? upcoming.map((x) => <TaskRow key={x.id} task={x} projects={projects} />) : <p className="py-1 text-[14px] text-muted">Nothing scheduled.</p>}
          </Card>
        )}
      </div>
      </Split>
    </div>
  );
}
