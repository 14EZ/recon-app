"use client";
import { Plus, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { ProjectCard } from "@/components/bits";
import { Button, Card, Empty, Loading, PageHeader, RoundButton, SearchField, Segmented, Select, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { isCompleted, missingUpdates, projectMatches } from "@/lib/derive";
import { useRows, useSettings, useTable } from "@/lib/hooks";

type View = "open" | "starred" | "completed" | "archived" | "all";
const SORTS: Record<string, string> = { name: "name", updated: "last update", progress: "progress", due: "est. completion" };

export default function ProjectsPage() {
  const ui = useUI();
  const settings = useSettings();
  const projects = useTable("projects");
  const customers = useRows("customers");
  const photos = useRows("photos");
  const logs = useRows("logs");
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

  if (!projects) return <Loading />;
  const missing = new Set(missingUpdates(projects, logs, settings).map((p) => p.id));
  const count = projects.filter((p) => !p.archived).length;
  const filtered = !!status || sort !== "name";

  return (
    <div>
      <PageHeader eyebrow={`${count} job${count === 1 ? "" : "s"}`} title="Projects"
        actions={<Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={18} /> New</Button>} />
      <div className="mb-2.5 flex gap-2">
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, customer, address" aria-label="Search projects" className="flex-1" />
        <RoundButton label="Filter and sort" onClick={() => setFilters(!filters)} className={cn("h-12 w-12", (filters || filtered) && "bg-ink text-bg")}><SlidersHorizontal size={18} /></RoundButton>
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
      <Segmented className="mb-2.5" value={view} onChange={setView}
        options={[{ key: "open", label: "Open" }, { key: "starred", label: "Starred" }, { key: "completed", label: "Done" }, { key: "archived", label: "Archived" }, { key: "all", label: "All" }]} />
      <p className="mb-2.5 px-1 text-[13px] text-muted">{status || "All statuses"} · Sorted by {SORTS[sort]}</p>
      {list.length ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
          {list.map((p) => <ProjectCard key={p.id} project={p} cover={photos.find((x) => x.id === p.coverPhotoId)} missing={missing.has(p.id)} />)}
        </div>
      ) : (
        <Empty title={q ? "No matching projects" : "No projects"} action={<Button variant="primary" onClick={() => ui.openProjectForm()}><Plus size={17} /> New project</Button>}>
          {q ? "Try a different name, customer or address." : "Create a job to start tracking daily updates, photos and tasks."}
        </Empty>
      )}
    </div>
  );
}
