"use client";
import { Crosshair, LocateFixed, MapPin, Navigation, Search } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/bits";
import { Button, Card, Chip, ErrorText, Loading, PageHeader, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { updateProject } from "@/lib/actions";
import { distanceMiles, isActive, isCompleted } from "@/lib/derive";
import { appleDirections, geocode, getPosition, googleDirections, type LatLng } from "@/lib/geo";
import { useSettings, useTable } from "@/lib/hooks";

const ProjectMap = dynamic(() => import("@/components/ProjectMap"), { ssr: false, loading: () => <div className="h-full animate-pulse bg-hover" /> });

type F = "active" | "all" | "completed";

export default function MapPage() {
  const ui = useUI();
  const settings = useSettings();
  const projects = useTable("projects");
  const [filter, setFilter] = useState<F>("active");
  const [status, setStatus] = useState("");
  const [me, setMe] = useState<LatLng>();
  const [placing, setPlacing] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string>();

  const list = useMemo(() => {
    let l = (projects ?? []).filter((p) => !p.archived);
    if (filter === "active") l = l.filter((p) => isActive(p, settings));
    if (filter === "completed") l = l.filter((p) => isCompleted(p));
    if (status) l = l.filter((p) => p.status === status);
    const withD = l.map((p) => ({ p, d: me && p.lat != null ? distanceMiles(me, { lat: p.lat, lng: p.lng! }) : undefined }));
    return withD.sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.p.name.localeCompare(b.p.name));
  }, [projects, filter, status, me, settings]);

  if (!projects) return <Loading />;
  const missing = list.filter(({ p }) => p.lat == null);
  const statuses = [...new Set(list.map(({ p }) => p.status))];

  const nearMe = async () => {
    setErr(""); setBusy("me");
    try { setMe(await getPosition()); } catch (e) { setErr((e as Error).message); } finally { setBusy(undefined); }
  };
  const locate = async (id: string, address: string) => {
    if (!address.trim()) { setErr("Add an address to this project first, or drop a pin."); return; }
    if (!confirm(`Look up “${address}” on OpenStreetMap to place it on the map? The address is sent to OpenStreetMap's public lookup service.`)) return;
    setErr(""); setBusy(id);
    try { const ll = await geocode(address); await updateProject(id, ll, true); setFocus(id); ui.toast("Placed on map"); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(undefined); }
  };
  const place = async (ll: LatLng) => {
    if (!placing) return;
    await updateProject(placing, ll, true);
    setFocus(placing); setPlacing(undefined); ui.toast("Pin saved");
  };

  return (
    <div>
      <PageHeader title="Map" subtitle="Job sites, status and directions"
        actions={<Button onClick={nearMe} disabled={busy === "me"}><LocateFixed size={18} /> {me ? "Update my location" : "Nearby jobs"}</Button>} />
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(["active", "all", "completed"] as F[]).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ active: "Active", all: "All open", completed: "Completed" }[f]}</Chip>)}
        <span className="mx-1 w-px shrink-0 bg-line" />
        {statuses.map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(status === s ? "" : s)}>{s}</Chip>)}
      </div>
      <ErrorText>{err}</ErrorText>
      {placing && (
        <p className="mb-2 rounded-xl bg-info-soft px-3 py-2 text-sm font-semibold text-info">
          Tap the map where “{projects.find((p) => p.id === placing)?.name}” is. <button type="button" className="underline" onClick={() => setPlacing(undefined)}>Cancel</button>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className={cn("relative z-0 h-[55dvh] overflow-hidden lg:h-[70dvh]", placing && "ring-2 ring-info")}>
          <ProjectMap projects={list.map((x) => x.p)} settings={settings} me={me} placing={!!placing} onPlace={place} onSelect={setFocus} focus={focus} />
        </Card>
        <div className="space-y-2 lg:max-h-[70dvh] lg:overflow-y-auto">
          {list.map(({ p, d }) => (
            <Card key={p.id} className={cn("p-3", focus === p.id && "border-ink")}>
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => setFocus(p.id)} className="min-w-0 flex-1 text-left">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="truncate text-sm text-muted">{p.address || "No address"}</p>
                </button>
                {d !== undefined && <span className="shrink-0 text-sm font-bold">{d < 10 ? d.toFixed(1) : Math.round(d)} mi</span>}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={p.status} />
                <Link href={`/project?id=${p.id}`} className="ml-auto text-sm font-semibold hover:underline">Open</Link>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(p.address || p.lat != null) && <>
                  <a href={googleDirections(p.address, p)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold hover:bg-hover"><Navigation size={13} /> Google Maps</a>
                  <a href={appleDirections(p.address, p)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold hover:bg-hover"><Navigation size={13} /> Apple Maps</a>
                </>}
                {p.lat == null && <>
                  <button type="button" onClick={() => locate(p.id, p.address)} disabled={busy === p.id} className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold hover:bg-hover"><Search size={13} /> {busy === p.id ? "Finding…" : "Find on map"}</button>
                  <button type="button" onClick={() => setPlacing(p.id)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold hover:bg-hover"><Crosshair size={13} /> Drop pin</button>
                </>}
                {p.lat != null && <button type="button" onClick={() => setPlacing(p.id)} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-hover"><MapPin size={13} /> Move pin</button>}
              </div>
            </Card>
          ))}
          {!list.length && <p className="text-sm text-muted">No projects match.</p>}
          {missing.length > 0 && <p className="px-1 text-xs text-muted">{missing.length} job{missing.length > 1 ? "s" : ""} not on the map yet — use “Find on map” or “Drop pin”.</p>}
        </div>
      </div>
    </div>
  );
}
