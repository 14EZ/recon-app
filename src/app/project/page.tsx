"use client";
import {
  Archive, ArchiveRestore, ArrowLeft, Calendar, Camera, ClipboardList, Copy, Ellipsis, FilePlus2, ListChecks, Mail, MapPin,
  Navigation, Pencil, Phone, Plus, Star, Trash2, X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ActivityFeed, PriorityBadge, TaskRow, Thumb } from "@/components/bits";
import { LogCard } from "@/components/LogCard";
import { DocList } from "@/components/Documents";
import { EventChip } from "@/components/schedule";
import { appleDirections, googleDirections } from "@/lib/geo";
import { findOverlaps, sortEvents } from "@/lib/derive";
import { PhotoGrid } from "@/components/overlays";
import { PhaseList } from "@/components/Phases";
import { Button, Card, Empty, LinkButton, Loading, Progress, SectionTitle, Select, Tabs, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { deleteProject, duplicateProject, updateProject } from "@/lib/actions";
import { fmtDay, relative, today } from "@/lib/dates";
import { isActive, missingUpdates, statusDef } from "@/lib/derive";
import { useQuery, useRow, useSettings, useTable } from "@/lib/hooks";
import { store } from "@/lib/data";
import { TASK_STATUSES } from "@/lib/types";

type Tab = "overview" | "logs" | "tasks" | "photos" | "schedule" | "documents";

function ProjectWorkspace() {
  const sp = useSearchParams();
  const id = sp.get("id");
  const router = useRouter();
  const ui = useUI();
  const settings = useSettings();
  const project = useRow("projects", id);
  const all = useQuery(async () => {
    if (!id) return null;
    const [phases, tasks, logs, photos, activity, customers, events, documents, contacts] = await Promise.all([
      store.list("phases"), store.list("tasks"), store.list("logs"), store.list("photos"), store.list("activity"), store.list("customers"),
      store.list("events"), store.list("documents"), store.list("contacts"),
    ]);
    return {
      phases: phases.filter((x) => x.projectId === id), tasks: tasks.filter((x) => x.projectId === id),
      logs: logs.filter((x) => x.projectId === id).sort((a, b) => b.at.localeCompare(a.at)),
      photos: photos.filter((x) => x.projectId === id), activity: activity.filter((x) => x.projectId === id), customers,
      events: events.filter((x) => x.projectId === id).sort(sortEvents), allEvents: events,
      documents: documents.filter((x) => x.projectId === id), contacts,
    };
  }, [id]);
  const projects = useTable("projects") ?? [];
  const [tab, setTab] = useState<Tab>((sp.get("tab") as Tab) || "overview");
  const [menu, setMenu] = useState(false);
  const [showDone, setShowDone] = useState(false);

  if (project === undefined || !all) return <Loading />;
  if (!project) return <Empty title="Project not found" action={<LinkButton href="/projects">Back to projects</LinkButton>}>It may have been deleted.</Empty>;

  const customer = all.customers.find((c) => c.id === project.customerId);
  const cover = all.photos.find((p) => p.id === project.coverPhotoId);
  const missing = missingUpdates([project], all.logs, settings).length > 0;
  const phone = project.contactPhone || customer?.phone;
  const email = project.contactEmail || customer?.email;
  const hasPlace = !!project.address || project.lat != null;
  const linked = all.contacts.filter((c) => project.contactIds?.includes(c.id));
  const overlaps = findOverlaps(all.allEvents);
  const upcomingEvents = all.events.filter((e) => e.date >= today() && !e.done);
  const openTasks = all.tasks.filter((t) => t.status !== "done");
  const doneTasks = all.tasks.filter((t) => t.status === "done");

  const act = async (fn: () => Promise<unknown>) => { setMenu(false); await fn(); };
  const remove = () => act(async () => {
    if (!confirm(`Delete "${project.name}" and all its logs, tasks and photos? This cannot be undone.`)) return;
    await deleteProject(project.id);
    router.push("/projects");
  });

  return (
    <div>
      <Link href="/projects" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} /> Projects</Link>

      <Card className="mb-4 overflow-hidden">
        <div className="flex flex-col gap-4 p-4 md:flex-row md:p-5">
          <Thumb photo={cover} className="h-40 w-full shrink-0 rounded-xl md:h-32 md:w-44" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <h1 className="flex-1 text-[22px] font-bold leading-tight md:text-2xl">{project.name}</h1>
              <button type="button" aria-label={project.starred ? "Unstar" : "Star"} onClick={() => updateProject(project.id, { starred: !project.starred })} className="rounded-xl p-2 hover:bg-hover">
                <Star size={20} className={cn(project.starred ? "fill-warn text-warn" : "text-muted")} />
              </button>
              <div className="relative">
                <button type="button" aria-label="More actions" onClick={() => setMenu(!menu)} className="rounded-xl p-2 hover:bg-hover"><Ellipsis size={20} /></button>
                {menu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                    <div className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-lg">
                      <MenuItem icon={Pencil} onClick={() => act(async () => ui.openProjectForm(project.id))}>Edit details</MenuItem>
                      <MenuItem icon={Copy} onClick={() => act(async () => { const c = await duplicateProject(project.id); if (c) router.push(`/project?id=${c.id}`); })}>Duplicate</MenuItem>
                      <MenuItem icon={project.archived ? ArchiveRestore : Archive} onClick={() => act(() => updateProject(project.id, { archived: !project.archived, ...(project.archived ? {} : { status: "Archived" }) }))}>{project.archived ? "Unarchive" : "Archive"}</MenuItem>
                      <MenuItem icon={Trash2} danger onClick={remove}>Delete</MenuItem>
                    </div>
                  </>
                )}
              </div>
            </div>
            {project.address && <p className="mt-1 flex items-center gap-1 text-[15px] text-ink-2"><MapPin size={15} className="shrink-0" />{project.address}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Select value={project.status} onChange={(e) => updateProject(project.id, { status: e.target.value })} aria-label="Status"
                className="h-9 w-auto! rounded-full py-0 pl-3 text-sm font-semibold" style={{ color: statusDef(settings, project.status).color }}>
                {settings.statuses.map((s) => <option key={s.name}>{s.name}</option>)}
              </Select>
              <PriorityBadge priority={project.priority} />
              {project.archived && <span className="text-sm font-semibold text-muted">Archived</span>}
              <span className={cn("text-sm", missing ? "font-bold text-danger" : "text-muted")}>
                {missing ? "No update today" : isActive(project, settings) ? `Updated ${relative(project.lastUpdateAt)}` : project.lastUpdateAt ? `Last update ${relative(project.lastUpdateAt)}` : ""}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              {project.progressMode === "manual"
                ? <ProgressSlider key={project.progress} id={project.id} value={project.progress} />
                : <Progress value={project.progress} />}
              <span className="w-12 text-right font-bold">{project.progress}%</span>
            </div>
            {project.progressMode !== "manual" && <p className="mt-1 text-xs text-muted">Calculated from {project.progressMode}</p>}
          </div>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-line px-4 py-3 md:px-5">
          <Button size="sm" variant="primary" onClick={() => ui.openQuickUpdate(project.id)}><ClipboardList size={16} /> Update</Button>
          <Button size="sm" onClick={() => ui.pickPhotos({ projectId: project.id })}><Camera size={16} /> Photo</Button>
          <Button size="sm" onClick={() => ui.openTaskForm({ projectId: project.id })}><ListChecks size={16} /> Task</Button>
          <LinkButton size="sm" href={`/log?project=${project.id}`}><Plus size={16} /> Full log</LinkButton>
          <Button size="sm" onClick={() => ui.openEventForm({ projectId: project.id, location: project.address })}><Calendar size={16} /> Event</Button>
          {hasPlace && <a href={googleDirections(project.address, project)} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:bg-hover"><Navigation size={16} /> Google Maps</a>}
          {hasPlace && <a href={appleDirections(project.address, project)} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:bg-hover"><Navigation size={16} /> Apple Maps</a>}
          {phone && <a href={`tel:${phone}`} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold hover:bg-hover"><Phone size={16} /> Call</a>}
        </div>
      </Card>

      <Tabs value={tab} onChange={setTab} tabs={[
        { key: "overview", label: "Overview" }, { key: "logs", label: "Daily Logs", count: all.logs.length },
        { key: "tasks", label: "Tasks", count: openTasks.length }, { key: "photos", label: "Photos", count: all.photos.length },
        { key: "schedule", label: "Schedule", count: upcomingEvents.length }, { key: "documents", label: "Documents", count: all.documents.length },
      ]} />

      <div className="pt-5">
        {tab === "overview" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-5">
              {project.nextAction && (
                <Card className="p-4"><p className="text-sm font-semibold text-muted">Next scheduled action</p>
                  <p className="text-lg font-bold">{project.nextAction}</p>
                  {project.nextActionDate && <p className={cn("text-sm", project.nextActionDate < today() ? "font-bold text-danger" : "text-ink-2")}>{fmtDay(project.nextActionDate)}</p>}</Card>
              )}
              <Card className="p-4">
                <SectionTitle>Phases</SectionTitle>
                <PhaseList project={project} phases={all.phases} tasks={all.tasks} />
              </Card>
              <Card className="p-4">
                <SectionTitle>History</SectionTitle>
                <ActivityFeed items={all.activity} projects={projects} showProject={false} limit={30} />
              </Card>
            </div>
            <div className="space-y-5">
              <Card className="p-4">
                <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => ui.openProjectForm(project.id)}><Pencil size={15} /> Edit</Button>}>Details</SectionTitle>
                <dl className="space-y-3 text-[15px]">
                  <Detail label="Customer">{customer ? <Link href={`/customer?id=${customer.id}`} className="font-semibold hover:underline">{customer.name}</Link> : project.contactName || "—"}</Detail>
                  {project.salesman && <Detail label="Salesman">{project.salesman}</Detail>}
                  {project.nickname && <Detail label="Address">{project.address}</Detail>}
                  {(phone || email) && <Detail label="Contact"><div className="flex flex-wrap gap-3">{phone && <a href={`tel:${phone}`} className="inline-flex items-center gap-1 font-semibold hover:underline"><Phone size={14} />{phone}</a>}{email && <a href={`mailto:${email}`} className="inline-flex items-center gap-1 font-semibold hover:underline"><Mail size={14} />{email}</a>}</div></Detail>}
                  <Detail label="Start">{fmtDay(project.startDate) || "—"}</Detail>
                  <Detail label="Est. completion">{fmtDay(project.estCompletion) || "—"}</Detail>
                  {project.actualCompletion && <Detail label="Completed">{fmtDay(project.actualCompletion)}</Detail>}
                  {project.description && <Detail label="Description"><p className="whitespace-pre-line">{project.description}</p></Detail>}
                  {project.scope && <Detail label="Scope of work"><p className="whitespace-pre-line">{project.scope}</p></Detail>}
                  {project.notes && <Detail label="Internal notes"><p className="whitespace-pre-line">{project.notes}</p></Detail>}
                </dl>
              </Card>
              <Card className="p-4">
                <SectionTitle action={<button type="button" onClick={() => setTab("tasks")} className="text-sm font-semibold hover:underline">All</button>}>Open tasks</SectionTitle>
                {openTasks.length ? openTasks.slice(0, 5).map((t) => <TaskRow key={t.id} task={t} showProject={false} />) : <p className="text-sm text-muted">No open tasks.</p>}
              </Card>
              <Card className="p-4">
                <SectionTitle action={<button type="button" onClick={() => setTab("schedule")} className="text-sm font-semibold hover:underline">All</button>}>Coming up</SectionTitle>
                {upcomingEvents.length ? <div className="space-y-1.5">{upcomingEvents.slice(0, 4).map((e) => (
                  <div key={e.id} className="flex items-center gap-2"><span className="w-14 shrink-0 text-xs font-semibold text-muted">{fmtDay(e.date).replace(/, \d{4}$/, "")}</span><div className="min-w-0 flex-1"><EventChip e={e} projects={[project]} conflict={overlaps.has(e.id)} /></div></div>
                ))}</div> : <p className="text-sm text-muted">Nothing scheduled.</p>}
              </Card>
              <ContactsCard projectId={project.id} linked={linked} all={all.contacts} contactIds={project.contactIds ?? []} />
            </div>
          </div>
        )}

        {tab === "logs" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => ui.openQuickUpdate(project.id)}><ClipboardList size={17} /> Quick update</Button>
              <LinkButton href={`/log?project=${project.id}`}><Plus size={17} /> Full daily log</LinkButton>
            </div>
            {all.logs.length ? all.logs.map((l) => <LogCard key={l.id} log={l} photos={all.photos} />)
              : <Empty title="No daily logs yet">Record what happened on site today. Most fields are optional.</Empty>}
          </div>
        )}

        {tab === "tasks" && (
          <div>
            <div className="mb-3 flex gap-2"><Button variant="primary" onClick={() => ui.openTaskForm({ projectId: project.id })}><Plus size={17} /> Add task</Button></div>
            <Card className="px-4 py-1">
              {openTasks.length ? TASK_STATUSES.filter((s) => s.key !== "done").flatMap((s) => openTasks.filter((t) => t.status === s.key)).map((t) => <TaskRow key={t.id} task={t} showProject={false} />)
                : <p className="py-4 text-sm text-muted">No open tasks.</p>}
            </Card>
            {doneTasks.length > 0 && (
              <div className="mt-4">
                <button type="button" onClick={() => setShowDone(!showDone)} className="text-sm font-semibold text-muted hover:text-ink">{showDone ? "Hide" : "Show"} {doneTasks.length} completed</button>
                {showDone && <Card className="mt-2 px-4 py-1">{doneTasks.map((t) => <TaskRow key={t.id} task={t} showProject={false} />)}</Card>}
              </div>
            )}
          </div>
        )}

        {tab === "schedule" && (
          <div>
            <div className="mb-3 flex gap-2"><Button variant="primary" onClick={() => ui.openEventForm({ projectId: project.id, location: project.address })}><Plus size={17} /> Schedule event</Button>
              <LinkButton href="/schedule">Open calendar</LinkButton></div>
            {all.events.length ? (
              <div className="space-y-2">
                {all.events.map((e) => (
                  <div key={e.id} className={cn("flex items-center gap-3", e.date < today() && "opacity-60")}>
                    <span className="w-24 shrink-0 text-sm font-semibold text-muted">{fmtDay(e.date)}</span>
                    <div className="min-w-0 flex-1"><EventChip e={e} projects={[project]} conflict={overlaps.has(e.id)} /></div>
                  </div>
                ))}
              </div>
            ) : <Empty title="Nothing scheduled">Schedule work days, subcontractor visits, deliveries, inspections and walkthroughs.</Empty>}
          </div>
        )}

        {tab === "documents" && (
          <div>
            <div className="mb-3 flex gap-2"><Button variant="primary" onClick={() => ui.openDocUpload({ projectId: project.id, customerId: project.customerId })}><FilePlus2 size={17} /> Add documents</Button></div>
            {all.documents.length ? <Card className="px-4 py-1"><DocList docs={all.documents} showProject={false} /></Card>
              : <Empty title="No documents yet">Contracts, permits, inspection records, drawings, product specs and warranties for this job.</Empty>}
          </div>
        )}

        {tab === "photos" && (
          <div>
            <div className="mb-3 flex gap-2">
              <Button variant="primary" onClick={() => ui.pickPhotos({ projectId: project.id, camera: true })}><Camera size={17} /> Take photo</Button>
              <Button onClick={() => ui.pickPhotos({ projectId: project.id })}><Plus size={17} /> Upload</Button>
            </div>
            <PhotoGrid photos={all.photos} projectId={project.id} />
          </div>
        )}
      </div>
    </div>
  );
}

function ContactsCard({ projectId, linked, all, contactIds }: { projectId: string; linked: import("@/lib/types").Contact[]; all: import("@/lib/types").Contact[]; contactIds: string[] }) {
  const ui = useUI();
  const available = all.filter((c) => !contactIds.includes(c.id)).sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
  const link = (id: string) => id && updateProject(projectId, { contactIds: [...contactIds, id] }, true);
  return (
    <Card className="p-4">
      <SectionTitle>Subs & suppliers</SectionTitle>
      {linked.length ? (
        <ul className="mb-3 space-y-2">
          {linked.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <button type="button" onClick={() => ui.openContactForm(c.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold">{c.company || c.name}</span>
                <span className="block truncate text-xs text-muted">{[c.trade, c.company && c.name].filter(Boolean).join(" · ")}</span>
              </button>
              {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name || c.company}`} className="rounded-lg p-2 hover:bg-hover"><Phone size={16} /></a>}
              <button type="button" aria-label="Unlink" onClick={() => updateProject(projectId, { contactIds: contactIds.filter((x) => x !== c.id) }, true)} className="rounded-lg p-2 text-muted hover:bg-hover"><X size={16} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="mb-3 text-sm text-muted">No contacts linked.</p>}
      <div className="flex gap-2">
        <Select value="" onChange={(e) => link(e.target.value)} aria-label="Link a contact" className="h-9 py-0 text-sm">
          <option value="">Link a contact…</option>
          {available.map((c) => <option key={c.id} value={c.id}>{[c.company, c.name].filter(Boolean).join(" – ")}{c.trade ? ` (${c.trade})` : ""}</option>)}
        </Select>
        <Button size="sm" onClick={() => ui.openContactForm(undefined, (id) => link(id))} aria-label="New contact"><Plus size={16} /></Button>
      </div>
    </Card>
  );
}

function ProgressSlider({ id, value }: { id: string; value: number }) {
  const [v, setV] = useState(value);
  const commit = () => { if (v !== value) updateProject(id, { progress: v }); };
  return (
    <input type="range" min={0} max={100} step={5} value={v} aria-label="Progress"
      onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
      className="h-6 w-full accent-[#3f7d5c]" />
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt><dd className="mt-0.5">{children}</dd></div>;
}

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: typeof Pencil; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[15px] font-semibold hover:bg-hover", danger && "text-danger")}><Icon size={17} />{children}</button>;
}

export default function Page() {
  return <Suspense fallback={<Loading />}><ProjectWorkspace /></Suspense>;
}
