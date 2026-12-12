"use client";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { LogCard } from "@/components/LogCard";
import { MiniStat, Panel, PanelLabel, PanelRule, Split, dayLabel } from "@/components/desk";
import { Button, Empty, LinkButton, Loading, PageHeader, Segmented, Select, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { addDays, dayKey, fmtDay, fmtTime, today } from "@/lib/dates";
import { isActive, missingUpdates } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";

export default function LogsPage() {
  const ui = useUI();
  const settings = useSettings();
  const logs = useTable("logs");
  const projects = useTable("projects") ?? [];
  const photos = useTable("photos") ?? [];
  const [pid, setPid] = useState("");
  const [range, setRange] = useState<"today" | "week" | "all">("all");

  const { drafts, groups } = useMemo(() => {
    const from = range === "today" ? today() : range === "week" ? addDays(today(), -6) : "";
    const l = (logs ?? []).filter((x) => (!pid || x.projectId === pid) && (!from || dayKey(x.at) >= from)).sort((a, b) => b.at.localeCompare(a.at));
    const g = new Map<string, typeof l>();
    for (const x of l.filter((x) => !x.draft)) {
      const k = dayKey(x.at);
      g.set(k, [...(g.get(k) ?? []), x]);
    }
    return { drafts: l.filter((x) => x.draft), groups: [...g.entries()] };
  }, [logs, pid, range]);

  if (!logs) return <Loading />;
  const missing = missingUpdates(projects, logs, settings);
  const t = today();
  const weekFrom = addDays(t, -6);
  const published = logs.filter((l) => !l.draft);
  const missingIds = new Set(missing.map((p) => p.id));
  const lastByJob = projects.filter((p) => isActive(p, settings))
    .map((p) => ({ p, last: published.filter((l) => l.projectId === p.id).sort((a, b) => b.at.localeCompare(a.at))[0] }))
    .sort((a, b) => Number(missingIds.has(a.p.id)) - Number(missingIds.has(b.p.id)) || (b.last?.at ?? "").localeCompare(a.last?.at ?? ""));
  const side = (
    <Panel>
      <div className="mb-4 flex items-baseline justify-between"><h2 className="font-display text-[22px] font-medium">This week</h2>
        <span className="text-[14px] text-muted">{new Date(weekFrom + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })} – {new Date(t + "T12:00:00").toLocaleDateString("en-US", { day: "numeric" })}</span></div>
      <div className="grid grid-cols-3 gap-2">
        <MiniStat n={published.filter((l) => dayKey(l.at) >= weekFrom).length} label="Logs" />
        <MiniStat n={photos.filter((ph) => dayKey(ph.uploadedAt) >= weekFrom).length} label="Photos" />
        <MiniStat n={missing.length} label="Missing" tone="danger" />
      </div>
      <PanelRule />
      <PanelLabel>Last log by job</PanelLabel>
      {lastByJob.length ? (
        <ul>
          {lastByJob.map(({ p, last }) => (
            <li key={p.id} className="border-b border-line last:border-0">
              <button type="button" onClick={() => setPid(p.id)} className="flex w-full items-center gap-3 py-3 text-left">
                <span className={cn("h-2 w-2 shrink-0 rounded-full", missingIds.has(p.id) ? "bg-signal" : "bg-ink")} />
                <span className="min-w-0 flex-1 truncate font-medium">{p.nickname || p.name}</span>
                {missingIds.has(p.id) ? <span className="shrink-0 text-[13px] font-semibold text-danger">No log today</span>
                  : <span className="shrink-0 text-[13px] text-muted">{last ? `${dayLabel(last.at)}${dayKey(last.at) === t ? ` ${fmtTime(last.at)}` : ""}` : "—"}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-[14px] text-muted">No active jobs.</p>}
    </Panel>
  );

  return (
    <div>
      <PageHeader eyebrow="Chronological history" title="Daily Logs"
        actions={<><Button variant="primary" onClick={() => ui.openQuickUpdate()}><ClipboardList size={18} /> Quick update</Button><LinkButton href="/log"><Plus size={18} /> Full log</LinkButton></>} />

      <Split side={side}>
      {missing.length > 0 && (
        <section className="mb-4 flex flex-col gap-2.5 rounded-[22px] bg-signal p-4 md:rounded-[28px] md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-[15px] font-semibold md:text-[18px]">Missing today&apos;s update</p><p className="text-[13px] text-[#2A1A12] md:text-[15px]">Log progress before end of day</p></div>
            <p className="font-display text-[34px] font-bold leading-[.9] tracking-[-0.04em] md:text-[44px]">{missing.length}<span className="ml-1 font-sans text-[15px] font-medium tracking-normal">job{missing.length > 1 ? "s" : ""}</span></p>
          </div>
          {missing.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl py-1.5 pl-3.5 pr-1.5" style={{ backgroundColor: "rgba(255,255,255,.32)" }}>
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
              <button type="button" onClick={() => ui.openQuickUpdate(p.id)} className="h-9 shrink-0 rounded-full bg-ink px-4 text-[14px] font-semibold text-bg">Update</button>
            </div>
          ))}
        </section>
      )}

      <div className="mb-5 flex flex-col gap-2.5 md:flex-row md:items-center">
        <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! rounded-full! md:w-64" aria-label="Filter by job">
          <option value="">All jobs</option>
          {projects.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Segmented className="md:w-fit" value={range} onChange={setRange} options={[{ key: "today", label: "Today" }, { key: "week", label: "This week" }, { key: "all", label: "All" }]} />
      </div>

      {drafts.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-signal">Drafts</h2>
          <div className="space-y-3">{drafts.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )}

      {groups.length ? groups.map(([day, items]) => (
        <section key={day} className="mb-6">
          <h2 className="mb-2.5 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{day === t ? `Today · ${fmtDay(day).replace(/, \d{4}$/, "")}` : day === addDays(t, -1) ? `Yesterday · ${fmtDay(day).replace(/, \d{4}$/, "")}` : fmtDay(day)}</h2>
          <div className="space-y-3">{items.map((l) => <LogCard key={l.id} log={l} project={projects.find((p) => p.id === l.projectId)} photos={photos} />)}</div>
        </section>
      )) : !drafts.length && <Empty title={range !== "all" || pid ? "No logs in this view" : "No daily logs yet"} icon={<ClipboardList size={28} />}>Use Quick update for a 30-second note, or a full log for the whole day.</Empty>}
      </Split>
    </div>
  );
}
