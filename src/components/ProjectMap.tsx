"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, LayerGroup } from "leaflet";
import { useEffect, useRef } from "react";
import { statusDef } from "@/lib/derive";
import type { MapProps } from "./GoogleProjectMap";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** OpenStreetMap fallback used until a Google Maps key is configured. Same behaviour as the Google view. */
export default function ProjectMap({ projects, settings, route, onSelect, onMove, focus }: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const cb = useRef({ onSelect, onMove });
  cb.current = { onSelect, onMove };
  const fitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      L.current = mod;
      const m = mod.map(el.current).setView([45.52, -122.68], 10);
      mod.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      layer.current = mod.layerGroup().addTo(m);
      map.current = m;
      draw();
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const mod = L.current, m = map.current, g = layer.current;
    if (!mod || !m || !g) return;
    g.clearLayers();
    const pts: [number, number][] = [];
    for (const p of projects) {
      if (p.lat == null || p.lng == null) continue;
      const idx = route.indexOf(p.id);
      const color = statusDef(settings, p.status).color;
      const icon = mod.divIcon({
        className: "",
        html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);color:#fff;font:700 12px Arial">${idx >= 0 ? idx + 1 : ""}</span></div>`,
        iconSize: [28, 28], iconAnchor: [14, 28],
      });
      const mk = mod.marker([p.lat, p.lng], { icon, title: p.name, draggable: true, zIndexOffset: idx >= 0 ? 1000 - idx : 0 }).addTo(g);
      mk.bindTooltip(`<b>${esc(p.name)}</b><br>${esc(p.status)}`, { direction: "top", offset: [0, -26] });
      mk.on("click", () => cb.current.onSelect?.(p.id));
      mk.on("dragend", () => { const ll = mk.getLatLng(); cb.current.onMove?.(p.id, { lat: ll.lat, lng: ll.lng }); });
      pts.push([p.lat, p.lng]);
    }
    const path = route.map((id) => projects.find((p) => p.id === id)).filter((p) => p?.lat != null).map((p) => [p!.lat!, p!.lng!] as [number, number]);
    if (path.length > 1) mod.polyline(path, { color: "#26241f", weight: 3, dashArray: "6 8", opacity: 0.8 }).addTo(g);
    const f = projects.find((p) => p.id === focus && p.lat != null);
    if (f) m.setView([f.lat!, f.lng!], Math.max(m.getZoom(), 14));
    else if (pts.length && !fitted.current) { m.fitBounds(pts, { padding: [40, 40], maxZoom: 14 }); fitted.current = true; }
  }
  useEffect(draw);

  return <div ref={el} className="h-full w-full" role="application" aria-label="Project map" />;
}
