"use client";
import { Check, ClipboardList, MessageSquare, Phone, Plus, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { PriorityBadge, ProjectCard, StatusBadge } from "@/components/bits";
import { Avatar, Panel, PanelLabel, PanelRule, Row, Split, Table, Td, dayLabel, useMasterDetail } from "@/components/desk";
import { Badge, Button, Card, Empty, LinkButton, Loading, PageHeader, Progress, RoundButton, SearchField, Segmented, Select, cn, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { saveTask } from "@/lib/actions";
import { fmtTime } from "@/lib/dates";
import { isCompleted, logText, missingUpdates, projectMatches } from "@/lib/derive";
import { useMediaQuery, useRows, useSettings, useTable } from "@/lib/hooks";
import type { Customer, DailyLog, Project, Task } from "@/lib/types";

type View = "open" | "starred" | "completed" | "archived" | "all";
const SORTS: Record<string, string> = { name: "name", updated: "last update", progress: "progress", due: "est. completion" };

export default function ProjectsPage() {
  const ui = useUI();
  const settings = useSettings();
  const projects = useTable("projects");
  const customers = useRows("customers");
  const photos = useRows("photos");
  const logs = useRows("logs");
  const tasks = useRows("tasks");
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("open");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("name");
  const [filters, setFilters] = useState(false);

  const list = useMemo(() => {
    if (!projects) return [];
    let l = projects;
    if (view === "open") l = l.filter((p) => !p.archived && !isCompleted(p));
    if (view === "starred") l = l.filter((p) => p.starred && !p.archived);
    if (view === "completed") l = l.filter((p) => isCompleted(p) && !p.archived);
    if (view === "archived") l = l.filter((p) => p.archived);
    if (status) l = l.filter((p) => p.status === status);
    if (q.trim()) l = l.filter((p) => projectMatches(q, p, customers));
    const s = [...l];
    if (sort === "name") s.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "updated") s.sort((a, b) => (b.lastUpdateAt ?? "").localeCompare(a.lastUpdateAt ?? ""));
    if (sort === "progress") s.sort((a, b) => b.progress - a.progress);
    if (sort === "due") s.sort((a, b) => (a.estCompletion ?? "9").localeCompare(b.estCompletion ?? "9"));
    return s;
  }, [projects, customers, q, view, status, sort]);

  const md = useMasterDetail(list[0]?.id);
  const desk = useMediaQuery("(min-width: 768px)");
  if (!projects) return <Loading />;
  const missing = new Set(missingUpdates(projects, logs, settings).map((p) => p.id));
  const count = projects.filter((p) => !p.archived).length;
  const filtered = !!status || sort !== "name";
  const n = (v: View) => v === "open" ? projects.filter((p) => !p.archived && !isCompleted(p)).length
    : v === "archived" ? projects.filter((p) => p.archived).length : 0;
  const label = (v: View, l: string) => (n(v) ? `${l} ${n(v)}` : l);
  const current = list.find((p) => p.id === md.selected) ?? list[0];

  return (
    <div>
      <PageHeader eyebrow={`${count} job${count === 1 ? "" : "s"}`} title="Projects"
        actions={<Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={18} /> New</Button>} />
      <div className="mb-2.5 flex flex-col gap-2.5 md:mb-3 lg:flex-row">
        <div className="flex flex-1 gap-2">
          <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects or addresses" aria-label="Search projects" className="flex-1" />
          <RoundButton label="Filter and sort" onClick={() => setFilters(!filters)} className={cn("h-12 w-12", (filters || filtered) && "bg-ink text-bg")}><SlidersHorizontal size={18} /></RoundButton>
        </div>
        <Segmented className="lg:w-auto lg:shrink-0" value={view} onChange={setView}
          options={[{ key: "open", label: label("open", "Open") }, { key: "starred", label: "Starred" }, { key: "completed", label: "Done" }, { key: "archived", label: label("archived", "Archived") }, { key: "all", label: "All" }]} />
      </div>
      {filters && (
        <Card className="mb-2.5 grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
            <option value="">All statuses</option>
            {settings.statuses.map((s) => <option key={s.name}>{s.name}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>Sort by {v}</option>)}
          </Select>
        </Card>
      )}
      {(filtered || filters) && <p className="mb-2.5 px-1 text-[13px] text-muted">{status || "All statuses"} · Sorted by {SORTS[sort]}</p>}
      {list.length ? (
        <>
          {!desk && <div className="grid grid-cols-1 gap-2.5">
            {list.map((p) => <ProjectCard key={p.id} project={p} cover={photos.find((x) => x.id === p.coverPhotoId)} missing={missing.has(p.id)} />)}
          </div>}
          {desk && <div>
            <Split side={current && <ProjectPanel p={current} customers={customers} tasks={tasks} logs={logs} missing={missing.has(current.id)} />}>
              <Table head={["Project", "Customer", "Status", "Progress", "Last log"]}>
                {list.map((p) => {
                  const c = customers.find((x) => x.id === p.customerId);
                  return (
                    <Row key={p.id} label={p.name} selected={md.wide && current?.id === p.id} onOpen={() => md.open(p.id, `/project?id=${p.id}`)}>
                      <Td className="max-w-[320px]"><p className="font-semibold">{p.name}</p><p className="truncate text-[13px] text-muted">{p.nickname ? p.address : p.contactName || ""}</p></Td>
                      <Td className="text-[15px]">{c?.name ?? (p.contactName || "—")}</Td>
                      <Td><div className="flex max-w-[220px] flex-wrap gap-1.5"><StatusBadge status={p.status} /><PriorityBadge priority={p.priority} />{p.archived && <Badge>Archived</Badge>}{missing.has(p.id) && <Badge tone="alert">No update today</Badge>}</div></Td>
                      <Td className="w-44"><Progress value={p.progress} label /></Td>
                      <Td className="whitespace-nowrap text-[15px]">{dayLabel(p.lastUpdateAt)}</Td>
                    </Row>
                  );
                })}
              </Table>
            </Split>
          </div>}
        </>
      ) : (
        <Empty title={q ? "No matching projects" : "No projects"} action={<Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={17} /> New project</Button>}>
          {q ? "Try a different name, customer or address." : "Create a job to start tracking daily updates, photos and tasks."}
        </Empty>
      )}
    </div>
  );
}

/** Right-hand panel: the selected project at a glance. */
function ProjectPanel({ p, customers, tasks, logs, missing }: { p: Project; customers: Customer[]; tasks: Task[]; logs: DailyLog[]; missing: boolean }) {
  const ui = useUI();
  const c = customers.find((x) => x.id === p.customerId);
  const name = c?.name || p.contactName;
  const phone = c?.phone || p.contactPhone;
  const next = tasks.filter((t) => t.projectId === p.id && t.status !== "done").sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"))[0];
  const last = logs.filter((l) => l.projectId === p.id && !l.draft).sort((a, b) => b.at.localeCompare(a.at))[0];
  return (
    <Panel>
      <PanelLabel>Project</PanelLabel>
      <h2 className="font-display text-[24px] font-medium leading-tight tracking-[-0.02em]">{p.name}</h2>
      {p.nickname && p.address && <p className="mt-1 text-[14px] text-muted">{p.address}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5"><StatusBadge status={p.status} /><PriorityBadge priority={p.priority} />{missing && <Badge tone="alert">No update today</Badge>}</div>
      <div className="mt-5 flex items-baseline justify-between"><span className="font-semibold">Progress</span><span className="font-display text-[17px] font-medium">{p.progress}%</span></div>
      <Progress value={p.progress} className="mt-2 h-2" />
      {name && <>
        <PanelRule />
        <div className="flex items-center gap-3">
          <Avatar name={name} />
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{name}</p>{phone && <p className="text-[14px] text-muted">{phone}</p>}</div>
          {phone && <a href={`tel:${phone}`} aria-label={`Call ${name}`} className={roundLink("fill")}><Phone size={17} /></a>}
          {phone && <a href={`sms:${phone}`} aria-label={`Text ${name}`} className={roundLink("fill")}><MessageSquare size={17} /></a>}
        </div>
      </>}
      <PanelRule />
      <PanelLabel>Next task</PanelLabel>
      {next ? (
        <div className="flex items-start gap-3">
          <button type="button" aria-label="Mark done" onClick={() => saveTask({ ...next, status: "done" })}
            className="group mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.8px] border-line-strong hover:border-ink"><Check size={13} className="opacity-0 group-hover:opacity-60" /></button>
          <button type="button" onClick={() => ui.openTaskForm(next)} className="min-w-0 text-left">
            <p className="font-medium leading-snug">{next.title}</p>
            {next.dueDate && <p className="mt-0.5 text-[13px] text-muted">{dayLabel(next.dueDate + "T12:00:00")}</p>}
          </button>
        </div>
      ) : <p className="text-[14px] text-muted">No open tasks.</p>}
      <div className="mt-5"><PanelLabel>Last log</PanelLabel></div>
      {last ? (
        <div className="rounded-2xl bg-fill px-4 py-3">
          <p className="text-[13px] text-muted">{dayLabel(last.at)} · {fmtTime(last.at)}</p>
          <p className="mt-1 line-clamp-3 text-[15px]">{logText(last) || "Empty log"}</p>
        </div>
      ) : <p className="text-[14px] text-muted">No logs yet.</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <LinkButton variant="primary" href={`/project?id=${p.id}`}>Open project</LinkButton>
        <Button onClick={() => ui.openQuickUpdate(p.id)}><ClipboardList size={17} /> Log update</Button>
      </div>
    </Panel>
  );
}
