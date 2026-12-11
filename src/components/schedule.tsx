"use client";
import { TriangleAlert } from "lucide-react";
import type { DragEvent } from "react";
import { saveEvent } from "@/lib/actions";
import type { Project, ScheduleEvent } from "@/lib/types";
import { EVENT_TYPES } from "@/lib/types";
import { cn } from "./ui";
import { useUI } from "./ui-context";

const PROJECT_COLORS = ["#3f7d5c", "#5b7fa6", "#b5803a", "#8a5ea8", "#2f7a86", "#a0603a", "#6f6aa8", "#7d6b3f"];
export function projectColor(id?: string) {
  if (!id) return "#8a8478";
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PROJECT_COLORS[h % PROJECT_COLORS.length];
}
export const typeColor = (t: ScheduleEvent["type"]) => EVENT_TYPES.find((x) => x.key === t)?.color ?? "#8a8478";
export const typeLabel = (t: ScheduleEvent["type"]) => EVENT_TYPES.find((x) => x.key === t)?.label ?? t;

export function fmtHM(t?: string) {
  if (!t) return "All day";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function EventChip({ e, projects, conflict, compact }: { e: ScheduleEvent; projects: Project[]; conflict?: boolean; compact?: boolean }) {
  const ui = useUI();
  const p = projects.find((x) => x.id === e.projectId);
  const onDragStart = (ev: DragEvent) => { ev.dataTransfer.setData("text/event-id", e.id); ev.dataTransfer.effectAllowed = "move"; };
  return (
    <button type="button" draggable onDragStart={onDragStart} onClick={() => ui.openEventForm(e)}
      title={`${e.title}${p ? " · " + p.name : ""}`}
      className={cn("block w-full overflow-hidden rounded-lg border-l-4 bg-card text-left shadow-sm ring-1 ring-line hover:ring-line-strong", compact ? "px-1.5 py-0.5" : "px-2.5 py-1.5", e.done && "opacity-50")}
      style={{ borderLeftColor: projectColor(e.projectId) }}>
      <span className={cn("flex items-center gap-1 font-semibold", compact ? "text-[11px]" : "text-sm", e.done && "line-through")}>
        {conflict && <TriangleAlert size={compact ? 11 : 13} className="shrink-0 text-warn" aria-label="Overlaps another event" />}
        <span className="truncate">{!compact && e.time ? `${fmtHM(e.time)} · ` : ""}{e.title}</span>
      </span>
      {!compact && (
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: typeColor(e.type) }} />
          <span className="truncate">{typeLabel(e.type)}{p ? ` · ${p.name}` : ""}{e.contractor ? ` · ${e.contractor}` : ""}</span>
        </span>
      )}
    </button>
  );
}

/** Drop target that moves a dragged event to `date` (and optional `time`). */
export function useDrop(events: ScheduleEvent[]) {
  return (date: string, time?: string) => ({
    onDragOver: (ev: DragEvent) => { if (ev.dataTransfer.types.includes("text/event-id")) { ev.preventDefault(); (ev.currentTarget as HTMLElement).dataset.over = "1"; } },
    onDragLeave: (ev: DragEvent) => { delete (ev.currentTarget as HTMLElement).dataset.over; },
    onDrop: (ev: DragEvent) => {
      ev.preventDefault();
      delete (ev.currentTarget as HTMLElement).dataset.over;
      const id = ev.dataTransfer.getData("text/event-id");
      const e = events.find((x) => x.id === id);
      if (!e) return;
      const next = { ...e, date, ...(time !== undefined ? { time } : {}) };
      if (next.date !== e.date || next.time !== e.time) saveEvent(next);
    },
  });
}
