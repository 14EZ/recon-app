// Phase 2/3: scheduling, overlaps, reminders, contacts, documents, EXIF.
import { beforeEach, describe, expect, it } from "vitest";
import {
  addDocuments, blankContact, blankEvent, blankProject, createProject, deleteContact, deleteDocument, deleteProject,
  removeSampleData, saveContact, saveEvent, updateProject,
} from "@/lib/actions";
import { store } from "@/lib/data";
import { seedSamples } from "@/lib/data/seed";
import { fromLocalInput, today } from "@/lib/dates";
import { distanceMiles, findOverlaps } from "@/lib/derive";
import { exifCaptureTime } from "@/lib/exif";
import { googleRoute, shortestOrder } from "@/lib/geo";
import { dueReminders } from "@/lib/reminders";

beforeEach(async () => { await store.clearAll(); });

describe("schedule", () => {
  it("validates and records reschedules in history", async () => {
    await expect(saveEvent(blankEvent({ title: "" }))).rejects.toThrow(/title/);
    const p = await createProject({ ...blankProject(), name: "Job" });
    const e = await saveEvent(blankEvent({ title: "Framing inspection", type: "inspection", projectId: p.id, date: "2026-12-10", time: "09:00" }));
    await saveEvent({ ...e, date: "2026-12-11" });
    const acts = (await store.list("activity")).filter((a) => a.refId === e.id);
    expect(acts.map((a) => a.action).sort()).toEqual(["created", "rescheduled"]);
  });

  it("detects overlapping timed events only", () => {
    const a = blankEvent({ title: "A", date: "2026-12-10", time: "09:00", durationMin: 60 });
    const b = blankEvent({ title: "B", date: "2026-12-10", time: "09:30", durationMin: 30 });
    const c = blankEvent({ title: "C", date: "2026-12-10", time: "10:00", durationMin: 30 }); // touches A's end: no overlap
    const d = blankEvent({ title: "D", date: "2026-12-10", time: undefined }); // all-day ignored
    const e = blankEvent({ title: "E", date: "2026-12-11", time: "09:00" });
    const o = findOverlaps([a, b, c, d, e]);
    expect(o.get(a.id)).toEqual([b.id]);
    expect(o.get(b.id)).toEqual([a.id]);
    expect(o.has(c.id)).toBe(false);
    expect(o.has(d.id)).toBe(false);
  });

  it("deleting a project removes its events and documents", async () => {
    const p = await createProject({ ...blankProject(), name: "Gone" });
    await saveEvent(blankEvent({ title: "x", projectId: p.id }));
    const [doc] = await addDocuments([new File(["hi"], "permit.pdf", { type: "application/pdf" })], { category: "Permit", projectId: p.id });
    await deleteProject(p.id);
    expect(await store.list("events")).toHaveLength(0);
    expect(await store.list("documents")).toHaveLength(0);
    expect(await store.getFile(doc.fileId)).toBeUndefined();
  });
});

describe("reminders", () => {
  const settings = async () => ({ ...(await store.getSettings()), eventLeadMinutes: 60, missingUpdateTime: "16:00" });
  const at = (local: string) => new Date(fromLocalInput(local));

  it("fires an event reminder inside the lead window, once", async () => {
    const day = today();
    const e = blankEvent({ title: "Inspection", type: "inspection", date: day, time: "10:00" });
    const s = await settings();
    const data = { events: [e], tasks: [], projects: [], logs: [] };
    expect(dueReminders(at(`${day}T08:30`), data, s, new Set())).toHaveLength(0);
    const due = dueReminders(at(`${day}T09:15`), data, s, new Set());
    expect(due.map((r) => r.title)).toEqual(["10:00 · Inspection"]);
    expect(dueReminders(at(`${day}T09:20`), data, s, new Set([due[0].key]))).toHaveLength(0);
    expect(dueReminders(at(`${day}T10:05`), data, s, new Set())).toHaveLength(0); // already started
  });

  it("reminds about missing updates after the configured time", async () => {
    const day = today();
    const p = { ...blankProject(), name: "Active", status: "In Progress" };
    const s = await settings();
    const data = { events: [], tasks: [], projects: [p], logs: [] };
    expect(dueReminders(at(`${day}T15:00`), data, s, new Set()).filter((r) => r.key.startsWith("missing"))).toHaveLength(0);
    expect(dueReminders(at(`${day}T16:30`), data, s, new Set()).filter((r) => r.key.startsWith("missing"))).toHaveLength(1);
    expect(dueReminders(at(`${day}T16:30`), data, { ...s, remindMissingUpdates: false }, new Set())).toHaveLength(0);
  });
});

describe("contacts & documents", () => {
  it("requires a name or company and unlinks on delete", async () => {
    await expect(saveContact(blankContact())).rejects.toThrow();
    const c = await saveContact({ ...blankContact(), company: "Rose City Plumbing", trade: "Plumbing" });
    const p = await createProject({ ...blankProject(), name: "J" });
    await updateProject(p.id, { contactIds: [c.id] }, true);
    await saveEvent(blankEvent({ title: "Rough-in", contactId: c.id }));
    await deleteContact(c.id);
    expect((await store.get("projects", p.id))!.contactIds).toEqual([]);
    expect((await store.list("events"))[0].contactId).toBeUndefined();
  });

  it("stores document files and removes them", async () => {
    const [d] = await addDocuments([new File(["a,b\n1,2"], "takeoff.csv", { type: "text/csv" })], { category: "Other" });
    expect(d.size).toBe(7);
    expect(await (await store.getFile(d.fileId))!.text()).toContain("a,b");
    await deleteDocument(d.id);
    expect(await store.getFile(d.fileId)).toBeUndefined();
  });

  it("samples include contacts, events and map pins, and remove cleanly", async () => {
    await seedSamples();
    expect((await store.list("contacts")).length).toBe(4);
    expect((await store.list("events")).length).toBeGreaterThan(5);
    expect((await store.list("projects")).every((p) => p.lat != null)).toBe(true);
    await removeSampleData();
    for (const t of ["projects", "events", "contacts", "customers", "tasks"] as const) expect(await store.list(t)).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("computes distances in miles", () => {
    const pdx = { lat: 45.5152, lng: -122.6784 }, sea = { lat: 47.6062, lng: -122.3321 };
    expect(Math.round(distanceMiles(pdx, sea))).toBe(145);
  });

  it("reads EXIF DateTimeOriginal from a JPEG", async () => {
    // Minimal JPEG: SOI + APP1(Exif, little-endian TIFF, IFD0 with DateTime 0x0132).
    const dt = "2026:05:14 07:45:10\0";
    const tiff = new Uint8Array(8 + 2 + 12 + 4 + dt.length);
    const v = new DataView(tiff.buffer);
    tiff.set([0x49, 0x49, 0x2a, 0x00]); v.setUint32(4, 8, true);
    v.setUint16(8, 1, true);
    v.setUint16(10, 0x0132, true); v.setUint16(12, 2, true); v.setUint32(14, dt.length, true); v.setUint32(18, 26, true);
    v.setUint32(22, 0, true);
    for (let i = 0; i < dt.length; i++) tiff[26 + i] = dt.charCodeAt(i);
    const app1Len = 2 + 6 + tiff.length;
    const head = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, app1Len >> 8, app1Len & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0]);
    const blob = new Blob([head, tiff], { type: "image/jpeg" });
    expect(await exifCaptureTime(blob)).toBe("2026-05-14T07:45");
    expect(await exifCaptureTime(new Blob(["x"], { type: "image/png" }))).toBeUndefined();
  });
});

describe("route builder", () => {
  it("builds a Google Maps multi-stop link starting from the phone's location", () => {
    const url = googleRoute([{ address: "1 A St, Portland, OR" }, { address: "2 B St, Portland, OR" }, { address: "", lat: 45.5, lng: -122.6 }]);
    const q = new URL(url).searchParams;
    expect(q.get("origin")).toBeNull();
    expect(q.get("destination")).toBe("45.5,-122.6");
    expect(q.get("waypoints")).toBe("1 A St, Portland, OR|2 B St, Portland, OR");
    expect(q.get("travelmode")).toBe("driving");
  });

  it("orders stops by distance keeping the first stop", () => {
    const s = [{ id: "start", lat: 0, lng: 0 }, { id: "far", lat: 0, lng: 3 }, { id: "near", lat: 0, lng: 1 }, { id: "mid", lat: 0, lng: 2 }, { id: "nopin" }];
    expect(shortestOrder(s, distanceMiles).map((x) => x.id)).toEqual(["start", "near", "mid", "far", "nopin"]);
  });

  it("clears a hand-placed pin when the address changes", async () => {
    const p = await createProject({ ...blankProject(), name: "Pin", address: "1 Old Rd" });
    await updateProject(p.id, { lat: 1, lng: 1, pinManual: true }, true);
    await updateProject(p.id, { address: "2 New Rd" });
    expect((await store.get("projects", p.id))!.pinManual).toBe(false);
  });
});
