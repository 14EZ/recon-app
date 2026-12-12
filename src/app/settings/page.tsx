"use client";
import { Bell, ChevronRight, Database, Smartphone, Target } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card, Eyebrow, PageHeader, Switch } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { store } from "@/lib/data";
import { useSettings } from "@/lib/hooks";

/** Phone: eyebrow above a card. Website: the title sits inside the card (v2 design). */
function Group({ label, children, bare }: { label: string; children: ReactNode; bare?: boolean }) {
  if (bare) return (
    <section>
      <Eyebrow className="mb-2 px-1 text-[11px]">{label}</Eyebrow>
      {children}
    </section>
  );
  return (
    <section>
      <Eyebrow className="mb-2 px-1 text-[11px] md:hidden">{label}</Eyebrow>
      <Card className="overflow-hidden md:px-3 md:pb-2 md:pt-5">
        <h2 className="hidden px-4 pb-1 font-display text-[22px] font-medium md:block">{label}</h2>
        {children}
      </Card>
    </section>
  );
}

function Row({ href, title, sub, value, icon }: { href?: string; title: string; sub?: string; value?: string; icon?: ReactNode }) {
  const inner = (
    <>
      {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="block text-[13px] text-muted">{sub}</span>}
      </span>
      {value && <span className="text-[15px] text-muted">{value}</span>}
      {href && <ChevronRight size={18} className="shrink-0 text-muted" />}
    </>
  );
  const cls = "flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0 md:py-4";
  return href ? <Link href={href} className={`${cls} hover:bg-fill/60`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

export default function SettingsPage() {
  const s = useSettings();
  const ui = useUI();
  const toggle = async (v: boolean) => { await store.saveSettings({ ...s, remindMissingUpdates: v }); ui.toast("Saved"); };
  return (
    <div className="max-w-2xl md:max-w-none">
      <PageHeader eyebrow="Preferences" title="Settings" />
      <div className="space-y-5 md:space-y-4">
        <Group label="Reminders">
          <div className="flex items-center gap-4 px-4 py-3.5">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Missing daily update reminders</span>
              <span className="block text-[13px] text-muted">Flag active jobs without an update today in My Stuff</span>
            </span>
            <Switch checked={s.remindMissingUpdates} onChange={toggle} label="Missing daily update reminders" />
          </div>
        </Group>

        <Group label="Regional">
          <>
            <Row title="Time zone" value="Pacific Time" />
            <Row title="Address format" value="United States" />
            <Row title="Units" value="Imperial" />
          </>
        </Group>

        <Group label="More">
          <>
            <Row href="/settings/company" icon={<Target size={17} />} title="Company settings" sub="Statuses, phases, templates, salesmen, categories" />
            <Row href="/notifications" icon={<Bell size={17} />} title="Notifications" sub="Event, task and daily-update reminders" />
            <Row href="/settings/data" icon={<Database size={17} />} title="Data & backup" sub="Sync, export, restore, sample data" />
          </>
        </Group>
        <Group label="Install on your phone" bare>
          <div className="rounded-[22px] bg-ink p-4 text-bg md:rounded-[28px]">
            {[["iPhone", "Safari → Share → ", "Add to Home Screen"], ["Android", "Chrome menu → ", "Install app"]].map(([d, how, act]) => (
              <div key={d} className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10"><Smartphone size={18} /></span>
                <p className="text-[15px]"><b>{d}</b> <span className="text-bg/70">{how}</span><b>{act}</b></p>
              </div>
            ))}
            <p className="text-[13px] text-bg/70">recon then opens full-screen, like a native app.</p>
          </div>
        </Group>

      </div>
    </div>
  );
}
