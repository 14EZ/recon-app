"use client";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { LogCard } from "@/components/LogCard";
import { Button, Empty, LinkButton, Loading, PageHeader, Select } from "@/components/ui";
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
      <PageHeader eyebrow="Chronological history" title="Daily Logs"
        actions={<><Button variant="primary" onClick={() => ui.openQuickUpdate()}><ClipboardList size={18} /> Quick update</Button><LinkButton href="/log"><Plus size={18} /> Full log</LinkButton></>} />

      {missing.length > 0 && (
        <section className="mb-4 flex flex-col gap-2.5 rounded-[22px] bg-signal p-4 md:rounded-[28px]">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-[15px] font-semibold">Missing today&apos;s update</p><p className="text-[13px] text-[#2A1A12]">Log progress before end of day</p></div>
            <p className="font-display text-[34px] font-bold leading-[.9] tracking-[-0.04em]">{missing.length}</p>
          </div>
          {missing.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl py-1.5 pl-3.5 pr-1.5" style={{ backgroundColor: "rgba(255,255,255,.32)" }}>
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
              <button type="button" onClick={() => ui.openQuickUpdate(p.id)} className="h-9 shrink-0 rounded-full bg-ink px-4 text-[14px] font-semibold text-bg">Update</button>
            </div>
          ))}
        </section>
      )}

      <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! mb-5 md:w-80" aria-label="Filter by job">
        <option value="">All jobs</option>
        {projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>

      {drafts.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-signal">Drafts</h2>
          <div className="space-y-3">{drafts.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )}

      {groups.length ? groups.map(([day, items]) => (
        <section key={day} className="mb-6">
          <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{day === t ? "Today" : fmtDay(day)}</h2>
          <div className="space-y-3">{items.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )) : !drafts.length && <Empty title="No daily logs yet" icon={<ClipboardList size={28} />}>Use Quick update for a 30-second note, or a full log for the whole day.</Empty>}
    </div>
  );
}
