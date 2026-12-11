"use client";
import { ArrowDown, ArrowUp, Navigation, Plus, Route, Shuffle, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatusBadge } from "@/components/bits";
import { Button, Card, Chip, ErrorText, Loading, PageHeader, cn } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { updateProject } from "@/lib/actions";
import { distanceMiles, isActive, isCompleted } from "@/lib/derive";
import { GOOGLE_MAPS_KEY, MAX_ROUTE_STOPS, geocode, googleDirections, googleRoute, shortestOrder } from "@/lib/geo";
import { useSettings, useTable } from "@/lib/hooks";
import type { Project } from "@/lib/types";

const loading = () => <div className="h-full animate-pulse bg-hover" />;
const MapView = GOOGLE_MAPS_KEY
  ? dynamic(() => import("@/components/GoogleProjectMap"), { ssr: false, loading })
  : dynamic(() => import("@/components/ProjectMap"), { ssr: false, loading });

type F = "active" | "all" | "completed";
const ROUTE_KEY = "recon-route";

export default function MapPage() {
  const ui = useUI();
  const settings = useSettings();
  const projects = useTable("projects");
  const [filter, setFilter] = useState<F>("active");
  const [status, setStatus] = useState("");
  const [route, setRoute] = useState<string[]>([]);
  const [focus, setFocus] = useState<string>();
  const [err, setErr] = useState("");
  const [placing, setPlacing] = useState(0);
  const tried = useRef(new Set<string>());

  // Remember the route being built on this device (e.g. between morning and the drive).
  useEffect(() => { try { setRoute(JSON.parse(localStorage.getItem(ROUTE_KEY) ?? "[]")); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem(ROUTE_KEY, JSON.stringify(route)); } catch {} }, [route]);

  // Place pins automatically from job addresses (Google key only). Hand-placed pins are left alone.
  useEffect(() => {
    if (!GOOGLE_MAPS_KEY || !projects) return;
    const todo = projects.filter((p) => !p.archived && p.address.trim() && !p.pinManual && (p.lat == null || p.geoAddress !== p.address.trim()) && !tried.current.has(p.id + p.address));
    if (!todo.length) return;
    let alive = true;
    (async () => {
      setPlacing(todo.length);
      for (const p of todo) {
        tried.current.add(p.id + p.address);
        try {
          const ll = await geocode(p.address);
          await updateProject(p.id, { ...ll, geoAddress: p.address.trim() }, true);
        } catch (e) { if (alive) setErr(`${p.name}: ${(e as Error).message}`); }
        if (alive) setPlacing((n) => n - 1);
      }
    })();
    return () => { alive = false; };
  }, [projects]);

  const list = useMemo(() => {
    let l = (projects ?? []).filter((p) => !p.archived);
    if (filter === "active") l = l.filter((p) => isActive(p, settings));
    if (filter === "completed") l = l.filter((p) => isCompleted(p));
    if (status) l = l.filter((p) => p.status === status);
    return [...l].sort((a, b) => a.name.localeCompare(b.name));
  }, [projects, filter, status, settings]);

  if (!projects) return <Loading />;
  const byId = (id: string) => projects.find((p) => p.id === id);
  const stops = route.map(byId).filter((p): p is Project => !!p && !p.archived);
  const statuses = [...new Set((projects ?? []).filter((p) => !p.archived).map((p) => p.status))];
  const unplaced = list.filter((p) => p.lat == null);

  const toggleStop = (id: string) => {
    if (route.includes(id)) setRoute(route.filter((x) => x !== id));
    else if (stops.length >= MAX_ROUTE_STOPS) setErr(`Google Maps routes allow up to ${MAX_ROUTE_STOPS} stops.`);
    else { setErr(""); setRoute([...route, id]); }
  };
  const move = (i: number, d: number) => {
    const r = stops.map((s) => s.id); const j = i + d;
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]]; setRoute(r);
  };
  const shortest = () => setRoute(shortestOrder(stops, (a, b) => distanceMiles(a, b)).map((s) => s.id));
  const onMove = async (id: string, ll: { lat: number; lng: number }) => {
    await updateProject(id, { ...ll, pinManual: true }, true);
    ui.toast("Pin moved");
  };
  const routeUrl = googleRoute(stops);

  return (
    <div>
      <PageHeader title="Map" subtitle="Find job sites and build a driving route" />
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(["active", "all", "completed"] as F[]).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ active: "Active", all: "All open", completed: "Completed" }[f]}</Chip>)}
        <span className="mx-1 w-px shrink-0 bg-line" />
        {statuses.map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(status === s ? "" : s)}>{s}</Chip>)}
      </div>
      <ErrorText>{err}</ErrorText>
      {placing > 0 && <p className="mb-2 text-sm text-muted">Placing {placing} job{placing > 1 ? "s" : ""} on the map…</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="relative z-0 h-[50dvh] overflow-hidden lg:h-[72dvh]">
          <MapView projects={list} settings={settings} route={stops.map((s) => s.id)} onSelect={setFocus} onMove={onMove} focus={focus} />
        </Card>

        <div className="space-y-4 lg:max-h-[72dvh] lg:overflow-y-auto">
          <Card className="p-3">
            <div className="mb-2 flex items-center gap-2">
              <Route size={18} />
              <p className="flex-1 font-bold">Today&apos;s route</p>
              {stops.length > 0 && <button type="button" onClick={() => setRoute([])} className="text-sm font-semibold text-muted hover:text-ink">Clear</button>}
            </div>
            {stops.length ? (
              <ol className="space-y-1.5">
                {stops.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-xl bg-bg px-2 py-1.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
                    <button type="button" onClick={() => setFocus(p.id)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-semibold">{p.name}</span>
                      <span className="block truncate text-xs text-muted">{p.address || "No address"}</span>
                    </button>
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1 text-muted hover:bg-hover disabled:opacity-30"><ArrowUp size={15} /></button>
                    <button type="button" aria-label="Move down" disabled={i === stops.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1 text-muted hover:bg-hover disabled:opacity-30"><ArrowDown size={15} /></button>
                    <button type="button" aria-label="Remove stop" onClick={() => toggleStop(p.id)} className="rounded-lg p-1 text-muted hover:bg-hover"><X size={15} /></button>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted">Tap <b>Add to route</b> on the jobs you&apos;re visiting, then open the route in Google Maps.</p>}
            {stops.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={routeUrl} target="_blank" rel="noreferrer" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[15px] font-semibold text-white hover:bg-ink-2">
                  <Navigation size={18} /> Open route in Google Maps
                </a>
                {stops.length >= 3 && <Button onClick={shortest} title="Keep stop 1 first and order the rest by distance"><Shuffle size={17} /> Shortest order</Button>}
              </div>
            )}
            {stops.length > 0 && <p className="mt-2 text-xs text-muted">Google Maps starts from your current location. Stop 1 is visited first.</p>}
          </Card>

          {list.map((p) => {
            const onRoute = route.includes(p.id);
            return (
              <Card key={p.id} className={cn("p-3", focus === p.id && "border-ink")}>
                <button type="button" onClick={() => setFocus(p.id)} className="block w-full text-left">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="truncate text-sm text-muted">{p.address || "No address — add one to place it on the map"}</p>
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={p.status} />
                  {p.lat == null && p.address && <span className="text-xs text-muted">{GOOGLE_MAPS_KEY ? "not found yet" : "not on map"}</span>}
                  <Link href={`/project?id=${p.id}`} className="ml-auto text-sm font-semibold hover:underline">Open</Link>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(p.address || p.lat != null) && <>
                    <button type="button" onClick={() => toggleStop(p.id)} className={cn("inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold", onRoute ? "border-ink bg-ink text-white" : "border-line hover:bg-hover")}>
                      {onRoute ? <><X size={13} /> Stop {route.indexOf(p.id) + 1}</> : <><Plus size={13} /> Add to route</>}
                    </button>
                    <a href={googleDirections(p.address, p)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold hover:bg-hover"><Navigation size={13} /> Directions</a>
                  </>}
                </div>
              </Card>
            );
          })}
          {!list.length && <p className="text-sm text-muted">No projects match.</p>}
          {unplaced.length > 0 && !GOOGLE_MAPS_KEY && <p className="px-1 text-xs text-muted">{unplaced.length} job{unplaced.length > 1 ? "s" : ""} not on the map. Pins are placed automatically from addresses once Google Maps is connected.</p>}
          <p className="px-1 text-xs text-muted">Drag a pin to correct its position.</p>
        </div>
      </div>
    </div>
  );
}
