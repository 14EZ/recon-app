"use client";
import { useEffect, useRef, useState } from "react";
import { statusDef } from "@/lib/derive";
import { type LatLng, loadGoogleMaps } from "@/lib/geo";
import type { Project, Settings } from "@/lib/types";

export interface MapProps {
  projects: Project[]; settings: Settings; route: string[];
  onSelect?: (id: string) => void; onMove?: (id: string, ll: LatLng) => void; focus?: string;
}

const pinSvg = (color: string, label?: string) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 34 44"><path d="M17 43C17 43 32 27 32 16A15 15 0 1 0 2 16C2 27 17 43 17 43Z" fill="${color}" stroke="white" stroke-width="3"/>` +
    (label ? `<text x="17" y="21" text-anchor="middle" font-family="Arial" font-weight="700" font-size="14" fill="white">${label}</text>` : `<circle cx="17" cy="16" r="5" fill="white"/>`) +
    `</svg>`)}`;

/** Google Maps view: one pin per job (numbered when on the route); pins can be dragged to fix placement. */
export default function GoogleProjectMap({ projects, settings, route, onSelect, onMove, focus }: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef(new Map<string, google.maps.Marker>());
  const line = useRef<google.maps.Polyline | null>(null);
  const fitted = useRef(false);
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const cb = useRef({ onSelect, onMove });
  cb.current = { onSelect, onMove };

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then((maps) => {
      if (cancelled || !el.current) return;
      map.current = new maps.Map(el.current, {
        center: { lat: 45.52, lng: -122.68 }, zoom: 10, clickableIcons: false,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: true, gestureHandling: "greedy",
      });
      setReady(true);
    }).catch((e) => setErr((e as Error).message));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const seen = new Set<string>();
    const bounds = new google.maps.LatLngBounds();
    for (const p of projects) {
      if (p.lat == null || p.lng == null) continue;
      seen.add(p.id);
      const idx = route.indexOf(p.id);
      const icon = { url: pinSvg(statusDef(settings, p.status).color, idx >= 0 ? String(idx + 1) : undefined), scaledSize: new google.maps.Size(34, 44), anchor: new google.maps.Point(17, 43) };
      let mk = markers.current.get(p.id);
      if (!mk) {
        mk = new google.maps.Marker({ map: m, draggable: true });
        mk.addListener("click", () => cb.current.onSelect?.(p.id));
        mk.addListener("dragend", (e: google.maps.MapMouseEvent) => e.latLng && cb.current.onMove?.(p.id, { lat: e.latLng.lat(), lng: e.latLng.lng() }));
        markers.current.set(p.id, mk);
      }
      mk.setPosition({ lat: p.lat, lng: p.lng });
      mk.setIcon(icon);
      mk.setTitle(`${p.name} — ${p.status}`);
      mk.setZIndex(idx >= 0 ? 100 - idx : 1);
      bounds.extend({ lat: p.lat, lng: p.lng });
    }
    for (const [id, mk] of markers.current) if (!seen.has(id)) { mk.setMap(null); markers.current.delete(id); }

    // Straight dashed line in stop order (the real driving route is drawn by Google Maps when opened).
    const path = route.map((id) => projects.find((p) => p.id === id)).filter((p) => p?.lat != null).map((p) => ({ lat: p!.lat!, lng: p!.lng! }));
    line.current?.setMap(null);
    if (path.length > 1) {
      line.current = new google.maps.Polyline({
        map: m, path, strokeOpacity: 0,
        icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 0.8, strokeColor: "#26241f", scale: 3 }, offset: "0", repeat: "14px" }],
      });
    }
    const f = projects.find((p) => p.id === focus && p.lat != null);
    if (f) { m.panTo({ lat: f.lat!, lng: f.lng! }); if ((m.getZoom() ?? 0) < 14) m.setZoom(14); }
    else if (!fitted.current && !bounds.isEmpty()) { m.fitBounds(bounds, 60); fitted.current = true; }
  }, [ready, projects, route, focus, settings]);

  if (err) return <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted">{err}. Check the Google Maps key and that the Maps JavaScript API is enabled.</div>;
  return <div ref={el} className="h-full w-full" role="application" aria-label="Project map" />;
}
