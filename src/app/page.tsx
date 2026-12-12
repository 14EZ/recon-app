"use client";
import {
  ArrowUpRight, Calendar, Camera, ChevronRight, CircleCheck, ClipboardList, MapPin, Phone, Plus,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ActivityFeed, PriorityBadge, StatusBadge, TaskRow } from "@/components/bits";
import { typeLabel } from "@/components/schedule";
import { Badge, Button, Card, Count, Empty, Eyebrow, Loading, Progress, SectionTitle, Segmented, cn, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, fmtDay, greeting, today } from "@/lib/dates";
import { findOverlaps, isActive, isCompleted, isDueToday, isOverdue, missingUpdates, needsAttention, sortEvents } from "@/lib/derive";
import { useRows, useSettings, useTable } from "@/lib/hooks";
import type { ScheduleEvent } from "@/lib/types";

type Filter = "active" | "recent" | "starred" | "latest" | "completed";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "active", label: "Active" }, { key: "recent", label: "Recent" }, { key: "starred", label: "Starred" },
  { key: "latest", label: "Latest" }, { key: "completed", label: "Done" },
];

const shortDay = (d: string) => fmtDay(d).replace(/, \d{4}$/, "");

/** Black time block used for today's events. */
function TimeBlock({ e }: { e: ScheduleEvent }) {
  const [h, m] = (e.time ?? "00:00").split(":").map(Number);
  return (
    <div className="flex w-[58px] shrink-0 flex-col items-center justify-center rounded-xl bg-ink py-2 text-bg">
      {e.time ? <>
        <span className="font-display text-[20px] font-bold leading-none">{h % 12 || 12}{m ? <span className="text-[13px]">:{String(m).padStart(2, "0")}</span> : null}</span>
        <span className="mt-0.5 text-[11px] font-semibold tracking-[0.08em]">{h < 12 ? "AM" : "PM"}</span>
      </> : <span className="text-[11px] font-semibold tracking-[0.08em]">ALL DAY</span>}
    </div>
  );
}

export default function Dashboard() {
  const settings = useSettings();
  const ui = useUI();
  const projects = useTable("projects");
  const tasks = useTable("tasks");
  const logs = useTable("logs");
  const activity = useRows("activity");
  const events = useRows("events");
  const contacts = useRows("contacts");
  const customers = useRows("customers");
  const [filter, setFilter] = useState<Filter>("active");
  const t = today();

  const data = useMemo(() => {
    if (!projects || !tasks || !logs) return null;
    const live = projects.filter((p) => !p.archived);
    const active = live.filter((p) => isActive(p, settings));
    const missing = missingUpdates(live, logs, settings);
    const overdue = tasks.filter((x) => isOverdue(x)).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
    const dueToday = tasks.filter((x) => isDueToday(x));
    const openTasks = tasks.filter((x) => x.status !== "done");
    const todayEvents = events.filter((e) => e.date === t && !e.done).sort(sortEvents);
    const nextEvent = events.filter((e) => !e.done && e.date >= t).sort(sortEvents)[0];
    const todayJobs = live.filter((p) => !todayEvents.some((e) => e.projectId === p.id) && (p.nextActionDate === t || p.startDate === t));
    const week = addDays(t, 7);
    const upcoming = [
      ...events.filter((e) => !e.done && e.date > t && e.date <= week && (e.type === "inspection" || e.type === "delivery"))
        .map((e) => ({ key: e.id, day: e.date, title: `${e.type === "inspection" ? "Inspection" : "Delivery"}: ${e.title}`, projectId: e.projectId })),
      ...live.filter((p) => p.nextAction && p.nextActionDate && p.nextActionDate > t && p.nextActionDate <= week)
        .map((p) => ({ key: p.id, day: p.nextActionDate!, title: p.nextAction, projectId: p.id })),
    ].sort((a, b) => a.day.localeCompare(b.day));
    const attention = live.map((p) => ({ p, reasons: needsAttention(p, tasks, settings) })).filter((x) => x.reasons.length);
    const lastAct = (id: string) => activity.filter((a) => a.projectId === id).reduce((m, a) => (a.at > m ? a.at : m), "");
    let list = live;
    if (filter === "active") list = active;
    if (filter === "starred") list = live.filter((p) => p.starred);
    if (filter === "completed") list = projects.filter((p) => isCompleted(p));
    if (filter === "recent") list = [...live].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    if (filter === "latest") list = [...live].sort((a, b) => lastAct(b.id).localeCompare(lastAct(a.id))).slice(0, 8);
    if (filter === "active" || filter === "starred") list = [...list].sort((a, b) => Number(b.starred) - Number(a.starred) || b.progress - a.progress);
    const linkedContactIds = new Set(active.flatMap((p) => p.contactIds ?? []));
    const keyContacts = [...contacts].sort((a, b) => Number(linkedContactIds.has(b.id)) - Number(linkedContactIds.has(a.id)) || (a.company || a.name).localeCompare(b.company || b.name)).slice(0, 3);
    return { live, active, missing, overdue, dueToday, openTasks, todayEvents, nextEvent, todayJobs, upcoming, attention, list, keyContacts };
  }, [projects, tasks, logs, activity, events, contacts, settings, filter, t]);

  if (!data) return <Loading />;
  const pName = (id?: string) => projects!.find((p) => p.id === id)?.name;
  const missingIds = new Set(data.missing.map((p) => p.id));
  const overlaps = findOverlaps(events);
  const nextLabel = data.nextEvent ? (data.nextEvent.date === t ? (data.nextEvent.time ? `Next ${data.nextEvent.time}` : "Today") : `Next ${shortDay(data.nextEvent.date)}`) : "";

  const tiles = [
    { href: "/my-stuff", label: "My Stuff", desk: "Open tasks", icon: CircleCheck, n: data.openTasks.length, badge: data.overdue.length ? `${data.overdue.length} overdue` : "" },
    { href: "/schedule", label: "Schedule", desk: "On the schedule", icon: Calendar, n: data.todayEvents.length, badge: nextLabel, soft: true },
    { href: "/logs", label: "Logs due", desk: "Daily logs due", icon: ClipboardList, n: data.missing.length, dot: data.missing.length > 0 },
    { href: "/map", label: "Sites", desk: "Active jobs", icon: MapPin, n: data.active.length, dark: true },
  ];

  return (
    <div className="space-y-2.5 md:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pb-1">
        <div>
          <Eyebrow className="mb-1.5">{new Date().toLocaleDateString("en-US", { timeZone: settings.timezone, weekday: "long", month: "long", day: "numeric" })}</Eyebrow>
          <h1 className="font-display text-[30px] font-medium leading-[1.05] tracking-[-0.03em] md:text-[44px]">{greeting()}</h1>
        </div>
        <div className="hidden gap-2 md:flex">
          <Button variant="surface" onClick={() => ui.openTaskForm()}><Plus size={17} /> Task</Button>
          <Button variant="surface" onClick={() => ui.openEventForm({ type: "reminder", time: "09:00" })}><Plus size={17} /> Reminder</Button>
          <Button variant="signal" onClick={() => ui.pickPhotos({ camera: true })}><Camera size={17} /> Capture photo</Button>
        </div>
      </div>

      {/* Missing updates (the one Signal block) + stat tiles */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[minmax(0,1.35fr)_repeat(3,minmax(0,1fr))] md:gap-4">
        {data.missing.length > 0 ? (
          <section className="flex flex-col gap-2.5 rounded-[22px] bg-signal p-4 md:rounded-[28px] md:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold md:text-[17px]">Missing today&apos;s update</h2>
                <p className="text-[13px] text-[#2A1A12]">Log progress before end of day</p>
              </div>
              <p className="font-display text-[34px] font-bold leading-[.9] tracking-[-0.04em] md:text-[40px]">{data.missing.length}<span className="ml-1 font-sans text-[15px] font-medium tracking-normal">job{data.missing.length > 1 ? "s" : ""}</span></p>
            </div>
            <div className="flex flex-col gap-2">
              {data.missing.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-2xl py-1.5 pl-3.5 pr-1.5" style={{ backgroundColor: "rgba(255,255,255,.32)" }}>
                  <Link href={`/project?id=${p.id}`} className="min-w-0 flex-1 truncate font-medium">{p.name}</Link>
                  <button type="button" onClick={() => ui.openQuickUpdate(p.id)} className="h-9 shrink-0 rounded-full bg-ink px-4 text-[14px] font-semibold text-bg">Update</button>
                </div>
              ))}
              {data.missing.length > 4 && <Link href="/logs" className="px-1 text-[13px] font-semibold">+{data.missing.length - 4} more</Link>}
            </div>
          </section>
        ) : (
          <section className="flex items-center gap-3 rounded-[22px] bg-card p-4 md:rounded-[28px] md:p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-fill"><CircleCheck size={19} /></span>
            <div><p className="font-semibold">Every active job is updated today</p><p className="text-[13px] text-muted">Nice work.</p></div>
          </section>
        )}

        {/* Phone: 4 compact tiles. Desktop: 3 large tiles (the missing-logs count lives in the Signal block). */}
        <div className="grid grid-cols-4 gap-2 md:contents">
          {tiles.map((q) => (
            <Link key={q.href} href={q.href}
              className={cn("relative flex min-w-0 flex-col gap-2.5 rounded-[18px] px-2.5 pb-2.5 pt-3 md:justify-between md:rounded-[28px] md:p-5",
                q.dark ? "bg-ink text-bg" : "bg-card", q.href === "/logs" && "md:hidden")}>
              <span className={cn("md:flex md:h-9 md:w-9 md:items-center md:justify-center md:rounded-full", q.dark ? "md:bg-white/10" : "md:bg-fill")}><q.icon size={18} strokeWidth={1.8} /></span>
              {q.badge && <span className={cn("absolute right-2.5 top-3 rounded-full text-[10px] font-bold md:right-5 md:top-6 md:text-[12px]",
                q.soft ? "hidden font-medium text-muted md:block" : "bg-signal-soft px-1.5 py-px text-danger md:bg-transparent md:p-0 md:font-semibold")}>
                <span className="md:hidden">{data.overdue.length}</span><span className="hidden md:inline">{q.badge}</span></span>}
              {q.dot && <span className="absolute right-3 top-3.5 h-[7px] w-[7px] rounded-full bg-signal" />}
              {q.dark && <ArrowUpRight size={16} className="absolute right-5 top-6 hidden md:block" />}
              <div>
                <p className="font-display text-[24px] font-medium leading-none tracking-[-0.03em] md:text-[34px]">{q.n}</p>
                <p className={cn("mt-1 truncate text-[11px] font-medium md:text-[14px]", q.dark ? "text-[#B7B4AD]" : "text-muted")}>
                  <span className="md:hidden">{q.label}</span><span className="hidden md:inline">{q.desk}</span></p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] md:gap-4">
        {/* Left column (desktop): projects table + overdue. On phones Today comes first. */}
        <div className="order-2 space-y-2.5 md:order-1 md:space-y-4">
          <Card className="p-4 md:p-5">
            <SectionTitle action={<Link href="/projects">All {data.live.length}</Link>}>{filter === "active" ? "Active jobs" : "Projects"}</SectionTitle>
            <Segmented className="mb-3" options={FILTERS} value={filter} onChange={setFilter} />
            {data.list.length ? (
              <>
                {/* phone: compact progress list */}
                <div className="flex flex-col gap-3.5 md:hidden">
                  {data.list.map((p) => (
                    <Link key={p.id} href={`/project?id=${p.id}`} className="block">
                      <div className="mb-2 flex justify-between gap-3"><span className="truncate font-medium">{p.name}</span><span className="font-display font-medium">{p.progress}%</span></div>
                      <Progress value={p.progress} />
                    </Link>
                  ))}
                </div>
                {/* desktop: table */}
                <table className="hidden w-full text-left md:table">
                  <thead><tr className="border-b border-line text-[13px] text-muted">
                    <th className="pb-2.5 font-medium">Project</th><th className="pb-2.5 font-medium">Customer</th><th className="pb-2.5 font-medium">Status</th><th className="w-40 pb-2.5 font-medium">Progress</th>
                  </tr></thead>
                  <tbody>
                    {data.list.map((p) => {
                      const c = customers.find((x) => x.id === p.customerId);
                      return (
                        <tr key={p.id} className="border-b border-line last:border-0">
                          <td className="py-3 pr-3"><Link href={`/project?id=${p.id}`} className="block font-semibold hover:underline">{p.name}</Link>
                            {p.nickname && <span className="block text-[13px] text-muted">{p.address}</span>}</td>
                          <td className="py-3 pr-3 text-[14px]">{c?.name ?? p.contactName ?? "—"}</td>
                          <td className="py-3 pr-3"><div className="flex flex-wrap gap-1.5"><StatusBadge status={p.status} /><PriorityBadge priority={p.priority} />{missingIds.has(p.id) && <Badge tone="alert">No update today</Badge>}</div></td>
                          <td className="py-3"><Progress value={p.progress} label /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            ) : <p className="py-3 text-[14px] text-muted">{filter === "starred" ? "Star a project to pin it here." : "No projects here yet."}</p>}
            {!data.live.length && <div className="mt-2"><Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={17} /> New project</Button></div>}
          </Card>

          <Card className="p-4 md:p-5">
            <SectionTitle action={data.overdue.length > 6 && <Link href="/my-stuff">View all</Link>}>
              <span className="inline-flex items-center gap-2">Overdue <Count n={data.overdue.length} /></span>
            </SectionTitle>
            {data.overdue.length ? data.overdue.slice(0, 6).map((x) => <TaskRow key={x.id} task={x} projects={projects} />)
              : <p className="py-1 text-[14px] text-muted">No overdue tasks.</p>}
          </Card>

          {data.attention.length > 0 && (
            <Card className="p-4 md:p-5">
              <SectionTitle>Needs attention</SectionTitle>
              <ul className="divide-y divide-line">
                {data.attention.map(({ p, reasons }) => (
                  <li key={p.id}>
                    <Link href={`/project?id=${p.id}`} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block text-[13px] text-muted">{reasons.join(" · ")}</span></span>
                      <ChevronRight size={18} className="shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="order-1 space-y-2.5 md:order-2 md:space-y-4">
          <Card className="p-4 md:p-5">
            <SectionTitle action={<Link href="/my-stuff">See all</Link>}>Today</SectionTitle>
            <div className="flex flex-col gap-2">
              {data.todayEvents.map((e) => (
                <button key={e.id} type="button" onClick={() => ui.openEventForm(e)} className="flex items-stretch gap-3 rounded-[18px] bg-fill p-2.5 text-left">
                  <TimeBlock e={e} />
                  <div className="flex min-w-0 flex-col justify-center gap-0.5">
                    <p className="truncate font-semibold">{e.title}{overlaps.has(e.id) && <span className="ml-1.5 text-[12px] font-semibold text-danger">· overlaps</span>}</p>
                    <p className="truncate text-[13px] text-muted">{typeLabel(e.type)}{pName(e.projectId) ? ` · ${pName(e.projectId)}` : ""}</p>
                  </div>
                </button>
              ))}
              {data.todayJobs.map((p) => (
                <Link key={p.id} href={`/project?id=${p.id}`} className="rounded-[18px] bg-fill px-3.5 py-3">
                  <p className="font-semibold">{p.name}</p>{p.nextActionDate === t && p.nextAction && <p className="text-[13px] text-muted">{p.nextAction}</p>}
                </Link>
              ))}
            </div>
            <div>{data.dueToday.map((x) => <TaskRow key={x.id} task={x} projects={projects} />)}</div>
            {!data.todayEvents.length && !data.todayJobs.length && !data.dueToday.length && <p className="py-1 text-[14px] text-muted">Nothing scheduled for today.</p>}
          </Card>

          <Card className="p-4 md:p-5">
            <SectionTitle action={<Link href="/schedule">Schedule</Link>}>Coming up</SectionTitle>
            {data.upcoming.length ? (
              <ul className="divide-y divide-line">
                {data.upcoming.map((u) => (
                  <li key={u.key} className="flex gap-3 py-2.5">
                    <span className="w-14 shrink-0 pt-px text-[13px] font-semibold text-muted">{shortDay(u.day)}</span>
                    <span className="min-w-0"><span className="block font-medium">{u.title}</span>{pName(u.projectId) && <span className="block truncate text-[13px] text-muted">{pName(u.projectId)}</span>}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="py-1 text-[14px] text-muted">No inspections or deliveries in the next 7 days.</p>}
          </Card>

          {data.keyContacts.length > 0 && (
            <Card className="hidden p-5 md:block">
              <SectionTitle action={<Link href="/contacts">Directory</Link>}>Contacts</SectionTitle>
              <ul className="divide-y divide-line">
                {data.keyContacts.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <button type="button" onClick={() => ui.openContactForm(c.id)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate font-semibold">{c.company || c.name}</span>
                      <span className="block truncate text-[13px] text-muted">{[c.company && c.name, c.trade].filter(Boolean).join(" · ")}</span>
                    </button>
                    {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.company || c.name}`} className={roundLink("fill")}><Phone size={17} /></a>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="p-4 md:p-5">
            <SectionTitle>Activity</SectionTitle>
            <ActivityFeed items={activity} projects={projects!} limit={10} />
          </Card>
        </div>
      </div>
      {!data.live.length && !projects!.length && <Empty title="No jobs yet" action={<Button variant="primary" onClick={() => ui.openProjectForm()}>New project</Button>}>Create your first job to get started.</Empty>}
    </div>
  );
}
