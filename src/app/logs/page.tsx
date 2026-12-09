"use client";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { LogCard } from "@/components/LogCard";
import { Button, Card, Empty, LinkButton, Loading, PageHeader, Select } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { dayKey, fmtDay, today } from "@/lib/dates";
import { missingUpdates } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";

export default function LogsPage() {
  const ui = useUI();
  const settings = useSettings();
  const logs = useTable("logs");
  const projects = useTable("projects") ?? [];
  const photos = useTable("photos") ?? [];
  const [pid, setPid] = useState("");

  const { drafts, groups } = useMemo(() => {
    const l = (logs ?? []).filter((x) => !pid || x.projectId === pid).sort((a, b) => b.at.localeCompare(a.at));
    const g = new Map<string, typeof l>();
    for (const x of l.filter((x) => !x.draft)) {
      const k = dayKey(x.at);
      g.set(k, [...(g.get(k) ?? []), x]);
    }
    return { drafts: l.filter((x) => x.draft), groups: [...g.entries()] };
  }, [logs, pid]);

  if (!logs) return <Loading />;
  const missing = missingUpdates(projects, logs, settings);
  const t = today();

  return (
    <div>
      <PageHeader title="Daily Logs" subtitle="Chronological history of every job"
        actions={<><Button variant="primary" onClick={() => ui.openQuickUpdate()}><ClipboardList size={18} /> Quick update</Button><LinkButton href="/log"><Plus size={18} /> Full log</LinkButton></>} />

      {missing.length > 0 && (
        <Card className="mb-5 border-danger/30 bg-danger-soft/40 p-4">
          <p className="mb-2 font-bold text-danger">{missing.length} active job{missing.length > 1 ? "s" : ""} missing an update today</p>
          <div className="flex flex-wrap gap-2">
            {missing.map((p) => <Button key={p.id} size="sm" onClick={() => ui.openQuickUpdate(p.id)}>{p.name}</Button>)}
          </div>
        </Card>
      )}

      <Select value={pid} onChange={(e) => setPid(e.target.value)} className="mb-5 md:w-80" aria-label="Filter by job">
        <option value="">All jobs</option>
        {projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>

      {drafts.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-warn">Drafts</h2>
          <div className="space-y-3">{drafts.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )}

      {groups.length ? groups.map(([day, items]) => (
        <section key={day} className="mb-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{day === t ? "Today" : fmtDay(day)}</h2>
          <div className="space-y-3">{items.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )) : !drafts.length && <Empty title="No daily logs yet" icon={<ClipboardList size={28} />}>Use Quick update for a 30-second note, or a full log for the whole day.</Empty>}
    </div>
  );
}
