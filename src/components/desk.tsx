"use client";
/* Website (desktop) building blocks from the v2 design guide: master–detail tables, side panels, stat tiles. */
import { useRouter } from "next/navigation";
import { type ComponentProps, type ReactNode, useState } from "react";
import { addDays, dayKey, today } from "@/lib/dates";
import { useMediaQuery } from "@/lib/hooks";
import type { ScheduleEvent } from "@/lib/types";
import { Card, Eyebrow, cn } from "./ui";

export const initials = (name: string) =>
  name.replace(/^sample\s*[–-]\s*/i, "").replace(/\(sample\)/i, "").split(/[\s&]+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** Round initials avatar: ink, signal (one per view) or fill. */
export function Avatar({ name, tone = "fill", size = 44, className }: { name: string; tone?: "ink" | "signal" | "fill"; size?: number; className?: string }) {
  return (
    <span style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold",
        tone === "ink" ? "bg-ink text-bg" : tone === "signal" ? "bg-signal text-ink" : "bg-fill text-ink", className)}>
      {initials(name) || "·"}
    </span>
  );
}

/** Main column + a sticky side panel on wide screens (≥1280px). Below that the panel is hidden or stacked. */
export function Split({ children, side, sideOnSmall = "hidden" }: { children: ReactNode; side?: ReactNode; sideOnSmall?: "hidden" | "below" }) {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] xl:items-start xl:gap-5">
      <div className="min-w-0">{children}</div>
      {side && <aside className={cn("xl:sticky xl:top-24", sideOnSmall === "hidden" ? "hidden xl:block" : "mt-3 hidden md:block xl:mt-0")}>{side}</aside>}
    </div>
  );
}

export function Panel({ className, ...p }: ComponentProps<"div">) {
  return <Card className={cn("p-5 md:p-6", className)} {...p} />;
}

export function PanelLabel({ children }: { children: ReactNode }) {
  return <Eyebrow className="mb-3 text-[11px]">{children}</Eyebrow>;
}

/** Hairline divider inside a panel. */
export const PanelRule = () => <div className="my-5 border-t border-line" />;

/** Small grey stat tile used in side panels. */
export function MiniStat({ n, label, tone }: { n: number | string; label: string; tone?: "danger" }) {
  return (
    <div className="rounded-2xl bg-fill px-3.5 py-3">
      <p className={cn("font-display text-[26px] font-medium leading-none tracking-[-0.03em]", tone === "danger" && Number(n) > 0 && "text-danger")}>{n}</p>
      <p className="mt-1.5 text-[13px] text-muted">{label}</p>
    </div>
  );
}

/** Black time block (11 AM) or date block (14 DEC). */
export function TimeBlock({ e, date }: { e?: ScheduleEvent; date?: string }) {
  if (date) {
    const d = new Date(date + "T12:00:00");
    return (
      <div className="flex w-[58px] shrink-0 flex-col items-center justify-center rounded-xl bg-ink py-2 text-bg">
        <span className="font-display text-[20px] font-bold leading-none">{d.getDate()}</span>
        <span className="mt-0.5 text-[11px] font-semibold tracking-[0.08em]">{d.toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</span>
      </div>
    );
  }
  const [h, m] = (e?.time ?? "00:00").split(":").map(Number);
  return (
    <div className="flex w-[58px] shrink-0 flex-col items-center justify-center rounded-xl bg-ink py-2 text-bg">
      {e?.time ? <>
        <span className="font-display text-[20px] font-bold leading-none">{h % 12 || 12}{m ? <span className="text-[13px]">:{String(m).padStart(2, "0")}</span> : null}</span>
        <span className="mt-0.5 text-[11px] font-semibold tracking-[0.08em]">{h < 12 ? "AM" : "PM"}</span>
      </> : <span className="text-[11px] font-semibold tracking-[0.08em]">ALL DAY</span>}
    </div>
  );
}

/** Monday-first week containing `day`. */
export function weekDays(day = today()) {
  const d = new Date(day + "T12:00:00");
  const offset = (d.getDay() + 6) % 7;
  const start = addDays(day, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const weekRange = (days: string[]) => {
  const f = (s: string, withMonth: boolean) => new Date(s + "T12:00:00").toLocaleDateString("en-US", withMonth ? { month: "short", day: "numeric" } : { day: "numeric" });
  const sameMonth = days[0].slice(5, 7) === days[6].slice(5, 7);
  return `${f(days[0], true)} – ${f(days[6], !sameMonth)}`;
};

/** M T W T F S S strip; today in ink, a Signal dot under days that have something on. */
export function WeekStrip({ marked, selected, onSelect }: { marked: Set<string>; selected?: string; onSelect?: (d: string) => void }) {
  const t = today();
  const days = weekDays(selected ?? t);
  return (
    <div className="grid grid-cols-7 gap-1">
      {days.map((d) => {
        const on = d === (selected ?? t);
        const dt = new Date(d + "T12:00:00");
        return (
          <button key={d} type="button" onClick={() => onSelect?.(d)} aria-pressed={on}
            aria-label={dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            className={cn("relative flex flex-col items-center gap-1 rounded-2xl py-2.5", on ? "bg-ink text-bg" : "hover:bg-fill", d === t && !on && "ring-1 ring-line-strong")}>
            <span className={cn("text-[11px] font-semibold", on ? "text-bg/80" : "text-muted")}>{dt.toLocaleDateString("en-US", { weekday: "narrow" })}</span>
            <span className="font-display text-[20px] font-medium leading-none">{dt.getDate()}</span>
            <span className={cn("h-1.5 w-1.5 rounded-full", marked.has(d) ? "bg-signal" : "bg-transparent")} />
          </button>
        );
      })}
    </div>
  );
}

/** "Today" / "Yesterday" / "Dec 10" for a timestamp. */
export function dayLabel(iso?: string) {
  if (!iso) return "—";
  const k = dayKey(iso), t = today();
  if (k === t) return "Today";
  if (k === addDays(t, -1)) return "Yesterday";
  return new Date(k + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Row selection for master–detail tables. On wide screens a click selects the row (panel shows it);
 * on smaller screens it opens `href` instead.
 */
export function useMasterDetail(firstId?: string) {
  const wide = useMediaQuery("(min-width: 1280px)");
  const router = useRouter();
  const [sel, setSel] = useState<string>();
  const selected = sel ?? firstId;
  const open = (id: string, href?: string, fallback?: () => void) => {
    if (wide) setSel(id);
    else if (href) router.push(href);
    else fallback?.();
  };
  return { wide, selected, setSelected: setSel, open };
}

/** Desktop data table shell: header row + rows with hairlines; selected row tinted. */
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden px-3 pb-2 pt-1", className)}>
      <table className="w-full text-left">
        <thead><tr className="text-[13px] text-muted">{head.map((h, i) => <th key={i} className="px-3 pb-3 pt-4 font-medium">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </Card>
  );
}

export function Row({ selected, onOpen, children, label }: { selected?: boolean; onOpen: () => void; children: ReactNode; label: string }) {
  return (
    <tr tabIndex={0} aria-selected={selected} aria-label={label} onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      className={cn("cursor-pointer border-t border-line outline-none transition focus-visible:bg-fill", selected ? "bg-fill/70" : "hover:bg-fill/40")}>
      {children}
    </tr>
  );
}

export const Td = ({ className, ...p }: ComponentProps<"td">) => <td className={cn("px-3 py-3.5 align-middle", className)} {...p} />;
