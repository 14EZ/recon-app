"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import Link from "next/link";
import { type ComponentProps, type ReactNode, useEffect } from "react";

export const cn = clsx;

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "signal" | "surface";
const btn = (v: BtnVariant, size: "sm" | "md" = "md") => cn(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition select-none active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none",
  size === "md" ? "h-11 px-5 text-[14px]" : "h-9 px-4 text-[13px]",
  v === "primary" && "bg-ink text-bg hover:bg-ink/85",
  v === "secondary" && "bg-fill text-ink hover:bg-hover",
  v === "surface" && "bg-card text-ink hover:bg-hover",
  v === "signal" && "bg-signal text-ink hover:brightness-95",
  v === "ghost" && "text-ink hover:bg-fill",
  v === "danger" && "bg-danger-soft text-danger hover:bg-danger hover:text-white",
);

/** Pill buttons: ink = the action, fill = secondary, signal = capture. */
export function Button({ variant = "secondary", size, className, ...p }: ComponentProps<"button"> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <button type="button" className={cn(btn(variant, size), className)} {...p} />;
}
export function LinkButton({ variant = "secondary", size, className, ...p }: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <Link className={cn(btn(variant, size), className)} {...p} />;
}
export function IconButton({ className, label, ...p }: ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-fill", className)} {...p} />;
}
/** 44px round button on a white (or fill) circle: menu, sync, call, message. */
export function RoundButton({ className, label, tone = "card", ...p }: ComponentProps<"button"> & { label: string; tone?: "card" | "fill" }) {
  return <button type="button" aria-label={label} title={label} className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition hover:brightness-95", tone === "card" ? "bg-card" : "bg-fill", className)} {...p} />;
}
export const roundLink = (tone: "card" | "fill" = "fill") => cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition hover:brightness-95", tone === "card" ? "bg-card" : "bg-fill");

/** White surface, no border, soft radius (22 on phones, 28 on desktop). */
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-[22px] bg-card md:rounded-[28px]", className)} {...p} />;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[12px] font-semibold uppercase tracking-[0.12em] text-muted", className)}>{children}</p>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-2">
      <h2 className="font-display text-[19px] font-medium md:text-[22px]">{children}</h2>
      {action && <div className="text-[13px] font-semibold text-muted [&_a:hover]:text-ink [&_button:hover]:text-ink">{action}</div>}
    </div>
  );
}

const field = "w-full rounded-2xl border border-transparent bg-fill px-4 py-2.5 text-ink outline-none transition focus:border-ink/20 focus:bg-card focus:ring-2 focus:ring-ink/10";
export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(field, "h-12", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-[88px] resize-y", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cn(field, "h-12 pr-8", className)} {...p} />;
}
/** Pill search field, white on the ground. */
export function SearchField({ className, ...p }: ComponentProps<"input">) {
  return (
    <label className={cn("flex h-12 items-center gap-2.5 rounded-full bg-card px-4 text-muted focus-within:ring-2 focus-within:ring-ink/10", className)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
      <input type="search" className="w-full min-w-0 border-0 bg-transparent text-[15px] text-ink outline-none" {...p} />
    </label>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export type Tone = "urgent" | "alert" | "amber" | "violet" | "neutral" | "ink";
const TONES: Record<Tone, string> = {
  urgent: "bg-signal-soft text-danger",
  alert: "border border-[#F2C9B8] text-danger",
  amber: "bg-warn-soft text-warn",
  violet: "bg-info-soft text-info",
  neutral: "bg-fill text-ink-2",
  ink: "bg-ink text-bg",
};
/** Status chip. `color` (custom status colour) renders as a soft tint; `tone` uses the system palette. */
export function Badge({ color, tone, children, className }: { color?: string; tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12px] font-semibold leading-tight", !color && TONES[tone ?? "neutral"], className)}
      style={color ? { backgroundColor: `color-mix(in srgb, ${color} 14%, white)`, color: `color-mix(in srgb, ${color} 85%, black)` } : undefined}
    >
      {children}
    </span>
  );
}

/** Small count bubble (menu, section titles). */
export function Count({ n, tone = "urgent" }: { n: number; tone?: "urgent" | "signal" | "light" | "neutral" }) {
  if (!n) return null;
  return (
    <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
      tone === "urgent" && "bg-signal-soft text-danger", tone === "signal" && "bg-signal text-ink",
      tone === "light" && "bg-bg text-ink", tone === "neutral" && "bg-fill text-ink-2")}>{n}</span>
  );
}

export function Progress({ value, className, label }: { value: number; className?: string; label?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  const bar = (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-line", !label && className)}>
      <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${v}%` }} />
    </div>
  );
  if (!label) return bar;
  return <div className={cn("flex items-center gap-2.5", className)}>{bar}<span className="w-10 shrink-0 text-right font-display text-[14px] font-medium">{v}%</span></div>;
}

/** Toggle: ink track with a Signal knob when on (v2), soft grey when off. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("flex h-8 w-[52px] shrink-0 items-center rounded-full p-[3px] transition", checked ? "justify-end bg-ink" : "justify-start bg-line-strong/60")}>
      <span className={cn("h-[26px] w-[26px] rounded-full shadow-sm", checked ? "bg-signal" : "bg-white")} />
    </button>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[22px] bg-card px-6 py-10 text-center md:rounded-[28px]">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-fill text-ink">{icon}</div>}
      <p className="font-display text-[19px] font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-[14px] text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-[22px] bg-card/70" />)}
    </div>
  );
}

/** Filter pill: active = ink, otherwise white. */
export function Chip({ active, className, ...p }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn("h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition",
        active ? "bg-ink text-bg" : "bg-card text-ink hover:bg-hover", className)}
      {...p}
    />
  );
}

/** Segmented control (Open / Starred / Done…). */
export function Segmented<T extends string>({ options, value, onChange, className }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-track p-1", className)}>
      {options.map((o) => (
        <button key={o.key} type="button" role="tab" aria-selected={value === o.key} onClick={() => onChange(o.key)}
          className={cn("h-[38px] min-w-fit flex-1 whitespace-nowrap rounded-full px-3.5 text-[13px] transition",
            value === o.key ? "bg-card font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)]" : "text-ink-2 hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Bottom sheet on mobile, centered dialog on desktop. */
export function Sheet({ open, onClose, title, children, footer, wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", h); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overscroll-none md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cn("relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-card shadow-2xl md:rounded-[28px]", wide ? "md:max-w-3xl" : "md:max-w-lg")}>
        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-5">
          <h2 className="font-display text-[22px] font-medium">{title}</h2>
          <RoundButton label="Close" tone="fill" onClick={onClose}><X size={20} /></RoundButton>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-3">{children}</div>
        {footer && <div className="pb-safe flex gap-2 px-5 pb-5 pt-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Section tabs (project workspace): segmented pills, scroll sideways on phones. */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div className="flex gap-1 rounded-full bg-track p-1">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
            className={cn("h-[38px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] transition",
              value === t.key ? "bg-card font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)]" : "text-ink-2 hover:text-ink")}>
            {t.label}{t.count !== undefined && <span className="ml-1.5 text-[11px] text-muted">{t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow, actions }: { title: string; subtitle?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1 md:mb-6">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow>}
        <h1 className="font-display text-[30px] font-medium leading-[1.05] tracking-[-0.03em] md:text-[44px]">{title}</h1>
        {subtitle && <div className="mt-1.5 text-[14px] text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-2.5 text-[14px] font-semibold text-danger">{children}</p>;
}

/* ---------- Inputs with the label inside the field (new design) ---------- */
const floatBox = "peer block w-full rounded-2xl border border-transparent bg-fill px-4 text-[16px] text-ink outline-none transition focus:border-ink-2/40 focus:bg-card focus:ring-2 focus:ring-ink/10";
const floatLabel = "pointer-events-none absolute left-4 text-muted transition-all";

/** Text input; label sits inside like a placeholder and shrinks to the top when filled. */
export function FloatInput({ label, className, ...p }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={cn("relative block", className)}>
      <input placeholder=" " className={cn(floatBox, "h-14 pb-1.5 pt-5")} {...p} />
      <span className={cn(floatLabel, "top-2 text-xs peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-[16px] peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-xs")}>{label}</span>
    </label>
  );
}

export function FloatTextarea({ label, className, ...p }: ComponentProps<"textarea"> & { label: string }) {
  return (
    <label className={cn("relative block", className)}>
      <textarea placeholder=" " className={cn(floatBox, "min-h-28 resize-none pb-3 pt-6")} {...p} />
      <span className={cn(floatLabel, "top-2 text-xs peer-placeholder-shown:top-4 peer-placeholder-shown:text-[16px] peer-focus:top-2 peer-focus:text-xs")}>{label}</span>
    </label>
  );
}

/** Select with a small label above the chosen value, inside the field. */
export function FloatSelect({ label, className, children, ...p }: ComponentProps<"select"> & { label: string }) {
  return (
    <label className={cn("relative block", className)}>
      <select className={cn(floatBox, "h-14 appearance-none pb-1.5 pr-10 pt-5")} {...p}>{children}</select>
      <span className={cn(floatLabel, "top-2 text-xs")}>{label}</span>
      <svg aria-hidden viewBox="0 0 10 6" className="pointer-events-none absolute right-4 top-1/2 h-2 w-3 -translate-y-1/2 fill-muted"><path d="M0 0h10L5 6z" /></svg>
    </label>
  );
}
