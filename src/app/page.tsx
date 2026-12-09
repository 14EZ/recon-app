"use client";
import {
  Calendar, CalendarClock, CircleCheck, ClipboardList, Map as MapIcon, TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ActivityFeed, ProjectCard, TaskRow } from "@/components/bits";
import { EventChip } from "@/components/schedule";
import { getPosition, type LatLng } from "@/lib/geo";
import { Button, Card, Chip, Empty, Loading, SectionTitle } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, fmtDay, greeting, today } from "@/lib/dates";
import { distanceMiles, findOverlaps, isActive, isCompleted, isDueToday, isOverdue, missingUpdates, needsAttention, sortEvents } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";

type Filter = "active" | "nearby" | "recent" | "starred" | "latest" | "completed";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "active", label: "Active" }, { key: "nearby", label: "Nearby" }, { key: "recent", label: "Recent" }, { key: "starred", label: "Starred" },
  { key: "latest", label: "Latest Activity" }, { key: "completed", label: "Completed" },
];

export default function Dashboard() {
  const settings = useSettings();
  const ui = useUI();
  const projects = useTable("projects");
  const tasks = useTable("tasks");
  const logs = useTable("logs");
  const photos = useTable("photos") ?? [];
  const activityRaw = useTable("activity");
  const activity = useMemo(() => activityRaw ?? [], [activityRaw]);
  const [filter, setFilter] = useState<Filter>("active");
  const eventsRaw = useTable("events");
  const events = useMemo(() => eventsRaw ?? [], [eventsRaw]);
  const [me, setMe] = useState<LatLng>();
  const [locErr, setLocErr] = useState("");
  const pickFilter = async (f: Filter) => {
    setFilter(f); setLocErr("");
    if (f === "nearby" && !me) {
      try { setMe(await getPosition()); } catch (e) { setLocErr((e as Error).message); }
    }
  };
  const t = today();

  const data = useMemo(() => {
    if (!projects || !tasks || !logs) return null;
    const live = projects.filter((p) => !p.archived);
    const missing = missingUpdates(live, logs, settings);
    const overdue = tasks.filter((x) => isOverdue(x)).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
    const dueToday = tasks.filter((x) => isDueToday(x));
    const todayEvents = events.filter((e) => e.date === t && !e.done).sort(sortEvents);
    const todayJobs = live.filter((p) => !todayEvents.some((e) => e.projectId === p.id) && (p.nextActionDate === t || p.startDate === t || dueToday.some((x) => x.projectId === p.id)));
    const week = addDays(t, 7);
    const upcoming = [
      ...events.filter((e) => !e.done && e.date > t && e.date <= week && (e.type === "inspection" || e.type === "delivery"))
        .map((e) => ({ key: e.id, day: e.date, title: `${e.type === "inspection" ? "Inspection" : "Delivery"}: ${e.title}`, projectId: e.projectId })),
      ...live.filter((p) => p.nextAction && p.nextActionDate && p.nextActionDate > t && p.nextActionDate <= week)
        .map((p) => ({ key: p.id, day: p.nextActionDate!, title: p.nextAction, projectId: p.id })),
      ...tasks.filter((x) => x.status !== "done" && x.dueDate && x.dueDate > t && x.dueDate <= week && /inspect|deliver/i.test(x.title))
        .map((x) => ({ key: x.id, day: x.dueDate!, title: x.title, projectId: x.projectId })),
    ].sort((a, b) => a.day.localeCompare(b.day));
    const attention = live.map((p) => ({ p, reasons: needsAttention(p, tasks, settings) })).filter((x) => x.reasons.length);

    const lastAct = (id: string) => activity.filter((a) => a.projectId === id).reduce((m, a) => (a.at > m ? a.at : m), "");
    let list = live;
    if (filter === "active") list = live.filter((p) => isActive(p, settings));
    if (filter === "nearby") list = me ? live.filter((p) => p.lat != null && !isCompleted(p))
      .map((p) => ({ p, d: distanceMiles(me, { lat: p.lat!, lng: p.lng! }) })).filter((x) => x.d <= 50).sort((a, b) => a.d - b.d).map((x) => x.p) : [];
    if (filter === "starred") list = live.filter((p) => p.starred);
    if (filter === "completed") list = projects.filter((p) => isCompleted(p));
    if (filter === "recent") list = [...live].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    if (filter === "latest") list = [...live].sort((a, b) => lastAct(b.id).localeCompare(lastAct(a.id))).slice(0, 8);
    if (filter === "active" || filter === "starred") list = [...list].sort((a, b) => Number(b.starred) - Number(a.starred) || a.name.localeCompare(b.name));
    return { missing, overdue, dueToday, todayJobs, todayEvents, upcoming, attention, list };
  }, [projects, tasks, logs, activity, events, settings, filter, t, me]);

  if (!data) return <Loading />;
  const cover = (id?: string) => photos.find((p) => p.id === id);
  const pName = (id?: string) => projects!.find((p) => p.id === id)?.name;
  const missingIds = new Set(data.missing.map((p) => p.id));
  const overlaps = findOverlaps(events);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-muted">{new Date().toLocaleDateString("en-US", { timeZone: settings.timezone, weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="text-[28px] font-bold tracking-tight md:text-[32px]">{greeting()}</h1>
      </div>

      <div className="grid grid-cols-4 gap-2 md:gap-3">
        {[
          { href: "/my-stuff", label: "My Stuff", icon: CircleCheck, n: data.dueToday.length + data.overdue.length },
          { href: "/schedule", label: "Schedule", icon: Calendar, n: data.todayEvents.length },
          { href: "/map", label: "Map", icon: MapIcon, n: 0 },
          { href: "/logs", label: "Daily Logs", icon: ClipboardList, n: data.missing.length },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="relative flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card px-1 py-3.5 text-center hover:border-line-strong">
            <q.icon size={22} strokeWidth={1.8} />
            <span className="text-[13px] font-semibold leading-tight md:text-sm">{q.label}</span>
            {!!q.n && <span className="absolute right-2 top-2 min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white">{q.n}</span>}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <SectionTitle action={data.missing.length > 0 && <span className="text-sm font-semibold text-danger">{data.missing.length} job{data.missing.length > 1 ? "s" : ""}</span>}>Missing today&apos;s update</SectionTitle>
          {data.missing.length ? (
            <ul className="space-y-2">
              {data.missing.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <Link href={`/project?id=${p.id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">{p.name}</Link>
                  <Button size="sm" variant="primary" onClick={() => ui.openQuickUpdate(p.id)}>Update</Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Every active job has an update today. 👍</p>}
        </Card>

        <Card className="p-4">
          <SectionTitle>Today</SectionTitle>
          {!data.todayJobs.length && !data.dueToday.length && !data.todayEvents.length && <p className="text-sm text-muted">Nothing scheduled for today.</p>}
          {data.todayEvents.length > 0 && <div className="mb-3 space-y-1.5">{data.todayEvents.map((e) => <EventChip key={e.id} e={e} projects={projects!} conflict={overlaps.has(e.id)} />)}</div>}
          {data.todayJobs.length > 0 && (
            <ul className="mb-2 space-y-1.5">
              {data.todayJobs.map((p) => (
                <li key={p.id} className="text-[15px]"><Link href={`/project?id=${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                  {p.nextActionDate === t && p.nextAction && <span className="text-muted"> — {p.nextAction}</span>}</li>
              ))}
            </ul>
          )}
          {data.dueToday.map((x) => <TaskRow key={x.id} task={x} projects={projects} />)}
        </Card>

        <Card className="p-4">
          <SectionTitle action={data.overdue.length > 0 && <TriangleAlert size={18} className="text-danger" />}>Overdue tasks</SectionTitle>
          {data.overdue.length ? data.overdue.slice(0, 6).map((x) => <TaskRow key={x.id} task={x} projects={projects} />)
            : <p className="text-sm text-muted">No overdue tasks.</p>}
          {data.overdue.length > 6 && <Link href="/my-stuff" className="mt-2 block text-sm font-semibold hover:underline">View all {data.overdue.length}</Link>}
        </Card>

        <Card className="p-4">
          <SectionTitle action={<CalendarClock size={18} className="text-muted" />}>Coming up · inspections & deliveries</SectionTitle>
          {data.upcoming.length ? (
            <ul className="space-y-2">
              {data.upcoming.map((u) => (
                <li key={u.key} className="flex gap-3 text-[15px]">
                  <span className="w-16 shrink-0 text-sm font-semibold text-muted">{fmtDay(u.day).replace(/, \d{4}$/, "")}</span>
                  <span className="min-w-0"><span className="font-semibold">{u.title}</span>{pName(u.projectId) && <span className="block truncate text-sm text-muted">{pName(u.projectId)}</span>}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Nothing in the next 7 days. Set a job&apos;s “next action” to see it here.</p>}
        </Card>
      </div>

      {data.attention.length > 0 && (
        <Card className="border-warn/40 bg-warn-soft/40 p-4">
          <SectionTitle>Needs attention</SectionTitle>
          <ul className="space-y-2">
            {data.attention.map(({ p, reasons }) => (
              <li key={p.id}><Link href={`/project?id=${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                <span className="text-sm text-ink-2"> — {reasons.join(" · ")}</span></li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          <SectionTitle action={<Link href="/projects" className="text-sm font-semibold hover:underline">All projects</Link>}>Projects</SectionTitle>
          <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            {FILTERS.map((f) => <Chip key={f.key} active={filter === f.key} onClick={() => pickFilter(f.key)}>{f.label}</Chip>)}
          </div>
          {data.list.length ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {data.list.map((p) => <ProjectCard key={p.id} project={p} cover={cover(p.coverPhotoId)} missing={missingIds.has(p.id)} />)}
            </div>
          ) : (
            <Empty title="No projects here" action={<Button variant="primary" onClick={() => ui.openProjectForm()}>New project</Button>}>
              {filter === "starred" ? "Star a project to pin it here."
                : filter === "nearby" ? (locErr || (me ? "No mapped jobs within 50 miles. Place jobs on the Map first." : "Getting your location…"))
                : "Create your first job to get started."}
            </Empty>
          )}
        </section>
        <section>
          <SectionTitle>Activity</SectionTitle>
          <Card className="px-4 py-1"><ActivityFeed items={activity} projects={projects!} limit={15} /></Card>
        </section>
      </div>
    </div>
  );
}
