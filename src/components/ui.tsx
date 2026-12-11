"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import Link from "next/link";
import { type ComponentProps, type ReactNode, useEffect } from "react";

export const cn = clsx;

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const btn = (v: BtnVariant, size: "sm" | "md" = "md") => cn(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition select-none disabled:opacity-50 disabled:pointer-events-none",
  size === "md" ? "h-11 px-4 text-[15px]" : "h-9 px-3 text-sm",
  v === "primary" && "bg-ink text-white hover:bg-ink-2",
  v === "secondary" && "bg-card border border-line text-ink hover:bg-hover",
  v === "ghost" && "text-ink hover:bg-hover",
  v === "danger" && "bg-danger-soft text-danger hover:bg-danger hover:text-white",
);

export function Button({ variant = "secondary", size, className, ...p }: ComponentProps<"button"> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <button type="button" className={cn(btn(variant, size), className)} {...p} />;
}
export function LinkButton({ variant = "secondary", size, className, ...p }: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <Link className={cn(btn(variant, size), className)} {...p} />;
}
export function IconButton({ className, label, ...p }: ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-2 hover:bg-hover", className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-line bg-card", className)} {...p} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-[17px] font-bold">{children}</h2>
      {action}
    </div>
  );
}

const field = "w-full rounded-xl border border-line bg-card px-3 py-2.5 text-ink placeholder:text-muted/70 outline-none focus:border-ink-2 focus:ring-2 focus:ring-ink/10";
export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-[88px] resize-y", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cn(field, "h-11 pr-8", className)} {...p} />;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Badge({ color, children, className }: { color?: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", !color && "bg-hover text-ink-2", className)}
      style={color ? { backgroundColor: color + "1f", color } : undefined}
    >
      {children}
    </span>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-hover", className)}>
      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-hover" />)}
    </div>
  );
}

export function Chip({ active, className, ...p }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn("h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition",
        active ? "border-ink bg-ink text-white" : "border-line bg-card text-ink-2 hover:bg-hover", className)}
      {...p}
    />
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
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className={cn("relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-bg shadow-xl md:rounded-3xl", wide ? "md:max-w-3xl" : "md:max-w-lg")}>
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <IconButton label="Close" onClick={onClose}><X size={20} /></IconButton>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="pb-safe flex gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={cn("relative h-11 shrink-0 px-3 text-[15px] font-semibold",
            value === t.key ? "text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-ink" : "text-muted hover:text-ink")}
        >
          {t.label}{t.count !== undefined && <span className="ml-1.5 text-xs text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{title}</h1>
        {subtitle && <div className="mt-1 text-[15px] text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">{children}</p>;
}

/* ---------- Inputs with the label inside the field (new design) ---------- */
const floatBox = "peer block w-full rounded-2xl border border-transparent bg-[#ebe8e1] px-4 text-[16px] text-ink outline-none transition focus:border-ink-2/40 focus:bg-card focus:ring-2 focus:ring-ink/10";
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
