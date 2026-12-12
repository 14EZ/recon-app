"use client";
import { CalendarDays, ChevronLeft, ChevronRight, Columns3, List, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PriorityBadge, TaskRow } from "@/components/bits";
import { Button, Card, Chip, Empty, Input, Loading, PageHeader, Select, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { saveTask } from "@/lib/actions";
import { addDays, fmtDay, today } from "@/lib/dates";
import { isDueToday, isOverdue, matches } from "@/lib/derive";
import { useTable } from "@/lib/hooks";
import type { Task, TaskStatus } from "@/lib/types";
import { TASK_STATUSES } from "@/lib/types";

type View = "list" | "board" | "calendar";
type Filter = "open" | "overdue" | "today" | "done" | "all";

export default function TasksPage() {
  const ui = useUI();
  const tasks = useTable("tasks");
  const projects = useTable("projects") ?? [];
  const [view, setView] = useState<View>("list");
  const [filter, setFilter] = useState<Filter>("open");
  const [pid, setPid] = useState("");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    let l = tasks ?? [];
    if (pid) l = l.filter((t) => (pid === "none" ? !t.projectId : t.projectId === pid));
    if (q.trim()) l = l.filter((t) => matches(q, t.title, t.description, t.notes, t.contractor));
    if (view === "list") {
      if (filter === "open") l = l.filter((t) => t.status !== "done");
      if (filter === "overdue") l = l.filter((t) => isOverdue(t));
      if (filter === "today") l = l.filter((t) => isDueToday(t));
      if (filter === "done") l = l.filter((t) => t.status === "done");
    }
    return [...l].sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title));
  }, [tasks, pid, q, filter, view]);

  if (!tasks) return <Loading />;
  const overdueCount = tasks.filter((t) => isOverdue(t)).length;

  return (
    <div>
      <PageHeader eyebrow="To-dos & punch items" title="Tasks" subtitle={overdueCount ? <span className="font-semibold text-danger">{overdueCount} overdue</span> : `${tasks.filter((t) => t.status !== "done").length} open`}
        actions={<Button variant="primary" onClick={() => ui.openTaskForm(pid && pid !== "none" ? { projectId: pid } : undefined)}><Plus size={18} /> New task</Button>} />

      <div className="mb-3 flex flex-col gap-2 md:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" className="rounded-full! bg-card! pl-10" />
        </div>
        <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! md:w-64" aria-label="Project">
          <option value="">All projects</option><option value="none">No project</option>
          {projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <div className="flex rounded-full bg-track p-1">
          {([["list", List, "List"], ["board", Columns3, "Board"], ["calendar", CalendarDays, "Calendar"]] as const).map(([k, Icon, label]) => (
            <button key={k} type="button" onClick={() => setView(k)} className={cn("flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px]", view === k ? "bg-card font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)]" : "text-ink-2 hover:text-ink")}><Icon size={16} />{label}</button>
          ))}
        </div>
      </div>

      {view === "list" && (
        <>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            {([["open", "Open"], ["overdue", "Overdue"], ["today", "Due today"], ["done", "Completed"], ["all", "All"]] as const).map(([k, l]) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{l}</Chip>)}
          </div>
          {list.length ? <Card className="px-4 py-1">{list.map((t) => <TaskRow key={t.id} task={t} projects={projects} />)}</Card>
            : <Empty title="No tasks here">Add tasks for punch items, orders, calls and inspections.</Empty>}
        </>
      )}
      {view === "board" && <Board tasks={list} />}
      {view === "calendar" && <Calendar tasks={list} />}
    </div>
  );
}

function Board({ tasks }: { tasks: Task[] }) {
  const ui = useUI();
  const projects = useTable("projects") ?? [];
  const [over, setOver] = useState<TaskStatus | null>(null);
  const drop = (status: TaskStatus, id: string) => {
    const t = tasks.find((x) => x.id === id);
    if (t && t.status !== status) saveTask({ ...t, status });
    setOver(null);
  };
  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      {TASK_STATUSES.map((s) => {
        const col = tasks.filter((t) => t.status === s.key);
        return (
          <div key={s.key} onDragOver={(e) => { e.preventDefault(); setOver(s.key); }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(s.key, e.dataTransfer.getData("text/plain"))}
            className={cn("w-[78vw] shrink-0 snap-start rounded-[22px] bg-track/70 p-2 sm:w-64", over === s.key && "ring-2 ring-ink")}>
            <p className="px-2 pb-2 pt-1 text-sm font-bold">{s.label} <span className="font-normal text-muted">{col.length}</span></p>
            <div className="space-y-2">
              {col.map((t) => (
                <div key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="cursor-grab rounded-2xl bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,.05)] active:cursor-grabbing">
                  <button type="button" onClick={() => ui.openTaskForm(t)} className="w-full text-left">
                    <p className="font-semibold leading-snug">{t.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      {t.dueDate && <span className={cn(isOverdue(t) && "font-bold text-danger")}>{fmtDay(t.dueDate)}</span>}
                      <PriorityBadge priority={t.priority} />
                      {t.projectId && <span className="truncate">{projects.find((p) => p.id === t.projectId)?.name}</span>}
                    </div>
                  </button>
                  <Select value={t.status} onChange={(e) => saveTask({ ...t, status: e.target.value as TaskStatus })} className="mt-2 h-8 py-0 text-xs md:hidden" aria-label="Move to">
                    {TASK_STATUSES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </Select>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Calendar({ tasks }: { tasks: Task[] }) {
  const ui = useUI();
  const t = today();
  const [month, setMonth] = useState(t.slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const startDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((startDow + days) / 7) * 7 }, (_, i) => addDays(first, i - startDow));
  const shift = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  const noDate = tasks.filter((x) => !x.dueDate && x.status !== "done");
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <Button size="sm" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></Button>
        <p className="min-w-40 text-center font-bold">{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" })}</p>
        <Button size="sm" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></Button>
        <Button size="sm" variant="ghost" onClick={() => setMonth(t.slice(0, 7))}>Today</Button>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-[22px] bg-line [&>*]:bg-card" style={{ gap: 1 }}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="py-1.5 text-center text-xs font-bold text-muted">{d}</div>)}
        {cells.map((d) => {
          const items = tasks.filter((x) => x.dueDate === d);
          return (
            <div key={d} className={cn("min-h-20 p-1 md:min-h-28", !d.startsWith(month) && "opacity-40")}>
              <p className={cn("mb-1 text-right text-xs font-semibold", d === t && "text-signal")}>{Number(d.slice(8))}</p>
              {items.slice(0, 3).map((x) => (
                <button key={x.id} type="button" onClick={() => ui.openTaskForm(x)}
                  className={cn("mb-0.5 block w-full truncate rounded px-1 text-left text-[11px] font-semibold", x.status === "done" ? "bg-hover text-muted line-through" : isOverdue(x) ? "bg-danger-soft text-danger" : "bg-info-soft text-info")}>{x.title}</button>
              ))}
              {items.length > 3 && <p className="text-[10px] text-muted">+{items.length - 3}</p>}
            </div>
          );
        })}
      </div>
      {noDate.length > 0 && <p className="mt-3 text-sm text-muted">{noDate.length} open task{noDate.length > 1 ? "s have" : " has"} no due date (see List view).</p>}
    </div>
  );
}
