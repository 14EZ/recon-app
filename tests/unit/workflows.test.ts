// Critical workflows from the acceptance criteria, exercised against the data layer.
import { beforeEach, describe, expect, it } from "vitest";
import {
  addPhotos, blankCustomer, blankLog, blankProject, blankTask, createProject, deleteProject,
  duplicateProject, quickUpdate, removeSampleData, saveCustomer, saveLog, savePhase, saveTask, updateProject,
} from "@/lib/actions";
import { store } from "@/lib/data";
import { seedSamples } from "@/lib/data/seed";
import { addDays, dayKey, fromLocalInput, today, toLocalInput } from "@/lib/dates";
import { isOverdue, missingUpdates, phaseProgress, projectMatches } from "@/lib/derive";

const settings = () => store.getSettings();

beforeEach(async () => { await store.clearAll(); });

describe("projects & customers", () => {
  it("creates a customer and a job with template phases", async () => {
    const c = await saveCustomer({ ...blankCustomer(), name: "Ana Ruiz", phone: "555-1000", address: "12 Oak St, Salem, OR" });
    const s = await settings();
    const tpl = s.templates.find((t) => t.name === "Bathroom remodel")!;
    const p = await createProject({ ...blankProject(), name: "Ruiz bath", customerId: c.id, address: c.address }, tpl.phases);
    const phases = (await store.list("phases")).filter((x) => x.projectId === p.id);
    expect(phases).toHaveLength(tpl.phases.length);
    expect((await store.list("activity")).some((a) => a.projectId === p.id && a.action === "created")).toBe(true);
  });

  it("rejects a project without a name", async () => {
    await expect(createProject({ ...blankProject(), name: "  " })).rejects.toThrow(/name/);
  });

  it("records status and progress changes in history", async () => {
    const p = await createProject({ ...blankProject(), name: "Job" });
    await updateProject(p.id, { status: "In Progress", progress: 40 });
    const acts = (await store.list("activity")).filter((a) => a.projectId === p.id);
    expect(acts.some((a) => a.action === "status" && a.text.includes("In Progress"))).toBe(true);
    expect(acts.some((a) => a.action === "progress" && a.text.includes("40%"))).toBe(true);
  });

  it("duplicates a job with its phases reset", async () => {
    const p = await createProject({ ...blankProject(), name: "Orig" }, ["Demolition", "Framing"]);
    const ph = (await store.list("phases")).find((x) => x.projectId === p.id)!;
    await savePhase({ ...ph, status: "done", progress: 100 });
    const copy = (await duplicateProject(p.id))!;
    const copyPhases = (await store.list("phases")).filter((x) => x.projectId === copy.id);
    expect(copy.name).toBe("Orig (copy)");
    expect(copyPhases.map((x) => x.status)).toEqual(["not_started", "not_started"]);
  });

  it("searches by name, customer and address", async () => {
    const c = await saveCustomer({ ...blankCustomer(), name: "Pat Kim" });
    const p = await createProject({ ...blankProject(), name: "Deck rebuild", address: "99 Birch Ave, Eugene", customerId: c.id });
    const customers = await store.list("customers");
    expect(projectMatches("deck", p, customers)).toBe(true);
    expect(projectMatches("kim", p, customers)).toBe(true);
    expect(projectMatches("birch eugene", p, customers)).toBe(true);
    expect(projectMatches("kitchen", p, customers)).toBe(false);
  });

  it("deletes a job and everything attached", async () => {
    const p = await createProject({ ...blankProject(), name: "Gone" }, ["Tile"]);
    await saveTask({ ...blankTask(p.id), title: "x" });
    await saveLog({ ...blankLog(p.id), notes: "n", draft: false });
    await deleteProject(p.id);
    for (const t of ["phases", "tasks", "logs"] as const) expect((await store.list(t)).filter((r) => r.projectId === p.id)).toHaveLength(0);
  });
});

describe("daily logs & missing updates", () => {
  it("flags active jobs without an update today, and clears after a quick update", async () => {
    const p = await createProject({ ...blankProject(), name: "Active job", status: "In Progress" });
    await createProject({ ...blankProject(), name: "Estimate", status: "Estimating" });
    const s = await settings();
    let missing = missingUpdates(await store.list("projects"), await store.list("logs"), s);
    expect(missing.map((x) => x.name)).toEqual(["Active job"]);

    await quickUpdate({ projectId: p.id, note: "Framing done", files: [], progress: 30 });
    missing = missingUpdates(await store.list("projects"), await store.list("logs"), s);
    expect(missing).toHaveLength(0);
    const proj = (await store.get("projects", p.id))!;
    expect(proj.progress).toBe(30);
    expect(proj.lastUpdateAt).toBeTruthy();
  });

  it("drafts do not count as an update; publishing does", async () => {
    const p = await createProject({ ...blankProject(), name: "J", status: "In Progress" });
    const log = await saveLog({ ...blankLog(p.id), workCompleted: "draft text", draft: true });
    const s = await settings();
    expect(missingUpdates(await store.list("projects"), await store.list("logs"), s)).toHaveLength(1);
    expect((await store.get("projects", p.id))!.lastUpdateAt).toBeUndefined();
    await saveLog({ ...log, draft: false });
    expect(missingUpdates(await store.list("projects"), await store.list("logs"), s)).toHaveLength(0);
  });

  it("quick update requires something to save", async () => {
    const p = await createProject({ ...blankProject(), name: "J" });
    await expect(quickUpdate({ projectId: p.id, note: " ", files: [] })).rejects.toThrow();
  });
});

describe("photos", () => {
  it("stores originals, links to a log and sets the cover", async () => {
    const p = await createProject({ ...blankProject(), name: "Photo job", status: "In Progress" });
    const file = new File([new Uint8Array([1, 2, 3])], "a.jpg", { type: "image/jpeg", lastModified: Date.now() });
    const log = await quickUpdate({ projectId: p.id, note: "", files: [file] });
    const photos = await store.list("photos");
    expect(photos).toHaveLength(1);
    expect(photos[0].logId).toBe(log.id);
    expect(await store.getFile(photos[0].fileId)).toBeTruthy();
    expect((await store.get("projects", p.id))!.coverPhotoId).toBe(photos[0].id);
    await addPhotos(p.id, [file, file], { category: "Before" });
    expect((await store.list("photos")).filter((x) => x.category === "Before")).toHaveLength(2);
  });
});

describe("tasks & progress", () => {
  it("detects overdue tasks", async () => {
    const t = await saveTask({ ...blankTask(), title: "Call inspector", dueDate: addDays(today(), -1) });
    expect(isOverdue(t)).toBe(true);
    expect(isOverdue({ ...t, status: "done" })).toBe(false);
    expect(isOverdue({ ...t, dueDate: today() })).toBe(false);
  });

  it("completing a recurring task schedules the next one", async () => {
    const d = today();
    const t = await saveTask({ ...blankTask(), title: "Weekly site walk", dueDate: d, recurrence: "weekly" });
    await saveTask({ ...t, status: "done" });
    const open = (await store.list("tasks")).filter((x) => x.status !== "done");
    expect(open).toHaveLength(1);
    expect(open[0].dueDate).toBe(addDays(d, 7));
  });

  it("derives progress from tasks or phases", async () => {
    const p = await createProject({ ...blankProject(), name: "Auto", progressMode: "tasks" });
    const a = await saveTask({ ...blankTask(p.id), title: "a" });
    await saveTask({ ...blankTask(p.id), title: "b" });
    await saveTask({ ...a, status: "done" });
    expect((await store.get("projects", p.id))!.progress).toBe(50);

    const q = await createProject({ ...blankProject(), name: "Phased", progressMode: "phases" }, ["A", "B"]);
    const [pa] = (await store.list("phases")).filter((x) => x.projectId === q.id).sort((x, y) => x.order - y.order);
    await savePhase({ ...pa, weight: 3, status: "done", progress: 100 });
    expect((await store.get("projects", q.id))!.progress).toBe(75);
    expect(phaseProgress([])).toBe(0);
  });
});

describe("persistence, backup & samples", () => {
  it("round-trips a full backup including photo files", async () => {
    const p = await createProject({ ...blankProject(), name: "Backup me" });
    await addPhotos(p.id, [new File([new Uint8Array([9, 9])], "b.png", { type: "image/png" })]);
    const backup = JSON.parse(JSON.stringify(await store.exportAll()));
    await store.clearAll();
    expect(await store.list("projects")).toHaveLength(0);
    await store.importAll(backup);
    expect((await store.list("projects"))[0].name).toBe("Backup me");
    const ph = (await store.list("photos"))[0];
    expect((await store.getFile(ph.fileId))?.size).toBe(2);
  });

  it("seeds four labeled samples and removes them without touching real data", async () => {
    const mine = await createProject({ ...blankProject(), name: "My real job" });
    await seedSamples();
    const ps = await store.list("projects");
    expect(ps.filter((p) => p.sample)).toHaveLength(4);
    expect(ps.filter((p) => p.sample).every((p) => p.name.startsWith("[Sample]"))).toBe(true);
    await removeSampleData();
    expect((await store.list("projects")).map((p) => p.id)).toEqual([mine.id]);
    expect((await store.list("customers")).filter((c) => c.sample)).toHaveLength(0);
  });
});

describe("Pacific time helpers", () => {
  it("round-trips datetime-local values in PT", () => {
    const iso = "2026-07-04T19:30:00.000Z"; // 12:30 PDT
    expect(toLocalInput(iso)).toBe("2026-07-04T12:30");
    expect(fromLocalInput("2026-07-04T12:30")).toBe(iso);
    expect(dayKey("2026-01-02T06:00:00.000Z")).toBe("2026-01-01"); // 10pm PST previous day
  });
});
