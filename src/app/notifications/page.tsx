"use client";
import { Bell, BellOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { notify } from "@/components/ReminderEngine";
import { fmtHM, typeLabel } from "@/components/schedule";
import { Button, Card, Field, Input, PageHeader, SectionTitle, Select } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { store } from "@/lib/data";
import { addDays, fmtDay, today } from "@/lib/dates";
import { sortEvents } from "@/lib/derive";
import { useSettings, useRows, useTable } from "@/lib/hooks";
import type { Settings } from "@/lib/types";

export default function NotificationsPage() {
  const s = useSettings();
  const ui = useUI();
  const events = useRows("events");
  const projects = useTable("projects") ?? [];
  const [perm, setPerm] = useState<string>("default");
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  const save = async (patch: Partial<Settings>) => { await store.saveSettings({ ...s, ...patch }); };

  const enable = async () => {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") { await save({ notificationsEnabled: true }); ui.toast("Notifications on"); }
  };
  const t = today();
  const upcoming = useMemo(() => events.filter((e) => e.remind && !e.done && e.date >= t && e.date <= addDays(t, 7)).sort(sortEvents), [events, t]);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" subtitle="Personal reminders for this device" />
      <div className="space-y-5">
        <Card className="p-4">
          <SectionTitle>Device notifications</SectionTitle>
          {perm === "unsupported" ? <p className="text-[15px] text-ink-2">This browser doesn&apos;t support notifications. Reminders still appear inside the app. On iPhone, add the app to your Home Screen first (iOS 16.4+).</p>
            : perm === "denied" ? <p className="text-[15px] text-ink-2">Notifications are blocked for this site. Allow them in your browser or phone settings, then come back. Reminders still appear inside the app.</p>
            : s.notificationsEnabled && perm === "granted" ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-accent"><Bell size={18} /> On</span>
                <Button size="sm" onClick={() => notify("Test reminder", "Notifications are working.", "/notifications")}>Send test</Button>
                <Button size="sm" variant="ghost" onClick={() => save({ notificationsEnabled: false })}><BellOff size={16} /> Turn off</Button>
              </div>
            ) : <Button variant="primary" onClick={enable}><Bell size={18} /> Turn on notifications</Button>}
          <p className="mt-3 text-sm text-muted">Reminders are checked while the app is open or running in the background. Without cloud sync there are no push notifications when the app is fully closed.</p>
        </Card>

        <Card className="space-y-4 p-4">
          <SectionTitle>What to remind me about</SectionTitle>
          <Field label="Scheduled events (inspections, deliveries, meetings, work)">
            <Select value={s.eventLeadMinutes} onChange={(e) => save({ eventLeadMinutes: Number(e.target.value) })}>
              {[[15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"], [120, "2 hours before"], [240, "4 hours before"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <label className="flex items-center justify-between gap-4">
            <span><span className="block font-semibold">Tasks due today and overdue</span><span className="block text-sm text-muted">One summary each morning at 7:00 AM.</span></span>
            <input type="checkbox" checked={s.remindTasksDue} onChange={(e) => save({ remindTasksDue: e.target.checked })} className="h-6 w-6 shrink-0 accent-[#3f7d5c]" />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span><span className="block font-semibold">Missing daily updates</span><span className="block text-sm text-muted">Active jobs without an update today.</span></span>
            <input type="checkbox" checked={s.remindMissingUpdates} onChange={(e) => save({ remindMissingUpdates: e.target.checked })} className="h-6 w-6 shrink-0 accent-[#3f7d5c]" />
          </label>
          {s.remindMissingUpdates && (
            <Field label="Remind about missing updates after (Pacific)" className="md:w-60">
              <Input type="time" value={s.missingUpdateTime} onChange={(e) => e.target.value && save({ missingUpdateTime: e.target.value })} />
            </Field>
          )}
          <p className="text-sm text-muted">Turn reminders on or off per event with “Remind me” in the event form. Personal reminders are events of type “Personal reminder”.</p>
        </Card>

        <Card className="p-4">
          <SectionTitle action={<Button size="sm" onClick={() => ui.openEventForm({ type: "reminder", time: "09:00", title: "" })}>New reminder</Button>}>Next 7 days</SectionTitle>
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => ui.openEventForm(e)} className="flex w-full gap-3 py-2.5 text-left">
                    <span className="w-28 shrink-0 text-sm font-semibold text-muted">{e.date === t ? "Today" : fmtDay(e.date).replace(/, \d{4}$/, "")} · {fmtHM(e.time)}</span>
                    <span className="min-w-0"><span className="block truncate font-semibold">{e.title}</span>
                      <span className="block truncate text-sm text-muted">{typeLabel(e.type)}{projects.find((p) => p.id === e.projectId) ? ` · ${projects.find((p) => p.id === e.projectId)!.name}` : ""}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No reminders in the next week.</p>}
        </Card>
      </div>
    </div>
  );
}
