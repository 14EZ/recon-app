"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ProjectCard } from "@/components/bits";
import { Button, Chip, Empty, Input, Loading, PageHeader, Select } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { isCompleted, missingUpdates, projectMatches } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";

type View = "open" | "starred" | "completed" | "archived" | "all";

export default function ProjectsPage() {
  const ui = useUI();
  const settings = useSettings();
  const projects = useTable("projects");
  const customersRaw = useTable("customers");
  const customers = useMemo(() => customersRaw ?? [], [customersRaw]);
  const photos = useTable("photos") ?? [];
  const logs = useTable("logs") ?? [];
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("open");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("name");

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

  if (!projects) return <Loading />;
  const missing = new Set(missingUpdates(projects, logs, settings).map((p) => p.id));

  return (
    <div>
      <PageHeader title="Projects" subtitle={`${projects.filter((p) => !p.archived).length} jobs`}
        actions={<Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={18} /> New project</Button>} />
      <div className="mb-3 flex flex-col gap-2 md:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, customer, address…" className="pl-10" />
        </div>
        <div className="flex gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="md:w-48" aria-label="Status filter">
            <option value="">All statuses</option>
            {settings.statuses.map((s) => <option key={s.name}>{s.name}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="md:w-44" aria-label="Sort">
            <option value="name">Sort: Name</option><option value="updated">Sort: Last update</option>
            <option value="progress">Sort: Progress</option><option value="due">Sort: Est. completion</option>
          </Select>
        </div>
      </div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(["open", "starred", "completed", "archived", "all"] as View[]).map((v) => (
          <Chip key={v} active={view === v} onClick={() => setView(v)}>{{ open: "Open", starred: "Starred", completed: "Completed", archived: "Archived", all: "All" }[v]}</Chip>
        ))}
      </div>
      {list.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {list.map((p) => <ProjectCard key={p.id} project={p} cover={photos.find((x) => x.id === p.coverPhotoId)} missing={missing.has(p.id)} />)}
        </div>
      ) : (
        <Empty title={q ? "No matching projects" : "No projects"} action={<Button variant="primary" onClick={() => ui.openProjectForm()}>New project</Button>}>
          {q ? "Try a different name, customer or address." : "Create a job to start tracking daily updates, photos and tasks."}
        </Empty>
      )}
    </div>
  );
}
