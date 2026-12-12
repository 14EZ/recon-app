import { store, uid } from ".";
import { DEFAULT_SETTINGS, LEGACY_STATUS_COLORS } from "./defaults";
import { addDays, today } from "../dates";
import {
  blankContact, blankCustomer, blankEvent, blankLog, blankPhase, blankProject, blankTask,
} from "../actions";
import type { Contact, Customer, DailyLog, Phase, Project, ScheduleEvent, Task } from "../types";

/** Moves untouched default status colours to the redesign palette (keeps any the owner changed). */
export async function migrateStatusColors() {
  const s = await store.getSettings();
  let changed = false;
  const statuses = s.statuses.map((st) => {
    const legacy = LEGACY_STATUS_COLORS[st.name];
    const fresh = DEFAULT_SETTINGS.statuses.find((d) => d.name === st.name);
    if (legacy && fresh && st.color.toLowerCase() === legacy) { changed = true; return { ...st, color: fresh.color }; }
    return st;
  });
  if (changed) await store.saveSettings({ ...s, statuses });
}

/** Seeds clearly-labeled, removable sample jobs on first run. */
export async function seedIfNeeded() {
  const s = await store.getSettings();
  if (s.seeded) return;
  await store.saveSettings({ ...s, seeded: true });
  if ((await store.list("projects")).length) return;
  await seedSamples();
}

export async function seedSamples() {
  const t = today();
  const settings = await store.getSettings();
  const tpl = (name: string) => settings.templates.find((x) => x.name === name)?.phases ?? [];
  const at = (day: string, h: number) => new Date(`${day}T${String(h).padStart(2, "0")}:00:00-08:00`).toISOString();

  const contacts: Contact[] = [
    { ...blankContact(), name: "Mike Reyes", company: "Rose City Plumbing (sample)", trade: "Plumbing", phone: "(503) 555-0170", email: "mike.sample@example.com", sample: true },
    { ...blankContact(), name: "Dana Kim", company: "Bridgetown Electric (sample)", trade: "Electrical", phone: "(503) 555-0133", sample: true },
    { ...blankContact(), name: "Order desk", company: "Stoneworks NW (sample)", trade: "Supplier", phone: "(503) 555-0191", notes: "Quartz fabrication, 10-day lead time", sample: true },
    { ...blankContact(), name: "Permit desk", company: "City Inspections (sample)", trade: "Inspector", phone: "(503) 555-0100", sample: true },
  ];
  for (const c of contacts) await store.put("contacts", c);
  const [plumber, electric, stone, inspector] = contacts;

  const jobs: {
    customer: Partial<Customer>; project: Partial<Project>; template: string;
    donePhases: number; tasks: Partial<Task>[]; logs: Partial<DailyLog>[]; events: Partial<ScheduleEvent>[];
  }[] = [
    {
      customer: { name: "Sample – Maria Lopez", phone: "(503) 555-0142", email: "maria.sample@example.com", address: "1824 SE Alder St, Portland, OR 97214" },
      project: {
        name: "[Sample] Lopez master bathroom remodel", address: "1824 SE Alder St, Portland, OR 97214",
        description: "Full gut of 8' x 10' master bath.", scope: "Remove tub, install curbless shower, new vanity, heated tile floor, exhaust fan.",
        status: "In Progress", priority: "high", startDate: addDays(t, -12), estCompletion: addDays(t, 18),
        progressMode: "phases", nextAction: "Plumbing rough-in inspection", nextActionDate: addDays(t, 1), starred: true,
        lat: 45.5178, lng: -122.6462, contactIds: [plumber.id, electric.id],
      },
      events: [
        { title: "Plumbing rough-in inspection", type: "inspection", date: addDays(t, 1), time: "09:00", durationMin: 60, contactId: inspector.id, contractor: "City Inspections" },
        { title: "Electrical rough-in", type: "subcontractor", date: addDays(t, 2), time: "08:00", durationMin: 240, contactId: electric.id, contractor: "Bridgetown Electric" },
        { title: "Vanity delivery", type: "delivery", date: addDays(t, 5), time: "10:00", durationMin: 60 },
      ],
      template: "Bathroom remodel", donePhases: 4,
      tasks: [
        { title: "Schedule plumbing rough-in inspection", priority: "high", dueDate: addDays(t, -1), status: "todo" },
        { title: "Order shower pan liner and drain", priority: "normal", dueDate: t, status: "in_progress", contractor: "Rose City Supply" },
        { title: "Confirm vanity delivery date", priority: "normal", dueDate: addDays(t, 3), status: "scheduled" },
      ],
      logs: [
        { at: at(addDays(t, -1), 16), workCompleted: "Finished supply line rough-in. Moved drain 6\" for curbless shower.", workers: "Mike (plumber), Dan", hours: 7, tomorrowPlan: "Electrical rough-in for fan and heated floor." },
        { at: at(addDays(t, -2), 15), workCompleted: "Subfloor recessed 1-1/2\" for curbless entry.", problems: "Found rot at joist end near toilet flange – sistered 2x8.", workers: "Dan" },
      ],
    },
    {
      customer: { name: "Sample – James & Priya Chen", phone: "(503) 555-0187", email: "chen.sample@example.com", address: "4410 NE Going St, Portland, OR 97218" },
      project: {
        name: "[Sample] Chen kitchen remodel", address: "4410 NE Going St, Portland, OR 97218",
        description: "Open galley kitchen to dining room.", scope: "Remove non-bearing wall, new cabinets, quartz counters, LVP flooring, under-cabinet lighting.",
        status: "Awaiting Materials", priority: "normal", startDate: addDays(t, -25), estCompletion: addDays(t, 20),
        progressMode: "manual", progress: 45, nextAction: "Cabinet delivery", nextActionDate: addDays(t, 2),
        lat: 45.5563, lng: -122.6183, contactIds: [stone.id],
      },
      events: [
        { title: "Cabinet delivery", type: "delivery", date: addDays(t, 2), time: "08:30", durationMin: 90 },
        { title: "Counter templating", type: "subcontractor", date: addDays(t, 6), time: "13:00", durationMin: 120, contactId: stone.id, contractor: "Stoneworks NW" },
        { title: "Finish selections with Chens", type: "meeting", date: addDays(t, 1), time: "17:30", durationMin: 60 },
      ],
      template: "Kitchen remodel", donePhases: 6,
      tasks: [
        { title: "Confirm cabinet delivery window", priority: "high", dueDate: addDays(t, -2), status: "blocked", notes: "Supplier backordered 2 uppers." },
        { title: "Template quartz counters", priority: "normal", dueDate: addDays(t, 6), status: "todo", contractor: "Stoneworks NW" },
      ],
      logs: [
        { at: at(t, 10), workCompleted: "Drywall patch where wall was removed, first coat of mud.", workers: "Alex", materials: "3 sheets 1/2\" drywall, 1 bucket mud" },
      ],
    },
    {
      customer: { name: "Sample – Robert Hayes", phone: "(971) 555-0119", email: "hayes.sample@example.com", address: "7720 SW Capitol Hwy, Portland, OR 97219" },
      project: {
        name: "[Sample] Hayes water damage reconstruction", address: "7720 SW Capitol Hwy, Portland, OR 97219",
        description: "Washer supply line failure, 2nd-floor laundry into living room ceiling.", scope: "Replace living room ceiling drywall, insulation, laundry subfloor and flooring; repaint.",
        status: "Awaiting Inspection", priority: "urgent", startDate: addDays(t, -9), estCompletion: addDays(t, 14),
        progressMode: "tasks", nextAction: "Moisture readings sign-off", nextActionDate: t,
        lat: 45.4682, lng: -122.7101,
      },
      events: [
        { title: "Moisture readings sign-off", type: "site_visit", date: t, time: "11:00", durationMin: 60 },
        { title: "Adjuster walkthrough", type: "walkthrough", date: addDays(t, 1), time: "09:30", durationMin: 60, notes: "Overlaps the Lopez inspection — reschedule one." },
      ],
      template: "Water damage reconstruction", donePhases: 3,
      tasks: [
        { title: "Final moisture readings – all framing < 15%", priority: "urgent", dueDate: t, status: "todo" },
        { title: "Send photos to insurance adjuster", priority: "high", dueDate: addDays(t, -3), status: "todo" },
        { title: "Remove wet insulation", priority: "high", status: "done", completedAt: at(addDays(t, -5), 14) },
        { title: "Cut out damaged ceiling drywall", priority: "high", status: "done", completedAt: at(addDays(t, -7), 12) },
      ],
      logs: [
        { at: at(addDays(t, -2), 17), workCompleted: "Dehumidifiers running, readings down to 17% on joists.", inspections: "Moisture check: joists 17%, plates 19%.", tomorrowPlan: "Re-check readings." },
      ],
    },
    {
      customer: { name: "Sample – Linda Okafor", phone: "(360) 555-0163", email: "okafor.sample@example.com", address: "2300 Main St, Vancouver, WA 98660" },
      project: {
        name: "[Sample] Okafor full interior renovation", address: "2300 Main St, Vancouver, WA 98660",
        description: "1960s ranch, full interior refresh.", scope: "New flooring throughout, paint, trim, doors, two baths, kitchen refresh, lighting.",
        status: "Estimating", priority: "normal", startDate: addDays(t, 21), estCompletion: addDays(t, 110),
        progressMode: "phases", nextAction: "Walkthrough to finalize scope", nextActionDate: addDays(t, 4),
        lat: 45.6331, lng: -122.6717,
      },
      events: [
        { title: "Scope walkthrough", type: "walkthrough", date: addDays(t, 4), time: "15:00", durationMin: 90 },
        { title: "Project start", type: "milestone", date: addDays(t, 21), durationMin: 0, time: undefined, remind: false },
      ],
      template: "Full interior renovation", donePhases: 0,
      tasks: [{ title: "Prepare scope walkthrough checklist", priority: "normal", dueDate: addDays(t, 3), status: "todo" }],
      logs: [],
    },
  ];

  for (const j of jobs) {
    const c: Customer = { ...blankCustomer(), ...j.customer, sample: true };
    await store.put("customers", c);
    const p: Project = {
      ...blankProject(), ...j.project, nickname: j.project.name, customerId: c.id, contactName: c.name, contactPhone: c.phone,
      contactEmail: c.email, sample: true,
    } as Project;
    const phases: Phase[] = tpl(j.template).map((name, i) => ({
      ...blankPhase(p.id, name, i),
      status: i < j.donePhases ? "done" : i === j.donePhases && p.status !== "Estimating" ? "in_progress" : "not_started",
      progress: i < j.donePhases ? 100 : i === j.donePhases && p.status !== "Estimating" ? 40 : 0,
      sample: true,
    }));
    for (const ph of phases) await store.put("phases", ph);
    const tasks: Task[] = j.tasks.map((x) => ({ ...blankTask(p.id), ...x, sample: true }) as Task);
    for (const tk of tasks) await store.put("tasks", tk);
    const logs: DailyLog[] = j.logs.map((x) => ({ ...blankLog(p.id), ...x, draft: false, sample: true }) as DailyLog);
    for (const l of logs) await store.put("logs", l);
    for (const e of j.events) {
      await store.put("events", { ...blankEvent({ projectId: p.id, location: p.address }), ...e, sample: true } as ScheduleEvent);
    }

    if (p.progressMode === "phases") {
      const total = phases.length || 1;
      p.progress = Math.round(phases.reduce((s, x) => s + x.progress, 0) / total);
    } else if (p.progressMode === "tasks") {
      p.progress = tasks.length ? Math.round((tasks.filter((x) => x.status === "done").length / tasks.length) * 100) : 0;
    }
    p.lastUpdateAt = logs.map((l) => l.at).sort().at(-1);
    await store.put("projects", p);

    await store.put("activity", { id: uid(), at: addDays(t, -14) + "T16:00:00.000Z", projectId: p.id, kind: "project", action: "created", text: `Created project ${p.name}`, refId: p.id, sample: true });
    for (const l of logs) {
      await store.put("activity", { id: uid(), at: l.at, projectId: p.id, kind: "log", action: "created", text: l.workCompleted.slice(0, 140), refId: l.id, sample: true });
    }
  }
}
