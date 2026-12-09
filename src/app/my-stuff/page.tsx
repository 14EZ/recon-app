"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { TaskRow } from "@/components/bits";
import { Button, Card, Loading, PageHeader, SectionTitle } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, fmtDay, today } from "@/lib/dates";
import { isDueToday, isOverdue, missingUpdates } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";
import type { Project, Task } from "@/lib/types";

function Grouped({ tasks, projects }: { tasks: Task[]; projects: Project[] }) {
  const groups = new Map<string, Task[]>();
  for (const t of tasks) groups.set(t.projectId ?? "", [...(groups.get(t.projectId ?? "") ?? []), t]);
  return (
    <>
      {[...groups.entries()].map(([pid, ts]) => (
        <div key={pid || "none"} className="mb-2">
          {groups.size > 1 && <p className="pt-2 text-xs font-bold uppercase tracking-wide text-muted">{projects.find((p) => p.id === pid)?.name ?? "No project"}</p>}
          {ts.map((t) => <TaskRow key={t.id} task={t} showProject={false} />)}
        </div>
      ))}
    </>
  );
}

export default function MyStuff() {
  const ui = useUI();
  const settings = useSettings();
  const tasks = useTable("tasks");
  const projects = useTable("projects") ?? [];
  const logs = useTable("logs") ?? [];
  if (!tasks) return <Loading />;
  const t = today();
  const overdue = tasks.filter((x) => isOverdue(x));
  const todays = tasks.filter((x) => isDueToday(x));
  const upcoming = tasks.filter((x) => x.status !== "done" && x.dueDate && x.dueDate > t && x.dueDate <= addDays(t, 14));
  const inspDel = upcoming.filter((x) => /inspect|deliver/i.test(x.title));
  const nextActions = projects.filter((p) => !p.archived && p.nextAction && p.nextActionDate && p.nextActionDate >= t && p.nextActionDate <= addDays(t, 14))
    .sort((a, b) => a.nextActionDate!.localeCompare(b.nextActionDate!));
  const missing = settings.remindMissingUpdates ? missingUpdates(projects, logs, settings) : [];

  return (
    <div>
      <PageHeader title="My Stuff" subtitle="Everything on your plate" actions={<Button variant="primary" onClick={() => ui.openTaskForm()}><Plus size={18} /> Reminder / task</Button>} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {missing.length > 0 && (
          <Card className="p-4 lg:col-span-2">
            <SectionTitle>Reminder: daily updates missing</SectionTitle>
            <div className="flex flex-wrap gap-2">{missing.map((p) => <Button key={p.id} size="sm" onClick={() => ui.openQuickUpdate(p.id)}>{p.name}</Button>)}</div>
          </Card>
        )}
        <Card className="p-4"><SectionTitle>Overdue <span className="text-danger">{overdue.length || ""}</span></SectionTitle>
          {overdue.length ? <Grouped tasks={overdue} projects={projects} /> : <p className="text-sm text-muted">Nothing overdue.</p>}</Card>
        <Card className="p-4"><SectionTitle>Today</SectionTitle>
          {todays.length ? <Grouped tasks={todays} projects={projects} /> : <p className="text-sm text-muted">Nothing due today.</p>}</Card>
        <Card className="p-4"><SectionTitle>Inspections & deliveries (14 days)</SectionTitle>
          {inspDel.length || nextActions.length ? (
            <>
              {nextActions.map((p) => (
                <div key={p.id} className="flex gap-3 border-b border-line py-2.5 last:border-0">
                  <span className="w-16 shrink-0 text-sm font-semibold text-muted">{fmtDay(p.nextActionDate).replace(/, \d{4}$/, "")}</span>
                  <span><span className="font-semibold">{p.nextAction}</span> <Link href={`/project?id=${p.id}`} className="block text-sm text-muted hover:underline">{p.name}</Link></span>
                </div>
              ))}
              {inspDel.map((x) => <TaskRow key={x.id} task={x} projects={projects} />)}
            </>
          ) : <p className="text-sm text-muted">Nothing coming up. Tasks with “inspection” or “delivery” in the title, and each job&apos;s next action, show here.</p>}</Card>
        <Card className="p-4"><SectionTitle>Upcoming (14 days)</SectionTitle>
          {upcoming.length ? <Grouped tasks={upcoming} projects={projects} /> : <p className="text-sm text-muted">Nothing scheduled.</p>}</Card>
      </div>
    </div>
  );
}
