"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, LayerGroup } from "leaflet";
import { useEffect, useRef } from "react";
import type { LatLng } from "@/lib/geo";
import type { Project, Settings } from "@/lib/types";
import { statusDef } from "@/lib/derive";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Leaflet map with one colored marker per project. Clicking the map while `placing` reports coordinates. */
export default function ProjectMap({ projects, settings, me, placing, onPlace, onSelect, focus }: {
  projects: Project[]; settings: Settings; me?: LatLng; placing?: boolean;
  onPlace?: (ll: LatLng) => void; onSelect?: (id: string) => void; focus?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const cb = useRef({ onPlace, onSelect, placing });
  cb.current = { onPlace, onSelect, placing };

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      L.current = mod;
      const m = mod.map(el.current, { zoomControl: true }).setView([45.52, -122.68], 10);
      mod.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      m.on("click", (e) => { if (cb.current.placing) cb.current.onPlace?.({ lat: e.latlng.lat, lng: e.latlng.lng }); });
      layer.current = mod.layerGroup().addTo(m);
      map.current = m;
      draw();
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fitted = useRef(false);
  function draw() {
    const mod = L.current, m = map.current, g = layer.current;
    if (!mod || !m || !g) return;
    g.clearLayers();
    const pts: [number, number][] = [];
    for (const p of projects) {
      if (p.lat == null || p.lng == null) continue;
      const color = statusDef(settings, p.status).color;
      const icon = mod.divIcon({
        className: "",
        html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>`,
        iconSize: [26, 26], iconAnchor: [13, 26],
      });
      const mk = mod.marker([p.lat, p.lng], { icon, title: p.name }).addTo(g);
      mk.bindTooltip(`<b>${esc(p.name)}</b><br>${esc(p.status)}`, { direction: "top", offset: [0, -24] });
      mk.on("click", () => cb.current.onSelect?.(p.id));
      pts.push([p.lat, p.lng]);
    }
    if (me) {
      mod.circleMarker([me.lat, me.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#2f6fed", fillOpacity: 1 }).addTo(g).bindTooltip("You");
      pts.push([me.lat, me.lng]);
    }
    const f = projects.find((p) => p.id === focus && p.lat != null);
    if (f) m.setView([f.lat!, f.lng!], 15);
    else if (pts.length && !fitted.current) { m.fitBounds(pts, { padding: [40, 40], maxZoom: 14 }); fitted.current = true; }
  }
  useEffect(draw);
  useEffect(() => { el.current?.style.setProperty("cursor", placing ? "crosshair" : ""); }, [placing]);

  return <div ref={el} className="h-full w-full" role="application" aria-label="Project map" />;
}
