"use client";
import Link from "next/link";
import { Card, PageHeader, SectionTitle } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { store } from "@/lib/data";
import { useSettings } from "@/lib/hooks";

export default function SettingsPage() {
  const s = useSettings();
  const ui = useUI();
  const toggle = async () => { await store.saveSettings({ ...s, remindMissingUpdates: !s.remindMissingUpdates }); ui.toast("Saved"); };
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      <div className="space-y-5">
        <Card className="p-4">
          <SectionTitle>Reminders</SectionTitle>
          <label className="flex items-center justify-between gap-4">
            <span><span className="block font-semibold">Missing daily update reminders</span><span className="block text-sm text-muted">Flag active jobs without an update today in My Stuff.</span></span>
            <input type="checkbox" checked={s.remindMissingUpdates} onChange={toggle} className="h-6 w-6 shrink-0 accent-[#3f7d5c]" />
          </label>
        </Card>
        <Card className="p-4">
          <SectionTitle>Regional</SectionTitle>
          <p className="text-[15px] text-ink-2">Pacific Time (America/Los_Angeles) · US addresses · imperial units</p>
        </Card>
        <Card className="p-4">
          <SectionTitle>Install on your phone</SectionTitle>
          <p className="text-[15px] text-ink-2">iPhone: open in Safari → Share → <b>Add to Home Screen</b>. Android: Chrome menu → <b>Install app</b>. It then opens full-screen like a native app.</p>
        </Card>
        <Card className="p-4">
          <SectionTitle>More</SectionTitle>
          <ul className="space-y-2 font-semibold">
            <li><Link href="/settings/company" className="hover:underline">Company settings — statuses, phases, templates, photo categories →</Link></li>
            <li><Link href="/settings/data" className="hover:underline">Data & backup — export, restore, sample data →</Link></li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
